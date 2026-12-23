import * as THREE from 'three';
import { bakePart, mergeGeometries, beveledBox } from './geom.js';

/*
 * Hai ban tay deo gang giap cam sung. Tay phai giu bang co, tay trai do nong va tu tay thay pin.
 * He toa do ban tay: long ban tay huong +Z (ve phia vat dang cam), ngon tay huong +Y, co tay o -Y, ngon cai o phia x = cai.
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const kep = (x) => Math.min(1, Math.max(0, x)), doan = (t, a, b) => kep((t - a) / (b - a)), em = (x) => x * x * (3 - 2 * x);

function ong(a, b, r0, r1) {
  const d = b.clone().sub(a), l = d.length(), g = new THREE.CapsuleGeometry(r0, l, 3, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (r1 / r0 - 1) * kep(p.getY(i) / l + 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  return bakePart(g, { matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), V(1, 1, 1)), uvScale: 9 });
}

/** cuon: goc gap ba dot ngon tay; baoBang: tay om bang co (ngon dai hon mot chut de vong het bang, ngon tro dat o co, ngon cai vong sang ben kia) */
function hinhTay(cai, cuon, baoBang = false) {
  const vai = [], giap = [], sang = [];
  vai.push(bakePart(beveledBox(0.122, 0.118, 0.046, 0.015, 3), { pos: [0, 0.002, 0], uvScale: 7 }));
  vai.push(bakePart(beveledBox(0.092, 0.060, 0.050, 0.016, 2), { pos: [0, -0.062, 0], uvScale: 7 }));
  giap.push(bakePart(beveledBox(0.090, 0.072, 0.014, 0.006, 2), { pos: [0, -0.008, -0.027], uvScale: 6 }));
  sang.push(bakePart(beveledBox(0.046, 0.007, 0.004, 0.001, 1), { pos: [0, -0.012, -0.035] }));
  const day = [[0.046, 0.95], [0.0155, 1.06], [-0.0155, 1.0], [-0.046, 0.82]];
  day.forEach(([x, dai], i) => {
    const goc = baoBang && i === 0 ? [0.42, 0.55, 0.40] : cuon, keo = baoBang ? 1.22 : 1; let th = 0, a = V(cai * x, 0.054, -0.002);
    [0.050, 0.036, 0.028].forEach((l, k) => {
      th += goc[k]; const b = a.clone().add(V(0, Math.cos(th), Math.sin(th)).multiplyScalar(l * dai * keo)); vai.push(ong(a, b, 0.0172 - k * 0.0012, 0.0160 - k * 0.0012));
      if (k < 2) { const m = a.clone().add(b).multiplyScalar(0.5).add(V(0, -Math.sin(th), Math.cos(th)).multiplyScalar(-0.0155)); giap.push(bakePart(beveledBox(0.022, l * dai * 0.72, 0.008, 0.003, 1), { pos: m.toArray(), rot: [th, 0, 0], uvScale: 8 })); }
      a = b;
    });
    giap.push(bakePart(beveledBox(0.027, 0.026, 0.020, 0.006, 2), { pos: [cai * x, 0.055, -0.015], rot: [goc[0] * 0.4, 0, 0], uvScale: 8 }));
  });
  // Ngon cai
  if (baoBang) {
    const c = [V(0.040, -0.046, 0.006), V(0.040, -0.062, 0.062), V(0.034, -0.030, 0.099), V(0.026, 0.018, 0.101)];
    for (let i = 0; i < 3; i++) vai.push(ong(c[i], c[i + 1], 0.0205 - i * 0.0018, 0.0190 - i * 0.0020));
    giap.push(bakePart(beveledBox(0.024, 0.034, 0.008, 0.003, 1), { pos: [0.030, -0.006, 0.118], rot: [0.05, 0, 0.12], uvScale: 8 }));
    return { vai: mergeGeometries(vai), giap: mergeGeometries(giap), sang: mergeGeometries(sang) };
  }
  const mo = 1 - kep((cuon[0] - 0.3) / 0.85), c0 = V(cai * 0.050, -0.040, 0.004), c1 = c0.clone().add(V(cai * (0.030 + mo * 0.016), 0.022, 0.040 - mo * 0.014)), c2 = c1.clone().add(V(cai * (-0.004 + mo * 0.014), 0.026, 0.030 - mo * 0.008));
  vai.push(ong(c0, c1, 0.0215, 0.0185), ong(c1, c2, 0.0182, 0.0155));
  return { vai: mergeGeometries(vai), giap: mergeGeometries(giap), sang: mergeGeometries(sang) };
}

function banTay(cai, mat, coBop, baoBang) {
  const nam = hinhTay(cai, baoBang ? [1.12, 0.98, 0.62] : [1.18, 0.88, 0.62], baoBang), g = new THREE.Group(), luoi = [];
  const xoe = coBop ? hinhTay(cai, [0.30, 0.34, 0.26]) : null;
  for (const k of ['vai', 'giap', 'sang']) {
    if (xoe) { nam[k].morphAttributes.position = [xoe[k].attributes.position]; nam[k].morphAttributes.normal = [xoe[k].attributes.normal]; }
    const m = new THREE.Mesh(nam[k], xoe ? mat[k].clone() : mat[k]); m.frustumCulled = false; // tay co bop dung chat lieu rieng, neu chung thi may dich lai shader moi khung hinh
    g.add(m); luoi.push(m);
  }
  // Cang tay: ong tay ao, tam giap ngoai va vach sang, chay doc +Y tu co tay ve khuyu
  const ongTay = new THREE.CylinderGeometry(0.080, 0.046, 0.90, 14, 1, true), cang = new THREE.Group();
  const vai = [bakePart(ongTay, { pos: [0, 0.44, 0], uvScale: 5 }), bakePart(new THREE.TorusGeometry(0.047, 0.011, 8, 16), { pos: [0, 0.012, 0], rot: [Math.PI / 2, 0, 0], uvScale: 6 }), bakePart(new THREE.SphereGeometry(0.046, 12, 8), { uvScale: 6 })];
  const giap = [bakePart(beveledBox(0.082, 0.270, 0.020, 0.008, 2), { pos: [0, 0.200, 0.054], rot: [0.045, 0, 0], uvScale: 4 }), bakePart(beveledBox(0.060, 0.070, 0.020, 0.007, 2), { pos: [0, 0.092, 0.066], rot: [0.045, 0, 0], uvScale: 5 }), bakePart(beveledBox(0.098, 0.240, 0.020, 0.008, 2), { pos: [0, 0.480, 0.068], rot: [0.045, 0, 0], uvScale: 4 })];
  const sang = [bakePart(beveledBox(0.008, 0.150, 0.004, 0.001, 1), { pos: [0, 0.225, 0.067], rot: [0.045, 0, 0] })];
  for (const [ds, m] of [[vai, mat.vai], [giap, mat.giap], [sang, mat.sang]]) { const x = new THREE.Mesh(mergeGeometries(ds), m); x.frustumCulled = false; cang.add(x); }
  return { g, cang, mo(x) { if (xoe) for (const m of luoi) m.morphTargetInfluences[0] = x; } };
}

/** Tu the: vi tri long ban tay, huong ngon tay (y) va huong long ban tay (z) */
function tuThe(p, y, z) {
  const zz = z.clone().normalize(), yy = y.clone().addScaledVector(zz, -y.dot(zz)).normalize(), xx = new THREE.Vector3().crossVectors(yy, zz);
  return { p: p.clone(), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz)) };
}

export function buildHands(kit, sung) {
  const vai = kit.materials.carbon.clone(); vai.color.set(0x9aa3ad); vai.metalness = 0.04; vai.roughness = 1; vai.envMapIntensity = 0.75;
  const giap = kit.materials.gunmetal.clone(); giap.color.set(0xc9d3de); giap.envMapIntensity = 0.8;
  const mat = { vai, giap, sang: new THREE.MeshBasicMaterial({ color: 0x19f0ff, toneMapped: false }) };
  const phai = banTay(1, mat, false, true), trai = banTay(-1, mat, true, false), cha = sung.recoilRoot;
  for (const t of [phai, trai]) cha.add(t.g, t.cang);

  // Tay phai om bang co, ngon tro dat o co
  const P = tuThe(V(0.047, -0.158, 0.206), V(0.02, -0.24, -0.97), V(-1, 0, -0.04)); phai.g.position.copy(P.p); phai.g.quaternion.copy(P.q);
  // Tay trai: do nong, cam pin (tinh theo pin), moc can len dan
  const DO = tuThe(V(-0.030, -0.128, -0.430), V(0.80, 0.30, -0.52), V(-0.30, 0.95, 0.08)), CAN = tuThe(V(-0.150, 0.018, -0.098), V(0.30, 0.12, -0.95), V(0.92, -0.10, 0.36)), PIN = tuThe(V(-0.064, -0.132, 0.020), V(0.05, 0.16, -0.98), V(1, 0, 0.05));
  const tam = { p: V(0, 0, 0), q: new THREE.Quaternion() }, tam2 = { p: V(0, 0, 0), q: new THREE.Quaternion() }, giu = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  const theoPin = (pin, ra) => { ra.p.copy(PIN.p).applyQuaternion(pin.quaternion).add(pin.position); ra.q.copy(pin.quaternion).multiply(PIN.q); return ra; };
  const _i = new THREE.Matrix4(), _co = V(0, 0, 0), _k = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _x = V(0, 0, 0), _b = new THREE.Matrix4(), _m = new THREE.Matrix4();

  function dat(tu, den, u, vong = 0) {
    const g = trai.g; g.position.lerpVectors(tu.p, den.p, u); g.quaternion.slerpQuaternions(tu.q, den.q, u); if (vong) g.position.x -= Math.sin(u * Math.PI) * vong;
  }
  /** Cang tay noi tu co tay ve khuyu; tam giap luon quay ve phia nguoi choi */
  function noiCang(t, khuyu) {
    _co.set(0, -0.092, 0).applyQuaternion(t.g.quaternion).add(t.g.position); _k.fromArray(khuyu).applyMatrix4(_i); _y.subVectors(_k, _co).normalize();
    _z.set(0, 0, 0).applyMatrix4(_i).sub(_co); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); t.cang.position.copy(_co); t.cang.quaternion.setFromRotationMatrix(_b.makeBasis(_x, _y, _z));
  }

  /** t: null hoac 0..1 tien do thay pin; w: 0 dang cam ban, 1 dang dua sung len; khuyu: vi tri khuyu tay theo camera */
  function update(t, khuyuTrai, khuyuPhai) {
    let mo = 0;
    if (t == null) dat(DO, DO, 0);
    else if (t < 0.15) { const u = em(doan(t, 0.015, 0.145)); dat(DO, theoPin(sung.pinCu, tam), u, 0.10); mo = Math.sin(u * Math.PI) * 0.9 + u * 0.38; }
    else if (t < 0.28) { theoPin(sung.pinCu, giu); dat(giu, giu, 0); mo = 0.38; }
    else if (t < 0.36) { const u = em(doan(t, 0.28, 0.36)); dat(giu, theoPin(sung.pinMoi, tam), u); mo = 0.38 + Math.sin(u * Math.PI) * 0.6; }
    else if (t < 0.665) { theoPin(sung.pinMoi, tam); dat(tam, tam, 0); mo = 0.38; }
    else if (t < 0.725) { const u = em(doan(t, 0.665, 0.72)); dat(theoPin(sung.pinMoi, tam), CAN, u, 0.05); mo = 0.38 + Math.sin(u * Math.PI) * 0.5 - u * 0.2; }
    else {
      tam2.p.copy(CAN.p); tam2.q.copy(CAN.q); const keo = doan(t, 0.725, 0.785); tam2.p.z += 0.105 * (1 - (1 - keo) ** 2); mo = 0.18;
      if (t < 0.79) dat(tam2, tam2, 0); else { const u = em(doan(t, 0.79, 0.93)); dat(tam2, DO, u, 0.09); mo = 0.18 * (1 - u) + Math.sin(u * Math.PI) * 0.8; }
    }
    trai.mo(Math.min(1, mo));
    sung.group.updateMatrix(); cha.updateMatrix(); _i.copy(_m.multiplyMatrices(sung.group.matrix, cha.matrix)).invert();
    noiCang(trai, khuyuTrai); noiCang(phai, khuyuPhai);
  }
  return { update, trai, phai };
}
