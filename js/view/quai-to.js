import * as T from 'three';
import { laTo, QUAI_TO, TRUM } from '../core/game.js';
import { O_TO, KHOP_TO } from './quai-to-khop.js';

/**
 * Hai quai to giua ban (camap, bocap), dung toi da 4 con cung luc bang 3 InstancedMesh (khong vuot ngan sach lenh ve).
 * Doc toan bo vi tri o anh va so khop tu quai-to-khop.js (Claude se ghi de file do va assets/quai-to.webp khi co hinh that).
 * Moi manh co rieng vat lieu (khong dung chung voi Mesh thuong). Khong cap phat doi tuong moi moi khung hinh.
 */
const LOAI = Object.keys(QUAI_TO);
const ANH = 2048, O = 512, HUU = Math.PI * 2;
const CHUA = 'bocapchua', laCua = (type) => laTo(type) || type === CHUA; // trum vong 3 la con bo cap phong to
const MAX_CON = 4, MAX_MANH = MAX_CON * 9, MAX_QUANG = MAX_CON * 3, MAX_MAU = MAX_CON * 2;

const DANG = {
  camap: { nhip: 0.9, vai: 0.04, vaiDap: 0.24, khuyu: 0, khuyuDap: 0.2, uon: 0.12, no: '#30e8ff', gian: '#9df7ff', lanh: 1, hp: 0x28ebff, hongY: 0.12, loiTo: 0.46, kim: false },
  bocap: { nhip: 2.1, vai: 0.04, vaiDap: 0.26, khuyu: 0.02, khuyuDap: 0.2, uon: 0.08, no: '#ff8a24', gian: '#ffd060', lanh: 0, hp: 0xff9a30, hongY: 0.02, loiTo: 0.48, kim: true },
};

const kep = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const em = (x) => { x = kep(x); return x * x * (3 - 2 * x); };
const ngau = (i) => Math.sin(i * 12.9898 + 4.1) * 0.5 + Math.sin(i * 78.233) * 0.5;

function anhThay() {
  const c = document.createElement('canvas');
  c.width = c.height = ANH;
  const g = c.getContext('2d');
  LOAI.forEach((loai, i) => {
    for (const [ten, [x, y]] of Object.entries(O_TO)) {
      g.fillStyle = ten === 'than' || ten.startsWith('dau') ? ['#2e6ea6', '#d99824'][i] : '#98a6b5';
      g.beginPath();
      g.ellipse(x * O + O / 2, (y + i * 2) * O + O / 2, O * 0.4, ten.startsWith('canh') ? O * 0.18 : O * 0.38, 0, 0, HUU);
      g.fill();
    }
  });
  return new T.CanvasTexture(c);
}

async function napAnh() {
  if (typeof Image === 'undefined') return null;
  const tex = await new T.TextureLoader().loadAsync(new URL('../../assets/quai-to.webp', import.meta.url).href).catch(anhThay);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}
const anh = await napAnh();

const dinhManh = `
attribute vec4 aO, aCfg;
attribute vec2 aKhop, aUon;
attribute vec3 aTam, aMat, aMau;
attribute float aTo, aLop;
varying vec2 vSt;
varying vec4 vO, vCfg;
varying vec3 vMat, vMau;
void main(){
  vSt = uv; vO = aO; vCfg = aCfg; vMat = aMat; vMau = aMau;
  vec3 p = vec3((uv.x - aKhop.x) * aTo, (uv.y - 1. + aKhop.y) * aTo, 0.);
  p.y += aUon.x * p.x * p.x;
  p.x += aUon.y * p.y * p.y;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * viewMatrix * wp;
  vec4 c = projectionMatrix * viewMatrix * vec4(aTam, 1.);
  gl_Position.z = (c.z / c.w - aLop * 2e-5) * gl_Position.w;
}`;

const toManh = `
uniform sampler2D picture;
uniform vec3 sangPhong;
varying vec2 vSt;
varying vec4 vO, vCfg;
varying vec3 vMat, vMau;
void main(){
  vec4 c = texture2D(picture, vO.xy + vO.zw * vSt);
  float a = smoothstep(.06, .9, c.a) * vCfg.z;
  if (a < .04) discard;
  float sang = vCfg.x, loe = vCfg.y, lanh = vCfg.w;
  float am = max(c.r, max(c.g, c.b));
  float nong = smoothstep(.3, .6, mix(c.r - c.b, (c.g - c.r) * 1.05, lanh)) * smoothstep(.6, .95, am);
  float m = vMat.z > 0. ? 1. - smoothstep(vMat.z * .7, vMat.z * 1.6, length(vec2(abs(vSt.x - .5) - vMat.x, vSt.y - vMat.y))) : 0.;
  vec3 rgb = c.rgb * mix(sangPhong, vec3(1.), max(m, nong * .8));
  rgb += (nong * .55 + m) * vMau * sang * .9 + loe * vec3(1., .86, .66) * (.35 + .65 * am);
  gl_FragColor = vec4(rgb, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

const dinhQuang = `
attribute vec3 aTam, aMau;
attribute vec4 aCfg;
attribute float aLop;
varying vec2 vSt;
varying vec3 vMau;
varying vec4 vCfg;
void main(){
  vSt = uv; vMau = aMau; vCfg = aCfg;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * viewMatrix * wp;
  vec4 c = projectionMatrix * viewMatrix * vec4(aTam, 1.);
  gl_Position.z = (c.z / c.w - aLop * 2e-5) * gl_Position.w;
}`;

const toQuang = `
varying vec2 vSt;
varying vec3 vMau;
varying vec4 vCfg;
void main(){
  float d = length(vSt - .5) * 2.;
  if (d > 1.) discard;
  float sang = vCfg.x, mo = vCfg.y, ran = vCfg.z;
  float q = pow(1. - d, 2.2) + .55 * pow(max(0., 1. - abs(d - ran) * 9.), 2.) * (1. - ran);
  gl_FragColor = vec4(vMau * q * sang * mo, 1.);
  #include <colorspace_fragment>
  gl_FragColor.a = 0.;
}`;

const dinhMau = `
attribute vec4 aFill;
attribute vec3 aTam;
varying vec4 vFill;
varying vec2 vSt;
void main(){
  vFill = aFill; vSt = uv;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * viewMatrix * wp;
  vec4 c = projectionMatrix * viewMatrix * vec4(aTam, 1.);
  gl_Position.z = (c.z / c.w - 3e-4) * gl_Position.w;
}`;

const toMau = `
varying vec4 vFill;
varying vec2 vSt;
void main(){
  gl_FragColor = vec4(vFill.rgb, vFill.a);
}`;

// Bien tam tai su dung, tuyet doi khong cap phat moi trong update()
const _mRoot = new T.Matrix4(), _mThan = new T.Matrix4(), _mSide = new T.Matrix4();
const _mIn = new T.Matrix4(), _mOut = new T.Matrix4(), _mPart = new T.Matrix4(), _mDuoi = new T.Matrix4();
const _mLocal = new T.Matrix4(), _mHp = new T.Matrix4();
const _pos = new T.Vector3(), _scl = new T.Vector3(), _q = new T.Quaternion(), _e = new T.Euler();
const _colTmp = new T.Color(), _mauHong = new T.Color('#ff9a30'), _mauNen = new T.Color('#0c1218'), _mauYeu = new T.Color('#ff4824');

export function createQuaiTo(scene, kit = {}) {
  const goc = new T.Group();
  goc.frustumCulled = false;
  scene.add(goc);

  // UV rects cho 2 loai x 7 manh, doc tu quai-to-khop.js
  const uvMap = {};
  for (let i = 0; i < LOAI.length; i++) {
    const l = LOAI[i];
    uvMap[l] = {};
    for (const [ten, [ox, oy]] of Object.entries(O_TO)) {
      const hang = oy + i * 2;
      uvMap[l][ten] = [(ox * O + 1) / ANH, 1 - ((hang + 1) * O - 1) / ANH, (O - 2) / ANH, (O - 2) / ANH];
    }
  }

  // 1) InstancedMesh cac manh co the (1 lenh ve)
  const gManh = new T.PlaneGeometry(1, 1, 8, 4);
  const bO = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 4), 4);
  const bKhop = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 2), 2);
  const bUon = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 2), 2);
  const bTo = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH), 1);
  const bTam = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 3), 3);
  const bLop = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH), 1);
  const bMat = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 3), 3);
  const bMau = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 3), 3);
  const bCfg = new T.InstancedBufferAttribute(new Float32Array(MAX_MANH * 4), 4);
  gManh.setAttribute('aO', bO);
  gManh.setAttribute('aKhop', bKhop);
  gManh.setAttribute('aUon', bUon);
  gManh.setAttribute('aTo', bTo);
  gManh.setAttribute('aTam', bTam);
  gManh.setAttribute('aLop', bLop);
  gManh.setAttribute('aMat', bMat);
  gManh.setAttribute('aMau', bMau);
  gManh.setAttribute('aCfg', bCfg);
  const mManh = new T.ShaderMaterial({
    uniforms: { picture: { value: anh }, sangPhong: kit.sangPhong ?? { value: new T.Color(1, 1, 1) } },
    vertexShader: dinhManh,
    fragmentShader: toManh,
    side: T.DoubleSide,
    transparent: true,
    premultipliedAlpha: true,
  });
  mManh.forceSinglePass = true;
  const meshManh = new T.InstancedMesh(gManh, mManh, MAX_MANH);
  meshManh.frustumCulled = false;
  meshManh.count = 0;
  meshManh.renderOrder = -1.5;
  goc.add(meshManh);

  // 2) InstancedMesh quang sang loi/hong/kim (1 lenh ve)
  const gQuang = new T.PlaneGeometry(1, 1);
  const qTam = new T.InstancedBufferAttribute(new Float32Array(MAX_QUANG * 3), 3);
  const qMau = new T.InstancedBufferAttribute(new Float32Array(MAX_QUANG * 3), 3);
  const qCfg = new T.InstancedBufferAttribute(new Float32Array(MAX_QUANG * 4), 4);
  const qLop = new T.InstancedBufferAttribute(new Float32Array(MAX_QUANG), 1);
  gQuang.setAttribute('aTam', qTam);
  gQuang.setAttribute('aMau', qMau);
  gQuang.setAttribute('aCfg', qCfg);
  gQuang.setAttribute('aLop', qLop);
  const mQuang = new T.ShaderMaterial({
    vertexShader: dinhQuang,
    fragmentShader: toQuang,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
  mQuang.forceSinglePass = true;
  const meshQuang = new T.InstancedMesh(gQuang, mQuang, MAX_QUANG);
  meshQuang.frustumCulled = false;
  meshQuang.count = 0;
  meshQuang.renderOrder = -1.4;
  goc.add(meshQuang);

  // 3) InstancedMesh thanh mau tren dau (1 lenh ve, chi hien khi hp < maxHp)
  const gMau = new T.PlaneGeometry(1, 1);
  const hFill = new T.InstancedBufferAttribute(new Float32Array(MAX_MAU * 4), 4);
  const hTam = new T.InstancedBufferAttribute(new Float32Array(MAX_MAU * 3), 3);
  gMau.setAttribute('aFill', hFill);
  gMau.setAttribute('aTam', hTam);
  const mMau = new T.ShaderMaterial({
    vertexShader: dinhMau,
    fragmentShader: toMau,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  mMau.forceSinglePass = true;
  const meshMau = new T.InstancedMesh(gMau, mMau, MAX_MAU);
  meshMau.frustumCulled = false;
  meshMau.count = 0;
  meshMau.renderOrder = -1.3;
  goc.add(meshMau);

  // Pool 4 o quai to (co the dong thoi ve con song + xac dang roi)
  const slots = Array.from({ length: MAX_CON }, () => ({
    id: null, loai: null, chua: false, to: 1, stamp: 0, tuoi: 0, phase: 0, x: 0, y: 0, z: 0, facing: 0, cui: 0, nghieng: 0,
    hp: 1, maxHp: 1, ngang: 0, hit: 0, ha: 0, lay: 0, lao: 0, gong: 0, choang: 0, banT: 0, flash: 0,
    chet: 0, chetT: 0, chetY: 0,
  }));
  let dau = 0, iManh = 0, iQuang = 0, iMau = 0;

  function findById(id) {
    for (let i = 0; i < MAX_CON; i++) if (slots[i].id === id && !slots[i].chet) return slots[i];
    return null;
  }
  function acquire(d) {
    let s = findById(d.id);
    if (s) return s;
    for (let i = 0; i < MAX_CON; i++) if (slots[i].id === null && !slots[i].chet) { s = slots[i]; break; }
    if (!s) s = slots[0];
    Object.assign(s, {
      id: d.id, loai: d.type === CHUA ? 'bocap' : d.type, chua: d.type === CHUA, to: d.type === CHUA ? TRUM[CHUA].to : 1, tuoi: 0, phase: Math.random() * HUU, x: d.x, y: d.y, z: d.z,
      facing: d.facing ?? 0, cui: d.cui ?? 0, nghieng: d.nghieng ?? 0, hp: d.hp, maxHp: d.maxHp,
      ngang: 0, hit: 0, ha: 0, lay: 0, lao: 0, gong: 0, choang: 0, banT: 0, flash: 0, chet: 0, chetT: 0, chetY: d.y,
    });
    return s;
  }

  function datLocal(px, py, pz, rx, ry, rz, sx = 1, sy = 1, sz = 1, order = 'XYZ') {
    _pos.set(px, py, pz);
    _e.set(rx, ry, rz, order);
    _q.setFromEuler(_e);
    _scl.set(sx, sy, sz);
    _mLocal.compose(_pos, _q, _scl);
    return _mLocal;
  }

  function ghiManh(s, kTen, mat, lop, uonX, uonY, sang, loe, mo, lanh, r, g, b, scatterIdx) {
    if (iManh >= MAX_MANH) return;
    const k = KHOP_TO[s.loai]?.[kTen];
    if (!k) return;
    const uv = uvMap[s.loai][kTen];
    if (s.chet) {
      const u = kep(s.chetT / 1.0);
      const q1 = ngau(scatterIdx + 3), q2 = ngau(scatterIdx + 19);
      const dx = (mat.elements[12] - s.x) * 1.4 + q1 * 0.8;
      const dy = (0.65 + q2 * 0.7) * u - 2.6 * u * u;
      const dz = q1 * 0.6 * u;
      _mPart.copy(mat);
      _mPart.elements[12] += dx * u;
      _mPart.elements[13] += dy;
      _mPart.elements[14] += dz;
      _e.set(0, 0, (q1 > 0 ? 1 : -1) * (1.8 + Math.abs(q2) * 2.5) * u, 'XYZ');
      _q.setFromEuler(_e);
      _pos.set(0, 0, 0);
      _scl.set(1, 1, 1);
      _mLocal.compose(_pos, _q, _scl);
      _mPart.multiply(_mLocal);
      meshManh.setMatrixAt(iManh, _mPart);
    } else {
      meshManh.setMatrixAt(iManh, mat);
    }
    const i4 = iManh * 4, i3 = iManh * 3, i2 = iManh * 2;
    bO.array[i4] = uv[0]; bO.array[i4 + 1] = uv[1]; bO.array[i4 + 2] = uv[2]; bO.array[i4 + 3] = uv[3];
    bKhop.array[i2] = k.khop[0]; bKhop.array[i2 + 1] = k.khop[1];
    bUon.array[i2] = uonX; bUon.array[i2 + 1] = uonY;
    bTo.array[iManh] = k.to;
    bTam.array[i3] = s.x; bTam.array[i3 + 1] = s.y; bTam.array[i3 + 2] = s.z;
    bLop.array[iManh] = lop;
    if (k.mat) { bMat.array[i3] = k.mat[0]; bMat.array[i3 + 1] = k.mat[1]; bMat.array[i3 + 2] = k.mat[2]; }
    else { bMat.array[i3] = 0; bMat.array[i3 + 1] = 0; bMat.array[i3 + 2] = 0; }
    bMau.array[i3] = r; bMau.array[i3 + 1] = g; bMau.array[i3 + 2] = b;
    bCfg.array[i4] = sang; bCfg.array[i4 + 1] = loe; bCfg.array[i4 + 2] = mo; bCfg.array[i4 + 3] = lanh;
    iManh++;
  }

  function ghiQuang(s, wx, wy, wz, scale, lop, r, g, b, sang, mo, ran, camera) {
    if (iQuang >= MAX_QUANG || sang <= 0.005 || mo <= 0.01) return;
    _pos.set(wx, wy, wz);
    _scl.set(scale * s.to, scale * s.to, 1);
    _mPart.compose(_pos, camera.quaternion, _scl);
    meshQuang.setMatrixAt(iQuang, _mPart);
    const i3 = iQuang * 3, i4 = iQuang * 4;
    qTam.array[i3] = s.x; qTam.array[i3 + 1] = s.y; qTam.array[i3 + 2] = s.z;
    qMau.array[i3] = r; qMau.array[i3 + 1] = g; qMau.array[i3 + 2] = b;
    qCfg.array[i4] = sang; qCfg.array[i4 + 1] = mo; qCfg.array[i4 + 2] = ran; qCfg.array[i4 + 3] = 0;
    qLop.array[iQuang] = lop;
    iQuang++;
  }

  function ghiThanhMau(s, camera) {
    if (s.chua || s.chet || s.hp >= s.maxHp || s.maxHp <= 0 || iMau + 1 >= MAX_MAU) return;
    const k = KHOP_TO[s.loai];
    const barY = s.y + (k.dau?.gan?.[1] ?? 0.1) + (k.dau?.to ?? 0.5) * 0.72 + 0.18;
    const w = 0.86, h = 0.085, pct = kep(s.hp / s.maxHp);
    // Nen toi
    _pos.set(s.x, barY, s.z);
    _scl.set(w + 0.03, h + 0.028, 1);
    _mHp.compose(_pos, camera.quaternion, _scl);
    meshMau.setMatrixAt(iMau, _mHp);
    hFill.array[iMau * 4] = _mauNen.r; hFill.array[iMau * 4 + 1] = _mauNen.g; hFill.array[iMau * 4 + 2] = _mauNen.b; hFill.array[iMau * 4 + 3] = 0.78;
    hTam.array[iMau * 3] = s.x; hTam.array[iMau * 3 + 1] = s.y; hTam.array[iMau * 3 + 2] = s.z;
    iMau++;
    // Phan mau con lai (can le trai)
    const fw = Math.max(0.01, w * pct);
    _pos.set((fw - w) * 0.5, 0, 0.002).applyQuaternion(camera.quaternion);
    _pos.x += s.x; _pos.y += barY; _pos.z += s.z;
    _scl.set(fw, h, 1);
    _mHp.compose(_pos, camera.quaternion, _scl);
    meshMau.setMatrixAt(iMau, _mHp);
    _colTmp.setHex(pct <= 0.35 ? _mauYeu.getHex() : DANG[s.loai].hp);
    hFill.array[iMau * 4] = _colTmp.r; hFill.array[iMau * 4 + 1] = _colTmp.g; hFill.array[iMau * 4 + 2] = _colTmp.b; hFill.array[iMau * 4 + 3] = 0.96;
    hTam.array[iMau * 3] = s.x; hTam.array[iMau * 3 + 1] = s.y; hTam.array[iMau * 3 + 2] = s.z;
    iMau++;
  }

  function veCon(s, dt, time, camera) {
    const k = KHOP_TO[s.loai], g = DANG[s.loai], bocap = s.loai === 'bocap';
    if (!k || !g) return;

    let mo = 1, loe = 0, sangChung = 0;
    if (s.chet) {
      const u = kep(s.chetT / 1.0);
      mo = 1 - em((u - 0.38) / 0.62);
      loe = Math.max(0, 0.7 - u * 4.5);
      sangChung = Math.max(0, 0.9 - u * 2.2);
      s.y = s.chetY - 0.65 * u * u;
    } else {
      const dap = kep(0.75 + 0.35 * s.lay, 0.25, 1.2) * (1 - 0.85 * s.lao) * (1 - 0.7 * s.choang);
      s.phase = (s.phase + dt * HUU * g.nhip * (0.9 + 0.35 * s.lay)) % (HUU * 1000);
      mo = em(s.tuoi / 0.32);
      loe = Math.max(s.flash, s.hit) ** 2 * 0.58;
      sangChung = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(time * 4.2)) + 0.42 * Math.max(s.gong, s.lao);
    }

    const song = Math.sin(s.phase), tre = Math.sin(s.phase - 0.95), tre2 = Math.sin(s.phase - 1.7);
    const swim = bocap ? 0 : 0.14 * Math.sin(s.phase * 0.65);

    _colTmp.set(g.no);
    if (s.gong > 0.1) _colTmp.lerp(_mauHong, 0.35 * s.gong);
    const cr = _colTmp.r, cg = _colTmp.g, cb = _colTmp.b;

    // Goc than
    _mRoot.copy(datLocal(s.x, s.y, s.z, s.cui, s.facing, s.nghieng, s.to, s.to, s.to, 'YXZ'));
    _mThan.copy(_mRoot).multiply(datLocal(0, -0.03 * song - 0.03 * s.choang, 0, -0.14 * s.lay + 0.12 * s.lao, swim, 0.05 * Math.sin(time * 9) * s.choang + 0.04 * s.hit * Math.sin(s.hit * 14)));

    // 1. Duoi (bocap: goc o duoi, vuon len tren dau, quat ve phia truoc khi ban)
    const dGan = k.duoi.gan;
    const quat = bocap ? 0.3 * s.lay + 0.75 * s.banT + 0.15 * s.choang : 0.08 * tre;
    const duoiZ = bocap ? 0.06 * Math.sin(time * 2.2) : 0.28 * Math.sin(s.phase * 0.65 - 0.9) - 0.25 * s.ngang;
    _mDuoi.copy(_mThan).multiply(datLocal(dGan[0], dGan[1], bocap ? -0.04 : -0.02, quat, 0, duoiZ));
    ghiManh(s, 'duoi', _mDuoi, 1, 0, bocap ? 0.04 * Math.sin(time * 2.2) : -0.14 * duoiZ, sangChung, loe, mo, g.lanh, cr, cg, cb, 1);

    // 2. Hai ben canh & chan/cang (lat x = -1 cho ben trai)
    for (let bi = 0; bi < 2; bi++) {
      const side = bi === 0 ? 1 : -1;
      _mSide.copy(_mThan).multiply(datLocal(0, 0, 0, 0, 0, 0, side, 1, 1));
      const dap = s.chet ? 0.2 : 1;
      const vai = g.vai + g.vaiDap * song * dap + (bocap ? 0.2 * s.lay : 0.55 * s.lao) - 0.75 * s.choang - side * 0.16 * s.ngang;
      const khuyu = g.khuyu + g.khuyuDap * tre * dap + (bocap ? 0.12 * s.lay : 0.35 * s.lao) - 0.3 * s.choang;
      const quet = (bocap ? 0.12 : 0.24) * Math.cos(s.phase) * dap + (bocap ? 0.1 : 0.68 * s.lao);

      const ciGan = k.canhTrong.gan, cnGan = k.canhNgoai.gan;
      _mIn.copy(_mSide).multiply(datLocal(ciGan[0], ciGan[1], 0, 0.22 * Math.cos(s.phase) * dap, quet * 0.7, vai, 1, 1, 1, 'ZYX'));
      _mOut.copy(_mIn).multiply(datLocal(cnGan[0], cnGan[1], 0, 0.12 * Math.cos(s.phase - 0.8) * dap, quet * 0.3, khuyu, 1, 1, 1, 'ZYX'));
      ghiManh(s, 'canhNgoai', _mOut, 3, g.uon * tre2 * dap, 0, sangChung, loe, mo, g.lanh, cr, cg, cb, 2 + bi * 3);
      ghiManh(s, 'canhTrong', _mIn, 4, 0.04 * tre * dap, 0, sangChung, loe, mo, g.lanh, cr, cg, cb, 3 + bi * 3);

      const cGan = k.chan.gan;
      const cRx = bocap ? -0.95 * s.lay - 0.6 * s.banT + 0.1 * Math.sin(time * 2 + side) : 0.18 * Math.sin(s.phase - 1 + side * 0.4) - 0.35 * s.lao;
      const cRz = bocap ? 0.05 * Math.sin(time * 1.7) + 0.32 * s.lay - 0.15 * s.choang : 0.06 * Math.sin(s.phase - 0.6) + 0.3 * s.lao;
      _mPart.copy(_mSide).multiply(datLocal(cGan[0], cGan[1], bocap ? 0.05 : 0, cRx, 0, cRz));
      ghiManh(s, 'chan', _mPart, 4.5, 0, 0, sangChung, loe, mo, g.lanh, cr, cg, cb, 4 + bi * 3);
    }

    // 3. Than
    ghiManh(s, 'than', _mThan, 5, 0, 0, sangChung, loe, mo, g.lanh, cr, cg, cb, 8);

    // 4. Dau (ha mieng khi lay da / lao / choang / gam)
    const moMieng = s.ha > 0 || s.lao > 0.2 || s.gong > 0.35 || s.choang > 0.45;
    const hGan = k.dau.gan;
    _mPart.copy(_mThan).multiply(datLocal(hGan[0], hGan[1] - 0.03 * s.lay - 0.04 * s.choang, 0.02 * s.lao, -0.15 * s.lay + 0.2 * s.lao + 0.22 * s.choang, -swim * 0.6, -0.08 * s.ngang + 0.15 * s.choang * Math.sin(time * 6)));
    ghiManh(s, moMieng ? 'dauHa' : 'dau', _mPart, 8, 0, 0, sangChung, loe, mo, g.lanh, cr, cg, cb, 9);

    // 5. Quang sang: loi nguc + hong (khi mo mieng) + kim duoi (bocap khi lay da / ban)
    if (!s.chet || mo > 0.05) {
      const nap = Math.max(s.gong, s.lao);
      const loiS = (0.08 + 0.05 * (0.5 + 0.5 * Math.sin(time * 4.5)) + 0.24 * nap) * (1 - 0.6 * s.choang);
      const ran = nap > 0.04 ? 1 - ((time * 1.8) % 1) : 1;
      ghiQuang(s, _mThan.elements[12], _mThan.elements[13], _mThan.elements[14] + 0.05, g.loiTo * (0.85 + 0.5 * nap), 7, cr, cg, cb, loiS, mo, ran, camera);
      if (moMieng && !s.chet) {
        ghiQuang(s, _mPart.elements[12], _mPart.elements[13] + g.hongY * s.to, _mPart.elements[14] + 0.08, 0.2, 9, _mauHong.r, _mauHong.g, _mauHong.b, 0.08 + 0.14 * nap, mo, 1, camera);
      }
      if (g.kim && !s.chet && (s.gong > 0.05 || s.banT > 0.05)) {
        const kimS = 0.16 + 0.42 * Math.max(s.gong, s.banT);
        _pos.set(0, k.duoi.to * (k.duoi.khop[1] - 0.08), 0.06).applyMatrix4(_mDuoi);
        ghiQuang(s, _pos.x, _pos.y, _pos.z, 0.26 * (1 + 0.5 * Math.max(s.gong, s.banT)), 9.5, 1, 0.42, 0.08, kimS, mo, 1 - ((time * 2.5) % 1), camera);
      }
      ghiThanhMau(s, camera);
    }
  }

  function update(ds, camera, dt, time) {
    dau++;
    iManh = iQuang = iMau = 0;

    if (ds) {
      for (let i = 0; i < ds.length; i++) {
        const d = ds[i];
        if (!d || d.dead || !laCua(d.type)) continue;
        const s = acquire(d);
        s.stamp = dau;
        s.tuoi += dt;
        s.x = d.x; s.y = d.y; s.z = d.z;
        s.facing = d.facing ?? 0;
        s.cui = d.cui ?? 0;
        s.nghieng = d.nghieng ?? 0;
        s.hp = d.hp; s.maxHp = d.maxHp;
        s.flash = d.flash || 0;

        const k = 1 - Math.exp(-7 * dt);
        const ngang = ((d.vx || 0) * Math.cos(s.facing) - (d.vz || 0) * Math.sin(s.facing)) / 4;
        s.ngang += k * (Math.tanh(ngang) - s.ngang);
        const camap = d.type === 'camap' || (s.chua && d.don === 0); // don lao vao nguoi choi
        if (s.chua && d.don === 2) s.banT = Math.max(s.banT, d.charging); // tia laze phong ra tu kim: duoi quat toi truoc roi giu nguyen
        s.lay += k * ((d.charging > 0 && (!camap || d.charging < 0.55) ? em(d.charging * 2.4) : 0) - s.lay);
        s.lao += (1 - Math.exp((camap && d.charging >= 0.55 ? -12 : -5) * dt)) * ((camap && d.charging >= 0.55 ? 1 : 0) - s.lao);
        s.gong += (1 - Math.exp(-8 * dt)) * ((d.charging > 0 ? em(d.charging) * 0.9 + 0.1 : 0) - s.gong);
        s.choang += (1 - Math.exp(-9 * dt)) * ((d.stagger > 0 ? 1 : 0) - s.choang);
        s.banT = Math.max(0, s.banT - dt * 2.8);
        s.ha = Math.max(0, s.ha - dt);
        s.hit = Math.max(0, s.hit - dt * 5);
      }
    }

    for (let i = 0; i < MAX_CON; i++) {
      const s = slots[i];
      if (s.id === null) continue;
      if (s.chet) {
        s.chetT += dt;
        if (s.chetT >= 1.0) { s.id = null; s.chet = 0; continue; }
      } else if (s.stamp !== dau) {
        s.id = null;
        continue;
      }
      veCon(s, dt, time, camera);
    }

    meshManh.count = iManh;
    meshQuang.count = iQuang;
    meshMau.count = iMau;
    if (iManh > 0) {
      meshManh.instanceMatrix.needsUpdate = true;
      bO.needsUpdate = bKhop.needsUpdate = bUon.needsUpdate = bTo.needsUpdate = bTam.needsUpdate = bLop.needsUpdate = bMat.needsUpdate = bMau.needsUpdate = bCfg.needsUpdate = true;
    }
    if (iQuang > 0) {
      meshQuang.instanceMatrix.needsUpdate = true;
      qTam.needsUpdate = qMau.needsUpdate = qCfg.needsUpdate = qLop.needsUpdate = true;
    }
    if (iMau > 0) {
      meshMau.instanceMatrix.needsUpdate = true;
      hFill.needsUpdate = hTam.needsUpdate = true;
    }
    goc.visible = iManh > 0 || iQuang > 0 || iMau > 0;
  }

  function handleEvent(e) {
    if (!e?.type) return;
    if (e.type === 'droneDown' && laCua(e.droneType)) {
      const s = findById(e.id);
      if (s) { s.chet = 1; s.chetT = 0; s.chetY = s.y; }
      return;
    }
    const s = findById(e.id);
    if (!s) return;
    if (e.type === 'droneHit') s.hit = e.crit ? 1 : 0.6;
    else if (e.type === 'toGong' || e.type === 'trumGong' || e.type === 'tiaNap') s.ha = 0.55;
    else if (e.type === 'toBan' || e.type === 'trumPhun' || e.type === 'droneFire' || e.type === 'tiaBan') { s.banT = 1; s.ha = 0.4; }
    else if (e.type === 'toCan' || e.type === 'trumCan') s.ha = 0.65;
    else if (e.type === 'trumGian') s.ha = 1.2;
    else if (e.type === 'toChoang' || e.type === 'trumChoang') { s.ha = 0; s.banT = 0; }
  }

  function reset() {
    for (let i = 0; i < MAX_CON; i++) { slots[i].id = null; slots[i].chet = 0; slots[i].chetT = 0; }
    meshManh.count = meshQuang.count = meshMau.count = 0;
    goc.visible = false;
  }

  return { root: goc, update, handleEvent, reset };
}
