import * as THREE from 'three';

/**
 * Kho 4 khau sung kieu anh that tach lop (.webp nen trong suot):
 *   - truong: sung truong plasma xanh cyan (giu nguyen goc)
 *   - hoacai: sung hoa cai hai nong cam lua, bang trong tron
 *   - may: sung may sau nong xoay Gatling xanh la neon, hop dan vuong to
 *   - phao: dai bac nang luong tim dien, binh nang luong tru
 * Giu nguyen ten ham buildGun(kit), cac moc thay dan (0.19 / 0.64 / 0.69 / 0.80)
 * va giao dien tra ve tuong thich hoan toan voi gun.js, hands.js va cac trang soi.
 */
const GUN_W = 0.72;
const GH_T = GUN_W * (714 / 920);
const GH_H = GUN_W * (706 / 919);
const PW_P = GUN_W * (996 / 920) * 0.96;
const PH_P = PW_P * (738 / 996);
const MW_M = 0.81; // 0.92 thi dau nong lech han sang trai tam ngam, tia dan bay xien
const MH_M = MW_M * (615 / 1040);

const TRUONG_GRIP_X = 0.167 * GUN_W;
const TRUONG_GRIP_Y = -0.286 * GH_T;
const MAY_BX = TRUONG_GRIP_X - (0.7203 - 0.5) * MW_M;
const MAY_BY = TRUONG_GRIP_Y - (0.5 - 0.7690) * MH_M;
const PHAO_BX = -0.025;
const PHAO_BY = 0.008;

// Can tinh chinh xac hop dan sung may tren anh da xoay (tu bbox crop_b -> crop_m)
const MAY_MAG_W = MW_M * (258 / 1040);
const MAY_MAG_H = MW_M * (238 / 1040);
const MAY_MAG_DX = (57.5 / 2011) * MW_M;
const MAY_MAG_DY = (-332.5 / 1190) * MH_M;

const CAU_HINH = {
  truong: {
    bodyW: GUN_W,
    bodyH: GH_T,
    bodyX: 0,
    bodyY: 0,
    magW: GUN_W * 0.168,
    magH: GUN_W * 0.168 * (480 / 292),
    magRot: -0.02,
    flashTint: [1.0, 0.92, 0.82],
    slamRing: 0x7df6ff,
    slamSpark: 0xc8f4f8,
    anchors: {
      muzzle: new THREE.Vector3(-0.472 * GUN_W, 0.398 * GH_T, 0.018),
      eject: new THREE.Vector3(0.085 * GUN_W, 0.245 * GH_T, 0.020),
      foregrip: new THREE.Vector3(-0.282 * GUN_W, 0.012 * GH_T, 0),
      mag: new THREE.Vector3(-0.014 * GUN_W, -0.212 * GH_T, -0.014),
      grip: new THREE.Vector3(TRUONG_GRIP_X, TRUONG_GRIP_Y, 0),
      charge: new THREE.Vector3(-0.155 * GUN_W, 0.248 * GH_T, 0.010),
    },
  },
  hoacai: {
    bodyW: GUN_W,
    bodyH: GH_H,
    bodyX: 0,
    bodyY: 0,
    magW: GUN_W * 0.233,
    magH: GUN_W * 0.233 * (251 / 214),
    magRot: 0,
    flashTint: [1.0, 0.86, 0.72],
    slamRing: 0xff8a2a,
    slamSpark: 0xffd088,
    anchors: {
      muzzle: new THREE.Vector3(-0.442 * GUN_W, 0.356 * GH_H, 0.018),
      eject: new THREE.Vector3(0.068 * GUN_W, 0.245 * GH_H, 0.020),
      foregrip: new THREE.Vector3(-0.282 * GUN_W, 0.012 * GH_H, 0),
      mag: new THREE.Vector3(-0.0528 * GUN_W, -0.1537 * GH_H, -0.014),
      grip: new THREE.Vector3(TRUONG_GRIP_X, TRUONG_GRIP_Y, 0),
      charge: new THREE.Vector3(-0.155 * GUN_W, 0.248 * GH_H, 0.010),
    },
  },
  may: {
    bodyW: MW_M,
    bodyH: MH_M,
    bodyX: MAY_BX,
    bodyY: MAY_BY,
    magW: MAY_MAG_W,
    magH: MAY_MAG_H,
    magRot: 0,
    flashTint: [0.94, 1.0, 0.90],
    slamRing: 0x4dff6a,
    slamSpark: 0xc8ffbe,
    anchors: {
      muzzle: new THREE.Vector3((0.068 - 0.5) * MW_M + MAY_BX, (0.5 - 0.115) * MH_M + MAY_BY, 0.018),
      eject: new THREE.Vector3((0.640 - 0.5) * MW_M + MAY_BX, (0.5 - 0.505) * MH_M + MAY_BY, 0.020),
      foregrip: new THREE.Vector3((0.395 - 0.5) * MW_M + MAY_BX, (0.5 - 0.558) * MH_M + MAY_BY, 0),
      mag: new THREE.Vector3(MAY_BX + MAY_MAG_DX, MAY_BY + MAY_MAG_DY, -0.014),
      grip: new THREE.Vector3(TRUONG_GRIP_X, TRUONG_GRIP_Y, 0),
      charge: new THREE.Vector3((0.760 - 0.5) * MW_M + MAY_BX, (0.5 - 0.450) * MH_M + MAY_BY, 0.010),
    },
  },
  phao: {
    bodyW: PW_P,
    bodyH: PH_P,
    bodyX: PHAO_BX,
    bodyY: PHAO_BY,
    magW: PW_P * 0.195,
    magH: PW_P * 0.195 * (169 / 194),
    magRot: 0,
    flashTint: [0.92, 0.80, 1.0],
    slamRing: 0xb968ff,
    slamSpark: 0xe6c8ff,
    anchors: {
      muzzle: new THREE.Vector3((0.042 - 0.5) * PW_P + PHAO_BX, (0.5 - 0.165) * PH_P + PHAO_BY, 0.018),
      eject: new THREE.Vector3(0.060 * PW_P + PHAO_BX, 0.245 * PH_P + PHAO_BY, 0.020),
      foregrip: new THREE.Vector3(-0.268 * PW_P + PHAO_BX, 0.018 * PH_P + PHAO_BY, 0),
      mag: new THREE.Vector3(-0.0261 * PW_P + PHAO_BX, -0.1321 * PH_P + PHAO_BY, -0.014),
      grip: new THREE.Vector3(TRUONG_GRIP_X, TRUONG_GRIP_Y, 0),
      charge: new THREE.Vector3(-0.155 * PW_P + PHAO_BX, 0.248 * PH_P + PHAO_BY, 0.010),
    },
  },
};

const IDS = ['truong', 'hoacai', 'may', 'phao'];

function napUrl(url) {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Tao san vet mo chuyen dong xoay nong cho sung may (khong ton anh ngoai)
function taoAnhNongXoay() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const bands = [
    [0.10, 'rgba(20,24,30,0.48)'],
    [0.24, 'rgba(185,198,212,0.52)'],
    [0.38, 'rgba(32,38,46,0.54)'],
    [0.54, 'rgba(210,222,235,0.46)'],
    [0.70, 'rgba(26,32,40,0.52)'],
    [0.86, 'rgba(160,174,190,0.44)'],
  ];
  for (const [fy, col] of bands) {
    const y = fy * S;
    const gr = g.createLinearGradient(0, y - 9, 0, y + 9);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, y - 9, S, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function buildGun(kit) {
  const group = new THREE.Group();
  group.name = 'PhotoRailgun';

  const recoilRoot = new THREE.Group();
  group.add(recoilRoot);

  const rigRoot = new THREE.Group();
  rigRoot.name = 'PhotoRigRoot';
  recoilRoot.add(rigRoot);

  // Ghi ro tung duong dan literal de static.test.js kiem tra chinh xac hoa/thuong va ton tai file
  const texMap = {
    truong: {
      than: napUrl(new URL('../../assets/sung-than.webp', import.meta.url).href),
      bang: napUrl(new URL('../../assets/sung-bang.webp', import.meta.url).href),
    },
    hoacai: {
      than: napUrl(new URL('../../assets/sung-hoacai.webp', import.meta.url).href),
      bang: napUrl(new URL('../../assets/sung-hoacai-bang.webp', import.meta.url).href),
    },
    may: {
      than: napUrl(new URL('../../assets/sung-may.webp', import.meta.url).href),
      bang: napUrl(new URL('../../assets/sung-may-bang.webp', import.meta.url).href),
    },
    phao: {
      than: napUrl(new URL('../../assets/sung-phao.webp', import.meta.url).href),
      bang: napUrl(new URL('../../assets/sung-phao-bang.webp', import.meta.url).href),
    },
  };

  // Diem neo song duoc cap nhat tai cho khi doi sung (khong cap phat object moi)
  const ANCHORS = {
    muzzle: CAU_HINH.truong.anchors.muzzle.clone(),
    eject: CAU_HINH.truong.anchors.eject.clone(),
    foregrip: CAU_HINH.truong.anchors.foregrip.clone(),
    mag: CAU_HINH.truong.anchors.mag.clone(),
    grip: CAU_HINH.truong.anchors.grip.clone(),
    charge: CAU_HINH.truong.anchors.charge.clone(),
  };

  const bodies = {};
  const bodyMats = {};
  for (const id of IDS) {
    const cfg = CAU_HINH[id];
    const m = new THREE.MeshBasicMaterial({
      map: texMap[id].than,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    m.forceSinglePass = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.bodyW, cfg.bodyH), m);
    mesh.name = `gun_photo_${id}`;
    mesh.renderOrder = 2;
    mesh.position.set(cfg.bodyX, cfg.bodyY, 0);
    mesh.visible = id === 'truong';
    rigRoot.add(mesh);
    bodies[id] = mesh;
    bodyMats[id] = m;
  }

  // Lop mo xoay tren cum 6 nong cua sung may, chi hien khi dang ban
  const spinTex = taoAnhNongXoay();
  const spinMat = new THREE.MeshBasicMaterial({
    map: spinTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  spinMat.forceSinglePass = true;
  const barrelLen = Math.hypot((0.285 - 0.085) * MW_M, (0.265 - 0.145) * MH_M);
  const barrelAng = Math.atan2((0.145 - 0.265) * MH_M, (0.085 - 0.285) * MW_M);
  const spinMesh = new THREE.Mesh(new THREE.PlaneGeometry(barrelLen, 0.078 * MW_M), spinMat);
  spinMesh.position.set(
    (0.185 - 0.5) * MW_M + MAY_BX,
    (0.5 - 0.205) * MH_M + MAY_BY,
    0.006
  );
  spinMesh.rotation.z = barrelAng;
  spinMesh.renderOrder = 3;
  spinMesh.visible = false;
  rigRoot.add(spinMesh);

  // Bang dan dat phia sau than sung (z < 0, renderOrder 1) de khi truot len/xuong chui gon vao khe
  function taoPin() {
    const g = new THREE.Group();
    const meshes = {};
    const mats = {};
    for (const id of IDS) {
      const cfg = CAU_HINH[id];
      const m = new THREE.MeshBasicMaterial({
        map: texMap[id].bang,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      m.forceSinglePass = true;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.magW, cfg.magH), m);
      mesh.renderOrder = 1;
      mesh.visible = id === 'truong';
      g.add(mesh);
      meshes[id] = mesh;
      mats[id] = m;
    }
    g.userData = { m: mats.truong, meshes, mats, q: { material: { opacity: 0 } } };
    rigRoot.add(g);
    return g;
  }
  const pinCu = taoPin();
  const pinMoi = taoPin();
  pinMoi.visible = false;

  // Diem dau nong va khe hat vo chinh xac tren khau sung dang cam
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.copy(ANCHORS.muzzle);
  rigRoot.add(muzzlePoint);

  const ejectPoint = new THREE.Object3D();
  ejectPoint.name = 'EjectPoint';
  ejectPoint.position.copy(ANCHORS.eject);
  rigRoot.add(ejectPoint);

  const holoReticle = new THREE.Object3D();
  holoReticle.visible = false;
  rigRoot.add(holoReticle);
  const coreGlows = [];

  const O_PIN = ANCHORS.mag;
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
    x.position.set(O_PIN.x, O_PIN.y + CAU_HINH.truong.magH * 0.16, 0.024);
    x.renderOrder = 6;
    x.visible = false;
    rigRoot.add(x);
    return x;
  };
  const vong = vat(kit.textures.shockwaveRing, THREE.AdditiveBlending);
  const chop = vat(kit.textures.sparkBurst, THREE.AdditiveBlending);
  vong.material.color.setHex(CAU_HINH.truong.slamRing);
  chop.material.color.setHex(CAU_HINH.truong.slamSpark);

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

  const kep = (x) => Math.min(1, Math.max(0, x));
  const doan = (t, a, b) => kep((t - a) / (b - a));
  const em = (x) => x * x * (3 - 2 * x);
  const raNhanh = (x) => 1 - (1 - x) ** 3;

  let activeId = 'truong';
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
  let spinSpeed = 0;

  function datPin(g, x, y, z, rz, doMo, sang) {
    const cfg = CAU_HINH[activeId];
    g.position.set(O_PIN.x + x, O_PIN.y + y, O_PIN.z + z);
    g.rotation.set(0, 0, cfg.magRot + rz);
    const mat = g.userData.m;
    mat.opacity = doMo;
    mat.color.setScalar(0.55 + 0.45 * sang);
  }

  function datSung(ten) {
    const id = Object.hasOwn(CAU_HINH, ten) ? ten : 'truong';
    if (id === activeId && bodies[id].visible) return activeId;
    activeId = id;
    const cfg = CAU_HINH[id];
    for (const k of IDS) {
      const hien = k === id;
      bodies[k].visible = hien;
      pinCu.userData.meshes[k].visible = hien;
      pinMoi.userData.meshes[k].visible = hien;
    }
    pinCu.userData.m = pinCu.userData.mats[id];
    pinMoi.userData.m = pinMoi.userData.mats[id];
    ANCHORS.muzzle.copy(cfg.anchors.muzzle);
    ANCHORS.eject.copy(cfg.anchors.eject);
    ANCHORS.foregrip.copy(cfg.anchors.foregrip);
    ANCHORS.mag.copy(cfg.anchors.mag);
    ANCHORS.grip.copy(cfg.anchors.grip);
    ANCHORS.charge.copy(cfg.anchors.charge);
    muzzlePoint.position.copy(ANCHORS.muzzle);
    ejectPoint.position.copy(ANCHORS.eject);
    vong.position.set(O_PIN.x, O_PIN.y + cfg.magH * 0.16, 0.024);
    chop.position.set(O_PIN.x, O_PIN.y + cfg.magH * 0.16, 0.024);
    vong.material.color.setHex(cfg.slamRing);
    chop.material.color.setHex(cfg.slamSpark);
    if (id !== 'may') spinMesh.visible = false;
    datPin(pinCu, 0, 0, 0, 0, 1, 1);
    return activeId;
  }

  function huyNap() {
    truoc = null;
    tuSlam = 9;
    nay = 0;
    vong.visible = chop.visible = tia.visible = false;
    pinCu.visible = true;
    pinMoi.visible = false;
    datPin(pinCu, 0, 0, 0, 0, 1, 1);
  }

  function resetState() {
    kickZ = velZ = kickX = velX = kickY = velY = roll = velRoll = 0;
    shotNum = 0;
    spinSpeed = 0;
    spinMesh.visible = false;
    huyNap();
    recoilRoot.position.set(0, 0, 0);
    recoilRoot.rotation.set(0, 0, 0);
  }

  function triggerRecoil(amount = 1.0, loai = activeId) {
    shotNum++;
    if (loai === 'may') {
      spinSpeed = Math.min(1, spinSpeed + 0.55);
      const dir = shotNum % 2 === 0 ? -1 : 1;
      kickZ = Math.min(0.065 * amount, kickZ * 0.25 + 0.052 * amount);
      velZ = 0.22 * amount;
      kickX = Math.max(-0.028 * amount, Math.min(0.028 * amount, kickX * 0.15 + dir * 0.014 * amount));
      velX = dir * 0.06 * amount;
      kickY = Math.max(-0.020 * amount, kickY * 0.15 - 0.010 * amount);
      velY = -0.04 * amount;
      roll = Math.max(-0.030 * amount, Math.min(0.030 * amount, roll * 0.18 + dir * 0.018 * amount));
      velRoll = dir * 0.08 * amount;
      return;
    }
    const dir = shotNum % 2 === 0 ? -1 : -0.7;
    kickZ = Math.min(0.165 * amount, kickZ * 0.22 + 0.115 * amount);
    velZ = 0.55 * amount;
    kickX = Math.min(0.075 * amount, kickX * 0.20 + 0.052 * amount);
    velX = 0.24 * amount;
    kickY = Math.max(-0.052 * amount, kickY * 0.20 - 0.024 * amount);
    velY = -0.10 * amount;
    roll = Math.max(-0.115 * amount, Math.min(0.115 * amount, roll * 0.22 + dir * 0.068 * amount));
    velRoll = dir * 0.26 * amount;
  }

  function reloadPose(t) {
    return t == null ? 0 : em(doan(t, 0, 0.17)) * (1 - em(doan(t, 0.87, 1)));
  }

  /** opts: { firing, ads, dan, nap, coPull, chuDong, sung, su(ten) } */
  function update(dt, time, opts = {}) {
    if (opts.sung && opts.sung !== activeId) datSung(opts.sung);
    const firing = Boolean(opts.firing);
    const amp = opts.ads ? 0.35 : 1;
    const t = opts.nap ?? null;
    const dan = opts.dan ?? 1;
    const cfg = CAU_HINH[activeId];
    const qua = (m) => t != null && truoc != null && truoc < m && t >= m;
    const bao = (m, ten) => {
      if (qua(m)) {
        opts.su?.(ten);
        return true;
      }
      return false;
    };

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
    nay *= Math.exp(-dt * 9);
    tuSlam += dt;

    // Hieu ung quay nong cho sung may
    spinSpeed *= Math.exp(-Math.max(dt || 0, 0) * 5.2);
    if (activeId === 'may' && spinSpeed > 0.03) {
      spinMesh.visible = true;
      spinTex.offset.y = (spinTex.offset.y + dt * spinSpeed * 9.5) % 1;
      spinMat.opacity = Math.min(0.32, spinSpeed * 0.30);
    } else {
      spinMesh.visible = false;
    }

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

      const a = em(doan(t, 0.17, 0.28));
      const b = doan(t, 0.28, 0.54);
      pinCu.visible = t < 0.54;
      datPin(pinCu, -0.05 * a - 0.16 * b, -0.17 * a - 0.34 * b, 0, 0.18 * a + 1.35 * b, 1 - b * b, 0.30 * (1 - b));

      const c = raNhanh(doan(t, 0.36, 0.57));
      const d = doan(t, 0.585, 0.64) ** 2;
      pinMoi.visible = t >= 0.35;
      datPin(pinMoi, -0.10 * (1 - c), -0.44 * (1 - c) - 0.085 * (1 - d), 0, -0.22 * (1 - c), kep(doan(t, 0.35, 0.44)), 1);
    }
    truoc = t;

    const curMat = bodyMats[activeId];
    if (firing) curMat.color.setRGB(cfg.flashTint[0], cfg.flashTint[1], cfg.flashTint[2]);
    else curMat.color.setRGB(1.0, 1.0, 1.0);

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
        vt.set(O_PIN.x + huong[i].x * rDist, O_PIN.y + cfg.magH * 0.16 + huong[i].y * rDist, 0.026);
        qt.setFromUnitVectors(Y1, huong[i]);
        st.set(1, 1.0 - u * 0.65, 1);
        tia.setMatrixAt(i, mt.compose(vt, qt, st));
      }
      tia.instanceMatrix.needsUpdate = true;
    }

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
    anchors: ANCHORS,
    gunWidth: GUN_W,
    gunHeight: GH_T,
    magWidth: CAU_HINH.truong.magW,
    magHeight: CAU_HINH.truong.magH,
    reloadPose,
    pinCu,
    pinMoi,
    datSung,
    huyNap,
    resetState,
    triggerRecoil,
    update,
  };
}
