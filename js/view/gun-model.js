import * as THREE from 'three';

/**
 * Khau sung kieu anh that tach lop (.webp nen trong suot tu Nano Banana).
 * Giu nguyen ten ham buildGun(kit), cac moc thay dan (rutra 0.19, cam 0.64, sac 0.69, len 0.80)
 * va giao dien tra ve tuong thich hoan toan voi gun.js va soi-tay.html.
 */
const GUN_W = 0.72;
const GUN_H = GUN_W * (714 / 920);
const MAG_W = GUN_W * 0.168;
const MAG_H = MAG_W * (480 / 292);

const ANCHORS = {
  muzzle: new THREE.Vector3(-0.472 * GUN_W, 0.398 * GUN_H, 0.018),
  eject: new THREE.Vector3(0.085 * GUN_W, 0.245 * GUN_H, 0.020),
  foregrip: new THREE.Vector3(-0.282 * GUN_W, 0.012 * GUN_H, 0),
  mag: new THREE.Vector3(-0.014 * GUN_W, -0.212 * GUN_H, -0.014),
  grip: new THREE.Vector3(0.167 * GUN_W, -0.286 * GUN_H, 0),
  charge: new THREE.Vector3(-0.155 * GUN_W, 0.248 * GUN_H, 0.010),
};

function napAnh(ten) {
  const tex = new THREE.TextureLoader().load(new URL(`../../assets/${ten}`, import.meta.url).href);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

  const thanTex = napAnh('sung-than.webp');
  const bangTex = napAnh('sung-bang.webp');

  const gunMat = new THREE.MeshBasicMaterial({
    map: thanTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  gunMat.forceSinglePass = true;
  const gunMesh = new THREE.Mesh(new THREE.PlaneGeometry(GUN_W, GUN_H), gunMat);
  gunMesh.name = 'gun_photo_body';
  gunMesh.renderOrder = 2;
  rigRoot.add(gunMesh);

  // Bang dan dat phia sau than sung (z < 0, renderOrder 1) de khi truot len/xuong chui gon vao khe
  const magGeo = new THREE.PlaneGeometry(MAG_W, MAG_H);
  function taoPin() {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({
      map: bangTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    m.forceSinglePass = true;
    const mesh = new THREE.Mesh(magGeo, m);
    mesh.renderOrder = 1;
    g.add(mesh);
    g.userData = { m, q: { material: { opacity: 0 } } };
    rigRoot.add(g);
    return g;
  }
  const pinCu = taoPin();
  const pinMoi = taoPin();
  pinMoi.visible = false;

  const O_PIN = ANCHORS.mag;
  function datPin(g, x, y, z, rz, doMo, sang) {
    g.position.set(O_PIN.x + x, O_PIN.y + y, O_PIN.z + z);
    g.rotation.set(0, 0, -0.02 + rz);
    g.userData.m.opacity = doMo;
    g.userData.m.color.setScalar(0.55 + 0.45 * sang);
  }

  // Diem dau nong va khe hat vo chinh xac tren lop anh sung
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.copy(ANCHORS.muzzle);
  rigRoot.add(muzzlePoint);

  const ejectPoint = new THREE.Object3D();
  ejectPoint.name = 'EjectPoint';
  ejectPoint.position.copy(ANCHORS.eject);
  rigRoot.add(ejectPoint);

  // Giua hai ham tuong thich (holoReticle nam san trong anh sung-than.webp)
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
    x.position.set(O_PIN.x, O_PIN.y + MAG_H * 0.16, 0.024);
    x.renderOrder = 6;
    x.visible = false;
    rigRoot.add(x);
    return x;
  };
  const vong = vat(kit.textures.shockwaveRing, THREE.AdditiveBlending);
  const chop = vat(kit.textures.sparkBurst, THREE.AdditiveBlending);
  vong.material.color.set(0x7df6ff);
  chop.material.color.set(0xc8f4f8);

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

  function triggerRecoil(amount = 1.0) {
    shotNum++;
    const dir = shotNum % 2 === 0 ? -1 : -0.7;
    kickZ = Math.min(0.145 * amount, kickZ * 0.22 + 0.115 * amount);
    velZ = 0.55 * amount;
    kickX = Math.min(0.068 * amount, kickX * 0.20 + 0.052 * amount);
    velX = 0.24 * amount;
    kickY = Math.max(-0.045 * amount, kickY * 0.20 - 0.024 * amount);
    velY = -0.10 * amount;
    roll = Math.max(-0.095 * amount, Math.min(0.095 * amount, roll * 0.22 + dir * 0.068 * amount));
    velRoll = dir * 0.26 * amount;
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

    // Anh sang am phan chieu nhe len than sung khi vua ban
    if (firing) gunMat.color.setRGB(1.0, 0.92, 0.82);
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
        vt.set(O_PIN.x + huong[i].x * rDist, O_PIN.y + MAG_H * 0.16 + huong[i].y * rDist, 0.026);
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
    anchors: ANCHORS,
    gunWidth: GUN_W,
    gunHeight: GUN_H,
    magWidth: MAG_W,
    magHeight: MAG_H,
    reloadPose,
    pinCu,
    pinMoi,
    triggerRecoil,
    update,
  };
}
