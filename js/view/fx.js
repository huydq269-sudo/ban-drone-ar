import * as THREE from 'three';
import { beveledBox, bakePart, mergeGeometries } from './geom.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _z = new THREE.Vector3(0, 0, 1), _goc = new THREE.Vector3();
const MAU = { scout: '#ff4fd0', gunner: '#ff8a2e', tank: '#ffbe3a', boss: '#ff4038' };
const ngau = (a, b) => a + Math.random() * (b - a);

/** Hieu ung: tia plasma, dan dich, tia lua kim loai, manh giap roi, vong xung kich, diem noi. Tat ca cap san, khong tao moi khi choi. */
export function createFXManager(scene, kit) {
  const T = kit.textures, cong = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const hang = (geo, mat, max) => { const x = new THREE.InstancedMesh(geo, mat, max); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.setColorAt(0, _c.set(0xffffff)); x.count = 0; x.visible = false; scene.add(x); return x; };
  const chot = (x, n) => { x.count = n; x.visible = n > 0; if (n) { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; } };

  // ---- Tia plasma 3 lop: lop dam de noi tren tuong trang, lop toa, loi trang ----
  const ong = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); ong.rotateX(Math.PI * 0.5);
  const tiaPlasma = Array.from({ length: 5 }, () => {
    const g = new THREE.Group(), lop = [[0xd94b0e, 0.78, 0.013, false], [0xff7e20, 0.88, 0.030, true], [0xfff9ea, 0.98, 0.009, true]].map(([color, mo, r, c]) => {
      const m = new THREE.Mesh(ong, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: mo, depthWrite: false, toneMapped: false, blending: c ? THREE.AdditiveBlending : THREE.NormalBlending })); m.userData = { mo, r }; m.frustumCulled = false; g.add(m); return m; });
    g.visible = false; scene.add(g); return { g, lop, tuoi: 9, het: 0.11, dai: 1, to: 1 };
  });
  let iTia = 0;
  function spawnTracer(tu, x, y, z, trung) {
    _b.set(x, y, z); const dai = tu.distanceTo(_b); if (dai < 0.05) return;
    const t = tiaPlasma[iTia = (iTia + 1) % tiaPlasma.length]; t.g.position.addVectors(tu, _b).multiplyScalar(0.5); t.g.lookAt(_b); t.g.visible = true; t.tuoi = 0; t.het = trung ? 0.12 : 0.09; t.dai = dai; t.to = trung ? 1.25 : 1;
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
  let tDan = 0;
  function syncBolts(bolts, dt, camera) {
    tDan += dt; let n = 0; _c.set(0xffffff);
    for (const b of bolts ?? []) {
      if (!b || b.dead || n >= 32) continue;
      const xa = Math.hypot(b.x, b.y, b.z), r = (b.radius > 0.04 ? b.radius : 0.2) * Math.min(1, xa / 2.5); // sat mat thi thu nho de khong phu kin man hinh
      _a.set(b.x, b.y, b.z); _d.set(b.vx || 0, b.vy || 0, b.vz || 0); if (_d.lengthSq() > 1e-4) _q.setFromUnitVectors(_z, _d.normalize()); else _q.identity();
      danLoi.setMatrixAt(n, _m.compose(_a, _q, _s.set(r, r, r * 1.15))); danLoi.setColorAt(n, _c);
      const to = r * (4.2 + Math.sin(tDan * 30 + n) * 0.4); _m.compose(_a, camera.quaternion, _s.set(to, to, 1)); danQuang.setMatrixAt(n, _m); danQuang.setColorAt(n, _c); danNen.setMatrixAt(n, _m); danNen.setColorAt(n, _c); n++;
    }
    chot(danNen, n); chot(danLoi, n); chot(danQuang, n);
  }

  // ---- Tia lua hinh kim, dai theo van toc ----
  const N_LUA = 160, luaMesh = hang(new THREE.BoxGeometry(0.014, 0.014, 0.15), new THREE.MeshBasicMaterial({ toneMapped: false }), N_LUA);
  const lua = Array.from({ length: N_LUA }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), tuoi: 9, het: 0, to: 1, mau: new THREE.Color() })); let iLua = 0;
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
    if (!points) return; const p = diem[iDiem = (iDiem + 1) % diem.length], c = p.x, chu = combo > 1 ? `+${points}  x${combo}` : `+${points}`;
    c.clearRect(0, 0, 256, 96); c.font = '800 44px system-ui, "Segoe UI", Roboto, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.shadowColor = 'rgba(255,130,40,.95)'; c.shadowBlur = 16; c.lineWidth = 7; c.strokeStyle = 'rgba(24,10,2,.88)'; c.strokeText(chu, 128, 50); c.shadowBlur = 0; c.fillStyle = combo > 2 ? '#ffc05c' : '#fff3d8'; c.fillText(chu, 128, 50); p.tex.needsUpdate = true;
    const xa = Math.max(3, Math.hypot(x, y, z)); p.y = y + xa * 0.13; p.to = xa * 0.105; p.sp.position.set(x, p.y, z); p.tuoi = 0; p.sp.visible = true;
  }

  const hen = Array.from({ length: 3 }, () => ({ con: 0, x: 0, y: 0, z: 0 }));
  function spawnHitSparks(x, y, z) { banLua(x, y, z, 9, 4.2, '#ff8a2e'); chopNo(x, y, z, 0.75, 0.13, '#ff7a1e'); }
  function spawnDroneExplosion(x, y, z, loai) {
    const trum = loai === 'boss', k = trum ? 2.3 : loai === 'tank' ? 1.45 : loai === 'gunner' ? 1.1 : 0.9, mau = MAU[loai] ?? MAU.scout;
    chopNo(x, y, z, 2.6 * k, trum ? 0.36 : 0.26, mau); vongXung(x, y, z, 4.2 * k, 0.42, mau); if (k > 1.2) vongXung(x, y, z, 5.4 * k, 0.55, '#fff0d8', 0.08);
    banLua(x, y, z, trum ? 48 : Math.round(20 * k), 6.4 * Math.sqrt(k), mau, 1.35); vangManh(x, y, z, trum ? 20 : Math.round(8 * k), 4.6 * Math.sqrt(k), k);
    if (trum) for (const [i, h] of hen.entries()) { h.con = 0.16 + i * 0.17; h.x = x + ngau(-0.9, 0.9); h.y = y + ngau(-0.6, 0.6); h.z = z + ngau(-0.5, 0.5); }
  }
  function spawnBoltPop(x, y, z) { chopNo(x, y, z, 0.95, 0.16, '#ff4038'); vongXung(x, y, z, 1.6, 0.26, '#ff6a5c'); banLua(x, y, z, 9, 4, '#ff4038'); }
  function spawnEnemyMuzzle(x, y, z) { chopNo(x, y, z, 1.0, 0.15, '#ff4038'); banLua(x, y, z, 4, 2.6, '#ff4038'); }

  function update(dt) {
    for (const h of hen) if (h.con > 0 && (h.con -= dt) <= 0) { chopNo(h.x, h.y, h.z, 4.2, 0.3, MAU.boss); vongXung(h.x, h.y, h.z, 7, 0.5, '#ffb070'); banLua(h.x, h.y, h.z, 20, 7, MAU.boss, 1.5); vangManh(h.x, h.y, h.z, 8, 6, 2); }
    for (const t of tiaPlasma) { if (!t.g.visible) continue; t.tuoi += dt; const k = 1 - t.tuoi / t.het; if (k <= 0) { t.g.visible = false; continue; } for (const m of t.lop) { const r = m.userData.r * t.to * (0.35 + 0.65 * k); m.scale.set(r, r, t.dai); m.material.opacity = m.userData.mo * k; } }
    const can = Math.exp(-3.2 * dt); let n = 0;
    for (const s of lua) { if ((s.tuoi += dt) >= s.het) continue; s.v.multiplyScalar(can); s.v.y -= 6 * dt; s.p.addScaledVector(s.v, dt); const k = 1 - s.tuoi / s.het, toc = s.v.length(); _q.setFromUnitVectors(_z, _d.copy(s.v).multiplyScalar(1 / (toc || 1))); luaMesh.setMatrixAt(n, _m.compose(s.p, _q, _s.set(s.to * k + 0.1, s.to * k + 0.1, s.to * (0.35 + toc * 0.26) * (0.3 + 0.7 * k)))); luaMesh.setColorAt(n++, s.mau); }
    chot(luaMesh, n); n = 0;
    for (const s of manh) { if ((s.tuoi += dt) >= s.het) continue; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); const k = Math.min(1, (1 - s.tuoi / s.het) * 3) * s.to; manhMesh.setMatrixAt(n, _m.compose(s.p, _q.setFromEuler(_e.set(s.r.x, s.r.y, s.r.z)), _s.setScalar(k))); manhMesh.setColorAt(n++, _c.setScalar(s.toi)); }
    chot(manhMesh, n);
    for (const f of chop) { if (!f.nen.visible) continue; const u = (f.tuoi += dt) / f.het; if (u >= 1) { f.nen.visible = f.sao.visible = false; continue; } const k = 0.45 + 0.55 * (1 - (1 - u) ** 3); f.nen.scale.setScalar(f.to * k * 0.85); f.sao.scale.setScalar(f.to * k); f.nen.material.opacity = 0.85 * (1 - u); f.sao.material.opacity = (1 - u) ** 1.4; }
    for (const v of vong) { if (v.tuoi >= v.het) continue; v.tuoi += dt; const u = v.tuoi / v.het; v.m.visible = u > 0 && u < 1; if (v.m.visible) { v.m.scale.setScalar(v.to * (0.12 + 0.88 * (1 - (1 - u) ** 2.6))); v.m.material.opacity = (1 - u) ** 1.3 * 0.9; } }
    for (const p of diem) { if (!p.sp.visible) continue; const u = (p.tuoi += dt) / 0.9; if (u >= 1) { p.sp.visible = false; continue; } const bat = u < 0.14 ? 0.7 + u * 3 : 1.12 - Math.min(0.12, (u - 0.14) * 0.6); p.sp.position.y = p.y + u * p.to * 1.1; p.sp.scale.set(p.to * 2.67 * bat, p.to * bat, 1); p.sp.material.opacity = u < 0.6 ? 1 : (1 - u) / 0.4; }
  }

  function reset() {
    for (const h of hen) h.con = 0; for (const t of tiaPlasma) t.g.visible = false; for (const x of [...lua, ...manh]) x.tuoi = 99;
    for (const f of chop) f.nen.visible = f.sao.visible = false; for (const v of vong) { v.tuoi = 99; v.m.visible = false; } for (const p of diem) p.sp.visible = false;
    for (const x of [luaMesh, manhMesh, danLoi, danQuang, danNen]) chot(x, 0);
  }
  return { spawnTracer, syncBolts, spawnHitSparks, spawnDroneExplosion, spawnBoltPop, spawnEnemyMuzzle, spawnScore, update, reset };
}
