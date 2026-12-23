import * as THREE from 'three';
import { bakePart, beveledBox, extrudePolygon } from './geom.js';

/** Sung va vet dan cua dong doi. phia = 1 la ban dung ben phai minh, -1 la ben trai. Toi da 5 lenh ve. */
const DEN = 0x20252c, THEP = 0x39414b, NHAT = 0x59636f, CAM = 0xff7a1c, SO_VET = 6, SONG = 0.14, XA = 3.0, TO = 1.3;
const NONG = new THREE.Vector3(0, 0.055, -0.95), LEN = new THREE.Vector3(0, 1, 0);
const kep = (v, a, b) => Math.min(b, Math.max(a, v));

function gop(ds) {
  let n = 0; const g = ds.map(([geo, hex]) => { const x = geo.index ? geo.toNonIndexed() : geo; n += x.attributes.position.count; return [x, new THREE.Color(hex)]; });
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = 0;
  for (const [x, mau] of g) { p.set(x.attributes.position.array, o * 3); v.set(x.attributes.normal.array, o * 3); const k = x.attributes.position.count; for (let i = o; i < o + k; i++) mau.toArray(c, i * 3); o += k; }
  const ra = new THREE.BufferGeometry(); ra.setAttribute('position', new THREE.BufferAttribute(p, 3)); ra.setAttribute('normal', new THREE.BufferAttribute(v, 3)); ra.setAttribute('color', new THREE.BufferAttribute(c, 3)); return ra;
}

/** Hinh sung nhin ngang: truc dau la huong ra nong (-Z), truc hai la len tren. */
function dungSung() {
  const tam = (diem, day, hex) => [bakePart(extrudePolygon(diem, day, { size: 0.007, thickness: 0.007, segments: 1 }), { rot: [0, Math.PI / 2, 0] }), hex];
  const hop = (rong, cao, dai, truoc, y, hex) => [bakePart(beveledBox(rong, cao, dai, 0.004, 1), { pos: [0, y, -truoc] }), hex];
  const ong = (r, dai, truoc, y, hex, canh = 10) => [bakePart(new THREE.CylinderGeometry(r, r, dai, canh), { rot: [Math.PI / 2, 0, 0], pos: [0, y, -truoc] }), hex];
  const than = [
    tam([[-0.24, 0.015], [-0.21, 0.10], [-0.07, 0.128], [0.26, 0.128], [0.35, 0.092], [0.35, 0.02], [0.10, -0.015], [-0.15, -0.015]], 0.062, DEN),
    tam([[-0.15, 0.032], [-0.10, 0.100], [0.17, 0.100], [0.25, 0.058], [0.19, 0.022], [-0.08, 0.018]], 0.084, THEP),
    tam([[0.31, 0.008], [0.29, 0.112], [0.60, 0.100], [0.71, 0.066], [0.67, 0.022], [0.44, 0.002]], 0.052, THEP),
    tam([[0.33, 0.085], [0.31, 0.118], [0.58, 0.108], [0.66, 0.085]], 0.066, NHAT),
    tam([[-0.23, 0.092], [-0.52, 0.078], [-0.55, -0.095], [-0.47, -0.105], [-0.40, -0.020], [-0.23, 0.008]], 0.040, DEN),
    tam([[-0.53, 0.082], [-0.575, 0.070], [-0.60, -0.095], [-0.55, -0.100]], 0.052, NHAT),
    tam([[-0.11, 0], [-0.025, 0], [-0.075, -0.165], [-0.165, -0.150]], 0.040, DEN),
    tam([[0.05, 0], [0.17, 0], [0.215, -0.175], [0.095, -0.200]], 0.044, THEP),
    tam([[0.42, 0.010], [0.49, 0.010], [0.500, -0.105], [0.435, -0.105]], 0.030, DEN),
    ong(0.019, 0.24, 0.78, 0.055, NHAT), ong(0.030, 0.11, 0.875, 0.055, DEN, 8), ong(0.034, 0.018, 0.835, 0.055, THEP, 8), ong(0.034, 0.018, 0.925, 0.055, THEP, 8),
    hop(0.036, 0.050, 0.13, 0.04, 0.160, DEN), hop(0.044, 0.014, 0.16, 0.04, 0.188, THEP),
    ...Array.from({ length: 7 }, (_, i) => hop(0.030, 0.014, 0.018, 0.16 + i * 0.036, 0.137, DEN)),
  ];
  const den = [
    hop(0.100, 0.013, 0.20, 0.05, 0.078, CAM), hop(0.100, 0.013, 0.05, 0.20, 0.052, CAM),
    ...Array.from({ length: 5 }, (_, i) => hop(0.067, 0.036 - i * 0.003, 0.016, 0.37 + i * 0.055, 0.054, CAM)),
    hop(0.060, 0.060, 0.016, 0.135, -0.070, CAM), hop(0.060, 0.030, 0.016, 0.150, -0.140, CAM),
    hop(0.026, 0.024, 0.006, -0.028, 0.162, 0xffd9a0), hop(0.048, 0.010, 0.10, -0.38, 0.040, CAM),
  ];
  return [gop(than), gop(den)];
}

function anhLua() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.globalCompositeOperation = 'lighter';
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 42); q.addColorStop(0, 'rgba(255,255,245,1)'); q.addColorStop(0.35, 'rgba(255,214,120,.9)'); q.addColorStop(1, 'rgba(255,90,0,0)'); g.fillStyle = q; g.fillRect(-64, -64, S, S);
  for (let i = 0; i < 7; i++) { g.save(); g.rotate(i * 0.898 + (i % 2) * 0.2); const l = 44 + (i * 5 % 3) * 9, t = g.createLinearGradient(0, 0, l, 0); t.addColorStop(0, 'rgba(255,245,205,.95)'); t.addColorStop(0.5, 'rgba(255,140,34,.75)'); t.addColorStop(1, 'rgba(255,70,0,0)'); g.fillStyle = t; g.beginPath(); g.moveTo(0, -6); g.lineTo(l, 0); g.lineTo(0, 6); g.fill(); g.restore(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createDongDoi(scene, kit) {
  const goc = new THREE.Group(), than = new THREE.Group(); goc.add(than); goc.visible = false; scene.add(goc); than.scale.setScalar(TO);
  const [gThan, gDen] = dungSung();
  const matThan = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.72, roughness: 0.40, envMap: kit?.envMap ?? null, envMapIntensity: 1.15 }), matDen = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  than.add(new THREE.Mesh(gThan, matThan), new THREE.Mesh(gDen, matDen));
  const lua = new THREE.Sprite(new THREE.SpriteMaterial({ map: anhLua(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); lua.position.copy(NONG); lua.position.z -= 0.04; lua.visible = false; than.add(lua);
  // Vet dan: vo cam dam (de noi tren tuong trang) boc loi vang trang
  const ong = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); ong.rotateX(Math.PI / 2);
  const hang = (mau, mo, blending) => { const m = new THREE.InstancedMesh(ong, new THREE.MeshBasicMaterial({ color: mau, transparent: true, opacity: mo, blending, depthWrite: false, toneMapped: false }), SO_VET); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; m.count = 0; scene.add(m); return m; };
  const vo = hang(0xff6a10, 0.72, THREE.NormalBlending), loi = hang(0xffe6b0, 1, THREE.AdditiveBlending);
  const vet = Array.from({ length: SO_VET }, () => ({ den: new THREE.Vector3(), tuoi: 9 }));
  const dich = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), co = new THREE.Vector3(), m4 = new THREE.Matrix4(), qDich = new THREE.Quaternion();
  let phia = 1, iVet = 0, giat = 0, chop = 0, cui = 0, guc = 0, loe = 0, t = 0, truocGuc = false, soPhat = 0;

  function veMacDinh() { dich.set(0, 0.4, -9); giat = chop = cui = guc = loe = 0; truocGuc = false; }
  /** Dung ngay ngoai mep man hinh khi nhin thang, theo phong chu khong theo camera. Man ngang ben phai nang cao de khoi de len sung minh; man doc de thap de khoi che khop canh rong. */
  function datCho(camera) {
    const tiLe = camera?.aspect || 0.46, doc = tiLe < 1, tg = doc ? Math.tan(65 * Math.PI / 360) * tiLe : Math.tan(Math.max(36 * Math.PI / 360, Math.atan(Math.tan(65 * Math.PI / 360) / tiLe))) * tiLe;
    goc.position.set(phia * XA * tg * (doc ? 1.02 : 0.96), phia > 0 && !doc ? 0.26 : -0.12, -XA);
  }
  function huongToi(k) { m4.lookAt(goc.position, dich, LEN); qDich.setFromRotationMatrix(m4); goc.quaternion.slerp(qDich, k); }
  veMacDinh(); datCho(null); huongToi(1);

  return {
    datPhia(p) { phia = p < 0 ? -1 : 1; datCho(null); huongToi(1); },
    ban(x, y, z) {
      dich.set(x, y, z); huongToi(0.75); giat = 1; chop = 1; soPhat++;
      const v = vet[iVet = (iVet + 1) % SO_VET]; v.den.set(x, y, z); v.tuoi = 0;
    },
    update(dt, dongDoi, camera) {
      goc.visible = Boolean(dongDoi); if (!dongDoi) { vo.visible = loi.visible = false; return; }
      const d = kep(dt || 0, 0, 0.1), biHa = (dongDoi.guc || 0) > 0; t += d; datCho(camera); huongToi(1 - Math.exp(-13 * d));
      if (truocGuc && !biHa) loe = 1; truocGuc = biHa;
      giat *= Math.exp(-15 * d); chop = Math.max(0, chop - d * 17); loe = Math.max(0, loe - d * 1.6);
      cui += ((dongDoi.reloading && !biHa ? 1 : 0) - cui) * (1 - Math.exp(-9 * d)); guc += ((biHa ? 1 : 0) - guc) * (1 - Math.exp(-6 * d));
      const song = 1 - guc;
      than.position.set(Math.sin(t * 0.9) * 0.018 * song, Math.sin(t * 1.55) * 0.016 * song - guc * 0.42 - cui * 0.06 + giat * 0.012, giat * 0.11);
      than.rotation.set(giat * 0.10 - cui * 0.42 - guc * 1.05 + Math.sin(t * 1.2) * 0.012 * song, Math.sin(t * 0.75) * 0.02 * song, phia * (cui * 0.5 + guc * 0.3));
      matThan.color.setScalar(1 - guc * 0.62 + loe * 1.2);
      const nhay = dongDoi.reloading && !biHa ? 0.35 + 0.65 * (Math.sin(t * 22) > 0 ? 1 : 0) : 1; matDen.color.setScalar((nhay * song * (1 + chop * 0.6)) + guc * 0.06 + loe * 1.5);
      lua.visible = chop > 0.02; if (lua.visible) { const s = (0.34 + 0.22 * chop) * (1 + (soPhat % 3) * 0.12); lua.scale.set(s, s, 1); lua.material.rotation = soPhat * 1.3; lua.material.opacity = kep(0.35 + chop * 0.8, 0, 1); }
      let n = 0; goc.updateMatrixWorld(true); a.copy(NONG); than.localToWorld(a); // vet dan bam theo dau nong dang giat
      for (const v of vet) {
        if (v.tuoi >= SONG) continue; v.tuoi += d; if (v.tuoi >= SONG) continue; const r = 1 - v.tuoi / SONG, dai = a.distanceTo(v.den); if (dai < 0.3) continue; b.addVectors(a, v.den).multiplyScalar(0.5); qDich.setFromRotationMatrix(m4.lookAt(a, v.den, LEN));
        vo.setMatrixAt(n, m4.compose(b, qDich, co.set(0.034 * r + 0.004, 0.034 * r + 0.004, dai))); loi.setMatrixAt(n++, m4.compose(b, qDich, co.set(0.013 * r + 0.002, 0.013 * r + 0.002, dai)));
      }
      for (const m of [vo, loi]) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
    },
    reset() { veMacDinh(); for (const v of vet) v.tuoi = 9; lua.visible = vo.visible = loi.visible = goc.visible = false; huongToi(1); },
  };
}
