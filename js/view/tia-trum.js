import * as THREE from 'three';
import { diemRong, diemTia, MIENG, SAN } from '../core/game.js';

/**
 * Hieu ung tia laze va luong lua phun cua trum (daibang, droxme, dragon, sutu).
 * - Tat ca cap phat san, update() khong tao doi tuong moi.
 * - Dung premultipliedAlpha + NormalBlending de noi bat tren ca nen camera SANG lan TOI.
 * - Toi da 5 lenh ve (<= 6), 0 lenh ve khi nghi (visible = false).
 * - Moi Mesh / InstancedMesh co Material rieng, khong dung chung.
 */

const TWO_PI = Math.PI * 2;
const BEAM_SEGS = 36;           // >= 24 doan, chia day o phan gan nguoi choi
const BEAM_PTS = BEAM_SEGS + 1;
const BEAM_STRIPS = 3;          // 0: tia chinh, 1 & 2: hai tia xoan quanh
const MAX_GLOWS = 18;
const MAX_SPARKS = 96;
const MAX_SCORCH = 48;
const SCORCH_LIFE = 0.8;        // vet chay mo dan trong 0,8 s
const MAX_FLAMES = 84;
const CUT_DUR = 0.12;           // tia dut trong 0,12 s
const FLAME_SAFE_MIN = 2.52;    // luong lua tan het truoc khi toi 2,5 m
const FLAME_SAFE_START = 3.65;

const PALETTE = {
  daibang: {
    main: new THREE.Color('#38c8ff'),
    deep: new THREE.Color('#0046a6'),
    hot: new THREE.Color('#e8fbff'),
  },
  droxme: {
    main: new THREE.Color('#ff3a30'),
    deep: new THREE.Color('#920612'),
    hot: new THREE.Color('#fff0e8'),
  },
  dragon: {
    main: new THREE.Color('#ff6a18'),
    deep: new THREE.Color('#9c1c00'),
    hot: new THREE.Color('#fff4d8'),
  },
  bocapchua: {
    main: new THREE.Color('#c04cff'),
    deep: new THREE.Color('#4a0a9c'),
    hot: new THREE.Color('#fbeaff'),
  },
  sutu: {
    main: new THREE.Color('#ffb020'),
    deep: new THREE.Color('#9e4000'),
    hot: new THREE.Color('#fff8d4'),
  },
};
const DEFAULT_PAL = PALETTE.droxme;

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1), 0, 1);
  return t * t * (3 - 2 * t);
};
const rand = (a, b) => a + Math.random() * (b - a);

// ============================================================================
// SHADERS (GLSL, premultipliedAlpha de hien dep tren ca nen sang lan toi)
// ============================================================================

const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

// 1. Tia laze chinh + tia ngam + 2 tia xoan
const BEAM_VERT = `
attribute float aStrip;
varying vec2 vUv;
varying float vStrip;
void main() {
  vUv = uv;
  vStrip = aStrip;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;

const BEAM_FRAG = `
uniform float uTime;
uniform float uAlpha;
uniform float uMode;
uniform float uBlink;
uniform vec3 uColor;
uniform vec3 uDeep;
uniform vec3 uHot;
varying vec2 vUv;
varying float vStrip;
${NOISE_GLSL}
void main() {
  if (uAlpha <= 0.004) discard;
  float dist = abs(vUv.y - 0.5) * 2.0;

  if (uMode < 0.5) {
    // Tia ngam manh nhap nhay nhanh dan khi trum nap
    if (vStrip > 0.5) discard;
    float dash = 0.55 + 0.45 * sin(vUv.x * 54.0 - uTime * 22.0);
    float endFade = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
    float core = 1.0 - smoothstep(0.08, 0.34, dist);
    float body = 1.0 - smoothstep(0.24, 0.80, dist);
    float rim  = 1.0 - smoothstep(0.56, 1.0, dist);
    vec3 col = mix(uDeep, uColor, body);
    col = mix(col, vec3(1.0), core);
    float a = clamp((rim * 0.54 + body * 0.40 + core * 0.24) * dash * uBlink * endFade * uAlpha, 0.0, 0.96);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a);
    return;
  }

  float endFade = smoothstep(0.0, 0.024, vUv.x) * smoothstep(1.0, 0.965, vUv.x);

  if (vStrip > 0.5) {
    // Tia xoan nang luong quanh than tia chinh
    float crack = vnoise(vec2(vUv.x * 26.0 - uTime * 16.0, vUv.y * 4.0 + uTime * 3.0));
    float wDist = dist + (crack - 0.5) * 0.22;
    float core = 1.0 - smoothstep(0.08, 0.38, wDist);
    float body = 1.0 - smoothstep(0.24, 0.84, wDist);
    float rim  = 1.0 - smoothstep(0.58, 1.0, wDist);
    float surge = 0.65 + 0.35 * sin(vUv.x * 34.0 - uTime * 24.0);
    vec3 col = mix(uDeep, uColor, body);
    col = mix(col, uHot, core * 0.85);
    col = mix(col, vec3(1.0), core * core * 0.65);
    float a = clamp((rim * 0.44 + body * 0.54) * surge * endFade * uAlpha, 0.0, 0.94);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a);
    return;
  }

  // Tia laze chinh: loi trang, than mau dam, van nang luong chay doc tia, mep rung nhe
  float wobble = (sin(vUv.x * 30.0 - uTime * 24.0) * 0.5 + sin(vUv.x * 68.0 - uTime * 39.0) * 0.5) * 0.095;
  float n1 = vnoise(vec2(vUv.x * 18.0 - uTime * 13.5, vUv.y * 4.5));
  float n2 = vnoise(vec2(vUv.x * 36.0 - uTime * 22.0, vUv.y * 7.0 + 3.1));
  float r = dist + (wobble + (n2 - 0.5) * 0.09) * smoothstep(0.14, 0.88, dist);

  float outerHalo = 1.0 - smoothstep(0.70, 1.0, r);
  float sheath    = 1.0 - smoothstep(0.50, 0.84, r);
  float body      = 1.0 - smoothstep(0.24, 0.66, r);
  float core      = 1.0 - smoothstep(0.10, 0.33, r);

  float vein = smoothstep(0.32, 0.88, n1 * 0.62 + n2 * 0.38);
  float pulse = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 18.0);
  float hotBand = vein * (0.55 + 0.45 * pulse);

  vec3 col = mix(uDeep, uColor, sheath);
  col = mix(col, mix(uColor, uHot, 0.58), body * (0.35 + 0.65 * hotBand));
  col = mix(col, uHot, core * 0.82);
  col = mix(col, vec3(1.0), core * core);

  float a = clamp((outerHalo * 0.38 + sheath * 0.48 + body * 0.24 + core * 0.16) * endFade * uAlpha, 0.0, 0.99);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;

// 2. Qua cau nap nang luong, vong hut vao, quang sang cho cham (InstancedMesh)
const GLOW_VERT = `
attribute vec3 aColor;
attribute vec3 aDeep;
attribute vec4 aParam;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vDeep;
varying vec4 vParam;
void main() {
  vUv = uv;
  vColor = aColor;
  vDeep = aDeep;
  vParam = aParam;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const GLOW_FRAG = `
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vDeep;
varying vec4 vParam;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float mode  = vParam.x;
  float phase = vParam.y;
  float alpha = vParam.z;
  float extra = vParam.w;
  if (alpha <= 0.004) discard;

  float ang = atan(p.y, p.x + 1e-5);
  vec3 col = vColor;
  float a = 0.0;

  if (mode < 0.5) {
    // Mode 0: Qua cau nang luong / loi mieng
    float swirl = 0.5 + 0.5 * sin(ang * 5.0 - phase * 6.0 + r * 8.0);
    float outer = 1.0 - smoothstep(0.55, 1.0, r);
    float body  = 1.0 - smoothstep(0.26, 0.76, r);
    float core  = 1.0 - smoothstep(0.08, 0.40, r);
    col = mix(vDeep, vColor, body);
    col = mix(col, mix(vColor, vec3(1.0), 0.55), body * swirl * 0.45);
    col = mix(col, vec3(1.0), core);
    a = clamp((outer * 0.48 + body * 0.46 + core * 0.22) * alpha, 0.0, 0.98);
  } else if (mode < 1.5) {
    // Mode 1: Vong tron nang luong hut vao / xung kich
    float ringR = 0.76;
    float thick = max(0.04, extra);
    float dRing = abs(r - ringR) / thick;
    if (dRing > 1.6) discard;
    float arc = 0.62 + 0.38 * sin(ang * 6.0 + phase * 5.5);
    float line = 1.0 - smoothstep(0.0, 0.55, dRing);
    float rim  = 1.0 - smoothstep(0.35, 1.45, dRing);
    col = mix(vDeep, vColor, 0.55 + 0.45 * line);
    col = mix(col, vec3(1.0), line * 0.85);
    a = clamp((rim * 0.55 + line * 0.45) * arc * alpha, 0.0, 0.95);
  } else {
    // Mode 2: Quang sang lon + tia no tai cho tia cham
    float r1 = 0.5 + 0.5 * sin(ang * 9.0 + phase * 7.5);
    float r2 = 0.5 + 0.5 * sin(ang * 15.0 - phase * 11.0);
    float rays1 = r1 * r1;
    float rays2 = r2 * r2;
    float rayReach = 0.62 + 0.38 * (rays1 * 0.65 + rays2 * 0.35);
    float burst = 1.0 - smoothstep(0.18, rayReach, r);
    float corona = 1.0 - smoothstep(0.45, 1.0, r);
    float core = 1.0 - smoothstep(0.06, 0.34, r);
    col = mix(vDeep, vColor, clamp(burst * 0.85 + corona * 0.35, 0.0, 1.0));
    col = mix(col, vec3(1.0, 0.96, 0.88), core * 0.92 + burst * rays1 * 0.25);
    a = clamp((corona * 0.42 + burst * 0.56 + core * 0.22) * alpha, 0.0, 0.98);
  }

  if (a < 0.01) discard;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;

// 3. Hat hut vao khi nap & tia lua ban tung khi cham (InstancedMesh)
const SPARK_VERT = `
attribute vec3 aColor;
attribute vec3 aDeep;
attribute float aAlpha;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vDeep;
varying float vAlpha;
void main() {
  vUv = uv;
  vColor = aColor;
  vDeep = aDeep;
  vAlpha = aAlpha;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SPARK_FRAG = `
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vDeep;
varying float vAlpha;
void main() {
  if (vAlpha <= 0.005) discard;
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float body = 1.0 - smoothstep(0.25, 1.0, r);
  float core = 1.0 - smoothstep(0.04, 0.46, r);
  vec3 col = mix(vDeep, vColor, body);
  col = mix(col, vec3(1.0), core);
  float a = clamp((body * 0.72 + core * 0.32) * vAlpha, 0.0, 0.98);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;

// 4. Vet chay do tren duong quet, mo dan trong 0,8 s
const SCORCH_VERT = `
attribute float aLife;
varying vec2 vUv;
varying float vLife;
void main() {
  vUv = uv;
  vLife = aLife;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;

const SCORCH_FRAG = `
uniform float uTime;
varying vec2 vUv;
varying float vLife;
${NOISE_GLSL}
void main() {
  if (vLife <= 0.01) discard;
  float dist = abs(vUv.y - 0.5) * 2.0;
  float n1 = vnoise(vec2(vUv.x * 3.2, vUv.y * 3.2));
  float n2 = vnoise(vec2(vUv.x * 7.5 - uTime * 2.4, vUv.y * 5.0 + 1.7));
  float r = dist + (n1 - 0.5) * 0.34;
  if (r > 1.0) discard;

  float edge = 1.0 - smoothstep(0.55, 1.0, r);
  float mid  = 1.0 - smoothstep(0.18, 0.74, r);
  float core = 1.0 - smoothstep(0.04, 0.38, r);

  float crack = smoothstep(0.28, 0.82, n1 * 0.55 + n2 * 0.45);
  float heat = clamp(vLife * (0.55 + 0.55 * mid) + crack * 0.25 * vLife, 0.0, 1.0);

  vec3 charCol = vec3(0.18, 0.03, 0.02);
  vec3 redCol  = vec3(0.92, 0.10, 0.03);
  vec3 orgCol  = vec3(1.00, 0.45, 0.06);
  vec3 hotCol  = vec3(1.00, 0.94, 0.68);

  vec3 col = mix(charCol, redCol, smoothstep(0.08, 0.42, heat));
  col = mix(col, orgCol, smoothstep(0.42, 0.76, heat));
  col = mix(col, hotCol, smoothstep(0.76, 1.0, heat) * core);

  float fade = smoothstep(0.0, 0.22, vLife) * smoothstep(0.0, 0.06, vUv.x);
  float a = clamp((edge * 0.68 + mid * 0.28) * fade, 0.0, 0.94);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;

// 5. Cum lua cuon cho luong lua phun (InstancedMesh, shader nhieu 3 tang)
const FLAME_VERT = `
attribute vec4 aFlame;
varying vec2 vUv;
varying vec4 vFlame;
void main() {
  vUv = uv;
  vFlame = aFlame;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FLAME_FRAG = `
uniform float uTime;
varying vec2 vUv;
varying vec4 vFlame;
${NOISE_GLSL}
void main() {
  float life = vFlame.x;
  float seed = vFlame.y;
  float heat = vFlame.z;
  float opac = vFlame.w;
  if (opac <= 0.005) discard;

  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  // Nhieu 3 tang tao hinh cum lua cuon & luoi lua liem
  vec2 q = p * 2.1 + vec2(seed * 3.7, seed * 5.1 - life * 3.2 - uTime * 2.6);
  float n1 = vnoise(q);
  float n2 = vnoise(q * 2.15 + vec2(n1 * 1.4, -uTime * 3.8));
  float n3 = vnoise(q * 4.2 + vec2(-n2 * 1.1, life * 4.5));
  float fbm = n1 * 0.54 + n2 * 0.30 + n3 * 0.16;

  float shape = r + (fbm - 0.5) * 0.58;
  float density = 1.0 - smoothstep(0.18, 0.96, shape);
  if (density < 0.01) discard;

  float temp = clamp(density * (0.36 + 0.92 * heat) + (fbm - 0.42) * 0.42, 0.0, 1.0);

  // Loi vang trang -> giua cam -> ngoai do -> duoi khoi mong
  vec3 smokeCol = vec3(0.16, 0.11, 0.10);
  vec3 redCol   = vec3(0.86, 0.07, 0.02);
  vec3 orgCol   = vec3(1.00, 0.44, 0.04);
  vec3 coreCol  = vec3(1.00, 0.96, 0.74);

  vec3 col = mix(smokeCol, redCol, smoothstep(0.06, 0.30, temp));
  col = mix(col, orgCol, smoothstep(0.30, 0.60, temp));
  col = mix(col, coreCol, smoothstep(0.60, 0.88, temp));
  col = mix(col, vec3(1.0, 0.99, 0.92), smoothstep(0.88, 1.0, temp));

  // Duoi khoi mong (heat thap) co alpha thap hon de khong thanh mang den dac
  float alphaBase = mix(0.34, 0.94, smoothstep(0.04, 0.44, heat));
  float a = clamp(density * alphaBase * opac, 0.0, 0.95);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}
`;

// ============================================================================
// BIEN TAM TAI SU DUNG (KHONG CAP PHAT MOI TRONG update)
// ============================================================================

const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _mouth = new THREE.Vector3();
const _target = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _uPerp = new THREE.Vector3();
const _vPerp = new THREE.Vector3();
const _view = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _side = new THREE.Vector3();
const _prevSide = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _tmpA = new THREE.Vector3();
const _tmpS = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _qRot = new THREE.Quaternion();
const _qTmp = new THREE.Quaternion();
const _axisZ = new THREE.Vector3(0, 0, 1);

const _colFireCore = new THREE.Color('#ffea80');
const _colFireMain = new THREE.Color('#ff6a14');
const _colFireDeep = new THREE.Color('#9e1400');

function layMieng(d, ra) {
  const m = MIENG[d.type];
  if (m) return diemRong(d, m[0], m[1], m[2], ra);
  ra.x = d.x;
  ra.y = d.y;
  ra.z = d.z;
  return ra;
}

function timTrum(drones, id) {
  if (!drones || id == null) return null;
  for (let i = 0; i < drones.length; i++) {
    const d = drones[i];
    if (d && !d.dead && d.id === id) return d;
  }
  return null;
}

function chonMau(droneType) {
  return PALETTE[droneType] ?? DEFAULT_PAL;
}

function datBasis(dir, uOut, vOut) {
  if (Math.abs(dir.y) < 0.9) _tmpA.set(0, 1, 0);
  else _tmpA.set(1, 0, 0);
  uOut.crossVectors(_tmpA, dir);
  if (uOut.lengthSq() < 1e-8) uOut.set(1, 0, 0);
  else uOut.normalize();
  vOut.crossVectors(dir, uOut).normalize();
}

export function createTiaTrum(scene, kit) {
  void kit;
  const root = new THREE.Group();
  root.frustumCulled = false;
  root.visible = false;
  scene.add(root);

  // ---- 1. Tia laze chinh + tia ngam + 2 tia xoan (1 lenh ve) ----
  const stripT = new Float32Array(BEAM_PTS);
  for (let i = 0; i < BEAM_PTS; i++) {
    const s = i / BEAM_SEGS;
    stripT[i] = 1 - Math.pow(1 - s, 1.65); // chia day o phan gan nguoi choi (s -> 1)
  }
  const totalBeamVerts = BEAM_STRIPS * BEAM_PTS * 2;
  const beamPosArr = new Float32Array(totalBeamVerts * 3);
  const beamUvArr = new Float32Array(totalBeamVerts * 2);
  const beamStripArr = new Float32Array(totalBeamVerts);
  const beamIdx = new Uint16Array(BEAM_STRIPS * BEAM_SEGS * 6);

  let idxOff = 0;
  for (let k = 0; k < BEAM_STRIPS; k++) {
    const stripVal = k === 0 ? 0 : 1;
    for (let i = 0; i < BEAM_PTS; i++) {
      const v0 = (k * BEAM_PTS + i) * 2;
      const t = stripT[i];
      beamUvArr[v0 * 2] = t;
      beamUvArr[v0 * 2 + 1] = 0;
      beamUvArr[(v0 + 1) * 2] = t;
      beamUvArr[(v0 + 1) * 2 + 1] = 1;
      beamStripArr[v0] = stripVal;
      beamStripArr[v0 + 1] = stripVal;
      if (i < BEAM_SEGS) {
        beamIdx[idxOff++] = v0;
        beamIdx[idxOff++] = v0 + 1;
        beamIdx[idxOff++] = v0 + 2;
        beamIdx[idxOff++] = v0 + 2;
        beamIdx[idxOff++] = v0 + 1;
        beamIdx[idxOff++] = v0 + 3;
      }
    }
  }

  const beamGeo = new THREE.BufferGeometry();
  const beamPosAttr = new THREE.BufferAttribute(beamPosArr, 3);
  beamPosAttr.setUsage(THREE.DynamicDrawUsage);
  beamGeo.setAttribute('position', beamPosAttr);
  beamGeo.setAttribute('uv', new THREE.BufferAttribute(beamUvArr, 2));
  beamGeo.setAttribute('aStrip', new THREE.BufferAttribute(beamStripArr, 1));
  beamGeo.setIndex(new THREE.BufferAttribute(beamIdx, 1));

  const beamUniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uMode: { value: 0 },
    uBlink: { value: 1 },
    uColor: { value: DEFAULT_PAL.main.clone() },
    uDeep: { value: DEFAULT_PAL.deep.clone() },
    uHot: { value: DEFAULT_PAL.hot.clone() },
  };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
  });
  beamMat.forceSinglePass = true;
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = 3;
  beamMesh.visible = false;
  root.add(beamMesh);

  const mainPts = Array.from({ length: BEAM_PTS }, () => new THREE.Vector3());
  const helixPts = Array.from({ length: BEAM_PTS }, () => new THREE.Vector3());
  const halfWArr = new Float32Array(BEAM_PTS);

  function collapseStrip(k) {
    const start = k * BEAM_PTS * 2 * 3;
    const end = start + BEAM_PTS * 2 * 3;
    beamPosArr.fill(0, start, end);
  }

  function writeBeamStrip(k, pts, halfWidths) {
    const baseV = k * BEAM_PTS * 2;
    for (let i = 0; i < BEAM_PTS; i++) {
      const p = pts[i];
      if (i === 0) _tan.subVectors(pts[1], p);
      else if (i === BEAM_PTS - 1) _tan.subVectors(p, pts[i - 1]);
      else _tan.subVectors(pts[i + 1], pts[i - 1]);

      _view.subVectors(p, _camPos);
      _side.crossVectors(_tan, _view);
      const lenSq = _side.lengthSq();
      if (lenSq > 1e-8) {
        _side.multiplyScalar(1 / Math.sqrt(lenSq));
      } else {
        _side.copy(_camRight);
      }
      if (i > 0 && _side.dot(_prevSide) < 0) _side.negate();
      _prevSide.copy(_side);

      const hw = halfWidths[i];
      const o = (baseV + i * 2) * 3;
      beamPosArr[o] = p.x + _side.x * hw;
      beamPosArr[o + 1] = p.y + _side.y * hw;
      beamPosArr[o + 2] = p.z + _side.z * hw;
      beamPosArr[o + 3] = p.x - _side.x * hw;
      beamPosArr[o + 4] = p.y - _side.y * hw;
      beamPosArr[o + 5] = p.z - _side.z * hw;
    }
  }

  // ---- 2. Qua cau nap, vong hut vao, quang sang cho cham (InstancedMesh, 1 lenh ve) ----
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const glowColAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 3), 3);
  const glowDeepAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 3), 3);
  const glowParamAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 4), 4);
  glowColAttr.setUsage(THREE.DynamicDrawUsage);
  glowDeepAttr.setUsage(THREE.DynamicDrawUsage);
  glowParamAttr.setUsage(THREE.DynamicDrawUsage);
  glowGeo.setAttribute('aColor', glowColAttr);
  glowGeo.setAttribute('aDeep', glowDeepAttr);
  glowGeo.setAttribute('aParam', glowParamAttr);

  const glowMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
  });
  glowMat.forceSinglePass = true;
  const glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, MAX_GLOWS);
  glowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 4;
  glowMesh.count = 0;
  glowMesh.visible = false;
  root.add(glowMesh);

  let glowCount = 0;
  function pushGlow(px, py, pz, scale, rotZ, col, deep, mode, phase, alpha, extra = 0.14) {
    if (glowCount >= MAX_GLOWS || alpha <= 0.004 || scale <= 0.002) return;
    _tmpA.set(px, py, pz);
    _qRot.copy(_camQuat);
    if (rotZ !== 0) {
      _qTmp.setFromAxisAngle(_axisZ, rotZ);
      _qRot.multiply(_qTmp);
    }
    _tmpS.set(scale, scale, 1);
    _mat4.compose(_tmpA, _qRot, _tmpS);
    glowMesh.setMatrixAt(glowCount, _mat4);
    const i3 = glowCount * 3;
    const i4 = glowCount * 4;
    glowColAttr.array[i3] = col.r;
    glowColAttr.array[i3 + 1] = col.g;
    glowColAttr.array[i3 + 2] = col.b;
    glowDeepAttr.array[i3] = deep.r;
    glowDeepAttr.array[i3 + 1] = deep.g;
    glowDeepAttr.array[i3 + 2] = deep.b;
    glowParamAttr.array[i4] = mode;
    glowParamAttr.array[i4 + 1] = phase;
    glowParamAttr.array[i4 + 2] = alpha;
    glowParamAttr.array[i4 + 3] = extra;
    glowCount++;
  }

  // ---- 3. Hat hut vao & tia lua ban tung (InstancedMesh, 1 lenh ve) ----
  const sparkGeo = new THREE.PlaneGeometry(1, 1);
  const sparkColAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPARKS * 3), 3);
  const sparkDeepAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPARKS * 3), 3);
  const sparkAlphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPARKS), 1);
  sparkColAttr.setUsage(THREE.DynamicDrawUsage);
  sparkDeepAttr.setUsage(THREE.DynamicDrawUsage);
  sparkAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  sparkGeo.setAttribute('aColor', sparkColAttr);
  sparkGeo.setAttribute('aDeep', sparkDeepAttr);
  sparkGeo.setAttribute('aAlpha', sparkAlphaAttr);

  const sparkMat = new THREE.ShaderMaterial({
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
  });
  sparkMat.forceSinglePass = true;
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 5;
  sparkMesh.count = 0;
  sparkMesh.visible = false;
  root.add(sparkMesh);

  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    alive: false,
    mode: 0, // 0: hut ve mieng, 1: tia lua cho cham, 2: tan lua phun
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    age: 0,
    life: 0.4,
    w: 0.04,
    len: 0.25,
    r: 1,
    g: 1,
    b: 1,
    dr: 0.5,
    dg: 0.2,
    db: 0,
  }));
  let sparkCursor = 0;

  function allocSpark() {
    for (let k = 0; k < MAX_SPARKS; k++) {
      const idx = (sparkCursor + k) % MAX_SPARKS;
      if (!sparks[idx].alive) {
        sparkCursor = (idx + 1) % MAX_SPARKS;
        return sparks[idx];
      }
    }
    const s = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    return s;
  }

  function emitSuctionSpark(mouthPos, pal, chargeFrac) {
    const s = allocSpark();
    const u = rand(-1, 1);
    const a = rand(0, TWO_PI);
    const rr = Math.sqrt(Math.max(0, 1 - u * u));
    const dist = rand(1.1, 2.5) * (1.15 - 0.35 * chargeFrac);
    s.alive = true;
    s.mode = 0;
    s.pos.set(
      mouthPos.x + rr * Math.cos(a) * dist,
      mouthPos.y + u * dist,
      mouthPos.z + rr * Math.sin(a) * dist
    );
    const speed = rand(4.5, 7.8) * (0.75 + 0.65 * chargeFrac);
    s.vel.subVectors(mouthPos, s.pos).normalize().multiplyScalar(speed);
    s.age = 0;
    s.life = Math.min(0.42, dist / speed);
    s.w = rand(0.032, 0.062);
    s.len = rand(0.24, 0.48);
    s.r = pal.main.r;
    s.g = pal.main.g;
    s.b = pal.main.b;
    s.dr = pal.deep.r;
    s.dg = pal.deep.g;
    s.db = pal.deep.b;
  }

  function emitImpactSpark(pos, pal, count) {
    for (let i = 0; i < count; i++) {
      const s = allocSpark();
      const a = rand(0, TWO_PI);
      const horiz = rand(1.8, 6.2);
      s.alive = true;
      s.mode = 1;
      s.pos.set(pos.x + rand(-0.14, 0.14), pos.y + rand(-0.08, 0.14), pos.z + rand(-0.14, 0.14));
      s.vel.set(Math.cos(a) * horiz, rand(1.6, 5.8), Math.sin(a) * horiz);
      s.age = 0;
      s.life = rand(0.24, 0.56);
      s.w = rand(0.028, 0.056);
      s.len = rand(0.22, 0.54);
      const hot = i % 3 === 0;
      s.r = hot ? _colFireCore.r : pal.main.r;
      s.g = hot ? _colFireCore.g : pal.main.g;
      s.b = hot ? _colFireCore.b : pal.main.b;
      s.dr = hot ? _colFireDeep.r : pal.deep.r;
      s.dg = hot ? _colFireDeep.g : pal.deep.g;
      s.db = hot ? _colFireDeep.b : pal.deep.b;
    }
  }

  function emitFlameEmber(mouthPos, dir, uPerp, vPerp, speed) {
    const s = allocSpark();
    const ang = rand(0, TWO_PI);
    const spread = rand(0.10, 0.34);
    s.alive = true;
    s.mode = 2;
    s.pos.copy(mouthPos).addScaledVector(uPerp, rand(-0.12, 0.12)).addScaledVector(vPerp, rand(-0.12, 0.12));
    s.vel
      .copy(dir)
      .addScaledVector(uPerp, Math.cos(ang) * spread)
      .addScaledVector(vPerp, Math.sin(ang) * spread)
      .multiplyScalar(speed * rand(0.85, 1.25));
    s.age = 0;
    s.life = rand(0.32, 0.58);
    s.w = rand(0.026, 0.048);
    s.len = rand(0.18, 0.36);
    s.r = _colFireCore.r;
    s.g = _colFireCore.g;
    s.b = _colFireCore.b;
    s.dr = _colFireDeep.r;
    s.dg = _colFireDeep.g;
    s.db = _colFireDeep.b;
  }

  // ---- 4. Vet chay do tren duong quet, mo dan trong 0,8 s (1 lenh ve) ----
  const scorchPosArr = new Float32Array(MAX_SCORCH * 2 * 3);
  const scorchUvArr = new Float32Array(MAX_SCORCH * 2 * 2);
  const scorchLifeArr = new Float32Array(MAX_SCORCH * 2);
  const scorchIdx = new Uint16Array((MAX_SCORCH - 1) * 6);
  for (let i = 0; i < MAX_SCORCH - 1; i++) {
    const v = i * 2;
    const o = i * 6;
    scorchIdx[o] = v;
    scorchIdx[o + 1] = v + 1;
    scorchIdx[o + 2] = v + 2;
    scorchIdx[o + 3] = v + 2;
    scorchIdx[o + 4] = v + 1;
    scorchIdx[o + 5] = v + 3;
  }
  const scorchGeo = new THREE.BufferGeometry();
  const scorchPosAttr = new THREE.BufferAttribute(scorchPosArr, 3);
  const scorchUvAttr = new THREE.BufferAttribute(scorchUvArr, 2);
  const scorchLifeAttr = new THREE.BufferAttribute(scorchLifeArr, 1);
  scorchPosAttr.setUsage(THREE.DynamicDrawUsage);
  scorchUvAttr.setUsage(THREE.DynamicDrawUsage);
  scorchLifeAttr.setUsage(THREE.DynamicDrawUsage);
  scorchGeo.setAttribute('position', scorchPosAttr);
  scorchGeo.setAttribute('uv', scorchUvAttr);
  scorchGeo.setAttribute('aLife', scorchLifeAttr);
  scorchGeo.setIndex(new THREE.BufferAttribute(scorchIdx, 1));
  scorchGeo.setDrawRange(0, 0);

  const scorchUniforms = { uTime: { value: 0 } };
  const scorchMat = new THREE.ShaderMaterial({
    uniforms: scorchUniforms,
    vertexShader: SCORCH_VERT,
    fragmentShader: SCORCH_FRAG,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
  });
  scorchMat.forceSinglePass = true;
  const scorchMesh = new THREE.Mesh(scorchGeo, scorchMat);
  scorchMesh.frustumCulled = false;
  scorchMesh.renderOrder = 1;
  scorchMesh.visible = false;
  root.add(scorchMesh);

  const scorchPts = Array.from({ length: MAX_SCORCH }, () => ({
    pos: new THREE.Vector3(),
    age: 9,
    dist: 0,
  }));
  let scorchCount = 0;
  let scorchArcDist = 0;

  function pushScorchPoint(pos) {
    if (scorchCount === 0) {
      scorchPts[0].pos.copy(pos);
      scorchPts[0].age = 0;
      scorchPts[0].dist = 0;
      scorchArcDist = 0;
      scorchCount = 1;
      return;
    }
    const prev = scorchPts[scorchCount - 1];
    const step = prev.pos.distanceTo(pos);
    if (step < 0.11) {
      prev.pos.copy(pos);
      prev.age = 0;
      return;
    }
    scorchArcDist += step;
    if (scorchCount < MAX_SCORCH) {
      const p = scorchPts[scorchCount++];
      p.pos.copy(pos);
      p.age = 0;
      p.dist = scorchArcDist;
    } else {
      for (let i = 0; i < MAX_SCORCH - 1; i++) {
        scorchPts[i].pos.copy(scorchPts[i + 1].pos);
        scorchPts[i].age = scorchPts[i + 1].age;
        scorchPts[i].dist = scorchPts[i + 1].dist;
      }
      const last = scorchPts[MAX_SCORCH - 1];
      last.pos.copy(pos);
      last.age = 0;
      last.dist = scorchArcDist;
    }
  }

  // ---- 5. Luong lua phun (InstancedMesh, shader nhieu, 1 lenh ve) ----
  const flameGeo = new THREE.PlaneGeometry(1, 1);
  const flameAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 4), 4);
  flameAttr.setUsage(THREE.DynamicDrawUsage);
  flameGeo.setAttribute('aFlame', flameAttr);

  const flameUniforms = { uTime: { value: 0 } };
  const flameMat = new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
  });
  flameMat.forceSinglePass = true;
  const flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, MAX_FLAMES);
  flameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flameMesh.frustumCulled = false;
  flameMesh.renderOrder = 2;
  flameMesh.count = 0;
  flameMesh.visible = false;
  root.add(flameMesh);

  const flames = Array.from({ length: MAX_FLAMES }, () => ({
    alive: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    age: 0,
    life: 0.55,
    baseScale: 1,
    rot: 0,
    rotSpeed: 0,
    seed: 0,
  }));
  let flameCursor = 0;

  function emitFlamePuff(mouthPos, dir, uPerp, vPerp, speed) {
    let f = null;
    for (let k = 0; k < MAX_FLAMES; k++) {
      const idx = (flameCursor + k) % MAX_FLAMES;
      if (!flames[idx].alive) {
        flameCursor = (idx + 1) % MAX_FLAMES;
        f = flames[idx];
        break;
      }
    }
    if (!f) {
      f = flames[flameCursor];
      flameCursor = (flameCursor + 1) % MAX_FLAMES;
    }
    const ang = rand(0, TWO_PI);
    const spread = rand(0.05, 0.24);
    f.alive = true;
    f.pos
      .copy(mouthPos)
      .addScaledVector(uPerp, rand(-0.09, 0.09))
      .addScaledVector(vPerp, rand(-0.09, 0.09));
    f.vel
      .copy(dir)
      .addScaledVector(uPerp, Math.cos(ang) * spread)
      .addScaledVector(vPerp, Math.sin(ang) * spread)
      .multiplyScalar(speed * rand(0.86, 1.16));
    f.age = 0;
    f.life = rand(0.46, 0.66);
    f.baseScale = rand(1.05, 1.6);
    f.rot = rand(0, TWO_PI);
    f.rotSpeed = (Math.random() < 0.5 ? -1 : 1) * rand(2.4, 5.2);
    f.seed = rand(0, 60);
  }

  // ==========================================================================
  // TRANG THAI CHAY
  // ==========================================================================

  const laser = {
    state: 'idle', // 'idle' | 'charge' | 'fire' | 'cut'
    id: null,
    droneType: 'droxme',
    age: 0,
    dur: 1.5,
    ben: 1,
    goc: 0,
    gocLocked: false,
    blinkPhase: 0,
    cutAge: 0,
    cutU: 0.5,
    cutRung: 0,
    sparkAccum: 0,
    lastMouth: new THREE.Vector3(),
    lastTarget: new THREE.Vector3(),
  };

  const flame = {
    active: false,
    id: null,
    droneType: 'dragon',
    age: 0,
    dur: 1.1,
    spawnAccum: 0,
    emberAccum: 0,
  };

  let elapsed = 0;
  let rungVal = 0;

  function handleEvent(ev) {
    if (!ev || !ev.type) return;
    switch (ev.type) {
      case 'tiaNap': {
        laser.state = 'charge';
        laser.id = ev.id;
        laser.droneType = ev.droneType || 'droxme';
        laser.age = 0;
        laser.dur = Number.isFinite(ev.giay) && ev.giay > 0.05 ? ev.giay : 1.5;
        laser.ben = ev.ben === -1 ? -1 : 1;
        laser.gocLocked = false;
        laser.blinkPhase = 0;
        laser.sparkAccum = 0;
        break;
      }

      case 'tiaBan': {
        laser.state = 'fire';
        laser.id = ev.id;
        laser.droneType = ev.droneType || laser.droneType || 'droxme';
        laser.age = 0;
        laser.dur = Number.isFinite(ev.giay) && ev.giay > 0.05 ? ev.giay : 1.6;
        laser.ben = ev.ben === -1 ? -1 : 1;
        laser.gocLocked = false;
        laser.sparkAccum = 0;
        scorchCount = 0;
        scorchArcDist = 0;
        break;
      }

      case 'tiaTat': {
        if (ev.id != null && laser.id != null && ev.id !== laser.id) break;
        if (laser.state === 'fire') {
          laser.state = 'cut';
          laser.cutAge = 0;
          laser.cutU = clamp(laser.age / (laser.dur || 1.6), 0, 1);
          laser.cutRung = rungVal;
        } else if (laser.state === 'charge') {
          laser.state = 'idle';
        }
        break;
      }

      case 'luaPhun': {
        flame.active = true;
        flame.id = ev.id;
        flame.droneType = ev.droneType || 'dragon';
        flame.age = 0;
        flame.gocLocked = false;
        flame.ben = ev.id % 2 ? 1 : -1;
        flame.dur = Number.isFinite(ev.giay) && ev.giay > 0.05 ? ev.giay : 1.1;
        flame.spawnAccum = 0;
        flame.emberAccum = 0;
        break;
      }

      default:
        break;
    }
  }

  function update(dtRaw, drones, camera) {
    const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0, 0.1);
    elapsed += dt;
    beamUniforms.uTime.value = elapsed;
    scorchUniforms.uTime.value = elapsed;
    flameUniforms.uTime.value = elapsed;

    if (camera) {
      _camPos.copy(camera.position);
      _camQuat.copy(camera.quaternion);
    } else {
      _camPos.set(0, 0, 0);
      _camQuat.identity();
    }
    _camRight.set(1, 0, 0).applyQuaternion(_camQuat);
    _camUp.set(0, 1, 0).applyQuaternion(_camQuat);

    glowCount = 0;
    let beamVisible = false;
    let nextRung = 0;

    // ---- CAP NHAT TIA LAZE (nap / ban / dut) ----
    if (laser.state !== 'idle') {
      const boss = timTrum(drones, laser.id);
      if (!boss) {
        // Khong thay trum nua thi tat ngay
        laser.state = 'idle';
      } else {
        const pal = chonMau(boss ? boss.type : laser.droneType);
        beamUniforms.uColor.value.copy(pal.main);
        beamUniforms.uDeep.value.copy(pal.deep);
        beamUniforms.uHot.value.copy(pal.hot);

        if (laser.state === 'charge') {
          laser.age += dt;
          const p = clamp(laser.age / laser.dur, 0, 1);
          if (laser.age >= laser.dur + 0.35) {
            laser.state = 'idle';
          } else {
            layMieng(boss, _mouth);
            laser.goc = Math.atan2(boss.x, -boss.z);
            diemTia(0, laser.goc, laser.ben, _target);
            laser.lastMouth.copy(_mouth);
            laser.lastTarget.copy(_target);

            // Tia ngam manh nhap nhay nhanh dan
            laser.blinkPhase += dt * (4.5 + 28.0 * p * p);
            const blink = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(laser.blinkPhase * TWO_PI));
            const sightAlpha = (0.35 + 0.65 * p) * blink;

            for (let i = 0; i < BEAM_PTS; i++) {
              mainPts[i].lerpVectors(_mouth, _target, stripT[i]);
              halfWArr[i] = lerp(0.032, 0.052, stripT[i]) * (0.85 + 0.45 * p);
            }
            writeBeamStrip(0, mainPts, halfWArr);
            collapseStrip(1);
            collapseStrip(2);
            beamPosAttr.needsUpdate = true;
            beamUniforms.uMode.value = 0;
            beamUniforms.uBlink.value = blink;
            beamUniforms.uAlpha.value = sightAlpha;
            beamVisible = true;

            // Qua cau sang o mieng to dan
            const orbScale = (0.28 + 1.15 * Math.pow(p, 0.85)) * (1 + 0.07 * Math.sin(elapsed * 26));
            pushGlow(_mouth.x, _mouth.y, _mouth.z, orbScale, elapsed * 2.5, pal.main, pal.deep, 0, elapsed, 0.45 + 0.55 * p);

            // 4 vong tron nang luong hut vao mieng lien tuc
            for (let rIdx = 0; rIdx < 4; rIdx++) {
              const cyc = (elapsed * (1.25 + 1.4 * p) + rIdx * 0.25) % 1;
              const ringScale = lerp(2.85, 0.24, cyc * cyc) * (0.65 + 0.45 * p);
              const ringAlpha = smoothstep(0.0, 0.18, cyc) * smoothstep(1.0, 0.78, cyc) * (0.45 + 0.55 * p);
              pushGlow(_mouth.x, _mouth.y, _mouth.z, ringScale, elapsed * (rIdx % 2 ? 3.4 : -3.4), pal.main, pal.deep, 1, elapsed + rIdx, ringAlpha, 0.14);
            }

            // Diem ngam nho nhap nhay duoi san
            pushGlow(_target.x, _target.y, _target.z, 0.42 * (0.6 + 0.6 * p), -elapsed * 4, pal.main, pal.deep, 1, elapsed, sightAlpha * 0.7, 0.18);

            // Hat nang luong hut vao mieng
            laser.sparkAccum += dt * (24 + 44 * p);
            let emitted = 0;
            while (laser.sparkAccum >= 1 && emitted < 4) {
              laser.sparkAccum -= 1;
              emitSuctionSpark(_mouth, pal, p);
              emitted++;
            }

            nextRung = Math.max(nextRung, 0.04 + 0.16 * p * p);
          }
        } else if (laser.state === 'fire' || laser.state === 'cut') {
          let u = 0;
          let widthMul = 1;
          let alphaMul = 1;

          if (laser.state === 'fire') {
            laser.age += dt;
            u = clamp(laser.age / laser.dur, 0, 1);
            if (!laser.gocLocked) {
              laser.goc = Math.atan2(boss.x, -boss.z);
              laser.gocLocked = true;
            }
            layMieng(boss, _mouth);
            diemTia(u, laser.goc, laser.ben, _target);
            laser.lastMouth.copy(_mouth);
            laser.lastTarget.copy(_target);

            const intro = smoothstep(0.0, 0.05, u);
            const outro = 1 - smoothstep(0.93, 1.0, u);
            widthMul = (0.65 + 0.35 * intro) * (0.35 + 0.65 * outro);
            alphaMul = Math.min(1, intro * 1.4) * outro;

            const midPeak = Math.sin(Math.PI * u);
            nextRung = Math.max(nextRung, clamp(0.28 + 0.72 * Math.pow(Math.max(0, midPeak), 1.3), 0, 1));

            // Ghi vet chay do tren duong quet
            pushScorchPoint(_target);

            // Tia lua ban tung tai cho cham
            laser.sparkAccum += dt * 78;
            let burst = 0;
            while (laser.sparkAccum >= 1 && burst < 5) {
              laser.sparkAccum -= 1;
              burst++;
            }
            if (burst > 0) emitImpactSpark(_target, pal, burst);

            if (laser.age >= laser.dur) {
              laser.state = 'idle';
            }
          } else {
            // tiaTat: co manh lai va tat trong 0,12 s
            laser.cutAge += dt;
            const cu = clamp(laser.cutAge / CUT_DUR, 0, 1);
            if (boss) {
              layMieng(boss, _mouth);
              laser.lastMouth.copy(_mouth);
            } else {
              _mouth.copy(laser.lastMouth);
            }
            _target.copy(laser.lastTarget);
            u = laser.cutU;
            widthMul = (1 - cu) * (1 - cu);
            alphaMul = 1 - cu;
            nextRung = Math.max(nextRung, laser.cutRung * (1 - cu));
            if (cu >= 1) {
              laser.state = 'idle';
            }
          }

          if (laser.state !== 'idle' && widthMul > 0.01 && alphaMul > 0.01) {
            // Tia chinh: be ngang than o mieng ~0,35 m (nua luoi ~0,26 m kem vien), dau kia ~0,50 m (nua luoi ~0,37 m)
            _beamDir.subVectors(_target, _mouth);
            const beamLen = _beamDir.length();
            if (beamLen > 0.05) {
              _beamDir.multiplyScalar(1 / beamLen);
              datBasis(_beamDir, _uPerp, _vPerp);

              for (let i = 0; i < BEAM_PTS; i++) {
                const t = stripT[i];
                mainPts[i].lerpVectors(_mouth, _target, t);
                const pulse = 1 + 0.065 * Math.sin(elapsed * 38 - t * 16);
                const cap = i === 0 ? 0.75 : 1;
                halfWArr[i] = lerp(0.26, 0.37, t) * widthMul * pulse * cap;
              }
              writeBeamStrip(0, mainPts, halfWArr);

              // 2 dai tia xoan quanh tia chinh
              for (let h = 0; h < 2; h++) {
                const phOff = h * Math.PI;
                for (let i = 0; i < BEAM_PTS; i++) {
                  const t = stripT[i];
                  const ang = t * (TWO_PI * 3.1) - elapsed * 14.5 + phOff;
                  const env = Math.sin(Math.PI * clamp(t * 1.04, 0, 1));
                  const rad = lerp(0.22, 0.36, t) * env * widthMul * (0.86 + 0.22 * Math.sin(t * 11 - elapsed * 18));
                  const cs = Math.cos(ang) * rad;
                  const sn = Math.sin(ang) * rad;
                  helixPts[i]
                    .copy(mainPts[i])
                    .addScaledVector(_uPerp, cs)
                    .addScaledVector(_vPerp, sn);
                  halfWArr[i] = lerp(0.052, 0.084, t) * widthMul * (0.45 + 0.55 * env);
                }
                writeBeamStrip(1 + h, helixPts, halfWArr);
              }

              beamPosAttr.needsUpdate = true;
              beamUniforms.uMode.value = 1;
              beamUniforms.uAlpha.value = alphaMul;
              beamVisible = true;

              // Quang o mieng + vong xung kich mieng
              const mScale = (1.35 + 0.22 * Math.sin(elapsed * 34)) * Math.max(0.3, widthMul);
              pushGlow(_mouth.x, _mouth.y, _mouth.z, mScale, elapsed * 5, pal.main, pal.deep, 0, elapsed, alphaMul);
              const mRing = (elapsed * 4.5) % 1;
              pushGlow(_mouth.x, _mouth.y, _mouth.z, lerp(0.55, 2.05, mRing) * widthMul, -elapsed * 4, pal.main, pal.deep, 1, elapsed, (1 - mRing) * 0.72 * alphaMul, 0.14);

              // Quang sang lon tai cho tia cham (thu gon nhe khi qua sat mat)
              const distImp = _target.distanceTo(_camPos);
              const nearCap = clamp(distImp / 2.2, 0.65, 1.0);
              const fScale = (1.95 + 0.32 * Math.sin(elapsed * 42)) * nearCap * Math.max(0.3, widthMul);
              pushGlow(_target.x, _target.y, _target.z, fScale, elapsed * 4.2, pal.main, pal.deep, 2, elapsed, alphaMul);
              pushGlow(_target.x, _target.y, _target.z, fScale * 0.62, -elapsed * 6.5, pal.hot, pal.main, 0, elapsed * 1.4, alphaMul * 0.92);
              const impRing = (elapsed * 5.2) % 1;
              pushGlow(_target.x, _target.y, _target.z, lerp(0.45, 2.25, impRing) * nearCap * widthMul, elapsed * 3, pal.main, pal.deep, 1, elapsed, (1 - impRing) * 0.78 * alphaMul, 0.15);
            }
          }
        }
      }
    }
    beamMesh.visible = beamVisible;

    // ---- CAP NHAT LUONG LUA PHUN (luaPhun) ----
    if (flame.active) {
      const boss = timTrum(drones, flame.id);
      if (!boss) {
        flame.active = false;
      } else {
        flame.age += dt;
        const u = clamp(flame.age / flame.dur, 0, 1);
        if (flame.age >= flame.dur) {
          flame.active = false;
        } else {
          layMieng(boss, _mouth);
          // Quet cheo qua truoc mat nguoi choi, de thay ro chieu dai luong lua (phun thang vao mat thi chi thay mot qua cau)
          if (!flame.gocLocked) {
            flame.goc = Math.atan2(boss.x, -boss.z);
            flame.gocLocked = true;
          }
          const huongLua = flame.goc + flame.ben * (1 - 2 * u) * 0.85;
          _target.set(4 * Math.sin(huongLua), SAN + 0.3 + 0.5 * Math.sin(Math.PI * u), -4 * Math.cos(huongLua));
          _beamDir.subVectors(_target, _mouth);
          const distM = _beamDir.length();
          if (distM > 0.5) {
            _beamDir.multiplyScalar(1 / distM);
            datBasis(_beamDir, _uPerp, _vPerp);

            // Phun toi sat nguoi choi, tan het truoc khi toi 2,5 m
            const reach = clamp(distM * 1.3, 1.4, 12);
            const speed = reach / 0.55;
            const env = smoothstep(0.0, 0.08, u) * (1 - smoothstep(0.86, 1.0, u));

            flame.spawnAccum += dt * 110 * (0.45 + 0.55 * env);
            let spawned = 0;
            while (flame.spawnAccum >= 1 && spawned < 4) {
              flame.spawnAccum -= 1;
              emitFlamePuff(_mouth, _beamDir, _uPerp, _vPerp, speed);
              spawned++;
            }

            flame.emberAccum += dt * 36 * env;
            let embers = 0;
            while (flame.emberAccum >= 1 && embers < 3) {
              flame.emberAccum -= 1;
              emitFlameEmber(_mouth, _beamDir, _uPerp, _vPerp, speed);
              embers++;
            }

            // Quang lua nong ngay tai mieng trum
            const fGlow = (1.1 + 0.25 * Math.sin(elapsed * 32)) * env;
            pushGlow(_mouth.x, _mouth.y, _mouth.z, fGlow, elapsed * 4, _colFireMain, _colFireDeep, 0, elapsed, 0.92 * env);

            nextRung = Math.max(nextRung, 0.42 * Math.sin(Math.PI * u));
          }
        }
      }
    }

    // ---- CAP NHAT CUM LUA CUON (InstancedMesh) ----
    let flameCount = 0;
    const flameDrag = Math.exp(-1.15 * dt);
    for (let i = 0; i < MAX_FLAMES; i++) {
      const f = flames[i];
      if (!f.alive) continue;
      f.age += dt;
      if (f.age >= f.life) {
        f.alive = false;
        continue;
      }
      f.vel.multiplyScalar(flameDrag);
      f.vel.y += 1.35 * dt; // khoi nong boc nhe len tren o duoi
      f.pos.addScaledVector(f.vel, dt);
      f.rot += f.rotSpeed * dt;

      const distCam = f.pos.distanceTo(_camPos);
      if (distCam <= FLAME_SAFE_MIN) {
        // Tan truoc khi cham 2,5 m, khong che kin man hinh
        f.alive = false;
        continue;
      }

      const life = f.age / f.life;
      const nearFade = smoothstep(FLAME_SAFE_MIN, FLAME_SAFE_START, distCam);
      const fadeIn = smoothstep(0.0, 0.12, life);
      const fadeOut = 1 - smoothstep(0.58, 1.0, life);
      const opac = fadeIn * fadeOut * nearFade;
      if (opac <= 0.01) continue;

      // Loe rong dan nhu sung phun lua (nho o mieng, cuon to ra ngoai)
      const scale = f.baseScale * (0.34 + 1.16 * Math.pow(life, 0.72)) * (0.65 + 0.35 * nearFade);
      const heat = clamp(1 - life * 1.18, 0, 1);

      _qRot.copy(_camQuat);
      _qTmp.setFromAxisAngle(_axisZ, f.rot);
      _qRot.multiply(_qTmp);
      _tmpS.set(scale, scale, 1);
      _mat4.compose(f.pos, _qRot, _tmpS);
      flameMesh.setMatrixAt(flameCount, _mat4);

      const i4 = flameCount * 4;
      flameAttr.array[i4] = life;
      flameAttr.array[i4 + 1] = f.seed;
      flameAttr.array[i4 + 2] = heat;
      flameAttr.array[i4 + 3] = opac;
      flameCount++;
    }
    flameMesh.count = flameCount;
    flameMesh.visible = flameCount > 0;
    if (flameCount > 0) {
      flameMesh.instanceMatrix.needsUpdate = true;
      flameAttr.needsUpdate = true;
    }

    // ---- CAP NHAT VET CHAY DO (0,8 s) ----
    let scorchAlive = false;
    if (scorchCount > 0) {
      let alivePts = 0;
      for (let i = 0; i < scorchCount; i++) {
        scorchPts[i].age += dt;
        if (scorchPts[i].age < SCORCH_LIFE) alivePts++;
      }
      if (alivePts === 0) {
        scorchCount = 0;
      } else if (scorchCount >= 2) {
        for (let i = 0; i < scorchCount; i++) {
          const cur = scorchPts[i];
          const life = clamp(1 - cur.age / SCORCH_LIFE, 0, 1);
          if (i === 0) _tan.subVectors(scorchPts[1].pos, cur.pos);
          else if (i === scorchCount - 1) _tan.subVectors(cur.pos, scorchPts[i - 1].pos);
          else _tan.subVectors(scorchPts[i + 1].pos, scorchPts[i - 1].pos);

          _view.subVectors(cur.pos, _camPos);
          _side.crossVectors(_tan, _view);
          const lsq = _side.lengthSq();
          if (lsq > 1e-8) _side.multiplyScalar(1 / Math.sqrt(lsq));
          else _side.copy(_camRight);
          if (i > 0 && _side.dot(_prevSide) < 0) _side.negate();
          _prevSide.copy(_side);

          const hw = 0.23 * (0.52 + 0.48 * life);
          const v0 = i * 2;
          const o3 = v0 * 3;
          scorchPosArr[o3] = cur.pos.x + _side.x * hw;
          scorchPosArr[o3 + 1] = cur.pos.y + _side.y * hw;
          scorchPosArr[o3 + 2] = cur.pos.z + _side.z * hw;
          scorchPosArr[o3 + 3] = cur.pos.x - _side.x * hw;
          scorchPosArr[o3 + 4] = cur.pos.y - _side.y * hw;
          scorchPosArr[o3 + 5] = cur.pos.z - _side.z * hw;

          const o2 = v0 * 2;
          scorchUvArr[o2] = cur.dist;
          scorchUvArr[o2 + 1] = 0;
          scorchUvArr[o2 + 2] = cur.dist;
          scorchUvArr[o2 + 3] = 1;

          scorchLifeArr[v0] = life;
          scorchLifeArr[v0 + 1] = life;
        }
        scorchGeo.setDrawRange(0, (scorchCount - 1) * 6);
        scorchPosAttr.needsUpdate = true;
        scorchUvAttr.needsUpdate = true;
        scorchLifeAttr.needsUpdate = true;
        scorchAlive = true;
      }
    }
    scorchMesh.visible = scorchAlive;

    // ---- CAP NHAT HAT HUT VAO & TIA LUA (InstancedMesh) ----
    let sparkCount = 0;
    const sparkDrag = Math.exp(-2.8 * dt);
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.alive) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.alive = false;
        continue;
      }
      if (s.mode === 0) {
        // Hat hut ve mieng trum
        if (laser.state !== 'charge') {
          s.alive = false;
          continue;
        }
        _tmpA.subVectors(laser.lastMouth, s.pos);
        const d = _tmpA.length();
        if (d < 0.22) {
          s.alive = false;
          continue;
        }
        _tmpA.multiplyScalar(1 / d);
        s.vel.lerp(_tmpA.multiplyScalar(8.5), clamp(dt * 8, 0, 1));
        s.pos.addScaledVector(s.vel, dt);
      } else if (s.mode === 1) {
        // Tia lua ban tung
        s.vel.multiplyScalar(sparkDrag);
        s.vel.y -= 9.2 * dt;
        s.pos.addScaledVector(s.vel, dt);
      } else {
        // Tan lua bay theo luong lua
        s.vel.multiplyScalar(flameDrag);
        s.vel.y += 1.2 * dt;
        s.pos.addScaledVector(s.vel, dt);
        if (s.pos.distanceTo(_camPos) <= FLAME_SAFE_MIN) {
          s.alive = false;
          continue;
        }
      }

      const distCam = s.pos.distanceTo(_camPos);
      const nearFade = s.mode === 2
        ? smoothstep(FLAME_SAFE_MIN, FLAME_SAFE_START, distCam)
        : smoothstep(0.7, 1.8, distCam);
      const u = s.age / s.life;
      const alpha = (s.mode === 0 ? smoothstep(0.0, 0.2, u) * (1 - u * 0.4) : (1 - u * u)) * nearFade;
      if (alpha <= 0.01) continue;

      const spd = s.vel.length();
      if (spd > 1e-4) _tan.copy(s.vel).multiplyScalar(1 / spd);
      else _tan.copy(_camUp);
      _view.subVectors(s.pos, _camPos);
      _side.crossVectors(_tan, _view);
      const lsq = _side.lengthSq();
      if (lsq > 1e-8) _side.multiplyScalar(1 / Math.sqrt(lsq));
      else _side.copy(_camRight);
      _fwd.crossVectors(_side, _tan).normalize();

      const w = s.w * (0.55 + 0.45 * (1 - u));
      const len = s.len * (0.45 + Math.min(1.4, spd * 0.14)) * (0.5 + 0.5 * (1 - u));
      const me = _mat4.elements;
      me[0] = _side.x * w;   me[4] = _tan.x * len; me[8] = _fwd.x;  me[12] = s.pos.x;
      me[1] = _side.y * w;   me[5] = _tan.y * len; me[9] = _fwd.y;  me[13] = s.pos.y;
      me[2] = _side.z * w;   me[6] = _tan.z * len; me[10] = _fwd.z; me[14] = s.pos.z;
      me[3] = 0;             me[7] = 0;            me[11] = 0;      me[15] = 1;
      sparkMesh.setMatrixAt(sparkCount, _mat4);

      const i3 = sparkCount * 3;
      sparkColAttr.array[i3] = s.r;
      sparkColAttr.array[i3 + 1] = s.g;
      sparkColAttr.array[i3 + 2] = s.b;
      sparkDeepAttr.array[i3] = s.dr;
      sparkDeepAttr.array[i3 + 1] = s.dg;
      sparkDeepAttr.array[i3 + 2] = s.db;
      sparkAlphaAttr.array[sparkCount] = alpha;
      sparkCount++;
    }
    sparkMesh.count = sparkCount;
    sparkMesh.visible = sparkCount > 0;
    if (sparkCount > 0) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
      sparkDeepAttr.needsUpdate = true;
      sparkAlphaAttr.needsUpdate = true;
    }

    // ---- CHOT QUANG SANG ----
    glowMesh.count = glowCount;
    glowMesh.visible = glowCount > 0;
    if (glowCount > 0) {
      glowMesh.instanceMatrix.needsUpdate = true;
      glowColAttr.needsUpdate = true;
      glowDeepAttr.needsUpdate = true;
      glowParamAttr.needsUpdate = true;
    }

    rungVal = nextRung;
    root.visible = beamMesh.visible || glowMesh.visible || sparkMesh.visible || scorchMesh.visible || flameMesh.visible;
  }

  function reset() {
    laser.state = 'idle';
    laser.id = null;
    laser.age = 0;
    laser.cutAge = 0;
    laser.gocLocked = false;
    laser.sparkAccum = 0;

    flame.active = false;
    flame.id = null;
    flame.age = 0;
    flame.spawnAccum = 0;
    flame.emberAccum = 0;

    for (let i = 0; i < MAX_SPARKS; i++) sparks[i].alive = false;
    for (let i = 0; i < MAX_FLAMES; i++) flames[i].alive = false;
    scorchCount = 0;
    scorchArcDist = 0;
    scorchGeo.setDrawRange(0, 0);

    glowMesh.count = 0;
    sparkMesh.count = 0;
    flameMesh.count = 0;
    beamMesh.visible = false;
    glowMesh.visible = false;
    sparkMesh.visible = false;
    scorchMesh.visible = false;
    flameMesh.visible = false;
    root.visible = false;
    rungVal = 0;
  }

  return {
    handleEvent,
    update,
    reset,
    get rung() {
      return rungVal;
    },
  };
}
