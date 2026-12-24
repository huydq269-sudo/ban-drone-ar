import * as THREE from 'three';

/**
 * Canh tay giap cua hai be, dung thay sung khi state.sung la 'set' (be xanh) hoac 'lua' (be do).
 * Anh vuong, cang tay cham mep phai va mep duoi nen hai mep do phai luon nam ngoai man hinh.
 * Long ban tay quay ra xa: quang nang luong nam SAU lop tay, sang lot qua ke ngon.
 * createCanhTay(kit) -> { root, nong, update(dt, opts), ban(ten), reset() }
 */
export const LA_TAY = Object.freeze({ set: true, lua: true });
const MAU = { set: { quang: 0x6dff2e, loi: 0xf2ffd6, giat: 0.45 }, lua: { quang: 0xff6414, loi: 0xffe6a8, giat: 1.5 } };
const BO_DOC = { co: 0.80, pos: [-0.005, -0.44, -1.5] }, BO_NGANG = { co: 0.90, pos: [0.40, -0.30, -1.24] };
const LONG_TAY = [(0.465 - 0.5), (0.5 - 0.44)]; // giua long ban tay, tinh theo canh anh tu tam anh
const TRUC = [0.30, -0.36];                      // khuyu tay: giat va nghi deu xoay quanh day
const kep = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const muot = (u) => u * u * (3 - 2 * u);

function lop(url, order) {
  const map = new THREE.TextureLoader().load(url); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = order; m.visible = false; return m;
}
const anh = (ten) => new URL(`../../assets/tay-${ten}.webp`, import.meta.url).href;

export function createCanhTay(kit) {
  const root = new THREE.Group(), xoay = new THREE.Group(), nong = new THREE.Object3D(); root.visible = false; root.add(xoay);
  const tay = {}; for (const ten of Object.keys(MAU)) { tay[ten] = { ban: lop(anh(`${ten}-ban`), 4), nghi: lop(anh(`${ten}-nghi`), 5) }; xoay.add(tay[ten].ban, tay[ten].nghi); }
  const sprite = (map, order, cong) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: cong ? THREE.AdditiveBlending : THREE.NormalBlending })); s.renderOrder = order; nong.add(s); return s; };
  const quang = sprite(kit.textures.glowWhite, 2, false), loi = sprite(kit.textures.glowWhite, 3, true), tia = sprite(kit.textures.sparkBurst, 3, true);
  xoay.add(nong);

  let ten = 'set', chop = 0, giat = 0, yen = 9, nghi = 0, cu = 0, day = 1, xong = 0, t = 0;

  function dat(moi) { ten = moi; yen = 9; nghi = 1; chop = giat = 0; day = 1; }

  /** o: { sung, doc, lechX, ngam, lacX, lacY, khung, dau, doiY, doiZ, doiRotZ, dan 0..1, nap null|0..1 } */
  function update(dt, o) {
    if (o.sung !== ten) dat(o.sung);
    t += dt; yen += dt; chop = Math.max(0, chop - dt * 9); giat *= Math.exp(-(ten === 'lua' ? 9 : 17) * dt); xong = Math.max(0, xong - dt * 4);
    const b = o.doc ? BO_DOC : BO_NGANG, m = MAU[ten], co = b.co, dangNap = o.nap !== null;
    nghi += ((yen > 1.1 && !dangNap ? 1 : 0) - nghi) * (1 - Math.exp(-(yen > 1.1 ? 7 : 30) * dt));
    day += ((dangNap ? muot(o.nap) : o.dan) - day) * (1 - Math.exp(-10 * dt)); if (cu && !dangNap) xong = 1; cu = dangNap;
    const thap = dangNap ? Math.sin(Math.min(1, o.nap * 1.15) * Math.PI) ** 0.6 * 0.07 : 0, tho = Math.sin(t * 1.7) * 0.006;
    root.position.set(b.pos[0] + o.lechX * (o.doc ? 1.7 : 1) + o.lacX - (o.doc ? 0.02 : 0.06) * o.ngam + giat * 0.022, b.pos[1] + o.lacY + tho * nghi - nghi * 0.028 - thap - giat * 0.030 - o.dau * 0.02 - o.khung * 0.012 + o.doiY, b.pos[2] + giat * 0.10 + o.doiZ);
    xoay.position.set(TRUC[0] * co, TRUC[1] * co, 0);
    xoay.rotation.set(o.lacY * 0.35 + giat * 0.05, -o.lacX * 0.35, giat * 0.055 - nghi * 0.035 - o.lacX * 0.5 + o.doiRotZ + (dangNap ? Math.sin(t * 38) * 0.004 * o.nap : 0), 'YXZ');
    for (const k of Object.keys(tay)) for (const [kieu, x] of Object.entries(tay[k])) {
      const coAnh = Boolean(x.material.map.image), dung = k === ten && (kieu === 'ban' || (coAnh && nghi > 0.5));
      x.visible = dung; if (!dung) continue; x.scale.set(co, co, 1); x.position.set(-TRUC[0] * co, -TRUC[1] * co, kieu === 'nghi' ? 0.002 : 0);
    }
    if (tay[ten].nghi.visible) tay[ten].ban.visible = false;
    for (const x of [tay[ten].ban, tay[ten].nghi]) x.material.color.setHex(m.quang).multiplyScalar(0.35 * chop).addScalar(1.16); // giap hat sang mau chuong luc ban
    nong.position.set((LONG_TAY[0] - TRUC[0]) * co, (LONG_TAY[1] - TRUC[1]) * co, -0.02);
    // Quang nang luong: cang day cang sang, luc nap thi phong to dan, ban thi bung ra
    const nhay = 0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 7.3), sang = (0.34 + 0.42 * day) * (1 - 0.55 * nghi) * nhay, to = co * (0.40 + 0.20 * day + 0.34 * chop + 0.3 * xong);
    quang.material.color.setHex(m.quang); quang.material.opacity = kep(sang + 0.35 * chop + 0.4 * xong, 0, 0.95); quang.scale.set(to, to, 1);
    loi.material.color.setHex(m.loi); loi.material.opacity = kep(sang * 0.55 + 0.6 * chop, 0, 1); loi.scale.setScalar(to * 0.55);
    tia.visible = chop > 0.05; tia.material.color.setHex(m.quang); tia.material.opacity = chop; tia.scale.setScalar(co * mix(0.5, 0.95, chop)); 
  }
  return {
    root, nong, update,
    get chop() { return chop; },
    ban(moi) { if (moi !== ten) dat(moi); chop = 1; yen = 0; nghi = Math.min(nghi, 0.4); giat = Math.min(1.5, giat + MAU[ten].giat); tia.material.rotation = Math.random() * 6.283; },
    reset() { chop = giat = xong = t = 0; yen = 9; nghi = 1; day = 1; cu = false; },
  };
}
