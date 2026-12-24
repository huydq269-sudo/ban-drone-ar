import * as THREE from 'three';
import { buildGun } from './gun-model.js';
import { buildHands } from './hands.js';
import { createCanhTay, LA_TAY } from './canh-tay.js';
import { bakePart, mergeGeometries } from './geom.js';

// Man doc doc len ~20 do (-0.35 rad) nhu anh mau, dau nong o ~37-40% be ngang man hinh, khong che tam
const DOC = {
  fov: 52,
  aspect: 390 / 844,
  pos: [0.16, -0.48, -1.52],
  rot: [0, 0, -0.35],
  nap: [0.14, -0.38, -1.58],
  napRot: [0, 0, -0.26],
  ngam: [-0.035, 0.045],
  trai: [-0.26, -0.82, -1.4],
  phai: [0.42, -0.82, -1.4],
  traiNap: [-0.28, -0.96, -1.4],
  phaiNap: [0.42, -0.92, -1.4],
};
const NGANG = {
  fov: 44,
  aspect: 844 / 390,
  pos: [0.20, -0.34, -1.24],
  rot: [0, 0, -0.14],
  nap: [0.16, -0.26, -1.32],
  napRot: [0, 0, -0.10],
  ngam: [-0.08, 0.035],
  trai: [-0.14, -0.78, -1.1],
  phai: [0.58, -0.76, -1.1],
  traiNap: [-0.24, -0.82, -1.1],
  phaiNap: [0.56, -0.80, -1.1],
};
const SUNG_HOP_LE = { truong: true, hoacai: true, may: true, phao: true, ...LA_TAY };
const THONG_SO_BAN = {
  truong: { giat: 1.0, chopW: 0.40, chopH: 0.40, quang: 0.30, mau: 0xff7a1e, tim: false, khoi: 1.0, vo: true, voScale: 1.0, voY: 1.0, voHot: 0xffe48a, voCool: 0xd69f38 },
  hoacai: { giat: 1.6, chopW: 0.64, chopH: 0.40, quang: 0.46, mau: 0xff6210, tim: false, khoi: 1.35, vo: true, voScale: 1.42, voY: 1.05, voHot: 0xff3b28, voCool: 0xb8100c },
  may: { giat: 0.5, chopW: 0.26, chopH: 0.26, quang: 0.19, mau: 0xffba32, tim: false, khoi: 0.75, vo: true, voScale: 0.72, voY: 0.72, voHot: 0xffe48a, voCool: 0xd69f38, sang: 0.07 },
  phao: { giat: 2.0, chopW: 0.60, chopH: 0.60, quang: 0.48, mau: 0xaa44ff, tim: true, khoi: 1.45, vo: false, voScale: 1.0, voY: 1.0, voHot: 0xffffff, voCool: 0xffffff },
};
const DOI_HA = 0.12;
const DOI_TONG = 0.30;

const rad = THREE.MathUtils.degToRad;
const mix = THREE.MathUtils.lerp;
const kep = THREE.MathUtils.clamp;
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _cCool = new THREE.Color();

function taoAnhLua(kieu, tim = false) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const m = S / 2;
  const tia = (ang, len, w) => {
    g.save();
    g.translate(m, m);
    g.rotate(ang);
    const gr = g.createLinearGradient(0, 0, len, 0);
    if (tim) {
      gr.addColorStop(0.0, 'rgba(255,248,255,1)');
      gr.addColorStop(0.28, 'rgba(222,165,255,0.96)');
      gr.addColorStop(0.62, 'rgba(148,48,255,0.82)');
      gr.addColorStop(1.0, 'rgba(92,10,200,0)');
    } else {
      gr.addColorStop(0.0, 'rgba(255,255,250,1)');
      gr.addColorStop(0.28, 'rgba(255,236,156,0.96)');
      gr.addColorStop(0.62, 'rgba(255,116,22,0.78)');
      gr.addColorStop(1.0, 'rgba(255,70,8,0)');
    }
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-w * 0.25, -w * 0.45);
    g.lineTo(len * 0.48, -w * 0.30);
    g.lineTo(len, 0);
    g.lineTo(len * 0.48, w * 0.30);
    g.lineTo(-w * 0.25, w * 0.45);
    g.closePath();
    g.fill();
    g.restore();
  };
  g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(m, m, 0, m, m, 76);
  if (tim) {
    core.addColorStop(0.0, 'rgba(255,245,255,1)');
    core.addColorStop(0.32, 'rgba(210,145,255,0.92)');
    core.addColorStop(0.65, 'rgba(130,36,245,0.52)');
    core.addColorStop(1.0, 'rgba(72,0,180,0)');
  } else {
    core.addColorStop(0.0, 'rgba(255,255,255,1)');
    core.addColorStop(0.32, 'rgba(255,240,162,0.92)');
    core.addColorStop(0.65, 'rgba(255,120,24,0.45)');
    core.addColorStop(1.0, 'rgba(255,60,0,0)');
  }
  g.fillStyle = core;
  g.fillRect(0, 0, S, S);
  if (kieu === 0) {
    for (const [a, l, w] of [[0.06, 124, 24], [1.62, 118, 22], [3.18, 120, 22], [4.72, 112, 20], [0.82, 80, 14], [2.42, 74, 13], [3.95, 78, 14], [5.48, 70, 12]]) tia(a, l, w);
  } else if (kieu === 1) {
    for (let i = 0; i < 5; i++) tia(i * 1.256 + 0.2, 114 + (i % 2) * 12, 30);
    for (let i = 0; i < 5; i++) tia(i * 1.256 + 0.82, 74, 12);
  } else {
    for (let i = 0; i < 6; i++) tia(i * 1.047 - 0.14, 118 + ((i * 7) % 3) * 8, 20);
    for (let i = 0; i < 6; i++) tia(i * 1.047 + 0.36, 86, 11);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function taoAnhKhoi() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const dom = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(220,224,232,${a})`);
    gr.addColorStop(0.55, `rgba(182,188,198,${a * 0.52})`);
    gr.addColorStop(1, 'rgba(160,166,176,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  };
  dom(62, 66, 46, 0.55);
  dom(48, 52, 30, 0.42);
  dom(78, 56, 32, 0.38);
  dom(64, 42, 26, 0.30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sung cam tay 4 khau: doi sung 0,30s, giat rieng tung khau, lua dau nong, khoi, hat vo (do/dong nho/khong vo), thay dan 0,19/0,64/0,69/0,80. */
export function createGun(kit, onCue) {
  const sung = buildGun(kit);
  const tay = buildHands(kit, sung);
  const root = new THREE.Group();
  const kT = [0, 0, 0];
  const kP = [0, 0, 0];
  root.add(sung.group);
  const canhTay = createCanhTay(kit), oTay = {}, datSung = (ten) => { if (!LA_TAY[ten]) sung.datSung(ten); };
  root.add(canhTay.root);

  const flashTex = [taoAnhLua(0, false), taoAnhLua(1, false), taoAnhLua(2, false)];
  const flashTimTex = [taoAnhLua(0, true), taoAnhLua(1, true), taoAnhLua(2, true)];
  const smokeTex = taoAnhKhoi();

  const chop1 = new THREE.Sprite(new THREE.SpriteMaterial({
    map: kit.textures.glowOrange,
    color: 0xff7a1e,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  const chop2 = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flashTex[0],
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  chop1.renderOrder = 6;
  chop2.renderOrder = 6;
  chop1.visible = chop2.visible = false;
  sung.muzzlePoint.add(chop1, chop2);

  const N_KHOI = 8;
  const khoiMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      depthTest: false,
      color: 0xe2e6ed,
    }),
    N_KHOI
  );
  khoiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  khoiMesh.frustumCulled = false;
  khoiMesh.renderOrder = 7;
  khoiMesh.visible = false;
  khoiMesh.count = 0;
  root.add(khoiMesh);
  const khois = Array.from({ length: N_KHOI }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), rot: 0, w: 0, tuoi: 9, het: 0.55, sc: 1 }));
  let iKhoi = 0;

  // Color vat lieu trang de mau tung vo (dong vang / do hoa cai / dong nho) hien dung qua setColorAt
  const N_VO = 12;
  const voGeo = mergeGeometries([
    bakePart(new THREE.CylinderGeometry(0.0074, 0.0074, 0.0032, 10), { pos: [0, -0.0155, 0] }),
    bakePart(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0026, 10), { pos: [0, -0.0128, 0] }),
    bakePart(new THREE.CylinderGeometry(0.0058, 0.0063, 0.021, 10), { pos: [0, -0.001, 0] }),
    bakePart(new THREE.CylinderGeometry(0.0046, 0.0058, 0.0065, 10), { pos: [0, 0.0125, 0] }),
  ]);
  const voMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.18,
    emissive: 0x3a1004,
    emissiveIntensity: 0.20,
    envMap: kit.envMap,
    envMapIntensity: 1.75,
    depthTest: false,
  });
  const voMesh = new THREE.InstancedMesh(voGeo, voMat, N_VO);
  voMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  voMesh.frustumCulled = false;
  voMesh.renderOrder = 7;
  voMesh.setColorAt(0, _c.setHex(0xffe48a));
  voMesh.visible = false;
  voMesh.count = 0;
  root.add(voMesh);
  const vos = Array.from({ length: N_VO }, () => ({
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
    r: new THREE.Vector3(),
    w: new THREE.Vector3(),
    tuoi: 9,
    het: 0.65,
    sc: 1,
    sy: 1,
    hot: 0xffe48a,
    cool: 0xd69f38,
  }));
  let iVo = 0;

  let bo = DOC;
  let lechX = 0;
  let chop = 0;
  let ngam = 0;
  let khung = 0;
  let dau = 0;
  let lacX = 0;
  let lacY = 0;
  let time = 0;
  let coTruoc = false;
  let coPull = 0;
  let shotIdx = 0;
  let treX = 0;
  let treZ = 0;
  let treDz = 0;
  let dangHien = false;
  let daKhoiTao = false;
  let sungHienTai = 'truong';
  let sungHienThi = 'truong';
  let sungBan = 'truong';
  let dangDoi = false;
  let doiT = 0;
  let dangNapTruoc = false;
  const truoc = new THREE.Quaternion();
  const treObj = { x: 0, z: 0, dz: 0 };

  function chuanTen(ten) {
    return SUNG_HOP_LE[ten] ? ten : 'truong';
  }

  function pointToRootLocal(obj, ra) {
    root.updateMatrixWorld(true);
    obj.getWorldPosition(ra);
    return root.worldToLocal(ra);
  }

  function setAspect(aspect, vFov) {
    bo = aspect < 1 ? DOC : NGANG;
    const t = Math.tan(rad(bo.fov / 2));
    const k = Math.tan(rad(vFov / 2)) / t;
    root.scale.set(k, k, 1);
    lechX = t * -bo.pos[2] * (aspect - bo.aspect) * 0.55;
  }

  function update(state, dt, camera) {
    root.visible = state.phase !== 'menu';
    dangHien = root.visible;
    if (!root.visible) return;
    const dts = Math.min(Math.max(dt || 0, 0), 0.1);
    time += dts;
    chop = Math.max(0, chop - dts * 20);
    coPull *= Math.exp(-26 * dts);
    khung *= Math.exp(-22 * dts);
    dau *= Math.exp(-10 * dts);
    treX *= Math.exp(-14 * dts);
    treZ *= Math.exp(-14 * dts);
    treDz *= Math.exp(-18 * dts);
    ngam += ((state.aiming ? 1 : 0) - ngam) * (1 - Math.exp(-12 * dts));

    // Doc state.sung moi khung hinh; lan dau hoac sau reset thi hien ngay khong dien canh doi
    const mucTieu = chuanTen(state.sung);
    if (!daKhoiTao) {
      daKhoiTao = true;
      sungHienTai = sungHienThi = mucTieu;
      dangDoi = false;
      doiT = 0;
      datSung(mucTieu);
    } else if (mucTieu !== sungHienTai) {
      if (dangNapTruoc) {
        sung.huyNap();
        sungHienTai = sungHienThi = mucTieu;
        datSung(mucTieu);
        dangDoi = false;
        doiT = 0;
        chop = 0;
      } else {
        sung.huyNap();
        sungHienTai = mucTieu;
        // Bam doi don dap: ha tiep tu cho dang dung, khong nhay ve vi tri cam san
        if (!dangDoi) doiT = 0;
        else if (doiT > DOI_HA) doiT = DOI_HA * (1 - (doiT - DOI_HA) / (DOI_TONG - DOI_HA)) ** 1.5;
        dangDoi = true;
        chop = 0;
      }
    }

    let doiY = 0;
    let doiZ = 0;
    let doiRotZ = 0;
    if (dangDoi) {
      doiT += dts;
      if (doiT < DOI_HA) {
        const u = doiT / DOI_HA;
        const e = u * u;
        doiY = -0.52 * e;
        doiZ = 0.10 * e;
        doiRotZ = 0.24 * e;
      } else if (doiT < DOI_TONG) {
        if (sungHienThi !== sungHienTai) {
          sungHienThi = sungHienTai;
          datSung(sungHienThi);
        }
        const u = (doiT - DOI_HA) / (DOI_TONG - DOI_HA);
        const e = 1 - (1 - u) ** 3;
        doiY = -0.52 * (1 - e);
        doiZ = 0.10 * (1 - e);
        doiRotZ = 0.24 * (1 - e);
      } else {
        dangDoi = false;
        doiT = 0;
        if (sungHienThi !== sungHienTai) {
          sungHienThi = sungHienTai;
          datSung(sungHienThi);
        }
      }
    }

    if (coTruoc && dts > 0) {
      _q.copy(truoc).invert().multiply(camera.quaternion);
      const dau2 = _q.w < 0 ? -2 : 2;
      lacX = kep(lacX + kep(_q.y * dau2, -0.2, 0.2) * 0.35, -0.05, 0.05);
      lacY = kep(lacY - kep(_q.x * dau2, -0.2, 0.2) * 0.35, -0.04, 0.04);
    }
    truoc.copy(camera.quaternion);
    coTruoc = true;
    const tat = Math.exp(-9 * dts);
    lacX *= tat;
    lacY *= tat;

    const laTay = Boolean(LA_TAY[sungHienThi]);
    sung.group.visible = !laTay;
    canhTay.root.visible = laTay;
    const nap = !dangDoi && state.reloading ? kep(state.reloadT || 0, 0, 1) : null;
    dangNapTruoc = Boolean(state.reloading) && !dangDoi;
    if (laTay) canhTay.update(dts, Object.assign(oTay, { sung: sungHienThi, doc: bo === DOC, lechX, ngam, lacX, lacY, khung, dau, doiY, doiZ, doiRotZ, dan: (state.ammo || 0) / (state.magSize || 20), nap }));
    const w = laTay ? 0 : sung.reloadPose(nap);
    const ban = !laTay && !dangDoi && chop > 0.02 && !(nap > 0.1);
    const g = sung.group;
    const p = bo.pos;
    const r = bo.rot;
    const n = bo.nap;
    const nr = bo.napRot;
    const rung = Math.sin(time * 46) * dau;

    g.position.set(
      mix(p[0] + lechX + bo.ngam[0] * ngam + lacX, n[0] + lechX * 0.4, w) + (THONG_SO_BAN[sungHienThi]?.sang ?? 0), // nong sung may dai, dich sang phai cho dau nong nam gan duoi tam
      mix(p[1] + bo.ngam[1] * ngam + lacY - khung * 0.012, n[1], w) - dau * 0.02 + doiY,
      mix(p[2], n[2], w) + khung * 0.03 + doiZ
    );
    g.rotation.set(
      mix(r[0], nr[0], w) + lacY * 0.35,
      mix(r[1], nr[1], w) - lacX * 0.35,
      mix(r[2], nr[2], w) + rung * 0.04 - lacX * 0.65 + doiRotZ,
      'YXZ'
    );
    if (!laTay) sung.update(dts, time, {
      firing: ban,
      ads: state.aiming,
      dan: (state.ammo || 0) / (state.magSize || 20),
      nap,
      coPull,
      chuDong: true,
      sung: sungHienThi,
      su: onCue,
    });

    for (let i = 0; i < 3; i++) {
      const l = i ? 0 : lechX;
      kT[i] = mix(bo.trai[i] + l, bo.traiNap[i] + l * 0.4, w);
      kP[i] = mix(bo.phai[i] + l, bo.phaiNap[i] + l * 0.4, w);
    }
    treObj.x = treX;
    treObj.z = treZ;
    treObj.dz = treDz;
    if (!laTay) tay.update(nap, kT, kP, coPull, treObj);

    const tb = THONG_SO_BAN[sungBan] || THONG_SO_BAN.truong;
    chop1.visible = chop2.visible = ban;
    if (ban) {
      const s = (0.85 + 0.42 * chop) * (0.94 + 0.12 * Math.sin(time * 90));
      chop2.scale.set(tb.chopW * s, tb.chopH * s, 1);
      chop2.material.rotation = tb.chopW > tb.chopH * 1.2
        ? (shotIdx % 2 === 0 ? 0.06 : -0.06)
        : (shotIdx * 1.15) + (1 - chop) * 0.55;
      chop2.material.opacity = kep(0.58 + 0.50 * chop, 0, 1);
      chop1.scale.set(tb.quang * s, tb.quang * s, 1);
      chop1.material.map = tb.tim ? kit.textures.glowWhite : kit.textures.glowOrange; // nen cam nhan mau tim ra do
      chop1.material.color.setHex(tb.mau);
      chop1.material.opacity = kep(0.46 + 0.38 * chop, 0, 1);
    }

    let nKhoi = 0;
    for (let i = 0; i < N_KHOI; i++) {
      const k = khois[i];
      if (k.tuoi >= k.het) continue;
      k.tuoi += dts;
      if (k.tuoi < 0 || k.tuoi >= k.het) continue;
      k.p.addScaledVector(k.v, dts);
      k.v.x *= Math.exp(-2.2 * dts);
      k.v.z *= Math.exp(-2.2 * dts);
      k.rot += k.w * dts;
      const u = k.tuoi / k.het;
      const sz = mix(0.08, 0.28, u) * k.sc * (1 - u * 0.20);
      _q.setFromAxisAngle(_v.set(0, 0, 1), k.rot);
      khoiMesh.setMatrixAt(nKhoi++, _m.compose(k.p, _q, _s.set(sz, sz, 1)));
    }
    khoiMesh.count = nKhoi;
    khoiMesh.visible = nKhoi > 0;
    if (nKhoi) {
      khoiMesh.instanceMatrix.needsUpdate = true;
      let maxA = 0;
      for (let i = 0; i < N_KHOI; i++) {
        const k = khois[i];
        if (k.tuoi >= 0 && k.tuoi < k.het) {
          const u = k.tuoi / k.het;
          maxA = Math.max(maxA, 0.38 * Math.sin(u * Math.PI) * (1 - u * 0.35));
        }
      }
      khoiMesh.material.opacity = maxA;
    }

    let nVo = 0;
    for (let i = 0; i < N_VO; i++) {
      const vo = vos[i];
      if (vo.tuoi >= vo.het) continue;
      vo.tuoi += dts;
      if (vo.tuoi >= vo.het) continue;
      vo.v.y -= 7.5 * dts;
      vo.p.addScaledVector(vo.v, dts);
      vo.r.addScaledVector(vo.w, dts);
      const u = vo.tuoi / vo.het;
      const sc = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
      _q.setFromEuler(_e.set(vo.r.x, vo.r.y, vo.r.z));
      voMesh.setMatrixAt(nVo, _m.compose(vo.p, _q, _s.set(vo.sc * sc, vo.sy * sc, vo.sc * sc)));
      _c.setHex(vo.hot).lerp(_cCool.setHex(vo.cool), Math.min(1, u * 1.4));
      voMesh.setColorAt(nVo++, _c);
    }
    voMesh.count = nVo;
    voMesh.visible = nVo > 0;
    if (nVo) {
      voMesh.instanceMatrix.needsUpdate = true;
      voMesh.instanceColor.needsUpdate = true;
    }
  }

  function triggerShot(ev) {
    const ten = ev && SUNG_HOP_LE[ev.sung] ? ev.sung : sungHienTai;
    if (!dangDoi && ten !== sungHienThi) {
      sungHienTai = sungHienThi = ten;
      datSung(ten);
    }
    if (LA_TAY[ten]) { canhTay.ban(ten); chop = 0.5; return; } // chuong tu ve o chuong.js, khong khoi khong vo dan
    const tb = THONG_SO_BAN[ten];
    sungBan = ten;
    chop = 1;
    coPull = 1;
    shotIdx++;
    const amp = mix(1.0, 0.40, ngam);
    sung.triggerRecoil(amp * tb.giat, ten);
    const boAnh = tb.tim ? flashTimTex : flashTex;
    chop2.material.map = boAnh[shotIdx % boAnh.length];

    const dir = shotIdx % 2 === 0 ? -1 : 1;
    if (ten === 'may') {
      treX = kep(treX + dir * 0.006 * amp, -0.012, 0.012);
      treZ = kep(treZ + dir * 0.008 * amp, -0.012, 0.012);
      treDz = kep(treDz - 0.002 * amp, -0.004, 0.004);
    } else {
      treX = kep(treX - 0.025 * amp * Math.min(1.3, tb.giat), -0.025, 0.025);
      treZ = kep(treZ + dir * 0.020 * amp * Math.min(1.3, tb.giat), -0.025, 0.025);
      treDz = kep(treDz - 0.005 * amp, -0.008, 0.008);
    }

    if (dangHien) {
      pointToRootLocal(sung.muzzlePoint, _v);
      for (let i = 0; i < 2; i++) {
        const k = khois[iKhoi = (iKhoi + 1) % N_KHOI];
        k.p.copy(_v);
        k.p.x += (Math.random() - 0.5) * 0.03;
        k.p.y += (Math.random() - 0.5) * 0.02;
        k.v.set((Math.random() - 0.4) * 0.16, 0.34 + Math.random() * 0.20, 0);
        k.rot = Math.random() * 6.283;
        k.w = (Math.random() - 0.5) * 2.4;
        k.tuoi = -0.030 - i * 0.015;
        k.het = 0.55;
        k.sc = tb.khoi;
      }

      if (tb.vo) {
        pointToRootLocal(sung.ejectPoint, _v);
        const vo = vos[iVo = (iVo + 1) % N_VO];
        vo.p.copy(_v);
        const isDoc = bo === DOC;
        vo.v.set(
          isDoc ? 0.16 + Math.random() * 0.18 : 0.72 + Math.random() * 0.30,
          1.40 + Math.random() * 0.30,
          -0.05 + Math.random() * 0.15
        );
        vo.r.set(Math.random() * 6.283, Math.random() * 6.283, Math.random() * 6.283);
        vo.w.set(
          (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 10),
          (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 10),
          (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 8)
        );
        vo.tuoi = 0;
        vo.het = 0.65;
        vo.sc = tb.voScale;
        vo.sy = tb.voY;
        vo.hot = tb.voHot;
        vo.cool = tb.voCool;
      }
    }
  }

  return {
    root,
    setAspect,
    update,
    get chop() {
      return chop;
    },
    triggerShot,
    triggerEmpty() {
      khung = 1;
    },
    triggerHitFlinch() {
      dau = 1;
    },
    getMuzzleWorldPosition: (v) => (LA_TAY[sungHienThi] ? canhTay.nong : sung.muzzlePoint).getWorldPosition(v),
    reset() {
      chop = khung = dau = lacX = lacY = ngam = coPull = treX = treZ = treDz = 0;
      shotIdx = 0;
      coTruoc = false;
      daKhoiTao = false;
      dangDoi = false;
      doiT = 0;
      dangNapTruoc = false;
      sungHienTai = sungHienThi = sungBan = 'truong';
      sung.resetState();
      canhTay.reset();
      sung.datSung('truong');
      for (let i = 0; i < N_KHOI; i++) khois[i].tuoi = 9;
      for (let i = 0; i < N_VO; i++) vos[i].tuoi = 9;
      khoiMesh.count = 0;
      khoiMesh.visible = false;
      voMesh.count = 0;
      voMesh.visible = false;
    },
  };
}
