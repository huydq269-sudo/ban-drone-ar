import * as THREE from 'three';

/**
 * Doi tay kieu anh that tach lop (.webp nen trong suot tu Nano Banana):
 *   - sung-tay-trai.webp: tay trai (ao ripstop, dong ho, gang ho ngon 4 gu) nam tay cam truoc
 *   - sung-tay-trai-nap.webp: tay trai cam bang dan rut/lap luc thay dan
 *   - sung-tay-phai.webp: tay phai nam bang, ngon tro o co sung
 */
const kep = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doan = (t, a, b) => kep((t - a) / (b - a));
const em = (x) => x * x * (3 - 2 * x);

function napAnh(ten) {
  const tex = new THREE.TextureLoader().load(new URL(`../../assets/${ten}`, import.meta.url).href);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function taoLopTay(ten, w, h, order, z) {
  const mat = new THREE.MeshBasicMaterial({
    map: napAnh(ten),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = order;
  mesh.position.z = z;
  return { mesh, mat };
}

export function buildHands(kit, sung) {
  const W = sung.gunWidth || 0.72;
  const A = sung.anchors || {
    foregrip: new THREE.Vector3(-0.20, 0, 0),
    mag: new THREE.Vector3(-0.01, -0.13, -0.014),
    grip: new THREE.Vector3(0.13, -0.17, 0),
    charge: new THREE.Vector3(-0.11, 0.14, 0.01),
  };
  const cha = sung.rigRoot || sung.recoilRoot;

  // Kich thuoc va diem neo moi sau khi keo dai 3 ong tay ao xuong qua mep duoi man hinh
  const L_W = W * 0.6300;
  const L_H = L_W * (1150 / 665);
  const LN_W = W * 0.7409;
  const LN_H = LN_W * (1300 / 881);
  const R_W = W * 0.6353;
  const R_H = R_W * (913 / 960);

  // Offset tu tam anh toi diem nam thuc (giu khit voi tay cam, bang dan, co sung)
  const L_OFF_X = (0.5 - 0.8631) * L_W;
  const L_OFF_Y = (0.0390 - 0.5) * L_H;
  const LN_OFF_X = (0.5 - 0.8028) * LN_W;
  const LN_OFF_Y = (0.0726 - 0.5) * LN_H;
  const R_OFF_X = (0.5 - 0.1478) * R_W;
  const R_OFF_Y = (0.1909 - 0.5) * R_H;

  const gTrai = new THREE.Group();
  const cangTrai = new THREE.Group();
  const lopTrai = taoLopTay('sung-tay-trai.webp', L_W, L_H, 3, 0.012);
  lopTrai.mesh.position.set(L_OFF_X, L_OFF_Y, 0.012);
  gTrai.add(lopTrai.mesh);
  cha.add(gTrai, cangTrai);

  const gTraiNap = new THREE.Group();
  const lopTraiNap = taoLopTay('sung-tay-trai-nap.webp', LN_W, LN_H, 4, 0.016);
  lopTraiNap.mesh.position.set(LN_OFF_X, LN_OFF_Y, 0.016);
  gTraiNap.add(lopTraiNap.mesh);
  gTraiNap.visible = false;
  cha.add(gTraiNap);

  const gPhai = new THREE.Group();
  const cangPhai = new THREE.Group();
  const lopPhai = taoLopTay('sung-tay-phai.webp', R_W, R_H, 5, 0.020);
  lopPhai.mesh.position.set(R_OFF_X, R_OFF_Y, 0.020);
  gPhai.add(lopPhai.mesh);
  cha.add(gPhai, cangPhai);

  gTrai.position.set(A.foregrip.x, A.foregrip.y, 0);
  gPhai.position.set(A.grip.x, A.grip.y, 0);

  const tam = new THREE.Vector3();
  const tam2 = new THREE.Vector3();
  const _fg = new THREE.Vector3(A.foregrip.x, A.foregrip.y, 0);
  const _chg = new THREE.Vector3(A.charge.x, A.charge.y, 0);
  const _magHold = new THREE.Vector3();

  // Nam vao nua duoi cua bang dan / trong dan / binh nang luong tuy theo khau dang cam
  function theoPin(pin, ra) {
    const lech = sung.magHoldOffset;
    ra.set(
      pin.position.x + (lech ? lech.x : 0),
      pin.position.y + (lech ? lech.y : -0.020),
      0
    );
    return ra;
  }

  /** t: null hoac 0..1 tien do thay bang; coPull: 0..1 bop co; tre: { x, z, dz } */
  function update(t, _khuyuTrai, _khuyuPhai, coPull = 0, tre = null) {
    const c = kep(coPull, 0, 1);
    const tx = tre ? kep(tre.z || 0, -0.025, 0.025) * 0.28 : 0;
    const ty = tre ? kep(tre.x || 0, -0.025, 0.025) * 0.28 : 0;

    // Doc dong diem neo tu sung de doi sung (vd: dai bac dich tay cam truoc) cap nhat ngay
    _fg.set(A.foregrip.x, A.foregrip.y, 0);
    _chg.set(A.charge.x, A.charge.y, 0);

    // Tay phai luon nam bang sung, co nhe theo nhip bop co va tre luc giat
    gPhai.position.set(A.grip.x + c * 0.005 + tx, A.grip.y + c * 0.004 + ty, 0);
    gPhai.rotation.set(0, 0, -c * 0.030);

    if (t == null) {
      gTrai.visible = true;
      gTraiNap.visible = false;
      gTrai.position.set(_fg.x + tx * 0.85, _fg.y + ty * 0.85, 0);
      gTrai.rotation.set(0, 0, tx * 0.35);
      lopTrai.mat.opacity = 1;
    } else if (t < 0.15) {
      // Dua tay trai tu tay cam truoc toi bang dan cu
      const u = em(doan(t, 0.015, 0.145));
      theoPin(sung.pinCu, _magHold);
      tam.lerpVectors(_fg, _magHold, u);
      gTrai.visible = u < 0.55;
      gTraiNap.visible = u >= 0.45;
      gTrai.position.copy(tam);
      gTraiNap.position.copy(tam);
      lopTrai.mat.opacity = 1;
      lopTraiNap.mat.opacity = 1;
      gTraiNap.rotation.set(0, 0, -0.08 * (1 - u));
    } else if (t < 0.28) {
      // Rut bang cu xuong
      gTrai.visible = false;
      gTraiNap.visible = true;
      theoPin(sung.pinCu, _magHold);
      gTraiNap.position.copy(_magHold);
      gTraiNap.rotation.set(0, 0, sung.pinCu.rotation.z * 0.35);
    } else if (t < 0.36) {
      // Tha bang cu, chuyen sang don bang moi
      const u = em(doan(t, 0.28, 0.36));
      theoPin(sung.pinCu, tam);
      theoPin(sung.pinMoi, tam2);
      gTrai.visible = false;
      gTraiNap.visible = true;
      gTraiNap.position.lerpVectors(tam, tam2, u);
      gTraiNap.rotation.set(0, 0, -0.05 * u);
    } else if (t < 0.665) {
      // Dua bang moi len va dong manh vao khe o t = 0.64
      gTrai.visible = false;
      gTraiNap.visible = true;
      theoPin(sung.pinMoi, _magHold);
      gTraiNap.position.copy(_magHold);
      gTraiNap.rotation.set(0, 0, sung.pinMoi.rotation.z * 0.35);
    } else if (t < 0.725) {
      // Nho tay len can keo khoa nong
      const u = em(doan(t, 0.665, 0.72));
      theoPin(sung.pinMoi, tam);
      gTrai.visible = false;
      gTraiNap.visible = true;
      gTraiNap.position.lerpVectors(tam, _chg, u);
      gTraiNap.position.x -= Math.sin(u * Math.PI) * 0.035;
      gTraiNap.rotation.set(0, 0, 0.06 * u);
    } else if (t < 0.79) {
      // Keo khoa nong ve sau mot nhip sac net
      const pull = 1 - (1 - doan(t, 0.725, 0.785)) ** 2;
      gTrai.visible = false;
      gTraiNap.visible = true;
      gTraiNap.position.set(_chg.x + pull * 0.052, _chg.y - pull * 0.016, 0);
      gTraiNap.rotation.set(0, 0, 0.06);
    } else {
      // Quay lai nam tay cam truoc
      const u = em(doan(t, 0.79, 0.93));
      tam.set(_chg.x + 0.052, _chg.y - 0.016, 0);
      gTrai.visible = u >= 0.55;
      gTraiNap.visible = u < 0.55;
      gTraiNap.position.lerpVectors(tam, _fg, u);
      gTrai.position.lerpVectors(tam, _fg, u);
      gTraiNap.rotation.set(0, 0, 0.06 * (1 - u));
      gTrai.rotation.set(0, 0, 0);
    }
  }

  return {
    update,
    trai: { g: gTrai, cang: cangTrai, nap: gTraiNap },
    phai: { g: gPhai, cang: cangPhai },
  };
}
