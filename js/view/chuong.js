import * as THREE from 'three';

/**
 * Chuong cua hai canh tay: tia set noi thang tu long ban tay toi muc tieu (kem nhanh giat sang con ben canh), va qua cau lua bay toi roi no.
 * Tat ca cap san. Tia set la mot luoi duy nhat, mot lenh ve. createChuong(scene, kit) -> { set, lua, update, reset }
 */
const DOT = 17, TIA = 16, VIEN = 5, BAY = 0.1; // giay cau lua bay toi noi
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const ngau = (a) => (Math.random() - 0.5) * 2 * a;

const nap = (ten) => { const t = new THREE.TextureLoader().load(new URL(`../../assets/${ten}.webp`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; return t; };
/** chuong-set.webp: 48 hang tren la lat cat mot tia, 104 hang duoi la dai set nhieu nhanh nho. Tinh theo truc v cua three.js (0 o duoi) */
const V_TIA = [1 - 0.5 / 160, 1 - 47.5 / 160], V_DAI = [104 / 160, 0];

export function createChuong(scene, kit, { no }) {
  // ---- Tia set ----
  const nDinh = TIA * DOT * 2, vi = new Float32Array(nDinh * 3), uv = new Float32Array(nDinh * 2), mau = new Float32Array(nDinh * 4).fill(1), chi = [];
  for (let k = 0; k < TIA; k++) for (let i = 0; i < DOT; i++) { const o = (k * DOT + i) * 2; uv[o * 2] = uv[o * 2 + 2] = i / (DOT - 1); if (i < DOT - 1) chi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const geo = new THREE.BufferGeometry(); geo.setIndex(chi); const aUv = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('uv', aUv);
  const aVi = new THREE.BufferAttribute(vi, 3).setUsage(THREE.DynamicDrawUsage), aMau = new THREE.BufferAttribute(mau, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', aVi); geo.setAttribute('color', aMau);
  const anhSet = nap('chuong-set'); anhSet.generateMipmaps = false; anhSet.minFilter = THREE.LinearFilter;
  const luoi = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: anhSet, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide })); luoi.material.forceSinglePass = true; luoi.frustumCulled = false; luoi.visible = false; luoi.renderOrder = 1; scene.add(luoi);
  const tia = Array.from({ length: TIA }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), tuoi: 9, het: 0.13, to: 1, gay: 1, doi: 0, lech: new Float32Array(DOT * 2) })); let iTia = 0; const cho = Array.from({ length: DOT }, () => new THREE.Vector3());

  /** Gay khuc kieu chia doi: khuc lon lech nhieu, khuc nho lech it, nhin nhu set that */
  function gay(s) { const l = s.lech; l.fill(0); for (let b = (DOT - 1) / 2, h = 1.5; b >= 1; b /= 2, h *= 0.56) for (let i = b; i < DOT - 1; i += b * 2) for (const c of [0, 1]) l[i * 2 + c] = (l[(i - b) * 2 + c] + l[(i + b) * 2 + c]) / 2 + ngau(h); s.doi = 0.034; }
  function them(a, b, to, gayTo, het, dai = false) {
    iTia = (iTia + 1) % TIA; const s = tia[iTia], [v0, v1] = dai ? V_DAI : V_TIA; for (let i = 0, o = iTia * DOT * 4; i < DOT; i++, o += 4) { uv[o + 1] = v0; uv[o + 3] = v1; } aUv.needsUpdate = true; s.a.copy(a); s.b.copy(b); s.to = to; s.gay = gayTo; s.tuoi = 0; s.het = het; gay(s); return s;
  }

  /** Diem thu u cua tia s, chia deu theo mat nhin: gan mat thi buoc ngan, xa thi buoc dai */
  function diem(s, i, ra) {
    const u = i / (DOT - 1), z0 = Math.max(0.3, s.a.length()), z1 = Math.max(0.3, s.b.length()), d = z0 * z1 / (z1 + u * (z0 - z1)), w = Math.abs(z1 - z0) < 0.01 ? u : (d - z0) / (z1 - z0);
    ra.lerpVectors(s.a, s.b, w); const r = ra.length(), bien = 0.034 * s.gay * r;
    _k.copy(s.b).sub(s.a).normalize(); _n.crossVectors(ra, _k); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0); _n.normalize(); ra.addScaledVector(_n, s.lech[i * 2] * bien);
    _n.set(0, 1, 0); return ra.addScaledVector(_n, s.lech[i * 2 + 1] * bien * 0.7);
  }
  function veTia(dt) {
    let song = 0;
    for (let k = 0; k < TIA; k++) {
      const s = tia[k], o0 = k * DOT * 2; const u = (s.tuoi += dt) / s.het;
      if (u >= 1) { if (mau[o0 * 4 + 3] !== 0) for (let j = 0; j < DOT * 2; j++) mau[(o0 + j) * 4 + 3] = 0; continue; }
      song++; if ((s.doi -= dt) <= 0) gay(s); const mo = u < 0.35 ? 1 : 1 - ((u - 0.35) / 0.65) ** 1.5;
      for (let i = 0; i < DOT; i++) diem(s, i, cho[i]);
      for (let i = 0; i < DOT; i++) {
        const q = cho[i], r = q.length(); // be ngang lay theo huong noi hai diem ke ben, khuc gay khong bi dut
        _t.copy(cho[Math.min(DOT - 1, i + 1)]).multiplyScalar(1 / Math.max(0.1, cho[Math.min(DOT - 1, i + 1)].length())).sub(_n.copy(cho[Math.max(0, i - 1)]).multiplyScalar(1 / Math.max(0.1, cho[Math.max(0, i - 1)].length())));
        _b.crossVectors(_t, q); if (_b.lengthSq() < 1e-10) _b.set(1, 0, 0); _b.normalize().multiplyScalar(s.to * (0.012 + 0.024 * r) * (i === DOT - 1 ? 0.55 : 1) * (1 - 0.35 * u));
        const o = o0 + i * 2; vi[o * 3] = q.x + _b.x; vi[o * 3 + 1] = q.y + _b.y; vi[o * 3 + 2] = q.z + _b.z; vi[o * 3 + 3] = q.x - _b.x; vi[o * 3 + 4] = q.y - _b.y; vi[o * 3 + 5] = q.z - _b.z; mau[o * 4 + 3] = mau[o * 4 + 7] = mo;
      }
    }
    luoi.visible = song > 0; if (song) { aVi.needsUpdate = true; aMau.needsUpdate = true; }
  }

  /** tu: long ban tay (toa do phong). Trung thi noi toi con trung va nhay sang tung con trong lan, truot thi phong ra 9 met */
  function set(tu, x, y, z, lan) {
    _a.copy(tu); const den = new THREE.Vector3(x, y, z); if (den.length() > 9 && !lan) den.multiplyScalar(9 / den.length());
    them(_a, den, 1.15, 1, 0.14);
    them(_a, den, 3.4, 0.5, 0.12, true); // dai nhanh nho om quanh tia chinh
    for (const [lx, ly, lz] of lan ?? []) them(den, _t.set(lx, ly, lz), 0.7, 1.2, 0.2);
  }

  // ---- Cau lua ----
  const kho = Array.from({ length: VIEN }, () => {
    const sp = (map, cong, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: cong ? THREE.AdditiveBlending : THREE.NormalBlending })); s.renderOrder = order; s.visible = false; scene.add(s); return s; };
    return { quang: sp(kit.textures.glowOrange, false, 0), duoi: [0, 1, 2].map(() => sp(kit.textures.glowOrange, false, 0)), cau: sp(null, false, 1), a: new THREE.Vector3(), b: new THREE.Vector3(), tuoi: 9, tam: null };
  }); let iVien = 0; const anhCau = nap('chuong-lua'); for (const v of kho) v.cau.material.map = anhCau;
  const tat = (v) => { v.quang.visible = v.cau.visible = false; for (const d of v.duoi) d.visible = false; };
  function lua(tu, x, y, z, tam) { const v = kho[iVien = (iVien + 1) % VIEN]; if (v.tam) no(v.b.x, v.b.y, v.b.z, v.tam); v.a.copy(tu); v.b.set(x, y, z); v.tuoi = 0; v.tam = tam; v.cau.material.rotation = Math.random() * 6; }
  function veLua(dt) {
    for (const v of kho) {
      if (!v.tam) continue; const u = (v.tuoi += dt) / BAY; if (u >= 1) { tat(v); no(v.b.x, v.b.y, v.b.z, v.tam); v.tam = null; continue; }
      const ve = (s, w, co, mo) => { s.visible = w > 0; if (!s.visible) return; s.position.lerpVectors(v.a, v.b, w); s.scale.setScalar(co * (0.16 + 0.085 * s.position.length())); s.material.opacity = mo; };
      const w = 0.12 + 0.88 * u * u; ve(v.cau, w, 1.75, 1); ve(v.quang, w, 2.5, 0.6); v.duoi.forEach((d, i) => ve(d, w - 0.09 * (i + 1), 1.25 - i * 0.3, 0.55 - i * 0.15)); v.cau.material.rotation += dt * 14;
    }
  }
  return {
    set, lua, update(dt) { veTia(dt); veLua(dt); },
    reset() { for (const s of tia) s.tuoi = 9; luoi.visible = false; for (const v of kho) { v.tam = null; tat(v); } },
  };
}
