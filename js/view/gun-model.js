import * as THREE from 'three';

/**
 * Khau sung kieu anh that tach lop (.webp nen trong suot).
 * Giu nguyen ten ham buildGun(kit), cac moc thay dan (rutra 0.19, cam 0.64, sac 0.69, len 0.80)
 * va giao dien tra ve tuong thich hoan toan voi gun.js, hands.js va soi-tay.html.
 */
const REF_W = 920;
const REF_H = 714;
const GUN_W = 0.72;
const GUN_H = GUN_W * (REF_H / REF_W);
const MAG_W = GUN_W * 0.168;
const MAG_H = MAG_W * (480 / 292);

const pxX = (x) => (x / REF_W - 0.5) * GUN_W;
const pxY = (y) => (0.5 - y / REF_H) * GUN_H;
const pxW = (w) => (w / REF_W) * GUN_W;
const pxH = (h) => (h / REF_H) * GUN_H;

const TRUONG_MUZZLE = [-0.472 * GUN_W, 0.398 * GUN_H, 0.018];
const TRUONG_EJECT = [0.085 * GUN_W, 0.245 * GUN_H, 0.020];
const TRUONG_FOREGRIP = [-0.282 * GUN_W, 0.012 * GUN_H, 0];
const TRUONG_MAG = [-0.014 * GUN_W, -0.212 * GUN_H, -0.014];
const TRUONG_GRIP = [0.167 * GUN_W, -0.286 * GUN_H, 0];
const TRUONG_CHARGE = [-0.155 * GUN_W, 0.248 * GUN_H, 0.010];

// Bang cau hinh moi khau sung (them khau moi chi can them mot dong tai day)
export const CAU_HINH_SUNG = Object.freeze({
  truong: {
    ma: 'truong',
    than: 'sung-than.webp', thanW: GUN_W, thanH: GUN_H, thanX: 0, thanY: 0,
    bang: 'sung-bang.webp', bangW: MAG_W, bangH: MAG_H, bangX: TRUONG_MAG[0], bangY: TRUONG_MAG[1], bangZ: TRUONG_MAG[2], bangRot: -0.02,
    muzzle: TRUONG_MUZZLE, eject: TRUONG_EJECT, foregrip: TRUONG_FOREGRIP, grip: TRUONG_GRIP, charge: TRUONG_CHARGE,
    tayNap: [0, -0.020], lui: [0, 0, 0], giat: 1.0,
    lua: { sx: 1.0, sy: 1.0, mauNen: 0xff7a1e, mauTia: 0xffffff, nenTrang: false, beNgang: false },
    vo: { co: true, tiLe: 1.0, mau: 'dong' },
    napMau: { vong: 0x7df6ff, chop: 0xc8f4f8, tia: 0xffc46b, kheY: 0.16 },
    anhBan: [1.0, 0.92, 0.82],
  },
  hoacai: {
    ma: 'hoacai',
    than: 'sung-hoacai.webp', thanW: pxW(919), thanH: pxH(706), thanX: pxX(456.5), thanY: pxY(356),
    bang: 'sung-hoacai-bang.webp', bangW: pxW(214), bangH: pxH(251), bangX: pxX(408), bangY: pxY(464.5), bangZ: -0.014, bangRot: 0,
    muzzle: [pxX(50), pxY(105), 0.018], eject: TRUONG_EJECT, foregrip: TRUONG_FOREGRIP, grip: TRUONG_GRIP, charge: TRUONG_CHARGE,
    tayNap: [-0.015, -0.048], lui: [0, 0, 0], giat: 1.6,
    lua: { sx: 1.55, sy: 1.1, mauNen: 0xff7a1e, mauTia: 0xffffff, nenTrang: false, beNgang: true },
    vo: { co: true, tiLe: 1.5, mau: 'do' },
    napMau: { vong: 0xff9228, chop: 0xffbe68, tia: 0xff8a24, kheY: 0.22 },
    anhBan: [1.0, 0.88, 0.76],
  },
  phao: {
    ma: 'phao',
    than: 'sung-phao.webp', thanW: pxW(996), thanH: pxH(738), thanX: pxX(418), thanY: pxY(338),
    bang: 'sung-phao-bang.webp', bangW: pxW(194), bangH: pxH(169), bangX: pxX(392), bangY: pxY(435.5), bangZ: -0.014, bangRot: 0,
    muzzle: [pxX(-27), pxY(108), 0.018], eject: TRUONG_EJECT,
    foregrip: [TRUONG_FOREGRIP[0] - pxW(10), TRUONG_FOREGRIP[1] - pxH(10), 0], grip: TRUONG_GRIP, charge: TRUONG_CHARGE,
    tayNap: [-0.010, -0.036], lui: [0.015, -0.020, -0.080], giat: 2.0,
    lua: { sx: 1.5, sy: 1.5, mauNen: 0x7a30ff, mauTia: 0xffffff, nenTrang: true, beNgang: false },
    vo: { co: false, tiLe: 0, mau: 'dong' },
    napMau: { vong: 0xb060ff, chop: 0xd094ff, tia: 0xb060ff, kheY: 0.22 },
    anhBan: [0.94, 0.84, 1.0],
  },
  // Sung may tam dung hinh sung truong; khi co anh moi chi sua dong nay
  may: {
    ma: 'may',
    than: 'sung-than.webp', thanW: GUN_W, thanH: GUN_H, thanX: 0, thanY: 0,
    bang: 'sung-bang.webp', bangW: MAG_W, bangH: MAG_H, bangX: TRUONG_MAG[0], bangY: TRUONG_MAG[1], bangZ: TRUONG_MAG[2], bangRot: -0.02,
    muzzle: TRUONG_MUZZLE, eject: TRUONG_EJECT, foregrip: TRUONG_FOREGRIP, grip: TRUONG_GRIP, charge: TRUONG_CHARGE,
    tayNap: [0, -0.020], lui: [0, 0, 0], giat: 0.5,
    lua: { sx: 0.7, sy: 0.7, mauNen: 0xff7a1e, mauTia: 0xffffff, nenTrang: false, beNgang: false },
    vo: { co: true, tiLe: 0.8, mau: 'dong' },
    napMau: { vong: 0x7df6ff, chop: 0xc8f4f8, tia: 0xffc46b, kheY: 0.16 },
    anhBan: [1.0, 0.92, 0.82],
  },
});

export function layCauHinh(ma) {
  return (ma && Object.hasOwn(CAU_HINH_SUNG, ma)) ? CAU_HINH_SUNG[ma] : CAU_HINH_SUNG.truong;
}

const loader = new THREE.TextureLoader();

export function buildGun(kit) {
  const group = new THREE.Group();
  group.name = 'PhotoRailgun';

  const recoilRoot = new THREE.Group();
  group.add(recoilRoot);

  const rigRoot = new THREE.Group();
  rigRoot.name = 'PhotoRigRoot';
  recoilRoot.add(rigRoot);

  const texCache = new Map();
  function napAnh(ten) {
    let tex = texCache.get(ten);
    if (!tex) {
      tex = loader.load(new URL(`../../assets/${ten}`, import.meta.url).href);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      texCache.set(ten, tex);
    }
    return tex;
  }

  // Nap san tat ca anh than va bang dan trong cay doi tuong de view.js day len GPU truoc
  const thanTheoFile = new Map();
  const bangCuTheoFile = new Map();
  const bangMoiTheoFile = new Map();

  const pinCu = new THREE.Group();
  pinCu.name = 'MagOld';
  const pinMoi = new THREE.Group();
  pinMoi.name = 'MagNew';
  pinMoi.visible = false;
  rigRoot.add(pinCu, pinMoi);

  const danhSach = Object.values(CAU_HINH_SUNG);
  for (let i = 0; i < danhSach.length; i++) {
    const cfg = danhSach[i];

    if (!thanTheoFile.has(cfg.than)) {
      const mat = new THREE.MeshBasicMaterial({
        map: napAnh(cfg.than),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      mat.forceSinglePass = true;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.thanW, cfg.thanH), mat);
      mesh.name = `gun_body_${cfg.ma}`;
      mesh.position.set(cfg.thanX, cfg.thanY, 0);
      mesh.renderOrder = 2;
      mesh.visible = false;
      rigRoot.add(mesh);
      thanTheoFile.set(cfg.than, { mesh, mat });
    }

    if (!bangCuTheoFile.has(cfg.bang)) {
      const bangTex = napAnh(cfg.bang);
      const magGeo = new THREE.PlaneGeometry(cfg.bangW, cfg.bangH);

      const matCu = new THREE.MeshBasicMaterial({
        map: bangTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      matCu.forceSinglePass = true;
      const meshCu = new THREE.Mesh(magGeo, matCu);
      meshCu.renderOrder = 1;
      meshCu.visible = false;
      pinCu.add(meshCu);
      bangCuTheoFile.set(cfg.bang, { mesh: meshCu, mat: matCu });

      const matMoi = new THREE.MeshBasicMaterial({
        map: bangTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      matMoi.forceSinglePass = true;
      const meshMoi = new THREE.Mesh(magGeo, matMoi);
      meshMoi.renderOrder = 1;
      meshMoi.visible = false;
      pinMoi.add(meshMoi);
      bangMoiTheoFile.set(cfg.bang, { mesh: meshMoi, mat: matMoi });
    }
  }

  const thanEntries = Array.from(thanTheoFile.entries());
  const bangCuEntries = Array.from(bangCuTheoFile.entries());
  const bangMoiEntries = Array.from(bangMoiTheoFile.entries());

  const anchors = {
    muzzle: new THREE.Vector3(...TRUONG_MUZZLE),
    eject: new THREE.Vector3(...TRUONG_EJECT),
    foregrip: new THREE.Vector3(...TRUONG_FOREGRIP),
    mag: new THREE.Vector3(...TRUONG_MAG),
    grip: new THREE.Vector3(...TRUONG_GRIP),
    charge: new THREE.Vector3(...TRUONG_CHARGE),
  };
  const magHoldOffset = new THREE.Vector2(0, -0.020);

  // Diem dau nong va khe hat vo chinh xac tren lop anh sung
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.copy(anchors.muzzle);
  rigRoot.add(muzzlePoint);

  const ejectPoint = new THREE.Object3D();
  ejectPoint.name = 'EjectPoint';
  ejectPoint.position.copy(anchors.eject);
  rigRoot.add(ejectPoint);

  // Giua hai ham tuong thich (holoReticle nam san trong anh sung)
  const holoReticle = new THREE.Object3D();
  holoReticle.visible = false;
  rigRoot.add(holoReticle);
  const coreGlows = [];

  // Chop, vong va tia lua nho khi lap bang dan tai khe cam
  const vat = (map, blending) => {
    const x = new THREE.Sprite(new THREE.SpriteMaterial({
      map,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending,
      toneMapped: false,
    }));
    x.renderOrder = 6;
    x.visible = false;
    rigRoot.add(x);
    return x;
  };
  const vong = vat(kit.textures.vongTrang || kit.textures.shockwaveRing, THREE.AdditiveBlending);
  const chop = vat(kit.textures.sparkBurst, THREE.AdditiveBlending);

  const SO_TIA = 12;
  const tia = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.006, 0.032),
    new THREE.MeshBasicMaterial({
      color: 0xffc46b,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
    SO_TIA
  );
  tia.frustumCulled = false;
  tia.renderOrder = 6;
  tia.visible = false;
  rigRoot.add(tia);
  const huong = Array.from({ length: SO_TIA }, (_, i) => {
    const a = (i / SO_TIA) * Math.PI * 2 + 0.25;
    return new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  });
  const mt = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const vt = new THREE.Vector3();
  const st = new THREE.Vector3();
  const Y1 = new THREE.Vector3(0, 1, 0);

  let cfgHien = CAU_HINH_SUNG.truong;
  let gunMat = thanTheoFile.get(cfgHien.than).mat;
  let slotX = cfgHien.bangX;
  let slotY = cfgHien.bangY + cfgHien.bangH * cfgHien.napMau.kheY;

  pinCu.userData = { m: bangCuTheoFile.get(cfgHien.bang).mat, q: { material: { opacity: 0 } } };
  pinMoi.userData = { m: bangMoiTheoFile.get(cfgHien.bang).mat, q: { material: { opacity: 0 } } };

  function datPin(g, x, y, z, rz, doMo, sang) {
    g.position.set(anchors.mag.x + x, anchors.mag.y + y, anchors.mag.z + z);
    g.rotation.set(0, 0, cfgHien.bangRot + rz);
    g.userData.m.opacity = doMo;
    g.userData.m.color.setScalar(0.55 + 0.45 * sang);
  }

  // Lo xo giat co buoc co dinh (1/240s) de 30/60/120 Hz giat va nay giong nhau, khong troi goc
  let kickZ = 0;
  let velZ = 0;
  let kickX = 0;
  let velX = 0;
  let kickY = 0;
  let velY = 0;
  let roll = 0;
  let velRoll = 0;
  let shotNum = 0;
  let nay = 0;
  let tuSlam = 9;
  let truoc = null;

  function setSung(ma) {
    const cfg = layCauHinh(ma);
    cfgHien = cfg;

    for (let i = 0; i < thanEntries.length; i++) {
      const [file, e] = thanEntries[i];
      const on = file === cfg.than;
      e.mesh.visible = on;
      if (on) {
        e.mesh.position.set(cfg.thanX, cfg.thanY, 0);
        e.mat.color.setRGB(1, 1, 1);
        gunMat = e.mat;
      }
    }
    for (let i = 0; i < bangCuEntries.length; i++) {
      const [file, e] = bangCuEntries[i];
      const on = file === cfg.bang;
      e.mesh.visible = on;
      if (on) pinCu.userData.m = e.mat;
    }
    for (let i = 0; i < bangMoiEntries.length; i++) {
      const [file, e] = bangMoiEntries[i];
      const on = file === cfg.bang;
      e.mesh.visible = on;
      if (on) pinMoi.userData.m = e.mat;
    }

    anchors.muzzle.set(cfg.muzzle[0], cfg.muzzle[1], cfg.muzzle[2]);
    anchors.eject.set(cfg.eject[0], cfg.eject[1], cfg.eject[2]);
    anchors.foregrip.set(cfg.foregrip[0], cfg.foregrip[1], cfg.foregrip[2]);
    anchors.mag.set(cfg.bangX, cfg.bangY, cfg.bangZ);
    anchors.grip.set(cfg.grip[0], cfg.grip[1], cfg.grip[2]);
    anchors.charge.set(cfg.charge[0], cfg.charge[1], cfg.charge[2]);
    magHoldOffset.set(cfg.tayNap[0], cfg.tayNap[1]);

    muzzlePoint.position.copy(anchors.muzzle);
    ejectPoint.position.copy(anchors.eject);

    slotX = cfg.bangX;
    slotY = cfg.bangY + cfg.bangH * cfg.napMau.kheY;
    vong.position.set(slotX, slotY, 0.024);
    chop.position.set(slotX, slotY, 0.024);
    vong.material.color.setHex(cfg.napMau.vong);
    chop.material.color.setHex(cfg.napMau.chop);
    tia.material.color.setHex(cfg.napMau.tia);

    tuSlam = 9;
    truoc = null;
    vong.visible = chop.visible = tia.visible = false;
    datPin(pinCu, 0, 0, 0, 0, 1, 1);
    pinCu.visible = true;
    pinMoi.visible = false;
    return cfg;
  }

  setSung('truong');

  const kep = (x) => Math.min(1, Math.max(0, x));
  const doan = (t, a, b) => kep((t - a) / (b - a));
  const em = (x) => x * x * (3 - 2 * x);
  const raNhanh = (x) => 1 - (1 - x) ** 3;

  // Khoa bien giat tuyet doi de hoa cai/dai bac khong che tam, sung may 12 phat/giay khong troi
  const MAX_KICK_Z = 0.20;
  const MAX_KICK_X = 0.095;
  const MAX_KICK_Y = 0.075;
  const MAX_ROLL = 0.135;

  function triggerRecoil(amount = 1.0) {
    shotNum++;
    const dir = shotNum % 2 === 0 ? -1 : -0.7;
    const a = Math.max(0, Math.min(2.2, amount));
    kickZ = Math.min(MAX_KICK_Z, Math.min(0.145 * a, kickZ * 0.22 + 0.115 * a));
    velZ = Math.min(0.82, 0.55 * a);
    kickX = Math.min(MAX_KICK_X, Math.min(0.068 * a, kickX * 0.20 + 0.052 * a));
    velX = Math.min(0.36, 0.24 * a);
    kickY = Math.max(-MAX_KICK_Y, Math.max(-0.045 * a, kickY * 0.20 - 0.024 * a));
    velY = Math.max(-0.18, -0.10 * a);
    const limR = Math.min(MAX_ROLL, 0.095 * a);
    roll = Math.max(-limR, Math.min(limR, roll * 0.22 + dir * 0.068 * a));
    velRoll = Math.max(-0.42, Math.min(0.42, dir * 0.26 * a));
  }

  function resetState() {
    kickZ = velZ = kickX = velX = kickY = velY = roll = velRoll = nay = 0;
    shotNum = 0;
    tuSlam = 9;
    truoc = null;
    vong.visible = chop.visible = tia.visible = false;
  }

  function reloadPose(t) {
    return t == null ? 0 : em(doan(t, 0, 0.17)) * (1 - em(doan(t, 0.87, 1)));
  }

  /** opts: { firing, ads, dan, nap, coPull, chuDong, su(ten) } */
  function update(dt, time, opts = {}) {
    const firing = Boolean(opts.firing);
    const amp = opts.ads ? 0.35 : 1;
    const t = opts.nap ?? null;
    const dan = opts.dan ?? 1;
    const qua = (m) => t != null && truoc != null && truoc < m && t >= m;
    const bao = (m, ten) => {
      if (qua(m)) {
        opts.su?.(ten);
        return true;
      }
      return false;
    };

    // Khi soi-tay.html xoay sung bang tay (khong qua gun.js), giu mat lop anh huong thang camera
    if (opts.chuDong) {
      rigRoot.rotation.set(0, 0, 0);
    } else {
      rigRoot.rotation.set(-group.rotation.x, -group.rotation.y, -group.rotation.z);
    }

    let rem = Math.min(Math.max(dt || 0, 0), 0.1);
    const maxStep = 1 / 240;
    while (rem > 1e-6) {
      const h = rem > maxStep ? maxStep : rem;
      velZ += (-520 * kickZ - 23 * velZ) * h;
      kickZ += velZ * h;
      velX += (-480 * kickX - 22 * velX) * h;
      kickX += velX * h;
      velY += (-500 * kickY - 23 * velY) * h;
      kickY += velY * h;
      velRoll += (-400 * roll - 20 * velRoll) * h;
      roll += velRoll * h;
      rem -= h;
    }
    kickZ = Math.max(-0.04, Math.min(MAX_KICK_Z, kickZ));
    kickX = Math.max(-0.04, Math.min(MAX_KICK_X, kickX));
    kickY = Math.max(-MAX_KICK_Y, Math.min(0.025, kickY));
    roll = Math.max(-MAX_ROLL, Math.min(0.11, roll));
    nay *= Math.exp(-dt * 9);
    tuSlam += dt;

    if (t == null) {
      datPin(pinCu, 0, 0, 0, 0, 1, 0.35 + 0.65 * dan);
      pinCu.visible = true;
      pinMoi.visible = false;
    } else {
      if (truoc == null) opts.su?.('thao');
      bao(0.19, 'rutra');
      if (bao(0.64, 'cam')) {
        tuSlam = 0;
        nay = 1;
      }
      bao(0.69, 'sac');
      if (bao(0.80, 'len')) nay = 0.45;

      // Bang cu: truot xuong theo truc khe cam roi roi va mo dan
      const a = em(doan(t, 0.17, 0.28));
      const b = doan(t, 0.28, 0.54);
      pinCu.visible = t < 0.54;
      datPin(pinCu, -0.05 * a - 0.16 * b, -0.17 * a - 0.34 * b, 0, 0.18 * a + 1.35 * b, 1 - b * b, 0.30 * (1 - b));

      // Bang moi: dua tu duoi len, dung 1 nhip roi dong manh vao khe o t = 0.64
      const c = raNhanh(doan(t, 0.36, 0.57));
      const d = doan(t, 0.585, 0.64) ** 2;
      pinMoi.visible = t >= 0.35;
      datPin(pinMoi, -0.10 * (1 - c), -0.44 * (1 - c) - 0.085 * (1 - d), 0, -0.22 * (1 - c), kep(doan(t, 0.35, 0.44)), 1);
    }
    truoc = t;

    // Anh sang phan chieu nhe len than sung khi vua ban
    if (firing) gunMat.color.setRGB(cfgHien.anhBan[0], cfgHien.anhBan[1], cfgHien.anhBan[2]);
    else gunMat.color.setRGB(1.0, 1.0, 1.0);

    // Hieu ung lap bang ngan 0.18s tai dung khe cam
    const u = tuSlam / 0.18;
    const con = u < 1;
    vong.visible = chop.visible = tia.visible = con;
    if (con) {
      vong.scale.setScalar(0.06 + raNhanh(u) * 0.16);
      vong.material.opacity = 0.55 * (1 - u) ** 1.4;
      chop.scale.setScalar(0.16 * (1 - u * 0.5));
      chop.material.opacity = 0.60 * (1 - u) ** 2;
      chop.material.rotation = u * 0.8;
      tia.material.opacity = 0.90 * (1 - u);
      for (let i = 0; i < SO_TIA; i++) {
        const rDist = 0.02 + raNhanh(u) * (0.09 + (i % 3) * 0.028);
        vt.set(slotX + huong[i].x * rDist, slotY + huong[i].y * rDist, 0.026);
        qt.setFromUnitVectors(Y1, huong[i]);
        st.set(1, 1.0 - u * 0.65, 1);
        tia.setMatrixAt(i, mt.compose(vt, qt, st));
      }
      tia.instanceMatrix.needsUpdate = true;
    }

    // Giat & nay (chu y: khong che tam man hinh)
    recoilRoot.position.set(
      Math.sin(time * 1.45) * 0.0028 * amp + kickX,
      Math.cos(time * 2.1) * 0.0024 * amp + nay * 0.032 + kickY,
      kickZ
    );
    recoilRoot.rotation.set(
      0,
      0,
      roll + nay * -0.045 + Math.sin(time * 1.1) * 0.0025 * amp
    );
  }

  return {
    group,
    recoilRoot,
    rigRoot,
    muzzlePoint,
    ejectPoint,
    holoReticle,
    coreGlows,
    anchors,
    magHoldOffset,
    gunWidth: GUN_W,
    gunHeight: GUN_H,
    magWidth: MAG_W,
    magHeight: MAG_H,
    reloadPose,
    pinCu,
    pinMoi,
    setSung,
    layCauHinh,
    resetState,
    triggerRecoil,
    update,
  };
}
