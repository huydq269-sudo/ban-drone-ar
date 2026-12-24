import * as THREE from 'three';

/**
 * Khien nang luong luc giac, tia lua trung dan, chop lua doi thu va hieu ung vo khien
 * cho che do hai nguoi ban nhau qua camera.
 * Contract (docs/giao-viec/anti-dau-doi-thu.md):
 *   createDoiThu(scene, kit) -> { update(dt, dich, camera), trung(x, y, z), ban(x, y, z), haGuc(x, y, z), reset() }
 * Toi da 6 lenh ve, cap phat san toan bo (khong tao moi trong update), khong dung chung chat lieu
 * giua luoi thuong va InstancedMesh. Khong mau me / vet thuong (tre con choi).
 */
const MAX_RIPPLES = 4;
const MAX_RINGS = 6;
const MAX_SPARKS = 48;
const MAX_SHARDS = 18;
const SHATTER_DUR = 0.70;
const MUZZLE_DUR = 0.08;
const FLASH_DUR = 0.20;
const FADE_IN_DUR = 0.08;
const FADE_OUT_DUR = 0.30;

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();
const _z = new THREE.Vector3(0, 0, 1);
const _invQ = new THREE.Quaternion();
const _cyan = new THREE.Color(0x28f6ff);
const _amber = new THREE.Color(0xff9c2a);
const _red = new THREE.Color(0xff3e22);
const _gold = new THREE.Color(0xffe084);
const _white = new THREE.Color(0xffffff);

const SHIELD_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHIELD_FRAG = `
  uniform sampler2D uMap;
  uniform float uHp;
  uniform float uVis;
  uniform float uFlash;
  uniform float uTime;
  uniform vec4 uRipples[${MAX_RIPPLES}];
  varying vec2 vUv;

  float hexEdge(vec2 p) {
    vec2 s = vec2(1.0, 1.7320508);
    vec2 h = s * 0.5;
    vec2 a = mod(p, s) - h;
    vec2 b = mod(p - h, s) - h;
    vec2 g = dot(a, a) < dot(b, b) ? a : b;
    vec2 q = abs(g);
    float d = max(dot(q, normalize(s)), q.x);
    return smoothstep(0.41, 0.485, d);
  }

  void main() {
    if (uVis <= 0.002) discard;

    // Oval dung bao quanh nguoi that, giua trong de nhin ro mat va than
    vec2 ec = (vUv - 0.5) * vec2(2.14, 2.06);
    float rad = length(ec);
    if (rad > 1.06) discard;
    float outerFade = 1.0 - smoothstep(0.98, 1.06, rad);
    float centerClear = smoothstep(0.18, 0.72, rad);

    // Chuyen sac do theo luong giap: day xanh cyan -> thap (<= 35%) cam do canh bao
    float lowWarn = 1.0 - smoothstep(0.12, 0.42, uHp);
    float pulse = mix(1.0, 0.78 + 0.22 * sin(uTime * 11.5), step(uHp, 0.351) * (1.0 - uFlash * 0.5));
    vec3 colCyan = vec3(0.14, 0.96, 1.0);
    vec3 colAmber = vec3(1.0, 0.58, 0.14);
    vec3 colRed = vec3(1.0, 0.22, 0.12);
    vec3 baseCol = mix(colCyan, mix(colAmber, colRed, lowWarn), 1.0 - smoothstep(0.495, 0.505, uHp));

    // Anh dau-khien.webp da tach nen den: do trong cua anh chinh la do sang cua net ve luc giac
    float net = texture2D(uMap, vUv).a;
    float hexLine = hexEdge(vec2(ec.x, ec.y * 1.5) * 6.0);

    // Gon song nang luong lan toa tu dung tung diem trung dan
    float rippleGlow = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 rp = uRipples[i];
      if (rp.w > 0.5) {
        float age = rp.z;
        float dist = length((vUv - rp.xy) * vec2(0.75, 1.0));
        float waveR = 0.04 + age * 2.25;
        float band = exp(-pow((dist - waveR) / 0.065, 2.0));
        float life = 1.0 - smoothstep(0.0, 0.24, age);
        rippleGlow += band * life * (0.65 + 0.65 * hexLine);
      }
    }
    rippleGlow = min(1.35, rippleGlow);

    // Giua trong de nhin ro nguoi that; vien va net luc giac ro ca tren nen phong sang
    float idleAlpha = (0.62 + 0.2 * lowWarn) * net + (0.05 + 0.05 * lowWarn) * centerClear;
    float hitAlpha = uFlash * (0.42 * net + 0.10 * centerClear) + rippleGlow * (0.16 + 0.52 * hexLine);
    float alpha = clamp((idleAlpha + hitAlpha) * outerFade * uVis * pulse, 0.0, 0.9);
    if (alpha < 0.004) discard;

    // Than khien mau dam, net luc giac mau sang: nhin ra khoi tren nen sang lan nen toi
    float sang = clamp(smoothstep(0.42, 0.95, net) + uFlash * 0.3 * net + rippleGlow * hexLine * 0.6, 0.0, 1.0);
    vec3 outCol = mix(baseCol * baseCol * vec3(0.95, 0.85, 1.0), mix(baseCol, vec3(1.0), 0.32 + 0.30 * baseCol.b), sang);

    gl_FragColor = vec4(outCol, alpha);
  }
`;

/**
 * InstancedMesh khong co do mo rieng cho tung cai. Man game trong suot nam tren hinh camera, nhan toi mau di
 * thi thanh vet den, nen o day do dam cua mau instance duoc doi thanh do mo.
 */
function chatLieuMoDan(map, mo) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uMo: { value: mo } }, defines: map ? { CO_ANH: '' } : {},
    vertexShader: 'varying vec2 vUv; varying vec3 vMau; void main() { vUv = uv; vMau = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uMo; varying vec2 vUv; varying vec3 vMau;
      void main() {
        float dam = max(vMau.r, max(vMau.g, vMau.b)), a = uMo * dam;
        #ifdef CO_ANH
          a *= texture2D(uMap, vUv).a;
        #endif
        if (a < 0.004) discard;
        gl_FragColor = vec4(vMau / max(dam, 0.001), a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  m.forceSinglePass = true; return m;
}

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function ngau(a, b) {
  return a + Math.random() * (b - a);
}

// Texture du phong ben trong bo nho (chi dung khi anh webp chua nap xong hoac loi tai)
function drawHexShieldFallback() {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rx = w * 0.43;
  const ry = h * 0.45;

  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.clip();

  // Luoi luc giac manh, mo o giua va sang dan ra vien
  const r = 18;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  g.lineWidth = 1.6;
  for (let row = -1; row < h / dy + 2; row++) {
    for (let col = -1; col < w / dx + 2; col++) {
      const hx = col * dx;
      const hy = row * dy + (col % 2 ? dy * 0.5 : 0);
      const nd = Math.hypot((hx - cx) / rx, (hy - cy) / ry);
      if (nd < 0.25) continue;
      const a = clamp((nd - 0.22) * 0.95, 0.08, 0.82);
      g.strokeStyle = `rgba(60, 246, 255, ${a.toFixed(2)})`;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const px = hx + Math.cos(ang) * r;
        const py = hy + Math.sin(ang) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
    }
  }
  g.restore();

  g.strokeStyle = 'rgba(130, 252, 255, 0.92)';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, Math.PI * 2);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawShatterFallback() {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const cx = w * 0.5;
  const cy = h * 0.5;
  g.clearRect(0, 0, w, h);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dist = 74 + (i % 3) * 18;
    const px = cx + Math.cos(a) * dist * 0.78;
    const py = cy + Math.sin(a) * dist * 1.18;
    const r = 13 + (i % 2) * 5;
    g.save();
    g.translate(px, py);
    g.rotate(a + 0.4);
    g.fillStyle = i % 2 ? 'rgba(255, 96, 36, 0.72)' : 'rgba(255, 196, 86, 0.65)';
    g.strokeStyle = 'rgba(255, 240, 190, 0.95)';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const ka = (k * Math.PI) / 3;
      const vx = Math.cos(ka) * r;
      const vy = Math.sin(ka) * r;
      if (k === 0) g.moveTo(vx, vy);
      else g.lineTo(vx, vy);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawMuzzleFallback() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const m = s * 0.5;
  g.clearRect(0, 0, s, s);
  g.globalCompositeOperation = 'lighter';

  const core = g.createRadialGradient(m, m, 0, m, m, 86);
  core.addColorStop(0.0, 'rgba(255,255,255,1)');
  core.addColorStop(0.28, 'rgba(255,226,142,0.95)');
  core.addColorStop(0.62, 'rgba(255,108,24,0.52)');
  core.addColorStop(1.0, 'rgba(255,60,0,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, s, s);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.14;
    const len = i % 2 === 0 ? 114 : 76;
    const hw = i % 2 === 0 ? 13 : 8;
    g.save();
    g.translate(m, m);
    g.rotate(a);
    const rg = g.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,255,240,0.98)');
    rg.addColorStop(0.42, 'rgba(255,172,62,0.82)');
    rg.addColorStop(1, 'rgba(255,70,10,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(0, -hw);
    g.lineTo(len, 0);
    g.lineTo(0, hw);
    g.closePath();
    g.fill();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function napAnh(kit, url, onLoaded) {
  if (typeof Image === 'undefined') return;
  const loader = new THREE.TextureLoader();
  loader.load(
    url,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      kit?.napAnh?.(tex); // dua anh len card man hinh ngay, khoi khung luc trung phat dau
      onLoaded(tex);
    },
    undefined,
    () => {
      // Giu texture du phong neu file webp chua ton tai
    }
  );
}

export function createDoiThu(scene, kit) {
  const root = new THREE.Group();
  root.name = 'DoiThuFX';
  scene.add(root);

  const fallbackShield = drawHexShieldFallback();
  const fallbackShatter = drawShatterFallback();
  const fallbackMuzzle = drawMuzzleFallback();

  // ---- 1/6: Khien nang luong luc giac bam khung doi thu ----
  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0.5, 0.5, 9, 0));
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: fallbackShield },
      uHp: { value: 1.0 },
      uVis: { value: 0.0 },
      uFlash: { value: 0.0 },
      uTime: { value: 0.0 },
      uRipples: { value: ripples },
    },
    vertexShader: SHIELD_VERT,
    fragmentShader: SHIELD_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  shieldMat.forceSinglePass = true;
  const shieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shieldMat);
  shieldMesh.renderOrder = -15;
  shieldMesh.frustumCulled = false;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // ---- 2/6: Lop khien vo luc ha guc ----
  const shatterMat = new THREE.MeshBasicMaterial({
    map: fallbackShatter,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  shatterMat.forceSinglePass = true;
  const shatterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shatterMat);
  shatterMesh.renderOrder = -13;
  shatterMesh.frustumCulled = false;
  shatterMesh.visible = false;
  root.add(shatterMesh);

  // ---- 3/6: Chop lua dau nong doi thu nhin thang ----
  const muzzleMat = new THREE.MeshBasicMaterial({
    map: fallbackMuzzle,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  muzzleMat.forceSinglePass = true;
  const muzzleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), muzzleMat);
  muzzleMesh.renderOrder = -11;
  muzzleMesh.frustumCulled = false;
  muzzleMesh.visible = false;
  root.add(muzzleMesh);

  // ---- 4/6: Vong xung kich cuc nhanh khi trung dan / vo khien ----
  const ringMat = chatLieuMoDan(kit?.textures?.vongTrang ?? null, 0.95);
  const ringMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), ringMat, MAX_RINGS);
  ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ringMesh.frustumCulled = false;
  ringMesh.renderOrder = -12;
  ringMesh.setColorAt(0, _white);
  ringMesh.count = 0;
  ringMesh.visible = false;
  root.add(ringMesh);
  const rings = Array.from({ length: MAX_RINGS }, () => ({
    p: new THREE.Vector3(),
    tuoi: 9,
    het: 0.2,
    to: 0.8,
    col: new THREE.Color(0x28f6ff),
  }));
  let iRing = 0;

  // ---- 5/6: Cum tia lua dien/plasma vang ra tu diem trung ----
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.016, 0.18), sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = -12;
  sparkMesh.setColorAt(0, _white);
  sparkMesh.count = 0;
  sparkMesh.visible = false;
  root.add(sparkMesh);
  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
    tuoi: 9,
    het: 0.22,
    to: 1,
    col: new THREE.Color(0x7df6ff),
  }));
  let iSpark = 0;

  // ---- 6/6: Cac manh luc giac vang tung toe khi vo khien ----
  const shardMat = chatLieuMoDan(null, 0.9);
  const shardMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 6), shardMat, MAX_SHARDS);
  shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shardMesh.frustumCulled = false;
  shardMesh.renderOrder = -12;
  shardMesh.setColorAt(0, _white);
  shardMesh.count = 0;
  shardMesh.visible = false;
  root.add(shardMesh);
  const shards = Array.from({ length: MAX_SHARDS }, () => ({
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
    r: new THREE.Vector3(),
    w: new THREE.Vector3(),
    tuoi: 9,
    het: SHATTER_DUR,
    to: 1,
    col: new THREE.Color(0xff7a24),
  }));
  let iShard = 0;

  // Nap 3 anh Nano Banana WebP (duong dan tinh tuong doi de static.test.js kiem tra)
  napAnh(kit, new URL('../../assets/dau-khien.webp', import.meta.url).href, (tex) => {
    shieldMat.uniforms.uMap.value = tex;
  });
  napAnh(kit, new URL('../../assets/dau-vo.webp', import.meta.url).href, (tex) => {
    shatterMat.map = tex;
    shatterMat.needsUpdate = true;
  });
  napAnh(kit, new URL('../../assets/dau-lua.webp', import.meta.url).href, (tex) => {
    muzzleMat.map = tex;
    muzzleMat.needsUpdate = true;
  });

  // Trang thai song
  let time = 0;
  let vis = 0;
  let flash = 0;
  let hpCur = 1;
  let hasPos = false;
  let curX = 0;
  let curY = 0;
  let curZ = -3;
  let curW = 0.85;
  let curH = 1.55;
  let iRipple = 0;
  let shatterT = 9;
  let shatterW = 0.9;
  let shatterH = 1.55;
  let muzzleT = 9;
  let muzzleSize = 0.6;
  let muzzleRot = 0;
  let camQ = new THREE.Quaternion();

  function spawnRing(x, y, z, size, dur, col, delay = 0) {
    const r = rings[iRing = (iRing + 1) % MAX_RINGS];
    r.p.set(x, y, z);
    r.tuoi = -delay;
    r.het = dur;
    r.to = size;
    r.col.copy(col);
  }

  function spawnSparks(x, y, z, count, speed, durMin, durMax, scale, colA, colB) {
    for (let i = 0; i < count; i++) {
      const sp = sparks[iSpark = (iSpark + 1) % MAX_SPARKS];
      const u = ngau(-1, 1);
      const a = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.max(0, 1 - u * u));
      const spd = speed * ngau(0.45, 1.25);
      sp.p.set(x, y, z);
      sp.v.set(rr * Math.cos(a) * spd, u * spd + 0.55, rr * Math.sin(a) * spd);
      sp.tuoi = 0;
      sp.het = ngau(durMin, durMax);
      sp.to = scale * ngau(0.7, 1.25);
      sp.col.copy(i % 3 === 0 ? _gold : i % 2 === 0 ? colA : colB);
    }
  }

  function hitColor(ra) {
    if (hpCur <= 0.35) return ra.copy(_red);
    if (hpCur <= 0.5) return ra.copy(_amber);
    return ra.copy(_cyan);
  }

  function update(dt, dich, camera) {
    const dts = Math.min(Math.max(dt || 0, 0), 0.1);
    time += dts;
    if (camera && camera.quaternion) camQ.copy(camera.quaternion);

    const shattering = shatterT < SHATTER_DUR;
    const thay = Boolean(dich && dich.thay && !shattering);

    if (dich && dich.thay) {
      const tx = Number.isFinite(dich.x) ? dich.x : curX;
      const ty = Number.isFinite(dich.y) ? dich.y : curY;
      const tz = Number.isFinite(dich.z) ? dich.z : curZ;
      const tw = Math.max(0.45, (Number.isFinite(dich.rong) ? dich.rong : 0.72) * 1.18);
      const th = Math.max(0.80, (Number.isFinite(dich.cao) ? dich.cao : 1.40) * 1.12);
      const k = hasPos ? 1 - Math.exp(-dts * 20) : 1;
      curX += (tx - curX) * k;
      curY += (ty - curY) * k;
      curZ += (tz - curZ) * k;
      curW += (tw - curW) * k;
      curH += (th - curH) * k;
      hasPos = true;
      if (Number.isFinite(dich.hp)) {
        hpCur = clamp(dich.hp, 0, 1);
      }
    }

    vis = clamp(vis + (thay ? dts / FADE_IN_DUR : -dts / FADE_OUT_DUR), 0, 1);
    if (vis <= 0 && !thay) hasPos = false;

    flash = Math.max(0, flash - dts / FLASH_DUR);
    shieldMesh.visible = vis > 0.003;
    if (shieldMesh.visible) {
      shieldMesh.position.set(curX, curY, curZ);
      shieldMesh.quaternion.copy(camQ);
      shieldMesh.scale.set(curW, curH, 1);
      shieldMat.uniforms.uHp.value = hpCur;
      shieldMat.uniforms.uVis.value = vis;
      shieldMat.uniforms.uFlash.value = flash;
      shieldMat.uniforms.uTime.value = time;
    }

    // Cap nhat 4 gon song nang luong
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const rp = ripples[i];
      if (rp.w > 0.5) {
        rp.z += dts;
        if (rp.z >= 0.24) rp.w = 0;
      }
    }

    // Vo khien: bung no trong 0.70s roi tat han
    if (shatterT < SHATTER_DUR) {
      shatterT += dts;
      const u = shatterT / SHATTER_DUR;
      if (u >= 1) {
        shatterMesh.visible = false;
      } else {
        const sc = 1 + 0.58 * (1 - (1 - u) ** 2.4);
        shatterMesh.visible = true;
        shatterMesh.quaternion.copy(camQ);
        shatterMesh.rotateZ(u * 0.22);
        shatterMesh.scale.set(shatterW * sc, shatterH * sc, 1);
        shatterMat.opacity = clamp((1 - u) ** 1.35 * 1.15, 0, 1);
      }
    } else {
      shatterMesh.visible = false;
    }

    // Chop lua dau nong doi thu trong 0.08s
    if (muzzleT < MUZZLE_DUR) {
      muzzleT += dts;
      const u = muzzleT / MUZZLE_DUR;
      if (u >= 1) {
        muzzleMesh.visible = false;
      } else {
        const sc = muzzleSize * (0.72 + 0.45 * (1 - u * u));
        muzzleMesh.visible = true;
        muzzleMesh.quaternion.copy(camQ);
        muzzleMesh.rotateZ(muzzleRot);
        muzzleMesh.scale.set(sc, sc, 1);
        muzzleMat.opacity = clamp(1 - u * u, 0, 1);
      }
    } else {
      muzzleMesh.visible = false;
    }

    // Vong xung kich (InstancedMesh)
    let nRing = 0;
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (r.tuoi >= r.het) continue;
      r.tuoi += dts;
      if (r.tuoi < 0 || r.tuoi >= r.het) continue;
      const u = r.tuoi / r.het;
      const sz = r.to * (0.18 + 0.82 * (1 - (1 - u) ** 2.6)) * (1 - u * 0.08);
      ringMesh.setMatrixAt(nRing, _m.compose(r.p, camQ, _s.set(sz, sz, 1)));
      _c.copy(r.col).multiplyScalar(Math.max(0, 1 - u * 1.05));
      ringMesh.setColorAt(nRing++, _c);
    }
    ringMesh.count = nRing;
    ringMesh.visible = nRing > 0;
    if (nRing > 0) {
      ringMesh.instanceMatrix.needsUpdate = true;
      ringMesh.instanceColor.needsUpdate = true;
    }

    // Tia lua plasma (InstancedMesh)
    const drag = Math.exp(-3.4 * dts);
    let nSpark = 0;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = sparks[i];
      if (sp.tuoi >= sp.het) continue;
      sp.tuoi += dts;
      if (sp.tuoi >= sp.het) continue;
      sp.v.multiplyScalar(drag);
      sp.v.y -= 5.2 * dts;
      sp.p.addScaledVector(sp.v, dts);
      const u = sp.tuoi / sp.het;
      const k = 1 - u;
      const spd = sp.v.length();
      _q.setFromUnitVectors(_z, _d.copy(sp.v).multiplyScalar(1 / (spd || 1)));
      sparkMesh.setMatrixAt(nSpark, _m.compose(sp.p, _q, _s.set(sp.to * k, sp.to * k, sp.to * (0.35 + spd * 0.18) * k)));
      sparkMesh.setColorAt(nSpark++, sp.col);
    }
    sparkMesh.count = nSpark;
    sparkMesh.visible = nSpark > 0;
    if (nSpark > 0) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      sparkMesh.instanceColor.needsUpdate = true;
    }

    // Manh luc giac vo khien (InstancedMesh)
    let nShard = 0;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const sh = shards[i];
      if (sh.tuoi >= sh.het) continue;
      sh.tuoi += dts;
      if (sh.tuoi >= sh.het) continue;
      sh.v.y -= 4.2 * dts;
      sh.p.addScaledVector(sh.v, dts);
      sh.r.addScaledVector(sh.w, dts);
      const u = sh.tuoi / sh.het;
      const sc = sh.to * (1 - u * u);
      _q.setFromEuler(_e.set(sh.r.x, sh.r.y, sh.r.z));
      shardMesh.setMatrixAt(nShard, _m.compose(sh.p, _q, _s.setScalar(sc)));
      _c.copy(sh.col).multiplyScalar(clamp((1 - u) * 1.4, 0, 1));
      shardMesh.setColorAt(nShard++, _c);
    }
    shardMesh.count = nShard;
    shardMesh.visible = nShard > 0;
    if (nShard > 0) {
      shardMesh.instanceMatrix.needsUpdate = true;
      shardMesh.instanceColor.needsUpdate = true;
    }
  }

  function trung(x, y, z) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    // Khong cong don vuot nguong trang khi goi 12 lan/giay
    flash = Math.min(1, Math.max(flash * 0.55, 0.85));

    // Doi toa do diem trung sang UV cuc bo cua mat khien
    let u = 0.5;
    let v = 0.5;
    if (shieldMesh.visible) {
      _invQ.copy(camQ).invert();
      _v.set(x - curX, y - curY, z - curZ).applyQuaternion(_invQ);
      u = clamp(0.5 + _v.x / Math.max(0.2, curW), 0.1, 0.9);
      v = clamp(0.5 + _v.y / Math.max(0.2, curH), 0.1, 0.9);
    }
    const rp = ripples[iRipple = (iRipple + 1) % MAX_RIPPLES];
    rp.set(u, v, 0, 1);

    const dist = Math.hypot(x, y, z);
    const scale = clamp(dist / 4.2, 0.48, 1.35);
    const col = hitColor(_c);
    spawnRing(x, y, z, 0.62 * scale, 0.18, col);
    spawnSparks(x, y, z, 8, 4.4 * scale, 0.16, 0.24, scale, col, _white);
  }

  function ban(x, y, z) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    muzzleMesh.position.set(x, y, z);
    muzzleT = 0;
    const dist = Math.hypot(x, y, z);
    muzzleSize = clamp(dist * 0.26, 0.36, 1.25);
    muzzleRot = Math.random() * Math.PI * 2;
    muzzleMesh.visible = true;
  }

  function haGuc(x, y, z) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    shatterT = 0;
    shatterW = Math.max(0.75, curW * 1.08);
    shatterH = Math.max(1.25, curH * 1.06);
    shatterMesh.position.set(x, y, z);
    shatterMesh.visible = true;
    vis = 0;
    flash = 0;
    shieldMesh.visible = false;

    const dist = Math.hypot(x, y, z);
    const scale = clamp(dist / 4.0, 0.65, 1.45);
    spawnRing(x, y, z, 1.75 * scale, 0.38, _red);
    spawnRing(x, y, z, 2.35 * scale, 0.56, _gold, 0.08);
    spawnSparks(x, y, z, 28, 5.2 * scale, 0.32, 0.65, 1.2 * scale, _red, _amber);

    for (let i = 0; i < MAX_SHARDS; i++) {
      const sh = shards[i];
      const ang = (i / MAX_SHARDS) * Math.PI * 2 + ngau(-0.2, 0.2);
      const radW = ngau(0.12, 0.45) * shatterW;
      const radH = ngau(0.12, 0.45) * shatterH;
      const spd = ngau(2.2, 4.6) * scale;
      sh.p.set(x + Math.cos(ang) * radW, y + Math.sin(ang) * radH, z + ngau(-0.1, 0.1));
      sh.v.set(Math.cos(ang) * spd, Math.sin(ang) * spd + ngau(0.5, 1.8), ngau(-1.2, 1.2));
      sh.r.set(ngau(0, 6.28), ngau(0, 6.28), ngau(0, 6.28));
      sh.w.set(ngau(-10, 10), ngau(-10, 10), ngau(-8, 8));
      sh.tuoi = 0;
      sh.het = ngau(0.45, SHATTER_DUR);
      sh.to = ngau(0.75, 1.35) * scale;
      sh.col.copy(i % 3 === 0 ? _gold : i % 2 === 0 ? _red : _amber);
    }
  }

  function reset() {
    vis = 0;
    flash = 0;
    hpCur = 1;
    hasPos = false;
    shatterT = 9;
    muzzleT = 9;
    shieldMesh.visible = false;
    shatterMesh.visible = false;
    muzzleMesh.visible = false;
    for (let i = 0; i < MAX_RIPPLES; i++) ripples[i].set(0.5, 0.5, 9, 0);
    for (let i = 0; i < MAX_RINGS; i++) rings[i].tuoi = 9;
    for (let i = 0; i < MAX_SPARKS; i++) sparks[i].tuoi = 9;
    for (let i = 0; i < MAX_SHARDS; i++) shards[i].tuoi = 9;
    ringMesh.count = 0;
    ringMesh.visible = false;
    sparkMesh.count = 0;
    sparkMesh.visible = false;
    shardMesh.count = 0;
    shardMesh.visible = false;
  }

  return { update, trung, ban, haGuc, reset };
}
