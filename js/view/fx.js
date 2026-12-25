import * as THREE from 'three';
import { beveledBox, bakePart, mergeGeometries } from './geom.js';
import { diemRong, laTrum } from '../core/game.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _z = new THREE.Vector3(0, 0, 1), _goc = new THREE.Vector3(), _d4 = new THREE.Quaternion();
const MAU = { scout: '#ff4fd0', gunner: '#ff8a2e', tank: '#ffbe3a', boss: '#ff4038', dragon: '#ff7a1e', daibang: '#4aa8ff', sutu: '#ffb52e', droxme: '#ff4038', bocapchua: '#ff8a24' };
const ngau = (a, b) => a + Math.random() * (b - a);

/** Hieu ung: tia plasma, dan dich, tia lua kim loai, manh giap roi, vong xung kich, diem noi. Tat ca cap san, khong tao moi khi choi. */
export function createFXManager(scene, kit) {
  const T = kit.textures, cong = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const hang = (geo, mat, max) => { const x = new THREE.InstancedMesh(geo, mat, max); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.setColorAt(0, _c.set(0xffffff)); x.count = 0; x.visible = false; scene.add(x); return x; };
  const chot = (x, n) => { x.count = n; x.visible = n > 0; if (n) { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; } };

  // ---- Vet dan 2 lop: vo cam mo + loi trang vang ----
  const ong = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); ong.rotateX(Math.PI * 0.5);
  const tiaPlasma = Array.from({ length: 8 }, () => {
    const g = new THREE.Group();
    const lop = [[0xff6a10, 0.85, 0.021, false], [0xfff8dc, 1, 0.01, true]].map(([color, mo, r, c]) => {
      const m = new THREE.Mesh(ong, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: mo, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: c ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.material.forceSinglePass = true;
      m.userData = { mo, r };
      m.frustumCulled = false;
      g.add(m);
      return m;
    });
    g.visible = false;
    scene.add(g);
    return { g, lop, a: new THREE.Vector3(), b: new THREE.Vector3(), tuoi: 9, het: 0.07, to: 1 };
  });
  let iTia = 0;
  /**
   * Vien dan ve thanh vet manh lao toi dich, bat dau tu ngoai 2,2 m va ep sat duong ngam.
   * Dung keo vet lien tu dau nong: nong nam lech ben duoi tam, vet se thanh mot vach cheo to, nhin gia.
   */
  function spawnTracer(tu, x, y, z, trung, tim = false) {
    _b.set(x, y, z);
    let xa = _b.length();
    if (xa < 0.8) return;
    if (xa > 10) _b.multiplyScalar(10 / xa), xa = 10; // phat truot bay 60 m: ve toi 10 m la da nam ngay tam
    _d.copy(_b).multiplyScalar(1 / xa);
    const nong = tu.dot(_d), gan = Math.min(2.2, xa * 0.4), con = 1 - Math.min(1, Math.max(0, (gan - nong) / Math.max(0.1, xa - nong)));
    const t = tiaPlasma[iTia = (iTia + 1) % tiaPlasma.length];
    t.a.copy(tu).addScaledVector(_d, -nong).multiplyScalar(con * 0.5).addScaledVector(_d, gan);
    t.b.copy(_b);
    t.g.visible = true;
    t.tuoi = 0;
    t.het = trung ? 0.075 : 0.065;
    t.to = tim ? 2 : 1;
    t.lop[0].material.color.setHex(tim ? 0x8a3dff : 0xff6a10);
    datTia(t, 0);
  }
  function datTia(t, u) {
    const dau = Math.min(1, 0.4 + u * 1.2), duoi = Math.min(0.9, u * 0.7);
    t.g.position.lerpVectors(t.a, t.b, (dau + duoi) / 2);
    t.g.lookAt(t.b);
    const dai = t.a.distanceTo(t.b) * (dau - duoi), mo = 1 - u * u;
    for (const m of t.lop) { const r = m.userData.r * t.to; m.scale.set(r, r, dai); m.material.opacity = m.userData.mo * mo; }
  }

  // ---- Dan dich: loi nong co duoi, quang do quay ve nguoi choi ----
  const loiGeo = (() => {
    const cau = bakePart(new THREE.SphereGeometry(0.55, 12, 9)), duoi = new THREE.ConeGeometry(0.46, 2.6, 10, 1, true); duoi.rotateX(-Math.PI * 0.5); duoi.translate(0, 0, -1.25);
    const g = mergeGeometries([cau, bakePart(duoi)]), p = g.attributes.position, m = new Float32Array(p.count * 3), nong = new THREE.Color('#fff0dc'), nguoi = new THREE.Color('#ff2a1c');
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); _c.copy(nguoi).lerp(nong, z > -0.1 ? 0.85 : Math.max(0, 0.45 + z * 0.4)); _c.toArray(m, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(m, 3)); return g;
  })();
  const danLoi = hang(loiGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), 32);
  const danQuang = hang(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...cong, map: T.glowRed }), 32);
  const danNen = hang(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.glowRed, color: 0xc81414, transparent: true, opacity: 0.5, depthWrite: false }), 32);
  // Cau lua cua rong: hai lop lua ve san, xoay nguoc chieu nhau
  const danLua = hang(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: anhLua(), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), 24);
  function anhLua() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter';
    const dom = (x, y, r, m) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, m); d.addColorStop(1, 'rgba(0,18,130,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); };
    dom(64, 64, 52, 'rgba(0,96,255,.5)');
    for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { // luoi lua xoay, ghep bang cham mem nho dan ra ngoai
      const u = k / 8, a = i / 6 * 6.283 + u * 1.15 + (i * 37 % 7) * 0.06, r = 14 + u * (31 + (i * 53 % 11)); dom(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 15 - u * 10, `rgba(${Math.round(96 - u * 86)},${Math.round(200 - u * 90)},255,${(0.42 - u * 0.12).toFixed(2)})`);
    }
    dom(64, 64, 30, 'rgba(120,214,255,.85)'); dom(64, 64, 17, 'rgba(240,252,255,1)');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  let tDan = 0;
  function syncBolts(bolts, dt, camera) {
    tDan += dt; let n = 0, nLua = 0;
    for (const b of bolts ?? []) {
      if (!b || b.dead || n >= 32) continue;
      _c.set(0xffffff);
      if (b.kind === 'fire') {
        const gan = Math.hypot(b.x, b.y, b.z), to = b.radius * 4.4 * Math.min(1, gan / 3.2) * (1 + Math.sin(tDan * 23 + b.id) * 0.08);
        for (const h of [1, -1]) { if (nLua >= 24) break; _q.copy(camera.quaternion).multiply(_d4.setFromAxisAngle(_z, h * tDan * 5 + b.id)); danLua.setMatrixAt(nLua, _m.compose(_a.set(b.x, b.y, b.z), _q, _s.set(to * (h > 0 ? 1 : 0.8), to * (h > 0 ? 1 : 0.8), 1))); danLua.setColorAt(nLua++, _c); }
        continue;
      }
      const xa = Math.hypot(b.x, b.y, b.z), r = (b.radius > 0.04 ? b.radius : 0.2) * Math.min(1, xa / 2.5); // sat mat thi thu nho de khong phu kin man hinh
      _a.set(b.x, b.y, b.z); _d.set(b.vx || 0, b.vy || 0, b.vz || 0); if (_d.lengthSq() > 1e-4) _q.setFromUnitVectors(_z, _d.normalize()); else _q.identity();
      danLoi.setMatrixAt(n, _m.compose(_a, _q, _s.set(r, r, r * 1.15))); danLoi.setColorAt(n, _c);
      const to = r * (4.2 + Math.sin(tDan * 30 + n) * 0.4); _m.compose(_a, camera.quaternion, _s.set(to, to, 1)); danQuang.setMatrixAt(n, _m); danQuang.setColorAt(n, _c); danNen.setMatrixAt(n, _m); danNen.setColorAt(n, _c); n++;
    }
    chot(danNen, n); chot(danLoi, n); chot(danQuang, n); chot(danLua, nLua);
  }

  // ---- Tia lua hinh kim, dai theo van toc ----
  const N_LUA = 160, luaMesh = hang(new THREE.BoxGeometry(0.024, 0.024, 0.24), new THREE.MeshBasicMaterial({ toneMapped: false }), N_LUA);
  const lua = Array.from({ length: N_LUA }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), tuoi: 9, het: 0, to: 1, mau: new THREE.Color() })); let iLua = 0;
  // Bay sat mat (duoi 2,4 m) thi thu nho dan, khong thanh mang lon che man hinh
  const satMat = (p) => Math.min(1, Math.max(0, (Math.hypot(p.x, p.y, p.z) - 0.9) / 1.5));
  function banLua(x, y, z, n, toc, mau, to = 1) {
    for (let i = 0; i < n; i++) { const s = lua[iLua = (iLua + 1) % N_LUA], u = ngau(-1, 1), a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), k = toc * ngau(0.4, 1.25);
      s.p.set(x, y, z); s.v.set(r * Math.cos(a) * k, u * k + 0.8, r * Math.sin(a) * k); s.tuoi = 0; s.het = ngau(0.22, 0.52); s.to = to * ngau(0.7, 1.3); s.mau.set(i % 3 ? '#ffb45a' : i % 2 ? '#fff1d4' : mau); }
  }

  // ---- Manh giap kim loai vang ra, roi theo trong luc ----
  const N_MANH = 60, manhMesh = hang(beveledBox(0.17, 0.05, 0.12, 0.012, 1), new THREE.MeshStandardMaterial({ color: 0x9aa7b5, metalness: 0.85, roughness: 0.34, envMapIntensity: 1.2 }), N_MANH);
  const manh = Array.from({ length: N_MANH }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), tuoi: 9, het: 0, to: 1, toi: 1 })); let iManh = 0;
  function vangManh(x, y, z, n, toc, to) {
    for (let i = 0; i < n; i++) { const s = manh[iManh = (iManh + 1) % N_MANH], u = ngau(-1, 1), a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), k = toc * ngau(0.4, 1.1);
      s.p.set(x, y, z); s.v.set(r * Math.cos(a) * k, u * k + 1.6, r * Math.sin(a) * k); s.r.set(ngau(0, 6), ngau(0, 6), 0); s.w.set(ngau(-12, 12), ngau(-12, 12), ngau(-8, 8)); s.tuoi = 0; s.het = ngau(0.6, 1.0); s.to = to * ngau(0.6, 1.35); s.toi = i % 3 ? 1 : 0.35; }
  }

  // ---- Chop no va vong xung kich ----
  const chop = Array.from({ length: 12 }, () => {
    const nen = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowWhite, transparent: true, depthWrite: false })), sao = new THREE.Sprite(new THREE.SpriteMaterial({ ...cong, map: T.sparkBurst }));
    nen.visible = sao.visible = false; scene.add(nen, sao); return { nen, sao, tuoi: 9, het: 0.2, to: 1 }; }); let iChop = 0;
  function chopNo(x, y, z, to, het, mau) { const f = chop[iChop = (iChop + 1) % chop.length]; f.nen.position.set(x, y, z); f.sao.position.set(x, y, z); f.nen.material.color.set(mau); f.sao.material.rotation = Math.random() * 6; f.tuoi = 0; f.het = het; f.to = to; f.nen.visible = f.sao.visible = true; }
  const tam = new THREE.PlaneGeometry(1, 1), vong = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(tam, new THREE.MeshBasicMaterial({ map: T.vongTrang, transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; scene.add(m); return { m, tuoi: 9, het: 0.4, to: 1, tre: 0 }; }); let iVong = 0;
  function vongXung(x, y, z, to, het, mau, tre = 0) { const v = vong[iVong = (iVong + 1) % vong.length]; v.m.position.set(x, y, z); v.m.lookAt(_goc); v.m.material.color.set(mau); v.tuoi = -tre; v.het = het; v.to = to; v.m.visible = false; }

  // ---- Diem noi len ----
  const diem = Array.from({ length: 8 }, () => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); sp.renderOrder = 30; sp.visible = false; scene.add(sp); return { sp, tex, x: c.getContext('2d'), tuoi: 9, y: 0, to: 1 }; }); let iDiem = 0;
  function spawnScore(x, y, z, points, combo) {
    if (points) vietChu(x, y, z, combo > 1 ? `+${points}  x${combo}` : `+${points}`, combo > 2 ? '#ffc05c' : '#fff3d8', 0.105);
  }
  function veChu(ctx, tex, chu, mau) {
    ctx.clearRect(0, 0, 256, 96);
    const phong = (n) => `800 ${n}px system-ui, "Segoe UI", Roboto, sans-serif`;
    ctx.font = phong(44);
    const be = ctx.measureText(chu).width;
    if (be > 226) ctx.font = phong(Math.floor(44 * 226 / be));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,130,40,.95)';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(24,10,2,.88)';
    ctx.strokeText(chu, 128, 50);
    ctx.shadowBlur = 0;
    ctx.fillStyle = mau;
    ctx.fillText(chu, 128, 50);
    tex.needsUpdate = true;
  }
  function vietChu(x, y, z, chu, mau, co) {
    const p = diem[iDiem = (iDiem + 1) % diem.length];
    veChu(p.x, p.tex, chu, mau);
    const xa = Math.max(3, Math.hypot(x, y, z));
    p.y = y + xa * 0.13;
    p.to = xa * co;
    p.sp.position.set(x, p.y, z);
    p.tuoi = 0;
    p.sp.visible = true;
  }

  // ---- Mot dong chu "CHI MANG" duy nhat: trung tiep trong 0,6 giay thi nay lai, khong chong dong ----
  const critPop = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    sp.renderOrder = 31;
    sp.visible = false;
    scene.add(sp);
    return { sp, tex, x: c.getContext('2d'), tuoi: 9, nay: 0, baseY: 0, to: 1, lastDmg: -1 };
  })();

  function spawnCrit(x, y, z, dmg) {
    // Visual impact emphasis for critical hits
    banLua(x, y, z, 14, 7.6, '#ff4824', 1.45);
    chopNo(x, y, z, 1.80, 0.20, '#ff4a28');
    vongXung(x, y, z, 2.30, 0.25, '#ff6838');

    const xa = Math.max(3, Math.hypot(x, y, z));
    const mau = dmg > 2 ? '#ff6a4a' : '#ffc05c';
    if (critPop.sp.visible && critPop.tuoi < 0.6) {
      critPop.tuoi = 0;
      critPop.nay = 1.0;
      critPop.sp.position.x += (x - critPop.sp.position.x) * 0.35;
      critPop.sp.position.z += (z - critPop.sp.position.z) * 0.35;
      critPop.baseY += (y + xa * 0.10 - critPop.baseY) * 0.35;
      if (dmg !== critPop.lastDmg) {
        veChu(critPop.x, critPop.tex, `CHÍ MẠNG x${dmg}`, mau);
        critPop.lastDmg = dmg;
      }
      return;
    }
    veChu(critPop.x, critPop.tex, `CHÍ MẠNG x${dmg}`, mau);
    critPop.lastDmg = dmg;
    critPop.baseY = y + xa * 0.10;
    critPop.to = xa * 0.082;
    critPop.sp.position.set(x, critPop.baseY, z);
    critPop.tuoi = 0;
    critPop.nay = 1.0;
    critPop.sp.visible = true;
  }

  // ---- Nhan chi diem yeu tren minh rong ----
  const NHAN = [['ĐIỂM YẾU x3', 0, 0.15 + 0.74, 1.05, null], ['CÁNH YẾU x2', -2.5, 1.35 - 0.92, -0.1, 'L'], ['CÁNH YẾU x2', 2.5, 1.35 - 0.92, -0.1, 'R']].map(([chu, nx, ny, nz, canh]) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 56; const g = c.getContext('2d'); g.fillStyle = 'rgba(6,14,20,.62)'; g.fillRect(8, 6, 304, 44); g.fillStyle = '#ff5a48'; g.fillRect(8, 6, 4, 44); g.fillRect(308, 6, 4, 44);
    g.font = '800 34px system-ui, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9dc'; g.fillText(chu, 160, 29);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    sp.renderOrder = 29; sp.scale.set(1.62, 0.284, 1); sp.visible = false; scene.add(sp); return { sp, nx, ny, nz, canh, tuoi: 0 };
  });
  let tuoiRong = 0;
  function nhanRong(d, dt) {
    tuoiRong = d ? tuoiRong + dt : 0; const hien = Boolean(d) && tuoiRong > 1.8;
    for (const n of NHAN) { n.sp.visible = hien && (tuoiRong < 10 || (!n.canh && d.stagger > 0)) && !(n.canh && d.wings && d.wings[n.canh] <= 0); /* chi nhac luc dau va luc choang, do roi mat */ if (n.sp.visible) diemRong(d, n.nx, n.ny, n.nz, n.sp.position); }
  }

  const hen = Array.from({ length: 3 }, () => ({ con: 0, x: 0, y: 0, z: 0 }));
  function spawnHitSparks(x, y, z, k = 1) { // k: thu nho khi trung muc tieu o gan
    banLua(x, y, z, Math.round(15 * k), 6.2 * k, '#ff8e2b', 1.15 * k);
    chopNo(x, y, z, 1.15 * k, 0.14, '#ff8420');
    vongXung(x, y, z, 1.35 * k, 0.18, '#ffd894');
  }
  function spawnDroneExplosion(x, y, z, loai) {
    const trum = loai === 'boss' || loai === 'dragon' || laTrum(loai), k = trum ? 2.3 : loai === 'tank' ? 1.45 : loai === 'gunner' ? 1.1 : 0.9, mau = MAU[loai] ?? MAU.scout;
    chopNo(x, y, z, 2.6 * k, trum ? 0.36 : 0.26, mau); vongXung(x, y, z, 4.2 * k, 0.42, mau); if (k > 1.2) vongXung(x, y, z, 5.4 * k, 0.55, '#fff0d8', 0.08);
    banLua(x, y, z, trum ? 48 : Math.round(20 * k), 6.4 * Math.sqrt(k), mau, 1.35); vangManh(x, y, z, trum ? 20 : Math.round(8 * k), 4.6 * Math.sqrt(k), k);
    if (trum) for (const [i, h] of hen.entries()) { h.con = 0.16 + i * 0.17; h.x = x + ngau(-0.9, 0.9); h.y = y + ngau(-0.6, 0.6); h.z = z + ngau(-0.5, 0.5); }
  }
  const MAU_QUAI = { doi: '#b478ff', ong: '#ffd23c', rongcon: '#4fe8c4', bocanh: '#ff9a3c' };
  const MAU_VET = { doi: '#c896ff', ong: '#ffe478', rongcon: '#6efce0', bocanh: '#ffb468' };

  // ---- Cong xe khong gian (Portal Wave): 4 cong cap san, material rieng biet ----
  function anhCong(laLoi) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.globalCompositeOperation = 'lighter';
    if (laLoi) {
      const r = g.createRadialGradient(64, 64, 4, 64, 64, 58);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.28, 'rgba(220,248,255,0.85)');
      r.addColorStop(0.62, 'rgba(130,210,255,0.34)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(64, 64, 18, 46, 0, 0, 6.2832); g.stroke();
    } else {
      const r = g.createRadialGradient(64, 64, 24, 64, 64, 62);
      r.addColorStop(0, 'rgba(255,255,255,0)');
      r.addColorStop(0.45, 'rgba(255,255,255,0.9)');
      r.addColorStop(0.75, 'rgba(200,235,255,0.5)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 6; i++) {
        g.save(); g.translate(64, 64); g.rotate(i * 1.0472);
        g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = 4.5;
        g.beginPath(); g.arc(0, 0, 44, -0.4, 0.55); g.stroke();
        g.restore();
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const congGeo = new THREE.PlaneGeometry(1, 1);
  const congTexVong = anhCong(false), congTexLoi = anhCong(true);
  const congKhongGian = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const mv = new THREE.MeshBasicMaterial({ map: congTexVong, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const ml = new THREE.MeshBasicMaterial({ map: congTexLoi, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    mv.forceSinglePass = ml.forceSinglePass = true;
    const vongMesh = new THREE.Mesh(congGeo, mv), loiMesh = new THREE.Mesh(congGeo, ml);
    vongMesh.renderOrder = -2; loiMesh.renderOrder = -2;
    g.add(vongMesh, loiMesh);
    g.visible = false; scene.add(g);
    return { g, vongMesh, loiMesh, tuoi: 9, het: 1.35, co: 2.35, mau: new THREE.Color('#4ef0ff') };
  });
  let iCong = 0;
  function spawnPortal(x, y, z, loai) {
    const p = congKhongGian[iCong = (iCong + 1) % congKhongGian.length];
    const mau = MAU_QUAI[loai] ?? '#4ef0ff';
    p.g.position.set(x, y, z);
    p.g.lookAt(_goc);
    p.vongMesh.material.color.set(mau);
    p.loiMesh.material.color.set('#e8fbff');
    p.mau.set(mau);
    p.tuoi = 0;
    p.het = 1.75;
    p.co = 3.15;
    p.g.visible = true;
    banLua(x, y, z, 14, 4.8, mau, 1.15);
    vongXung(x, y, z, 3.2, 0.42, mau);
  }

  // ---- Vet gio / vet nang luong manh o dau canh (InstancedMesh pool rieng) ----
  const N_VET = 140;
  const vetMat = new THREE.MeshBasicMaterial({ map: T.glowWhite, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  vetMat.forceSinglePass = true;
  const vetMesh = hang(new THREE.PlaneGeometry(1, 1), vetMat, N_VET);
  const vet = Array.from({ length: N_VET }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), tuoi: 9, het: 0.24, rong: 0.08, dai: 0.5, mau: new THREE.Color() }));
  let iVet = 0;
  function spawnWingTrail(x, y, z, vx, vy, vz, loai, manh = 1) {
    const s = vet[iVet = (iVet + 1) % N_VET];
    const toc = Math.hypot(vx, vy, vz);
    s.p.set(x, y, z);
    if (toc > 0.1) s.v.set(-vx / toc, -vy / toc, -vz / toc);
    else s.v.set(0, 0, -1);
    s.tuoi = 0;
    s.het = 0.20 + Math.random() * 0.08;
    s.rong = (0.075 + Math.min(0.06, toc * 0.008)) * manh;
    s.dai = Math.max(0.32, Math.min(1.15, toc * 0.14)) * manh;
    s.mau.set(MAU_VET[loai] ?? '#a8f0ff');
  }

  function spawnChayRoi(x, y, z, loai) {
    const mau = MAU_QUAI[loai] ?? '#ff9a3c';
    banLua(x, y, z, 4, 2.8, mau, 0.85);
    chopNo(x, y, z, 0.55, 0.10, '#ff8e2b');
  }
  function spawnQuaiPhun(x, y, z, giaiDoan) {
    if (giaiDoan === 'bao') {
      chopNo(x, y, z, 0.95, 0.35, '#ff8a2e');
      vongXung(x, y, z, 1.35, 0.42, '#ffd278');
      banLua(x, y, z, 5, 2.4, '#ff7a1e', 0.8);
    } else {
      chopNo(x, y, z, 0.85, 0.14, '#ff6a10');
      banLua(x, y, z, 7, 3.6, '#ff9a3c', 0.95);
    }
  }

  function spawnQuaiNo(x, y, z, loai) { const mau = MAU_QUAI[loai], k = (loai === 'bocanh' ? 1.55 : 1.15) * Math.min(1, 0.42 + Math.hypot(x, y, z) / 12); chopNo(x, y, z, 1.25 * k, 0.20, mau); vongXung(x, y, z, 1.95 * k, 0.32, mau); banLua(x, y, z, 14, 5.0 * k, mau, 1.0 * k); vangManh(x, y, z, loai === 'bocanh' ? 6 : 3, 3.8 * k, 0.85); }
  /** Dai bac no: vong lua lan rong dung bang tam sat thuong */
  function spawnNo(x, y, z, tam = 2) { chopNo(x, y, z, tam * 1.9, 0.3, '#ff9a3a'); vongXung(x, y, z, tam * 2, 0.4, '#ffd9a0'); banLua(x, y, z, 26, 8, '#ff9a3a', 1.4); vangManh(x, y, z, 10, 5, 1.2); }
  /** Tia set trung: chop xanh o con trung va o tung con bi giat lan */
  function spawnSet(x, y, z, lan) { for (const [a, b, c] of [[x, y, z], ...(lan ?? [])]) { const k = Math.min(1, Math.hypot(a, b, c) / 8); chopNo(a, b, c, 0.8 * k + 0.12, 0.13, '#8dff4a'); banLua(a, b, c, 3, 3.4 * k, '#b6ff5c', 0.8 * k); } }
  function spawnBoltPop(x, y, z) { chopNo(x, y, z, 0.95, 0.16, '#ff4038'); vongXung(x, y, z, 1.6, 0.26, '#ff6a5c'); banLua(x, y, z, 9, 4, '#ff4038'); }
  function spawnEnemyMuzzle(x, y, z, k = 1) { chopNo(x, y, z, k, 0.15, '#ff4038'); banLua(x, y, z, 4, 2.6 * k, '#ff4038', k); }

  function update(dt) {
    for (const h of hen) if (h.con > 0 && (h.con -= dt) <= 0) { chopNo(h.x, h.y, h.z, 4.2, 0.3, MAU.boss); vongXung(h.x, h.y, h.z, 7, 0.5, '#ffb070'); banLua(h.x, h.y, h.z, 20, 7, MAU.boss, 1.5); vangManh(h.x, h.y, h.z, 8, 6, 2); }
    for (const t of tiaPlasma) { if (!t.g.visible) continue; t.tuoi += dt; const u = t.tuoi / t.het; if (u >= 1) { t.g.visible = false; continue; } datTia(t, u); }
    const can = Math.exp(-3.2 * dt); let n = 0;
    for (const s of lua) { if ((s.tuoi += dt) >= s.het) continue; s.v.multiplyScalar(can); s.v.y -= 6 * dt; s.p.addScaledVector(s.v, dt); const k = (1 - s.tuoi / s.het) * satMat(s.p), toc = s.v.length(); if (k <= 0) continue; _q.setFromUnitVectors(_z, _d.copy(s.v).multiplyScalar(1 / (toc || 1))); luaMesh.setMatrixAt(n, _m.compose(s.p, _q, _s.set((s.to * k + 0.1) * satMat(s.p), (s.to * k + 0.1) * satMat(s.p), s.to * (0.35 + toc * 0.26) * (0.3 + 0.7 * k)))); luaMesh.setColorAt(n++, s.mau); }
    chot(luaMesh, n); n = 0;
    for (const s of manh) { if ((s.tuoi += dt) >= s.het) continue; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); const k = Math.min(1, (1 - s.tuoi / s.het) * 3) * s.to * satMat(s.p); if (k <= 0) continue; manhMesh.setMatrixAt(n, _m.compose(s.p, _q.setFromEuler(_e.set(s.r.x, s.r.y, s.r.z)), _s.setScalar(k))); manhMesh.setColorAt(n++, _c.setScalar(s.toi)); }
    chot(manhMesh, n); n = 0;
    for (const s of vet) {
      if ((s.tuoi += dt) >= s.het) continue;
      const u = s.tuoi / s.het, k = (1 - u) * (1 - u) * satMat(s.p);
      if (k <= 0.02) continue;
      s.p.addScaledVector(s.v, dt * 0.45);
      _q.setFromUnitVectors(_z, s.v);
      vetMesh.setMatrixAt(n, _m.compose(s.p, _q, _s.set(s.rong * k, s.rong * k, s.dai * (0.45 + 0.55 * (1 - u)))));
      vetMesh.setColorAt(n++, s.mau);
    }
    chot(vetMesh, n);
    for (const p of congKhongGian) {
      if (!p.g.visible) continue;
      p.tuoi += dt;
      const u = p.tuoi / p.het;
      if (u >= 1) { p.g.visible = false; continue; }
      const mo = u < 0.14 ? (1 - (1 - u / 0.14) ** 3) : u > 0.7 ? (1 - (u - 0.7) / 0.3) ** 1.6 : 1;
      const co = p.co * (u < 0.14 ? 0.18 + 0.82 * mo : u > 0.7 ? 0.25 + 0.75 * mo : 1 + 0.06 * Math.sin(p.tuoi * 18));
      p.vongMesh.scale.set(co, co, 1);
      p.loiMesh.scale.set(co * 0.62, co * 0.85, 1);
      p.vongMesh.rotation.z += dt * 4.2;
      p.loiMesh.rotation.z -= dt * 2.1;
      p.vongMesh.material.opacity = 0.88 * mo;
      p.loiMesh.material.opacity = 0.76 * mo;
    }
    for (const f of chop) { if (!f.nen.visible) continue; const u = (f.tuoi += dt) / f.het; if (u >= 1) { f.nen.visible = f.sao.visible = false; continue; } const k = 0.45 + 0.55 * (1 - (1 - u) ** 3); f.nen.scale.setScalar(f.to * k * 0.85); f.sao.scale.setScalar(f.to * k); f.nen.material.opacity = 0.85 * (1 - u); f.sao.material.opacity = (1 - u) ** 1.4; }
    for (const v of vong) { if (v.tuoi >= v.het) continue; v.tuoi += dt; const u = v.tuoi / v.het; v.m.visible = u > 0 && u < 1; if (v.m.visible) { v.m.scale.setScalar(v.to * (0.12 + 0.88 * (1 - (1 - u) ** 2.6))); v.m.material.opacity = (1 - u) ** 1.3 * 0.9; } }
    for (const p of diem) { if (!p.sp.visible) continue; const u = (p.tuoi += dt) / 0.9; if (u >= 1) { p.sp.visible = false; continue; } const bat = u < 0.14 ? 0.7 + u * 3 : 1.12 - Math.min(0.12, (u - 0.14) * 0.6); p.sp.position.y = p.y + u * p.to * 1.1; p.sp.scale.set(p.to * 2.67 * bat, p.to * bat, 1); p.sp.material.opacity = u < 0.6 ? 1 : (1 - u) / 0.4; }
    if (critPop.sp.visible) {
      critPop.tuoi += dt;
      if (critPop.tuoi >= 0.75) {
        critPop.sp.visible = false;
      } else {
        critPop.nay = Math.max(0, critPop.nay - dt * 6.5);
        const bat = 1 + Math.sin(critPop.nay * Math.PI) * 0.28;
        const drift = Math.min(0.6, critPop.tuoi) * critPop.to * 0.55;
        critPop.sp.position.y = critPop.baseY + drift;
        critPop.sp.scale.set(critPop.to * 2.67 * bat, critPop.to * bat, 1);
        critPop.sp.material.opacity = critPop.tuoi < 0.55 ? 1 : (0.75 - critPop.tuoi) / 0.20;
      }
    }
  }

  function reset() {
    for (const h of hen) h.con = 0; for (const t of tiaPlasma) t.g.visible = false; for (const x of [...lua, ...manh, ...vet]) x.tuoi = 99;
    for (const p of congKhongGian) { p.tuoi = 99; p.g.visible = false; }
    for (const f of chop) f.nen.visible = f.sao.visible = false; for (const v of vong) { v.tuoi = 99; v.m.visible = false; } for (const p of diem) p.sp.visible = false; for (const n of NHAN) n.sp.visible = false;
    critPop.sp.visible = false;
    critPop.tuoi = 9;
    critPop.nay = 0;
    critPop.lastDmg = -1;
    tuoiRong = 0;
    for (const x of [luaMesh, manhMesh, vetMesh, danLoi, danQuang, danNen, danLua]) chot(x, 0);
  }
  return { spawnTracer, syncBolts, spawnHitSparks, spawnDroneExplosion, spawnQuaiNo, spawnNo, spawnSet, spawnBoltPop, spawnEnemyMuzzle, spawnScore, spawnCrit, spawnPortal, spawnWingTrail, spawnChayRoi, spawnQuaiPhun, nhanRong, update, reset };
}
