import * as THREE from 'three';
import { TO_CUA_RONG } from '../core/game.js';
import {
  bakePart,
  applyBoxUV,
  extrudePolygon,
  beveledBox,
  beveledPolygon,
} from './geom.js';

const TWO_PI = Math.PI * 2;
const SIDES = [-1, 1];
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1), 0, 1);
  return t * t * (3 - 2 * t);
};

// ============================================================================
// HE XUONG RONG CO KHI (27 xuong, khop 4 toa do hitbox trong rong-chung.md)
// ============================================================================
const BONE_DEFS = [
  ['pelvis',    -1,  0.00, -0.85,  0.00], // 0
  ['chest',      0,  0.00,  0.15,  0.10], // 1  <-- loi nguc (0, 0.15, 1.00)
  ['neck1',      1,  0.06,  0.94,  0.22], // 2
  ['neck2',      2,  0.18,  1.48,  0.30], // 3  <-- lech ngang ~0.18 tao co chu S
  ['neck3',      3,  0.08,  1.96,  0.74], // 4
  ['head',       4,  0.00,  2.35,  1.22], // 5  <-- dau tam (0, 2.35, 1.35)
  ['jaw',        5,  0.00,  2.14,  1.15], // 6
  ['armUpL',     1, -1.10,  0.56,  0.18], // 7  <-- tay trai thap, xoe rong
  ['armLoL',     7, -1.72, -0.26,  0.08], // 8
  ['armUpR',     1,  1.10,  0.60,  0.22], // 9  <-- tay phai cao, vo toi
  ['armLoR',     9,  1.74, -0.04,  0.10], // 10
  ['thighL',     0, -0.64, -0.92,  0.08], // 11 <-- chan trai buoc len truoc
  ['shinL',     11, -0.82, -1.52,  0.76], // 12
  ['thighR',     0,  0.64, -0.92, -0.04], // 13 <-- chan phai lui tru sau
  ['shinR',     13,  0.90, -1.56,  0.34], // 14
  ['wingArmL',   1, -0.84,  0.92, -0.34], // 15
  ['wingHandL', 15, -2.50,  1.35, -0.20], // 16 <-- khop canh trai (-2.50, 1.35, -0.20)
  ['wingTipL',  16, -3.85,  2.52, -0.36], // 17
  ['wingArmR',   1,  0.84,  0.92, -0.34], // 18
  ['wingHandR', 18,  2.50,  1.35, -0.20], // 19 <-- khop canh phai (+2.50, 1.35, -0.20)
  ['wingTipR',  19,  3.85,  2.52, -0.36], // 20
  ['tail1',      0,  0.00, -1.06, -0.38], // 21
  ['tail2',     21,  0.68, -1.48, -0.76], // 22
  ['tail3',     22,  1.55, -1.58, -0.92], // 23
  ['tail4',     23,  2.38, -1.32, -0.88], // 24
  ['tail5',     24,  2.96, -0.70, -0.74], // 25
  ['tail6',     25,  3.26, -0.08, -0.62], // 26 <-- chop duoi quanh (3.3, 0.1, -0.6)
];

// Các mảnh giáp tách riêng trên cùng bộ xương, không tăng lệnh vẽ.
for(const s of SIDES){
  BONE_DEFS.push(['collar'+s,1,s*.65,.74,.65],['shell'+s,1,s*.68,.36,.8]);
  for(let i=0;i<3;i++) BONE_DEFS.push(['rib'+s+'_'+i,1,s*.62,-.12-i*.18,.5]);
}
const BI = Object.create(null);
for (let i = 0; i < BONE_DEFS.length; i++) BI[BONE_DEFS[i][0]] = i;

// Thep sung xam than dam (nhuom xanh rat nhe), canh vat sang, dong toi
const PAL = {
  bright:  0x99836c, // canh vat sang, luoi dao, vuot
  steel:   0xa40a16, // giap chinh xam than
  mid:     0x55091a, // giap than, co, tay chan
  dark:    0x2a2e33, // khung thep toi, lop lot
  crevice: 0x1b1e22, // khe khop, hoc mat, ong co khi
  bronze:  0xa3632b, // mang dong toi, thanh thuy luc, tam khop
  tooth:   0xd8dde4, // rang nanh thep
};

// Mau phat sang (toneMapped: false)
const GLOW = {
  orange:  0xff6a14,
  amber:   0xffa224,
  coreHot: 0xffe4a8,
  throat:  0xff7a16,
  cyan:    0x20e4ff,
  cyanHot: 0x9cf8ff,
};

// ============================================================================
// TIEN ICH DUNG HINH 3D CHUAN PHAP TUYEN HUONG NGOAI VA GOP SKINNED MESH
// ============================================================================

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _upZ = new THREE.Vector3(0, 0, 1);
const _tmpQ = new THREE.Quaternion();
const _tmpM = new THREE.Matrix4();
const _tmpS = new THREE.Vector3(1, 1, 1);
const _tmpCol = new THREE.Color();

function makeBeam(p0, p1, w, h, b = 0.014, uvScale = 1.6) {
  _vA.set(p0[0], p0[1], p0[2]);
  _vB.set(p1[0], p1[1], p1[2]);
  _dir.subVectors(_vB, _vA);
  const len = _dir.length();
  if (len < 1e-4) return null;
  _mid.addVectors(_vA, _vB).multiplyScalar(0.5);
  _dir.multiplyScalar(1 / len);
  _tmpQ.setFromUnitVectors(_upZ, _dir);
  _tmpM.compose(_mid, _tmpQ, _tmpS);
  return bakePart(beveledBox(w, h, len, Math.min(b, w * 0.3, h * 0.3, len * 0.25), 1), {
    matrix: _tmpM,
    uvScale,
  });
}

function makeStrut(p0, p1, r0, r1, segs = 10, uvScale = 1.8) {
  _vA.set(p0[0], p0[1], p0[2]);
  _vB.set(p1[0], p1[1], p1[2]);
  _dir.subVectors(_vB, _vA);
  const len = _dir.length();
  if (len < 1e-4) return null;
  _mid.addVectors(_vA, _vB).multiplyScalar(0.5);
  _dir.multiplyScalar(1 / len);
  _tmpQ.setFromUnitVectors(_upY, _dir);
  _tmpM.compose(_mid, _tmpQ, _tmpS);
  return bakePart(new THREE.CylinderGeometry(r1, r0, len, segs, 1), {
    matrix: _tmpM,
    uvScale,
  });
}

/**
 * Noi chuoi vong cat 3D thanh khoi dac kin, tu dong kiem tra chieu tam giac huong ra ngoai.
 */
function makeLoft(rings, closedCaps = true, smooth = false, uvScale = 1.6) {
  const m = rings.length;
  if (m < 2) return null;
  const n = rings[0].length;
  if (n < 3) return null;

  const centroids = new Array(m);
  for (let i = 0; i < m; i++) {
    let cx = 0, cy = 0, cz = 0;
    const r = rings[i];
    for (let j = 0; j < n; j++) {
      cx += r[j][0]; cy += r[j][1]; cz += r[j][2];
    }
    centroids[i] = [cx / n, cy / n, cz / n];
  }

  // Tu dong xac dinh chieu quay mat ben sao cho phap tuyen huong ra ngoai tam
  let outSum = 0;
  for (let i = 0; i < m - 1; i++) {
    const rA = rings[i];
    const rB = rings[i + 1];
    const mx = (centroids[i][0] + centroids[i + 1][0]) * 0.5;
    const my = (centroids[i][1] + centroids[i + 1][1]) * 0.5;
    const mz = (centroids[i][2] + centroids[i + 1][2]) * 0.5;
    for (let j = 0; j < n; j++) {
      const jn = (j + 1) % n;
      const a = rA[j], b = rA[jn], c = rB[jn], d = rB[j];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      const fx = (a[0] + b[0] + c[0] + d[0]) * 0.25 - mx;
      const fy = (a[1] + b[1] + c[1] + d[1]) * 0.25 - my;
      const fz = (a[2] + b[2] + c[2] + d[2]) * 0.25 - mz;
      outSum += nx * fx + ny * fy + nz * fz;
    }
  }
  const flip = outSum < 0;

  // Ham tao nap dau/cuoi voi phap tuyen huong ra ngoai theo vector capDir
  const buildCapPos = (ring, center, capDir) => {
    let capDot = 0;
    for (let j = 0; j < n; j++) {
      const jn = (j + 1) % n;
      const a = ring[j], b = ring[jn];
      const e1x = a[0] - center[0], e1y = a[1] - center[1], e1z = a[2] - center[2];
      const e2x = b[0] - center[0], e2y = b[1] - center[1], e2z = b[2] - center[2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      capDot += nx * capDir[0] + ny * capDir[1] + nz * capDir[2];
    }
    const cFlip = capDot < 0;
    const out = [];
    for (let j = 0; j < n; j++) {
      const jn = (j + 1) % n;
      const a = ring[j], b = ring[jn];
      if (!cFlip) {
        out.push(center[0], center[1], center[2], a[0], a[1], a[2], b[0], b[1], b[2]);
      } else {
        out.push(center[0], center[1], center[2], b[0], b[1], b[2], a[0], a[1], a[2]);
      }
    }
    return out;
  };

  if (smooth) {
    // Phan than dung indexed de lay phap tuyen muot, sau do tach non-indexed va gop nap phang
    const vPos = new Float32Array(m * n * 3);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const idx = (i * n + j) * 3;
        vPos[idx] = rings[i][j][0];
        vPos[idx + 1] = rings[i][j][1];
        vPos[idx + 2] = rings[i][j][2];
      }
    }
    const indices = [];
    for (let i = 0; i < m - 1; i++) {
      const rowA = i * n;
      const rowB = (i + 1) * n;
      for (let j = 0; j < n; j++) {
        const jn = (j + 1) % n;
        const a = rowA + j, b = rowA + jn, c = rowB + jn, d = rowB + j;
        if (!flip) {
          indices.push(a, b, c, a, c, d);
        } else {
          indices.push(a, c, b, a, d, c);
        }
      }
    }
    const bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
    bodyGeo.setIndex(indices);
    bodyGeo.computeVertexNormals();
    const bodyFlat = bodyGeo.toNonIndexed();

    if (!closedCaps) {
      return applyBoxUV(bodyFlat, uvScale);
    }

    const dStart = [
      centroids[0][0] - centroids[1][0],
      centroids[0][1] - centroids[1][1],
      centroids[0][2] - centroids[1][2],
    ];
    const dEnd = [
      centroids[m - 1][0] - centroids[m - 2][0],
      centroids[m - 1][1] - centroids[m - 2][1],
      centroids[m - 1][2] - centroids[m - 2][2],
    ];
    const capArr = [
      ...buildCapPos(rings[0], centroids[0], dStart),
      ...buildCapPos(rings[m - 1], centroids[m - 1], dEnd),
    ];
    const capGeo = new THREE.BufferGeometry();
    capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capArr, 3));
    capGeo.computeVertexNormals();

    const p1 = bodyFlat.attributes.position.array;
    const n1 = bodyFlat.attributes.normal.array;
    const p2 = capGeo.attributes.position.array;
    const n2 = capGeo.attributes.normal.array;
    const allP = new Float32Array(p1.length + p2.length);
    const allN = new Float32Array(n1.length + n2.length);
    allP.set(p1, 0); allP.set(p2, p1.length);
    allN.set(n1, 0); allN.set(n2, n1.length);
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(allP, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(allN, 3));
    return applyBoxUV(merged, uvScale);
  }

  // Che do giap mat vat sac net (faceted)
  const pos = [];
  const pushTri = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  for (let i = 0; i < m - 1; i++) {
    const rA = rings[i];
    const rB = rings[i + 1];
    for (let j = 0; j < n; j++) {
      const jn = (j + 1) % n;
      const a = rA[j], b = rA[jn], c = rB[jn], d = rB[j];
      if (!flip) {
        pushTri(a, b, c);
        pushTri(a, c, d);
      } else {
        pushTri(a, c, b);
        pushTri(a, d, c);
      }
    }
  }
  if (closedCaps) {
    const dStart = [
      centroids[0][0] - centroids[1][0],
      centroids[0][1] - centroids[1][1],
      centroids[0][2] - centroids[1][2],
    ];
    const dEnd = [
      centroids[m - 1][0] - centroids[m - 2][0],
      centroids[m - 1][1] - centroids[m - 2][1],
      centroids[m - 1][2] - centroids[m - 2][2],
    ];
    const c1 = buildCapPos(rings[0], centroids[0], dStart);
    const c2 = buildCapPos(rings[m - 1], centroids[m - 1], dEnd);
    for (let i = 0; i < c1.length; i++) pos.push(c1[i]);
    for (let i = 0; i < c2.length; i++) pos.push(c2[i]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return applyBoxUV(geo, uvScale);
}

/**
 * Sung / vuot cong nhon theo duong cong 3D, ho tro van dot (ridgeAmp/ridgeFreq) va chia doan u0..u1.
 */
function makeTaperedCurve(
  points,
  rStart,
  rEnd,
  radialSegs = 8,
  tubularSegs = 10,
  uvScale = 2.0,
  ridgeAmp = 0,
  ridgeFreq = 0,
  uMin = 0,
  uMax = 1
) {
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const fullSteps = Math.max(tubularSegs, 12);
  const frames = curve.computeFrenetFrames(fullSteps, false);

  const rings = [];
  for (let i = 0; i <= tubularSegs; i++) {
    const lu = i / tubularSegs;
    const u = lerp(uMin, uMax, lu);
    const fi = Math.min(fullSteps, Math.max(0, Math.round(u * fullSteps)));
    const pt = curve.getPointAt(clamp(u, 0, 1));
    let r = lerp(rStart, rEnd, Math.pow(u, 0.80));
    if (ridgeAmp > 0 && ridgeFreq > 0) {
      const wave = Math.sin(u * Math.PI * ridgeFreq);
      r *= 1 + ridgeAmp * wave * (1 - u * 0.35);
    }
    r = Math.max(0.004, r);
    const N = frames.normals[fi];
    const B = frames.binormals[fi];
    const ring = [];
    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * TWO_PI;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      ring.push([
        pt.x + N.x * ca + B.x * sa,
        pt.y + N.y * ca + B.y * sa,
        pt.z + N.z * ca + B.z * sa,
      ]);
    }
    rings.push(ring);
  }
  return makeLoft(rings, true, ridgeAmp <= 0, uvScale);
}

/**
 * Ban vay bung cong hinh chu V xep chong (dung cho co va eo, khong ho khe).
 */
function makeCurvedBellyPlate(rx, rz, height, thick, arc = 1.12, chevron = 0.08, flare = 0.055) {
  const segs = 5;
  const makeBand = (yOff, zShift, scaleW, scaleT) => {
    const outer = [];
    const inner = [];
    const rOutX = rx * scaleW;
    const rOutZ = rz * scaleW + zShift;
    const t = thick * scaleT;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = lerp(-arc, arc, f);
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const vDip = Math.cos(a / (arc || 1) * Math.PI * 0.5) * chevron;
      outer.push([sa * rOutX, yOff - vDip, ca * rOutZ]);
      inner.unshift([sa * Math.max(0.04, rOutX - t), yOff - vDip * 0.85, ca * Math.max(0.04, rOutZ - t)]);
    }
    return [...outer, ...inner];
  };

  const rings = [
    makeBand( height * 0.50, -0.025, 0.94, 0.72), // mep tren an duoi ban tren
    makeBand( height * 0.14,  0.012, 1.00, 1.00), // lung giap day
    makeBand(-height * 0.34,  flare, 1.03, 0.95), // mep duoi loe nhe de len ban duoi
    makeBand(-height * 0.50,  flare * 0.72, 0.97, 0.60), // canh vat duoi
  ];
  const sideGeo = makeLoft(rings, false, false, 1.8);

  // Nap kin mep tren/duoi theo dai hinh cong (tranh quat tam loi ra sau cung cong)
  const capPos = [];
  const pushTri = (a, b, c) => {
    capPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const topR = rings[0];
  const botR = rings[rings.length - 1];
  const nBand = segs + 1;
  for (let i = 0; i < segs; i++) {
    const o0 = topR[i], o1 = topR[i + 1];
    const i0 = topR[2 * nBand - 1 - i], i1 = topR[2 * nBand - 2 - i];
    pushTri(o0, o1, i1);
    pushTri(o0, i1, i0);

    const bo0 = botR[i], bo1 = botR[i + 1];
    const bi0 = botR[2 * nBand - 1 - i], bi1 = botR[2 * nBand - 2 - i];
    pushTri(bo0, bi1, bo1);
    pushTri(bo0, bi0, bi1);
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
  capGeo.computeVertexNormals();
  applyBoxUV(capGeo, 1.8);

  const p1 = sideGeo.attributes.position.array;
  const n1 = sideGeo.attributes.normal.array;
  const u1 = sideGeo.attributes.uv.array;
  const p2 = capGeo.attributes.position.array;
  const n2 = capGeo.attributes.normal.array;
  const u2 = capGeo.attributes.uv.array;
  const allP = new Float32Array(p1.length + p2.length);
  const allN = new Float32Array(n1.length + n2.length);
  const allU = new Float32Array(u1.length + u2.length);
  allP.set(p1, 0); allP.set(p2, p1.length);
  allN.set(n1, 0); allN.set(n2, n1.length);
  allU.set(u1, 0); allU.set(u2, u1.length);

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(allP, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(allN, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(allU, 2));
  return merged;
}

/**
 * Gop danh sach manh kim loai thanh 1 BufferGeometry cho SkinnedMesh.
 */
function mergeSkinnedMetal(entries) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    total += entries[i].geo.attributes.position.count;
  }

  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  const sIdx = new Uint16Array(total * 4);
  const sWgt = new Float32Array(total * 4);

  let off = 0;
  for (let i = 0; i < entries.length; i++) {
    const { geo, bone, hex, shadeBoost = 1.0 } = entries[i];
    const pA = geo.attributes.position;
    const nA = geo.attributes.normal;
    const uA = geo.attributes.uv;
    const n = pA.count;

    pos.set(pA.array.subarray(0, n * 3), off * 3);
    nor.set(nA.array.subarray(0, n * 3), off * 3);
    uv.set(uA.array.subarray(0, n * 2), off * 2);

    _tmpCol.setHex(hex);
    const cr = _tmpCol.r;
    const cg = _tmpCol.g;
    const cb = _tmpCol.b;

    for (let k = 0; k < n; k++) {
      const vi = off + k;
      const ny = nA.getY(k);
      const nz = nA.getZ(k);
      // Tuong phan ro giua canh vat sang va khe toi cho thep sung xam than
      const rim = clamp((0.84 + ny * 0.22 + nz * 0.14) * shadeBoost, 0.46, 1.30);
      col[vi * 3]     = cr * rim;
      col[vi * 3 + 1] = cg * rim;
      col[vi * 3 + 2] = cb * rim;
      sIdx[vi * 4]     = bone;
      sWgt[vi * 4]     = 1.0;
    }
    off += n;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWgt, 4));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Gop danh sach manh phat sang thanh 1 BufferGeometry cho SkinnedMesh thu 2 (kem aTag).
 */
function mergeSkinnedGlow(entries) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    total += entries[i].geo.attributes.position.count;
  }

  const pos = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const tag = new Float32Array(total);
  const sIdx = new Uint16Array(total * 4);
  const sWgt = new Float32Array(total * 4);

  let off = 0;
  for (let i = 0; i < entries.length; i++) {
    const { geo, bone, hex, tagId } = entries[i];
    const pA = geo.attributes.position;
    const n = pA.count;

    pos.set(pA.array.subarray(0, n * 3), off * 3);
    _tmpCol.setHex(hex);
    for (let k = 0; k < n; k++) {
      const vi = off + k;
      col[vi * 3]     = _tmpCol.r;
      col[vi * 3 + 1] = _tmpCol.g;
      col[vi * 3 + 2] = _tmpCol.b;
      tag[vi]          = tagId;
      sIdx[vi * 4]     = bone;
      sWgt[vi * 4]     = 1.0;
    }
    off += n;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setAttribute('aTag', new THREE.BufferAttribute(tag, 1));
  merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWgt, 4));
  merged.computeBoundingSphere();
  return merged;
}

// ============================================================================
// TEXTURE CANVAS: KHUNG NGAM, MANG CANH, PHAN LUC, LUA PHUN, TIA LUA, KHOI
// ============================================================================

function makeWeakReticleTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const pad = 28;
  const len = 54;

  ctx.clearRect(0, 0, size, size);
  ctx.shadowColor = '#ff2828';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = 'rgba(255, 86, 72, 0.96)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  const corners = [
    [pad, pad + len, pad, pad, pad + len, pad],
    [size - pad - len, pad, size - pad, pad, size - pad, pad + len],
    [size - pad, size - pad - len, size - pad, size - pad, size - pad - len, size - pad],
    [pad + len, size - pad, pad, size - pad, pad, size - pad - len],
  ];
  for (let i = 0; i < corners.length; i++) {
    const k = corners[i];
    ctx.beginPath();
    ctx.moveTo(k[0], k[1]);
    ctx.lineTo(k[2], k[3]);
    ctx.lineTo(k[4], k[5]);
    ctx.stroke();
  }

  ctx.shadowBlur = 6;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 130, 108, 0.90)';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.5 - 18);
  ctx.lineTo(size * 0.5 + 17, size * 0.5 + 14);
  ctx.lineTo(size * 0.5 - 17, size * 0.5 + 14);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeWingMembraneTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Mang nau xam toi, hoi trong nhe dan ve mep duoi (v -> 1, y -> size)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.00, 'rgba(55, 14, 30, 0.99)');
  bg.addColorStop(0.55, 'rgba(142, 18, 39, 0.97)');
  bg.addColorStop(0.84, 'rgba(176, 30, 37, 0.72)');
  bg.addColorStop(1.00, 'rgba(79, 13, 28, 0.86)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Cac duong gan mang canh doi chay doc va nhanh nhe
  ctx.strokeStyle = 'rgba(252, 137, 64, 0.22)';
  for (let i = 0; i < 11; i++) {
    const x0 = (i / 10) * size;
    ctx.lineWidth = 1.6 + (i % 2) * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(
      x0 + Math.sin(i * 1.7) * 14, size * 0.35,
      x0 - Math.cos(i * 2.1) * 16, size * 0.70,
      x0 + Math.sin(i * 1.1) * 8, size
    );
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(98, 88, 80, 0.20)';
  ctx.lineWidth = 1.2;
  for (let r = 1; r <= 6; r++) {
    const y = (r / 7) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + 14, size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeJetPlumeTexture() {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Luong phan luc xanh cyan dai ro, goc trang-xanh sac net, ngon tan mem
  const cx = w * 0.5;
  const outer = ctx.createLinearGradient(0, 0, 0, h);
  outer.addColorStop(0.00, 'rgba(220, 252, 255, 0.98)');
  outer.addColorStop(0.18, 'rgba(95, 232, 255, 0.92)');
  outer.addColorStop(0.55, 'rgba(32, 175, 255, 0.58)');
  outer.addColorStop(0.85, 'rgba(18, 120, 235, 0.18)');
  outer.addColorStop(1.00, 'rgba(10, 80, 200, 0.00)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.34, 0);
  ctx.quadraticCurveTo(cx - w * 0.42, h * 0.32, cx, h);
  ctx.quadraticCurveTo(cx + w * 0.42, h * 0.32, cx + w * 0.34, 0);
  ctx.closePath();
  ctx.fillStyle = outer;
  ctx.fill();

  // Loi trang xanh nong o giua
  const core = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  core.addColorStop(0.00, 'rgba(255, 255, 255, 1.00)');
  core.addColorStop(0.35, 'rgba(180, 248, 255, 0.92)');
  core.addColorStop(1.00, 'rgba(60, 210, 255, 0.00)');
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.15, 0);
  ctx.quadraticCurveTo(cx - w * 0.18, h * 0.25, cx, h * 0.72);
  ctx.quadraticCurveTo(cx + w * 0.18, h * 0.25, cx + w * 0.15, 0);
  ctx.closePath();
  ctx.fillStyle = core;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeEmberGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  // Quang gon gon khong tran ra mep quad (tranh loa man hinh khi phun lua)
  const g = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx * 0.78);
  g.addColorStop(0.00, 'rgba(255, 252, 238, 0.96)');
  g.addColorStop(0.24, 'rgba(255, 238, 198, 0.68)');
  g.addColorStop(0.56, 'rgba(255, 192, 120, 0.22)');
  g.addColorStop(0.84, 'rgba(255, 140, 60, 0.04)');
  g.addColorStop(1.00, 'rgba(255, 120, 40, 0.00)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSmokeTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Nhieu cum khoi mem xam nhat chong nhe tao dam khoi bay tu nhien (khong la 1 cuc tron den)
  const blobs = [
    [64, 66, 36, 0.42],
    [48, 56, 28, 0.34],
    [80, 58, 26, 0.32],
    [60, 44, 24, 0.28],
    [72, 78, 24, 0.26],
  ];
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, br, ba] = blobs[i];
    const g = ctx.createRadialGradient(bx, by, br * 0.12, bx, by, br);
    g.addColorStop(0.0, `rgba(182, 188, 196, ${ba})`);
    g.addColorStop(0.55, `rgba(156, 162, 170, ${ba * 0.55})`);
    g.addColorStop(1.0, 'rgba(130, 136, 144, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TWO_PI);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// DUNG HINH RONG CO KHI (kim loai + phat sang + mang canh doi 5 ngon)
// ============================================================================

function buildDragonGeometries() {
  const metalParts = [];
  const glowParts = [];

  const addM = (geo, bone, hex = PAL.steel, opts = null, shadeBoost = 1.0) => {
    if (!geo) return;
    const baked = opts ? bakePart(geo, opts) : (geo.attributes.normal && geo.attributes.uv ? geo : bakePart(geo));
    metalParts.push({ geo: baked, bone, hex, shadeBoost });
  };

  const addG = (geo, bone, hex, tagId, opts = null) => {
    if (!geo) return;
    const baked = opts ? bakePart(geo, opts) : (geo.index ? geo.toNonIndexed() : geo);
    glowParts.push({ geo: baked, bone, hex, tagId });
  };

  // Dia tron co khi o moi khop (vai, khuyu, co tay, hong, goi, co chan, canh)
  const addJointDisc = (pos, axis, radius, thickness, bone, cyanDot = false, glowTag = 0) => {
    _dir.set(axis[0], axis[1], axis[2]).normalize();
    _tmpQ.setFromUnitVectors(_upY, _dir);
    _vA.set(pos[0], pos[1], pos[2]);
    _tmpM.compose(_vA, _tmpQ, _tmpS);
    addM(new THREE.CylinderGeometry(radius, radius, thickness, 14), bone, PAL.dark, {
      matrix: _tmpM, uvScale: 2.2,
    });
    addM(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, thickness + 0.03, 12), bone, PAL.bronze, {
      matrix: _tmpM, uvScale: 2.4,
    });
    _tmpQ.setFromUnitVectors(_upZ, _dir);
    for (let si = 0; si < 2; si++) {
      const side = SIDES[si];
      _vB.copy(_vA).addScaledVector(_dir, side * thickness * 0.46);
      _tmpM.compose(_vB, _tmpQ, _tmpS);
      addM(new THREE.TorusGeometry(radius * 0.88, Math.max(0.016, radius * 0.13), 4, 9), bone, PAL.bright, {
        matrix: _tmpM, uvScale: 2.6,
      }, 1.08);
      if (cyanDot && side > 0) {
        addG(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.024, 10), bone, GLOW.cyan, glowTag, {
          matrix: _tmpM.compose(_vB, _tmpQ.setFromUnitVectors(_upY, _dir), _tmpS),
        });
        _tmpQ.setFromUnitVectors(_upZ, _dir);
      }
    }
  };

  // --------------------------------------------------------------------------
  // 1. THAN NGUC CHU V VAM VO, EO THON XEP VAY + LOI NANG LUONG (0, 0.15, 1.00)
  // --------------------------------------------------------------------------
  // Khung eo thon & hong (pelvis)
  const pelvisRings = [
    // Tu eo thon tren (y=-0.26) xuong hong rong hon chut (y=-0.92) roi thu day (y=-1.20)
    [[ 0.00,-0.26, 0.42],[-0.38,-0.26, 0.34],[-0.48,-0.26, 0.00],[-0.34,-0.26,-0.34],[ 0.00,-0.26,-0.38],[ 0.34,-0.26,-0.34],[ 0.48,-0.26, 0.00],[ 0.38,-0.26, 0.34]],
    [[ 0.00,-0.58, 0.44],[-0.36,-0.58, 0.34],[-0.46,-0.58, 0.00],[-0.34,-0.58,-0.36],[ 0.00,-0.58,-0.40],[ 0.34,-0.58,-0.36],[ 0.46,-0.58, 0.00],[ 0.36,-0.58, 0.34]],
    [[ 0.00,-0.92, 0.48],[-0.46,-0.92, 0.36],[-0.62,-0.92, 0.02],[-0.46,-0.92,-0.38],[ 0.00,-0.92,-0.46],[ 0.46,-0.92,-0.38],[ 0.62,-0.92, 0.02],[ 0.46,-0.92, 0.36]],
    [[ 0.00,-1.22, 0.24],[-0.26,-1.22, 0.18],[-0.34,-1.22,-0.02],[-0.24,-1.22,-0.24],[ 0.00,-1.22,-0.28],[ 0.24,-1.22,-0.24],[ 0.34,-1.22,-0.02],[ 0.26,-1.22, 0.18]],
  ];
  addM(makeLoft(pelvisRings, true, false, 1.3), BI.pelvis, PAL.dark);

  // 4 ban vay bung cong xep chong chay doc eo thon (de len nhau, khong ho khe)
  for (let i = 0; i < 4; i++) {
    const yy = -0.34 - i * 0.20;
    const sc = 1.0 - i * 0.07;
    const plate = makeCurvedBellyPlate(0.46 * sc, 0.40 * sc, 0.23, 0.075, 1.02, 0.07, 0.045);
    addM(plate, BI.pelvis, i % 2 === 0 ? 0x50505a : 0x36343b, {
      pos: [0, yy, 0.16 - i * 0.02], rot: [0.10, 0, 0], uvScale: 1.7,
    }, 1.06);
    // Khe phat sang cam nho o 2 ben mep vay bung
    for (let si = 0; si < 2; si++) {
      const s = SIDES[si];
      addG(beveledBox(0.11 * sc, 0.028, 0.06, 0.004, 1), BI.pelvis, GLOW.orange, 0, {
        pos: [s * 0.26 * sc, yy - 0.095, 0.46 * sc + 0.06], rot: [0, s * 0.42, s * -0.18],
      });
    }
  }
  // Giap hong hai ben + pít-tông dong noi eo len nguc
  for (let si = 0; si < 2; si++) {
    const s = SIDES[si];
    addM(beveledBox(0.28, 0.56, 0.68, 0.04, 1), BI.pelvis, PAL.steel, {
      pos: [s * 0.60, -0.88, 0.04], rot: [0.06, s * 0.20, s * -0.22], uvScale: 1.5,
    });
    addM(beveledBox(0.08, 0.44, 0.54, 0.018, 1), BI.pelvis, PAL.bright, {
      pos: [s * 0.72, -0.84, 0.08], rot: [0.06, s * 0.20, s * -0.22], uvScale: 2.0,
    });
    addM(makeStrut([s * 0.44, -0.82, -0.18], [s * 0.64, -0.02, -0.10], 0.068, 0.058, 8), BI.pelvis, PAL.bronze);
  }

  // Nguc chu V vam vo (chest): rong manh o vai, thon gon xuong eo
  const chestRings = [
    [[ 0.00,-0.28, 0.50],[-0.46,-0.28, 0.40],[-0.60,-0.28, 0.04],[-0.44,-0.28,-0.38],[ 0.00,-0.28,-0.44],[ 0.44,-0.28,-0.38],[ 0.60,-0.28, 0.04],[ 0.46,-0.28, 0.40]],
    [[ 0.00, 0.14, 0.74],[-0.68, 0.14, 0.58],[-0.90, 0.14, 0.08],[-0.64, 0.14,-0.44],[ 0.00, 0.14,-0.52],[ 0.64, 0.14,-0.44],[ 0.90, 0.14, 0.08],[ 0.68, 0.14, 0.58]],
    [[ 0.00, 0.60, 0.76],[-0.86, 0.60, 0.56],[-1.06, 0.60, 0.06],[-0.76, 0.60,-0.46],[ 0.00, 0.60,-0.54],[ 0.76, 0.60,-0.46],[ 1.06, 0.60, 0.06],[ 0.86, 0.60, 0.56]],
    [[ 0.00, 0.94, 0.44],[-0.56, 0.94, 0.34],[-0.74, 0.94,-0.02],[-0.52, 0.94,-0.40],[ 0.00, 0.94,-0.46],[ 0.52, 0.94,-0.40],[ 0.74, 0.94,-0.02],[ 0.56, 0.94, 0.34]],
  ];
  addM(makeLoft(chestRings, true, false, 1.1), BI.chest, PAL.dark);

  // Dập nổi từng tấm theo đường viền 3D, gấp mép vào trong.
  function plate(b,s,pts,color,depth=.16){
    const center=[0,0,0];
    for(const p of pts) for(let i=0;i<3;i++) center[i]+=p[i]/pts.length;
    const min=pts.flatMap((p,i)=>{ const q=pts[(i+1)%pts.length],o=pts[(i+pts.length-1)%pts.length],bo=(a,c,k)=>a.map((v,n)=>lerp(v,c[n],k)); return [bo(p,o,.1),bo(p,q,.1)]; });
    const vong=(ds,k,d)=>ds.map(([x,y,z])=>[s*lerp(center[0],x,k),lerp(center[1],y,k),lerp(center[2],z,k)+d]), ring=(k,d)=>vong(pts,k,d);
    addM(makeLoft([vong(min,.91,-depth),vong(min,1,0),vong(min,.93,.034)]),b,color,null,1.12);
    addM(makeLoft([vong(min,.93,.034),vong(min,.72,.062),vong(min,.35,.088),vong(min,.02,.096)],true,true),b,color);
    const lip=ring(.96,.02);
    addM(makeStrut(lip[0],lip[1],.013,.007,5),b,PAL.bronze);
    const stud=ring(.72,.063)[1];
    addM(makeStrut(stud,[stud[0],stud[1],stud[2]+.02],.021,.016,6),b,PAL.dark);
  }

  function limb(a,b,r,bone,s){
    const axis=new THREE.Vector3().fromArray(b).sub(_vA.fromArray(a)).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(_upY,axis);
    const point=(u,x,z)=>_vB.set(x*r,0,z*r).applyQuaternion(q)
      .add(_vA.fromArray(a).lerp(_vC.fromArray(b),u)).toArray();
    const ring=(u,w)=>Array.from({length:10},(_,i)=>
      point(u,w*Math.sin(i*TWO_PI/10),w*.9*Math.cos(i*TWO_PI/10)));
    addM(makeStrut(a,b,r*.62,r*.51,8),bone,PAL.crevice);
    addM(makeLoft([ring(.09,.64),ring(.20,1),ring(.43,1.04),ring(.78,.73),ring(.82,.58)],true,true),bone,PAL.steel);
    addM(makeLoft([ring(.76,.74),ring(.79,.77),ring(.86,.64)]),bone,PAL.bronze);
    // Nẹp chéo và đinh tán đặt trên lớp ngoài.
    addM(makeStrut(point(.19,-.67,.68),point(.78,-.45,.5),r*.055,r*.027,6),bone,PAL.bronze);
    for(const u of [.24,.43]){
      addM(makeStrut(point(u,-.4,.78),point(u,-.4,.91),r*.076,r*.056,6),bone,PAL.bright);
    }
    addM(makeStrut(point(.06,s*.94,.28),point(.51,s*.94,.28),r*.21,r*.2,8),bone,PAL.dark);
    addM(makeStrut(point(.48,s*.94,.28),point(.92,s*.78,.25),r*.14,r*.12,8),bone,PAL.bright);
  }

  for(const s of SIDES){
    plate(BI["collar"+s],s,[[.12,.58,.88],[.48,.97,.63],[.9,1.06,.32],[1.06,.81,.44],[.65,.6,.84],[.38,.49,.93]],PAL.steel);
    plate(BI["shell"+s],s,[[.36,.47,.94],[.78,.69,.75],[1.07,.68,.5],[.99,.35,.64],[.55,.03,.9],[.46,.13,.96]],PAL.steel);
    plate(BI.chest,s,[[.48,.06,.86],[.98,.32,.59],[.85,.01,.57],[.34,-.29,.73]],PAL.mid);
    for(let i=0;i<3;i++){
      const y=-.04-i*.18,x=.92-i*.095,z=.57-i*.055;
      plate(BI["rib"+s+"_"+i],s,[[.32,y-.13,z+.12],[x,y+.14,z-.13],[x+.035,y,z-.16],[.43,y-.27,z+.08]],PAL.steel,.23);
      addG(makeStrut([s*.48,y-.16,z+.14],[s*x,y+.06,z-.04],.022,.012,6),BI.chest,GLOW.orange,0);
    }
    addM(makeTaperedCurve([[s*.39,.39,.95],[s*.7,.52,.87],[s*.96,.64,.68],[s*1.16,.56,.36]],.056,.04,6,6),BI.chest,PAL.bronze);
    addG(makeStrut([s*.42,.49,1],[s*.82,.72,.81],.025,.012,6),BI.chest,GLOW.cyan,0);
    addG(makeStrut([s*.45,.04,1],[s*.91,.34,.78],.026,.01,6),BI.chest,GLOW.orange,0);
  }

  // Gai lung sac chay doc song lung nguc
  const backSpike = [[-0.09, -0.16], [0.18, -0.08], [-0.30, 0.34], [-0.24, -0.08]];
  for (let i = 0; i < 4; i++) {
    addM(extrudePolygon(backSpike, 0.095, { size: 0.016, thickness: 0.016, segments: 1 }), BI.chest, PAL.bright, {
      pos: [0, 0.74 - i * 0.34, -0.58 - (i === 0 ? 0.02 : 0.05)], rot: [0, -Math.PI * 0.5, 0], uvScale: 2.0,
    });
  }

  // LOI NANG LUONG GIUA NGUC — dung toa do hitbox (0, 0.15, 1.00)
  addM(beveledPolygon(8, 0.48, 0.26, 0.036, Math.PI / 8), BI.chest, PAL.dark, {
    pos: [0, 0.15, 0.85], uvScale: 1.6,
  });
  addM(new THREE.TorusGeometry(0.38, 0.06, 6, 20), BI.chest, PAL.dark, {
    pos: [0, 0.15, 0.99], uvScale: 2.2,
  }, 1.10);
  addM(new THREE.TorusGeometry(0.33, 0.024, 5, 20), BI.chest, PAL.bright, {
    pos: [0, 0.15, 1.035], uvScale: 2.6,
  }, 1.15);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TWO_PI + Math.PI / 6;
    addM(beveledBox(0.11, 0.16, 0.15, 0.018, 1), BI.chest, i % 2 === 0 ? PAL.bright : PAL.bronze, {
      pos: [Math.cos(a) * 0.40, 0.15 + Math.sin(a) * 0.40, 1.00],
      rot: [0, 0, a - Math.PI * 0.5],
      uvScale: 2.4,
    });
  }
  addG(new THREE.TorusGeometry(0.30, 0.026, 5, 20), BI.chest, GLOW.cyan, 1, {
    pos: [0, 0.15, 1.015],
  });
  addG(new THREE.SphereGeometry(0.265, 18, 12, 0, TWO_PI, 0, Math.PI * 0.65), BI.chest, GLOW.coreHot, 1, {
    pos: [0, 0.15, 0.89], rot: [Math.PI * 0.5, 0, 0],
  });

  // --------------------------------------------------------------------------
  // 2. CO TO KHOE LIEN KHOI UON CHU S (rong ~1.0 -> 0.62, vay bung cong xep chong)
  // --------------------------------------------------------------------------
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.00, 0.72, 0.24),
    new THREE.Vector3(0.11, 1.10, 0.18),
    new THREE.Vector3(0.18, 1.48, 0.30), // lech ngang ~0.18 nhin thang thay ro chu S
    new THREE.Vector3(0.10, 1.88, 0.68),
    new THREE.Vector3(0.00, 2.24, 1.14), // ve giua o dau
  ]);

  // Loi co lien khoi (khong lo khe nhu cai thang)
  const neckCoreRings = [];
  const neckCoreSteps = 12;
  for (let i = 0; i <= neckCoreSteps; i++) {
    const u = i / neckCoreSteps;
    const pt = neckCurve.getPointAt(u);
    const tan = neckCurve.getTangentAt(u).normalize();
    const rx = lerp(0.50, 0.31, u); // rong 1.00 o goc -> 0.62 sat dau
    const rz = lerp(0.46, 0.30, u);
    // Truc cuc bo: right = upZ x tan (hoac chuan hoa), fwd = right x tan
    const right = new THREE.Vector3(1, 0, 0);
    const fwd = new THREE.Vector3().crossVectors(right, tan).normalize();
    right.crossVectors(tan, fwd).normalize();
    const ring = [];
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * TWO_PI;
      const ca = Math.cos(a) * rx;
      const sa = Math.sin(a) * rz;
      ring.push([
        pt.x + right.x * ca + fwd.x * sa,
        pt.y + right.y * ca + fwd.y * sa,
        pt.z + right.z * ca + fwd.z * sa,
      ]);
    }
    neckCoreRings.push(ring);
  }
  // Chia loi co theo 3 xuong neck1/neck2/neck3 voi do chong khit
  addM(makeLoft(neckCoreRings.slice(0, 5), true, false, 1.6), BI.neck1, PAL.dark);
  addM(makeLoft(neckCoreRings.slice(4, 9), true, false, 1.6), BI.neck2, PAL.dark);
  addM(makeLoft(neckCoreRings.slice(8, 13), true, false, 1.6), BI.neck3, PAL.dark);

  // 9 ban vay bung cong xep chong + vay nhon 2 ben huong ra sau + gai gay to + khe cam & cyan
  const neckFinPts = [[-0.10, -0.15], [0.22, -0.06], [-0.34, 0.34], [-0.26, -0.10]];
  const sideScalePts = [[-0.08, -0.10], [0.20, -0.04], [-0.24, 0.22], [-0.18, -0.08]];
  const neckPlateCount = 9;
  for (let i = 0; i < neckPlateCount; i++) {
    const u = (i + 0.45) / neckPlateCount;
    const pt = neckCurve.getPointAt(u);
    const tan = neckCurve.getTangentAt(u).normalize();
    const bIdx = u < 0.34 ? BI.neck1 : u < 0.68 ? BI.neck2 : BI.neck3;

    const rx = lerp(0.51, 0.32, u);
    const rz = lerp(0.47, 0.31, u);
    const sc = lerp(1.06, 0.66, u);

    // Ma tran dinh huong truc Y doc theo tiep tuyen co, truc Z huong ra mat truoc
    const right = new THREE.Vector3(1, 0, 0);
    const fwd = new THREE.Vector3().crossVectors(right, tan).normalize();
    right.crossVectors(tan, fwd).normalize();
    const rotMat = new THREE.Matrix4().makeBasis(right, tan, fwd);
    const qNeck = new THREE.Quaternion().setFromRotationMatrix(rotMat);
    _tmpM.compose(pt, qNeck, _tmpS);

    // Ban vay bung cong xep chong (chieu cao 0.25 > buoc ~0.19 -> de len ban duoi, khong ho khe!)
    const bellyPlate = makeCurvedBellyPlate(rx * 1.04, rz * 1.08, 0.255 * lerp(1.05, 0.84, u), 0.082 * sc, 1.18, 0.085 * sc, 0.055 * sc);
    addM(bellyPlate, bIdx, i % 2 === 0 ? 0x50414a : 0x3e3339, {
      matrix: _tmpM, uvScale: 1.8,
    }, 1.08);

    // Vien vat sang duoi moi ban vay bung
    _vA.copy(pt).addScaledVector(fwd, rz * 1.08).addScaledVector(tan, -0.08 * sc);
    _tmpM.compose(_vA, qNeck, _tmpS);
    addM(beveledBox(rx * 0.92, 0.036 * sc, 0.06 * sc, 0.008, 1), bIdx, PAL.bright, {
      matrix: _tmpM, uvScale: 2.2,
    }, 1.12);

    // Hai ben co: vay nhon huong ra sau + khe sang cam + cham xanh cyan
    for (let si = 0; si < 2; si++) {
      const s = SIDES[si];
      _vA.copy(pt).addScaledVector(right, s * rx * 0.96).addScaledVector(fwd, -rz * 0.08);
      const qSide = qNeck.clone().multiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, -s * 0.48 - Math.PI * 0.5, s * 0.14))
      );
      _tmpM.compose(_vA, qSide, _vC.set(sc * 0.95, sc * 0.95, sc));
      addM(extrudePolygon(sideScalePts, 0.095, { size: 0.014, thickness: 0.014, segments: 1 }), bIdx, PAL.mid, {
        matrix: _tmpM, uvScale: 2.0,
      });

      // Khe phat sang cam doc hai ben co (noi bat nhu anh mau)
      _vB.copy(pt).addScaledVector(right, s * rx * 0.88).addScaledVector(fwd, rz * 0.52).addScaledVector(tan, -0.04 * sc);
      const qGlow = qNeck.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.42, 0)));
      _tmpM.compose(_vB, qGlow, _tmpS);
      addG(beveledBox(0.055 * sc, 0.082 * sc, 0.22 * sc, 0.006, 1), bIdx, GLOW.orange, 0, {
        matrix: _tmpM,
      });

      // Cham xanh cyan o dot co 1, 4, 7
      if (i === 1 || i === 4 || i === 7) {
        _vB.copy(pt).addScaledVector(right, s * rx * 1.02).addScaledVector(fwd, rz * 0.20).addScaledVector(tan, 0.04 * sc);
        _tmpM.compose(_vB, qGlow, _tmpS);
        addG(beveledBox(0.036, 0.045, 0.075, 0.004, 1), bIdx, GLOW.cyan, 0, { matrix: _tmpM });
      }
    }

    // Gai gay to sac chay doc song lung co (vuot manh ve sau)
    if (i >= 1) {
      _vA.copy(pt).addScaledVector(fwd, -rz * 0.98);
      const qFin = qNeck.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, -Math.PI * 0.5, 0)));
      const finSc = sc * (i >= 3 && i <= 6 ? 1.28 : 1.02);
      _tmpM.compose(_vA, qFin, _vC.set(finSc, finSc, finSc));
      addM(extrudePolygon(neckFinPts, 0.088, { size: 0.015, thickness: 0.015, segments: 1 }), bIdx, PAL.steel, {
        matrix: _tmpM, uvScale: 2.2,
      }, 1.08);
      // Canh vat sang tren gai gay
      _vB.copy(pt).addScaledVector(fwd, -rz * 1.18).addScaledVector(tan, 0.08 * finSc);
      _tmpM.compose(_vB, qFin, _vC.set(finSc * 0.65, finSc * 0.65, finSc * 0.55));
      addM(extrudePolygon(neckFinPts, 0.045, { size: 0.008, thickness: 0.008, segments: 1 }), bIdx, PAL.bright, {
        matrix: _tmpM, uvScale: 2.6,
      }, 1.14);
    }
  }

  // --------------------------------------------------------------------------
  // 3. DAU RONG: so cong lien khoi (vat mem) + giap luoi vuot ra sau, khong ghep khoi hop
  // --------------------------------------------------------------------------
  // Noi suy bang moc [z, gia tri] cho muot
  const theoMoc = (moc, z) => {
    let i = 0; while (i < moc.length - 2 && z > moc[i + 1][0]) i++;
    const [z0, a] = moc[i], [z1, b] = moc[i + 1]; const k = clamp((z - z0) / (z1 - z0), 0, 1); return lerp(a, b, k * k * (3 - 2 * k) * 0.5 + k * 0.5);
  };
  // Luoi giap: thiet dien hinh thoi vat canh, chay theo duong cong; n la huong mat ngoai, be(u) la nua be rong
  const luoi = (pts, n, be, day, dot = 8) => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3().fromArray(p))), N0 = new THREE.Vector3().fromArray(n).normalize(), rings = [];
    for (let i = 0; i <= dot; i++) {
      const u = i / dot, p = c.getPointAt(u), t = c.getTangentAt(u), b = new THREE.Vector3().crossVectors(t, N0).normalize(), m = new THREE.Vector3().crossVectors(b, t).normalize(), w = Math.max(0.004, be(u)), h = Math.max(0.003, day * Math.min(1, w / 0.05));
      rings.push([[-1, 0], [-0.42, 1], [0.42, 1], [1, 0], [0.5, -0.7], [-0.5, -0.7]].map(([x, y]) => [p.x + b.x * x * w + m.x * y * h, p.y + b.y * x * w + m.y * y * h, p.z + b.z * x * w + m.z * y * h]));
    }
    return makeLoft(rings, true, false, 2.2);
  };
  const nhon = (w, dinh = 0.25) => (u) => w * (u < dinh ? lerp(0.62, 1, u / dinh) : Math.pow(1 - (u - dinh) / (1 - dinh), 0.8)), hanh = (w) => (u) => w * Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.75);

  // So: 20 vong cat, moi vong 20 diem, vat mem; hoc mat lom vao, mo khoam xuong nhu mo chim san moi
  {
    const RONG = [[0.90, 0.27], [1.10, 0.40], [1.30, 0.43], [1.50, 0.385], [1.70, 0.30], [1.90, 0.235], [2.10, 0.205], [2.26, 0.19], [2.36, 0.135], [2.43, 0.05]];
    const TREN = [[0.90, 2.56], [1.10, 2.73], [1.30, 2.77], [1.50, 2.735], [1.70, 2.655], [1.90, 2.58], [2.10, 2.55], [2.24, 2.565], [2.35, 2.52], [2.43, 2.40]];
    const DUOI = [[0.90, 2.24], [1.20, 2.22], [1.50, 2.30], [1.80, 2.335], [2.10, 2.32], [2.26, 2.30], [2.36, 2.26], [2.43, 2.27]];
    const rings = [];
    for (let i = 0; i <= 20; i++) {
      const z = lerp(0.90, 2.43, i / 20), W = theoMoc(RONG, z), T = theoMoc(TREN, z), D = theoMoc(DUOI, z), M = D + 0.42 * (T - D), hoc = Math.exp(-Math.pow((z - 1.70) / 0.13, 2)), r = [];
      for (let j = 0; j < 20; j++) {
        const a = j / 20 * TWO_PI, ca = Math.cos(a), sa = Math.sin(a), lom = hoc * 0.075 * Math.exp(-Math.pow((Math.abs(ca) - 0.86) / 0.2, 2)) * (sa > 0 ? 1 : 0);
        r.push([Math.sign(ca) * Math.pow(Math.abs(ca), 0.82) * (W - lom), M + (sa > 0 ? (T - M) * Math.pow(sa, 0.9) : -(M - D) * Math.pow(-sa, 0.55)), z]);
      }
      rings.push(r);
    }
    addM(makeLoft(rings, true, true, 1.7), BI.head, 0x6d0a16, null, 1.02);
  }
  // Song mui + sung mui
  addM(luoi([[0, 2.79, 1.34], [0, 2.735, 1.62], [0, 2.63, 1.90], [0, 2.595, 2.14], [0, 2.545, 2.36]], [0, 1, 0.25], (u) => lerp(0.105, 0.038, u), 0.034, 10), BI.head, PAL.steel, null, 1.08);
  addM(makeTaperedCurve([[0, 2.58, 2.22], [0, 2.71, 2.23], [0, 2.86, 2.12], [0, 2.95, 1.96]], 0.05, 0.005, 8, 9, 2.4), BI.head, PAL.dark, null, 1.2);
  // Vay dinh dau: moi lop mot luoi nhon vuot ra sau
  for (let i = 0; i < 5; i++) {
    const z = 1.52 - i * 0.15, y = 2.755 + (i < 2 ? 0.01 : -0.02 * (i - 2));
    addM(luoi([[0, y, z], [0, y + 0.07, z - 0.20], [0, y + 0.19 + i * 0.02, z - 0.44]], [0, 1, 0.1], nhon(0.12 - i * 0.008, 0.2), 0.03, 6), BI.head, i % 2 ? PAL.dark : PAL.steel, null, 1.1);
  }

  for (let si = 0; si < 2; si++) {
    const s = SIDES[si];
    // Go may day hinh chu V, hat nguoc ra sau thanh gai
    addM(luoi([[s * 0.055, 2.605, 2.03], [s * 0.20, 2.655, 1.86], [s * 0.37, 2.755, 1.62], [s * 0.50, 2.90, 1.28], [s * 0.60, 3.07, 0.92]], [0, 0.62, 0.78], (u) => u < 0.45 ? lerp(0.05, 0.088, u / 0.45) : 0.088 * Math.pow(1 - (u - 0.45) / 0.55, 0.8), 0.052, 12), BI.head, PAL.steel, null, 1.12);
    addM(luoi([[s * 0.17, 2.70, 1.74], [s * 0.30, 2.80, 1.50], [s * 0.38, 2.90, 1.20], [s * 0.42, 3.02, 0.90]], [0, 0.9, 0.4], nhon(0.085), 0.034), BI.head, PAL.mid, null, 1.1);
    // Mat: hoc toi, trong mat hinh hat hanh, con nguoi khe doc
    addM(luoi([[s * 0.12, 2.505, 1.975], [s * 0.25, 2.545, 1.845], [s * 0.42, 2.645, 1.60]], [s * 0.42, -0.05, 0.9], hanh(0.078), 0.022), BI.head, 0x120d10);
    addG(luoi([[s * 0.15, 2.507, 1.975], [s * 0.262, 2.543, 1.865], [s * 0.395, 2.622, 1.655]], [s * 0.42, -0.05, 0.9], hanh(0.047), 0.022), BI.head, GLOW.amber, 5);
    addG(luoi([[s * 0.215, 2.522, 1.93], [s * 0.268, 2.543, 1.885], [s * 0.325, 2.575, 1.80]], [s * 0.42, -0.05, 0.9], hanh(0.028), 0.024, 6), BI.head, GLOW.coreHot, 5);
    addM(luoi([[s * 0.272, 2.583, 1.90], [s * 0.274, 2.545, 1.918], [s * 0.272, 2.505, 1.90]], [s * 0.42, -0.05, 0.9], hanh(0.0085), 0.008, 4), BI.head, 0x0a0608);
    // Giap moi tren chay doc mom, vien dong
    addM(luoi([[s * 0.09, 2.43, 2.385], [s * 0.205, 2.425, 2.20], [s * 0.255, 2.42, 1.92], [s * 0.36, 2.425, 1.62], [s * 0.50, 2.47, 1.22], [s * 0.60, 2.55, 0.90]], [s * 0.86, 0.12, 0.5], (u) => u < 0.6 ? lerp(0.052, 0.088, u / 0.6) : 0.088 * Math.pow(1 - (u - 0.6) / 0.4, 0.8), 0.032, 14), BI.head, PAL.steel, null, 1.08);
    addM(makeTaperedCurve([[s * 0.11, 2.335, 2.37], [s * 0.225, 2.33, 2.16], [s * 0.285, 2.325, 1.86], [s * 0.42, 2.33, 1.42]], 0.019, 0.011, 6, 10), BI.head, PAL.bronze, null, 1.2);
    // Lo mui
    addM(new THREE.SphereGeometry(0.036, 10, 7), BI.head, 0x0c090b, { pos: [s * 0.088, 2.485, 2.365], scale: [0.85, 0.62, 0.8] });
    addM(luoi([[s * 0.045, 2.525, 2.385], [s * 0.115, 2.535, 2.345], [s * 0.165, 2.49, 2.26]], [s * 0.35, 0.5, 0.8], hanh(0.034), 0.02, 6), BI.head, PAL.steel, null, 1.15);
    addG(new THREE.SphereGeometry(0.013, 6, 5), BI.head, GLOW.throat, 2, { pos: [s * 0.09, 2.482, 2.390] });
    // Bom rong: 5 luoi xoe quat tu go ma ra sau, xen do va thep toi
    [[[0.90, 3.02, 0.62], 0.082], [[1.06, 2.74, 0.50], 0.088], [[1.04, 2.45, 0.50], 0.082], [[0.92, 2.18, 0.56], 0.072], [[0.74, 1.98, 0.68], 0.058]].forEach(([d, w], i) => {
      const g = [0.37 + 0.02 * (i % 2), 2.60 - i * 0.085, 1.40 - Math.abs(i - 1) * 0.05], m = [lerp(g[0], d[0], 0.5) + 0.05, lerp(g[1], d[1], 0.42), lerp(g[2], d[2], 0.45)];
      addM(luoi([g, m, d].map(([x, y, z]) => [s * x, y, z]), [s * 0.35, 0.16, 0.92], nhon(w, 0.4), 0.030, 9), BI.head, i % 2 ? PAL.dark : PAL.steel, null, 1.12);
      if (i % 2 === 0) addG(luoi([g, m, d].map(([x, y, z]) => [s * (x + 0.012), y + 0.012, z + 0.036]), [s * 0.35, 0.16, 0.92], hanh(0.009), 0.006, 7), BI.head, GLOW.orange, 0);
    });
    // Sung chinh: thep toi co van dot, chi ngon chay cam
    const sung = [[s * 0.23, 2.74, 1.26], [s * 0.42, 3.03, 0.98], [s * 0.67, 3.33, 0.62], [s * 0.84, 3.62, 0.22], [s * 0.80, 3.92, -0.06]];
    addM(makeTaperedCurve(sung, 0.135, 0.006, 11, 26, 2.2, 0.055, 22, 0, 0.80), BI.head, PAL.dark, null, 1.16);
    addG(makeTaperedCurve(sung, 0.135, 0.006, 9, 8, 2.2, 0.05, 22, 0.78, 0.90), BI.head, GLOW.orange, 5);
    addG(makeTaperedCurve(sung, 0.135, 0.006, 8, 6, 2.2, 0, 0, 0.89, 1), BI.head, GLOW.amber, 5);
    addM(makeTaperedCurve([[s * 0.12, 2.80, 1.27], [s * 0.26, 2.89, 1.33], [s * 0.39, 2.80, 1.21]], 0.034, 0.026, 7, 7), BI.head, PAL.bronze, null, 1.2);
    // Rang ham tren: rang nanh cong, so 2 dai nhat
    [[0.085, 2.375, 0.10, 0.021], [0.150, 2.30, 0.23, 0.034], [0.195, 2.17, 0.12, 0.023], [0.215, 2.05, 0.15, 0.025], [0.235, 1.93, 0.11, 0.021], [0.262, 1.80, 0.13, 0.022], [0.295, 1.67, 0.09, 0.019]].forEach(([x, z, l, r]) =>
      addM(makeTaperedCurve([[s * x, 2.355, z], [s * (x + 0.012), 2.335 - l * 0.55, z + 0.012], [s * (x - 0.004), 2.335 - l, z - l * 0.16]], r, 0.003, 6, 5, 4), BI.head, PAL.tooth, null, 1.22));
  }
  // Hong lua: mot vom sau trong mieng, mau chuyen tu tam ra vien do shader lo
  addG(new THREE.SphereGeometry(0.25, 18, 12), BI.head, GLOW.throat, 2, { pos: [0, 2.235, 1.40], scale: [1.02, 0.78, 0.95] });

  // Ham duoi: mang chu U long, moi nho cao hon long mieng
  {
    const RONG = [[1.08, 0.31], [1.40, 0.285], [1.70, 0.225], [2.00, 0.175], [2.20, 0.145], [2.32, 0.06]], DUOI = [[1.08, 2.02], [1.50, 1.985], [1.90, 1.99], [2.14, 1.965], [2.32, 2.06]], rings = [];
    for (let i = 0; i <= 13; i++) {
      const z = lerp(1.08, 2.32, i / 13), w = theoMoc(RONG, z), d = theoMoc(DUOI, z), t = lerp(2.205, 2.155, i / 13);
      rings.push([[-w, t], [-w * 1.05, lerp(t, d, 0.4)], [-w * 0.80, lerp(t, d, 0.8)], [-w * 0.38, d - 0.012], [0, d - 0.024], [w * 0.38, d - 0.012], [w * 0.80, lerp(t, d, 0.8)], [w * 1.05, lerp(t, d, 0.4)], [w, t], [w * 0.80, t - 0.012], [w * 0.55, t - 0.065], [0, t - 0.085], [-w * 0.55, t - 0.065], [-w * 0.80, t - 0.012]].map(([x, y]) => [x, y, z]));
    }
    addM(makeLoft(rings, true, true, 1.9), BI.jaw, 0x4a0913, null, 1.04);
  }
  addM(luoi([[0, 2.115, 1.36], [0, 2.150, 1.70], [0, 2.140, 1.98], [0, 2.185, 2.20]], [0, 1, 0.1], (u) => 0.105 * Math.pow(1 - u * 0.96, 0.6), 0.026), BI.jaw, 0x37111a, null, 1.1);
  addM(luoi([[0, 2.045, 2.335], [0, 1.955, 2.20], [0, 1.915, 1.90], [0, 1.925, 1.55]], [0, -0.9, 0.4], hanh(0.125), 0.036, 10), BI.jaw, PAL.steel, null, 1.12);
  for (let si = 0; si < 2; si++) {
    const s = SIDES[si];
    addM(luoi([[s * 0.075, 2.095, 2.315], [s * 0.165, 2.085, 2.08], [s * 0.235, 2.090, 1.72], [s * 0.32, 2.10, 1.32], [s * 0.46, 2.07, 0.94]], [s * 0.86, -0.18, 0.45], (u) => u < 0.6 ? lerp(0.042, 0.068, u / 0.6) : 0.068 * Math.pow(1 - (u - 0.6) / 0.4, 0.8), 0.028, 12), BI.jaw, PAL.steel, null, 1.1);
    // Gai cam ba chiec vuot ra sau nhu rau rong
    [[0.055, 1.955, 2.12, 0.34], [0.13, 1.975, 1.84, 0.30], [0.20, 1.985, 1.54, 0.27]].forEach(([x, y, z, l], i) => addM(makeTaperedCurve([[s * x, y, z], [s * (x + 0.04), y - l * 0.42, z - l * 0.28], [s * (x + 0.055), y - l * 0.62, z - l * 0.92]], 0.032 - i * 0.003, 0.003, 7, 7, 2.2), BI.jaw, i ? PAL.dark : PAL.bronze, null, 1.18));
    [[0.050, 2.275, 0.10, 0.018], [0.115, 2.225, 0.19, 0.029], [0.150, 2.09, 0.11, 0.020], [0.172, 1.96, 0.13, 0.021], [0.198, 1.82, 0.10, 0.019], [0.228, 1.68, 0.09, 0.018]].forEach(([x, z, l, r]) =>
      addM(makeTaperedCurve([[s * x, 2.145, z], [s * (x + 0.012), 2.16 + l * 0.5, z + 0.010], [s * x, 2.16 + l, z - l * 0.12]], r, 0.003, 6, 5, 4), BI.jaw, PAL.tooth, null, 1.22));
  }

  // --------------------------------------------------------------------------
  // 4. HAI TAY TO GAP RUOI, KHUYU GAP ~80 DO, 4 VUOT DAI CONG, 2 TAY KHAC NHAU
  // --------------------------------------------------------------------------
  const armConfigs = [
    {
      s: -1, bUp: BI.armUpL, bLo: BI.armLoL,
      sh: [-1.10,  0.56, 0.18],
      el: [-1.72, -0.26, 0.08],
      wr: [-2.04, -0.90, 0.79], // tay trai thap hon, xoe rong
      handPitch: 0.24,
    },
    {
      s: 1, bUp: BI.armUpR, bLo: BI.armLoR,
      sh: [ 1.10,  0.60, 0.22],
      el: [ 1.74, -0.04, 0.10],
      wr: [ 1.51, -0.57, 1.00], // tay phai cao hon, vo toi truoc
      handPitch: 0.15,
    },
  ];

  for (let ai = 0; ai < armConfigs.length; ai++) {
    const { s, bUp, bLo, sh, el, wr, handPitch } = armConfigs[ai];

    limb(sh,el,.26,bUp,s);
    for(let k=0;k<2;k++){
      const x=1.19+k*.21,y=sh[1]+.29-k*.15;
      plate(bUp,s,[[x-.15,y,.39],[x+.02,y+.18,.28],[x+.43,y+.33,-.12],
        [x+.27,y-.06,.18],[x+.13,y-.17,.39]],PAL.steel,.19);
    }
    addM(new THREE.IcosahedronGeometry(.36,1),bUp,PAL.crevice,{pos:sh});
    for(let k=0;k<3;k++){
      const x=1.03+.125*k,y=sh[1]+.46-.165*k,z=sh[2]+.18;
      plate(bUp,s,[[x-.2,y-.14,z],[x,y+.1,z-.09],[x+.24,y+.04,z-.12],
        [x+.47,y-.4,z-.06],[x+.13,y-.28,z+.23],[x-.14,y-.29,z+.19]],k===1?PAL.mid:PAL.steel,.47);
    }
    addJointDisc([s*1.25,sh[1]+.15,sh[2]+.41],[s*.4,.28,.87],.165,.12,bUp,true);
    addG(makeStrut([s*1.25,sh[1]+.16,sh[2]+.455],[s*1.30,sh[1]+.183,sh[2]+.51],.083,.068,10),bUp,GLOW.cyanHot,0);
    // Khop khuyu: dia tron co khi + gai khuyu sac + cham cyan
    addM(new THREE.SphereGeometry(0.24, 12, 8), bLo, PAL.crevice, { pos: el });
    addJointDisc([el[0] + s * 0.12, el[1], el[2]], [s, 0, 0.18], 0.24, 0.16, bLo, true, 0);
    addM(makeTaperedCurve([
      [el[0] + s * 0.06, el[1] + 0.04, el[2] - 0.12],
      [el[0] + s * 0.20, el[1] + 0.12, el[2] - 0.36],
      [el[0] + s * 0.28, el[1] + 0.26, el[2] - 0.56],
    ], 0.09, 0.014, 7, 5), bLo, PAL.bright);

    limb(el,wr,.235,bLo,s);
    // Dia co khi co tay
    addJointDisc([wr[0] + s * 0.08, wr[1], wr[2] - 0.04], [s, 0.15, 0], 0.18, 0.14, bLo, true, 0);

    // Ban tay xoe dua ra truoc + 4 VUOT DAI CONG SAC (3 ngon truoc + 1 ngon cai trong)
    addM(beveledBox(0.36, 0.24, 0.34, 0.032, 1), bLo, PAL.mid, {
      pos: [wr[0], wr[1] - 0.02, wr[2] + 0.16], rot: [handPitch, s * -0.18, s * 0.12], uvScale: 2.0,
    });
    addM(beveledBox(0.32, 0.08, 0.28, 0.016, 1), bLo, PAL.bright, {
      pos: [wr[0] + s * 0.02, wr[1] + 0.10, wr[2] + 0.16], rot: [handPitch, s * -0.18, s * 0.12], uvScale: 2.2,
    });
    for (let f = -1; f <= 1; f++) {
      const fx = wr[0] + f * 0.125 + s * 0.02;
      const fy = wr[1] - 0.02 - Math.abs(f) * 0.03;
      const fz = wr[2] + 0.30;
      const dy = handPitch > 0 ? -0.10 : 0.04;
      addM(makeTaperedCurve([
        [fx, fy, fz],
        [fx + f * 0.08, fy + dy - 0.08, fz + 0.26],
        [fx + f * 0.10 - s * 0.06, fy + dy - 0.34, fz + 0.34],
      ], 0.084, 0.008, 7, 6), bLo, PAL.bright, null, 1.12);
    }
    // Vuot ngon cai thu 4 xoè vao trong
    addM(makeTaperedCurve([
      [wr[0] - s * 0.16, wr[1] - 0.04, wr[2] + 0.18],
      [wr[0] - s * 0.34, wr[1] - 0.14, wr[2] + 0.34],
      [wr[0] - s * 0.30, wr[1] - 0.32, wr[2] + 0.44],
    ], 0.052, 0.008, 7, 5), bLo, PAL.bright, null, 1.12);
  }

  // --------------------------------------------------------------------------
  // 5. HAI CHAN: DUI TO GAP DOI, GOI GAP MANH, 1 CHAN BUOC LEN, 1 CHAN LUI SAU,
  //    BAN CHAN TO 3 VUOT LON CHAM y ≈ -2.75 + DIA CO KHI MOI KHOP
  // --------------------------------------------------------------------------
  const legConfigs = [
    {
      s: -1, bTh: BI.thighL, bSh: BI.shinL,
      hip:   [-0.64, -0.92,  0.08],
      knee:  [-0.82, -1.52,  0.76], // chan trai buoc len truoc
      hock:  [-0.74, -2.14,  0.18],
      ankle: [-0.72, -2.56,  0.54],
    },
    {
      s: 1, bTh: BI.thighR, bSh: BI.shinR,
      hip:   [ 0.64, -0.92, -0.04],
      knee:  [ 0.90, -1.56,  0.34], // chan phai lui tru sau
      hock:  [ 0.86, -2.18, -0.34],
      ankle: [ 0.82, -2.56, -0.06],
    },
  ];

  for (let li = 0; li < legConfigs.length; li++) {
    const { s, bTh, bSh, hip, knee, hock, ankle } = legConfigs[li];

    // Khop hong + dia co khi hong
    addM(new THREE.SphereGeometry(0.36, 12, 8), bTh, PAL.crevice, { pos: hip });
    addJointDisc([hip[0] + s * 0.24, hip[1], hip[2]], [s, 0, 0.12], 0.26, 0.16, bTh, false);

    limb(hip,knee,.37,bTh,s);
    limb(knee,hock,.22,bSh,s);
    limb(hock,ankle,.18,bSh,s);
    const x=Math.abs(knee[0]), y=knee[1], z=knee[2]+.19;
    addJointDisc(knee,[s,0,.15],.215,.48,bSh,true);
    plate(bSh,s,[[x-.25,y+.16,z-.1],[x,y+.09,z+.09],[x+.25,y+.22,z-.08],
      [x+.21,y-.11,z],[x,y-.34,z+.01],[x-.19,y-.15,z]],PAL.mid,.18);
    addM(makeStrut([s*x,y+.09,z+.15],[s*x,y-.29,z+.08],.043,.009,6),bSh,PAL.steel);
    addJointDisc(hock,[s,0,.18],.165,.32,bSh,false);
    addJointDisc(ankle,[s,0,.18],.14,.26,bSh,false);
    for(let f=-1;f<=1;f++){
      const fx=ankle[0]+f*.18, fz=ankle[2]+.32;
      addM(makeStrut(ankle,[fx,-2.63,fz],.132,.093,7),bSh,PAL.steel);
      addM(makeStrut([fx,-2.63,fz],[fx+f*.04,-2.61,fz+.12],.103,.096,7),bSh,PAL.dark);
      addM(makeTaperedCurve([[fx,-2.62,fz],[fx+f*.11,-2.60,fz+.26],[fx+f*.2,-2.82,fz+.52]],.102,.008,7,6),bSh,PAL.bright);
    }
    // Cua sau tru vung
    addM(makeTaperedCurve([
      [ankle[0], -2.61, ankle[2] - 0.12],
      [ankle[0], -2.66, ankle[2] - 0.34],
      [ankle[0], -2.74, ankle[2] - 0.48],
    ], 0.058, 0.010, 6, 5), bSh, PAL.bright);
  }

  // --------------------------------------------------------------------------
  // 6. DOI CANH DOI 5 NGON VUON CAO (dinh y ~ 3.62), GAN NOI, VACH CAM & CYAN,
  //    DONG CO PHAN LUC TO HON + LUONG LUA XANH DAI NHIN THANG THAY RO
  // --------------------------------------------------------------------------
  for (let si = 0; si < 2; si++) {
    const s = SIDES[si];
    const bArm  = s < 0 ? BI.wingArmL  : BI.wingArmR;
    const bHand = s < 0 ? BI.wingHandL : BI.wingHandR;
    const bTip = bHand; // Ngón và màng dùng chung phép xoay để không hở mép.
    const wTag  = s < 0 ? 3 : 4;

    const root  = [s * 0.84, 0.92, -0.34];
    const joint = [s * 2.50, 1.35, -0.20]; // Khop canh chinh (dung hitbox!)

    // Xuong canh trong + dia co khi goc canh + ong dong thuy luc + vach cam
    addM(new THREE.SphereGeometry(0.28, 12, 8), bArm, PAL.crevice, { pos: root });
    addJointDisc([root[0], root[1], root[2] + 0.12], [0, 0, 1], 0.22, 0.14, bArm, false);
    addM(makeStrut(root, joint, 0.20, 0.22, 10), bArm, PAL.dark);
    plate(bArm,s,[[.83,1.08,-.18],[1.23,1.23,-.13],[1.78,1.24,-.08],
      [1.59,1.05,-.045],[1.02,.92,-.1]],PAL.steel);
    plate(bArm,s,[[1.57,1.17,-.09],[1.94,1.42,-.05],[2.28,1.55,-.05],
      [2.15,1.18,.01],[1.73,1.03,-.055]],PAL.mid);
    addJointDisc([s*1.64,1.11,-.03],[0,0,1],.135,.12,bArm,false);
    addM(makeStrut([s*.87,.76,-.18],[s*2.31,1.16,-.04],.068,.045,8),bArm,PAL.bronze);
    addG(makeStrut([s*1.78,1.21,.025],[s*2.16,1.37,.06],.019,.009,6),bArm,GLOW.cyan,0);

    // KHOP CANH VONG SANG XANH tai (±2.50, 1.35, -0.20)
    addM(new THREE.CylinderGeometry(0.45, 0.45, 0.30, 18), bHand, PAL.dark, {
      pos: joint, rot: [Math.PI * 0.5, 0, 0], uvScale: 1.8,
    });
    addM(new THREE.TorusGeometry(0.41, 0.065, 5, 16), bHand, PAL.steel, {
      pos: [joint[0], joint[1], joint[2] + 0.12], uvScale: 2.2,
    }, 1.12);
    addM(new THREE.TorusGeometry(0.41, 0.065, 5, 16), bHand, PAL.mid, {
      pos: [joint[0], joint[1], joint[2] - 0.12], uvScale: 2.2,
    });
    addM(new THREE.TorusGeometry(0.35, 0.025, 5, 16), bHand, PAL.bright, {
      pos: [joint[0], joint[1], joint[2] + 0.17], uvScale: 2.6,
    });
    // Vong sang xanh + loi xanh cyan 2 mat khop canh
    addG(new THREE.TorusGeometry(0.28, 0.042, 5, 16), bHand, GLOW.cyan, wTag, {
      pos: [joint[0], joint[1], joint[2] + 0.16],
    });
    addG(new THREE.SphereGeometry(0.19, 12, 8), bHand, GLOW.cyanHot, wTag, {
      pos: [joint[0], joint[1], joint[2] + 0.10], scale: [1, 1, 0.55],
    });
    addG(new THREE.TorusGeometry(0.26, 0.032, 5, 14), bHand, GLOW.cyan, wTag, {
      pos: [joint[0], joint[1], joint[2] - 0.16],
    });

    // Vuot lon cong vao trong o dinh khop canh (giong anh mau rong.png)
    addM(makeTaperedCurve([
      [joint[0] - s * 0.06, joint[1] + 0.34, joint[2] + 0.02],
      [joint[0] - s * 0.22, joint[1] + 0.80, joint[2] + 0.10],
      [joint[0] - s * 0.02, joint[1] + 1.18, joint[2] + 0.00],
    ], 0.135, 0.014, 8, 7), bHand, PAL.bright, null, 1.10);

    // DONG CO PHAN LUC TO HON DUOI MOI CANH (dat hoi tien ra +Z de nhin thang thay ro!)
    const jTop = [joint[0] + s * 0.20, joint[1] - 0.14, joint[2] + 0.06];
    const jBot = [joint[0] + s * 1.08, joint[1] - 0.88, joint[2] + 0.10];
    addM(makeStrut(jTop, jBot, 0.28, 0.22, 14), bHand, PAL.dark);
    addM(makeStrut(
      [lerp(jTop[0], jBot[0], 0.12), lerp(jTop[1], jBot[1], 0.12), lerp(jTop[2], jBot[2], 0.12)],
      [lerp(jTop[0], jBot[0], 0.72), lerp(jTop[1], jBot[1], 0.72), lerp(jTop[2], jBot[2], 0.72)],
      0.33, 0.30, 14
    ), bHand, PAL.steel, null, 1.08);
    // Vanh bao boc & khe tan nhiet dong co
    addM(makeStrut(
      [lerp(jTop[0], jBot[0], 0.30), lerp(jTop[1], jBot[1], 0.30), lerp(jTop[2], jBot[2], 0.30)],
      [lerp(jTop[0], jBot[0], 0.46), lerp(jTop[1], jBot[1], 0.46), lerp(jTop[2], jBot[2], 0.46)],
      0.36, 0.36, 14
    ), bHand, PAL.bright);
    addM(makeStrut(
      [lerp(jTop[0], jBot[0], 0.74), lerp(jTop[1], jBot[1], 0.74), lerp(jTop[2], jBot[2], 0.74)],
      [lerp(jTop[0], jBot[0], 0.90), lerp(jTop[1], jBot[1], 0.90), lerp(jTop[2], jBot[2], 0.90)],
      0.29, 0.25, 14
    ), bHand, PAL.bronze);
    // Vong hong phan luc phat sang xanh ruc
    addG(makeStrut(
      [lerp(jTop[0], jBot[0], 0.86), lerp(jTop[1], jBot[1], 0.86), lerp(jTop[2], jBot[2], 0.86)],
      [jBot[0] + s * 0.08, jBot[1] - 0.06, jBot[2] + 0.01],
      0.20, 0.15, 14
    ), bHand, GLOW.cyanHot, wTag);
    // Vach cyan tren vo dong co
    addG(makeBeam(
      [lerp(jTop[0], jBot[0], 0.20), lerp(jTop[1], jBot[1], 0.20) + 0.20, lerp(jTop[2], jBot[2], 0.20) + 0.24],
      [lerp(jTop[0], jBot[0], 0.68), lerp(jTop[1], jBot[1], 0.68) + 0.18, lerp(jTop[2], jBot[2], 0.68) + 0.22],
      0.055, 0.055, 0.006
    ), bHand, GLOW.cyan, wTag);

    // 5 NGON CANH DOI XOE RONG, 2 NGON NGOAI VUON CAO (dinh y ~ 3.62)
    // Ngon 1 (song canh tren chinh, vuon cao len y = 3.62)
    const m0 = [s * 3.85, 2.52, -0.36];
    const t0 = [s * 5.25, 3.62, -0.58];
    addM(makeStrut(joint, m0, 0.17, 0.13, 9), bHand, PAL.dark);
    addM(makeBeam(
      [joint[0] + s * 0.22, joint[1] + 0.20, joint[2] + 0.05],
      [m0[0], m0[1] + 0.08, m0[2] + 0.04],
      0.26, 0.18, 0.03
    ), bHand, PAL.steel, null, 1.08);
    addJointDisc(m0, [0, 0, 1], 0.16, 0.12, bTip, true, wTag);
    // Vach cam & cyan doc song canh chinh (giong rong.png)
    addG(makeBeam(
      [lerp(joint[0], m0[0], 0.28), lerp(joint[1], m0[1], 0.28) + 0.14, lerp(joint[2], m0[2], 0.28) + 0.08],
      [lerp(joint[0], m0[0], 0.78), lerp(joint[1], m0[1], 0.78) + 0.12, lerp(joint[2], m0[2], 0.78) + 0.08],
      0.062, 0.062, 0.007
    ), bHand, GLOW.amber, 0);
    addG(makeBeam(
      [lerp(m0[0], t0[0], 0.16), lerp(m0[1], t0[1], 0.16) + 0.06, lerp(m0[2], t0[2], 0.16) + 0.06],
      [lerp(m0[0], t0[0], 0.62), lerp(m0[1], t0[1], 0.62) + 0.04, lerp(m0[2], t0[2], 0.62) + 0.05],
      0.048, 0.048, 0.006
    ), bTip, GLOW.cyan, wTag);
    addM(makeStrut(m0, t0, 0.12, 0.026, 8), bTip, PAL.bright);
    addM(makeTaperedCurve([m0, [s * 4.62, 3.16, -0.48], [s * 5.36, 3.74, -0.60]], 0.10, 0.012, 7, 6), bTip, PAL.steel);

    // Ngon 2 (ngon ngoai cao thu hai, dinh y = 2.68)
    const m1 = [s * 4.02, 2.08, -0.35];
    const t1 = [s * 5.34, 2.68, -0.54];
    addM(makeStrut(joint, m1, 0.10, 0.072, 8), bHand, PAL.mid);
    addM(makeStrut(m1, t1, 0.070, 0.018, 7), bTip, PAL.bright);
    addG(makeBeam(
      [lerp(joint[0], m1[0], 0.34), lerp(joint[1], m1[1], 0.34), lerp(joint[2], m1[2], 0.34) + 0.07],
      [lerp(joint[0], m1[0], 0.78), lerp(joint[1], m1[1], 0.78), lerp(joint[2], m1[2], 0.78) + 0.06],
      0.042, 0.042, 0.005
    ), bHand, GLOW.cyan, wTag);

    // Ngon 3 (ngon giua xoe ngang)
    const m2 = [s * 3.86, 1.24, -0.32];
    const t2 = [s * 5.04, 1.14, -0.46];
    addM(makeStrut(joint, m2, 0.092, 0.064, 7), bHand, PAL.mid);
    addM(makeStrut(m2, t2, 0.062, 0.018, 7), bTip, PAL.steel);
    addG(makeBeam(
      [lerp(joint[0], m2[0], 0.32), lerp(joint[1], m2[1], 0.32), lerp(joint[2], m2[2], 0.32) + 0.06],
      [lerp(joint[0], m2[0], 0.70), lerp(joint[1], m2[1], 0.70), lerp(joint[2], m2[2], 0.70) + 0.05],
      0.038, 0.038, 0.005
    ), bHand, GLOW.orange, 0);

    // Ngon 4 (ngon duoi ngoai — giu cao hon duoi de khong che duoi)
    const m3 = [s * 3.44, 0.62, -0.28];
    const t3 = [s * 4.28, 0.12, -0.40];
    addM(makeStrut(joint, m3, 0.082, 0.056, 7), bHand, PAL.mid);
    addM(makeStrut(m3, t3, 0.054, 0.016, 7), bHand, PAL.steel);

    // Ngon 5 (ngon trong duoi — them ngon thu 5 xoe nhu doi that!)
    const m4 = [s * 2.68, 0.34, -0.24];
    const t4 = [s * 2.48, -0.72, -0.30];
    addM(makeStrut(joint, m4, 0.075, 0.052, 7), bHand, PAL.mid);
    addM(makeStrut(m4, t4, 0.050, 0.016, 7), bHand, PAL.steel);

    const inner=[s*1.75,-.46,-.32];
    addM(makeStrut(joint,inner,.07,.014,7),bHand,PAL.steel);
    addG(makeStrut([s*2.42,1.07,-.16],[s*1.86,-.14,-.27],.018,.005,5),bHand,GLOW.cyan,wTag);
    // Gan noi & xuong ngang gia cuong mang canh doi
    const ribPairs = [
      [m0, m1, bTip],
      [m1, m2, bTip],
      [m2, m3, bHand],
      [m3, m4, bHand],
    ];
    for (let ri = 0; ri < ribPairs.length; ri++) {
      const [pA, pB, rBone] = ribPairs[ri];
      addM(makeStrut(
        [lerp(joint[0], pA[0], 0.68), lerp(joint[1], pA[1], 0.68), lerp(joint[2], pA[2], 0.68) + 0.015],
        [lerp(joint[0], pB[0], 0.68), lerp(joint[1], pB[1], 0.68), lerp(joint[2], pB[2], 0.68) + 0.015],
        0.024, 0.024, 6
      ), rBone, PAL.dark);
    }
  }

  // --------------------------------------------------------------------------
  // 7. DUOI TO HON VONG RA BEN PHAI THAP HON CANH ROI CONG LEN (chop ~3.3, 0.1, -0.6)
  // --------------------------------------------------------------------------
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.00, -1.06, -0.38),
    new THREE.Vector3(0.70, -1.48, -0.76),
    new THREE.Vector3(1.56, -1.58, -0.92),
    new THREE.Vector3(2.38, -1.32, -0.88),
    new THREE.Vector3(2.96, -0.70, -0.74),
    new THREE.Vector3(3.26, -0.08, -0.62),
    new THREE.Vector3(3.30,  0.14, -0.60),
  ]);
  const tailBones = [
    BI.tail1, BI.tail1, BI.tail2, BI.tail2, BI.tail3, BI.tail3,
    BI.tail4, BI.tail4, BI.tail5, BI.tail5, BI.tail6, BI.tail6,
  ];
  const tailSpike = [[-0.08, -0.12], [0.18, -0.04], [-0.24, 0.28], [-0.20, -0.08]];

  const tailSegCount = 12;
  for (let i = 0; i < tailSegCount; i++) {
    const u0 = i / tailSegCount;
    const u1 = (i + 1) / tailSegCount;
    const um = (u0 + u1) * 0.5;
    const p0 = tailCurve.getPointAt(u0);
    const p1 = tailCurve.getPointAt(u1);
    const pm = tailCurve.getPointAt(um);
    const tan = tailCurve.getTangentAt(um).normalize();
    const bIdx = tailBones[i];

    const r0 = lerp(0.38, 0.13, u0); // dot duoi to khoe hon
    const r1 = lerp(0.38, 0.13, u1);
    const sc = lerp(1.12, 0.42, um);

    // Loi dot duoi toi
    addM(makeStrut([p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z], r0 * 0.84, r1 * 0.84, 9), bIdx, PAL.crevice);

    // Vay giap bao quanh dot duoi + vien vat sang
    _tmpQ.setFromUnitVectors(_upZ, tan);
    _tmpM.compose(pm, _tmpQ, _tmpS);
    const segLen = p0.distanceTo(p1) * 1.18;
    const band=(d,r)=>Array.from({length:10},(_,j)=>{
      const a=j*TWO_PI/10;
      return [Math.cos(a)*r,Math.sin(a)*r,segLen*d];
    });
    addM(makeLoft([band(-.5,r0*.83),band(-.32,r0),band(.28,r1*1.04),band(.46,r1*.86)],true,true),
      bIdx,PAL.steel,{matrix:_tmpM,uvScale:1.7},1.06);

    // Vach sang cam ro rang tren MOI DOT DUOI (ca 2 ben & mat truoc de nhin thang thay ro)
    for (let si = 0; si < 2; si++) {
      const side = SIDES[si];
      _vD.set(side * r0 * 0.96, 0, 0).applyQuaternion(_tmpQ).add(pm);
      _tmpM.compose(_vD, _tmpQ, _tmpS);
      addG(beveledBox(0.044 * sc + 0.016, 0.085 * sc + 0.018, segLen * 0.48, 0.005, 1), bIdx, GLOW.orange, 0, {
        matrix: _tmpM,
      });
    }
    // Cham xanh cyan xen ke doc duoi
    if (i % 3 === 1) {
      _vD.set(0, -r0 * 0.88, 0).applyQuaternion(_tmpQ).add(pm);
      _tmpM.compose(_vD, _tmpQ, _tmpS);
      addG(beveledBox(0.055 * sc + 0.014, 0.036, segLen * 0.28, 0.004, 1), bIdx, GLOW.cyan, 0, {
        matrix: _tmpM,
      });
    }

    // Gai lung sac tren moi dot duoi
    const qSpike = new THREE.Quaternion().setFromAxisAngle(_upY, -Math.PI * 0.5);
    _vD.set(0, r0 * 0.96, 0).applyQuaternion(_tmpQ).add(pm);
    _tmpM.compose(_vD, _tmpQ.clone().multiply(qSpike), _vC.set(sc, sc, sc));
    addM(extrudePolygon(tailSpike, 0.068, { size: 0.010, thickness: 0.010, segments: 1 }), bIdx, PAL.bright, {
      matrix: _tmpM, uvScale: 2.4,
    }, 1.10);
  }

  // Chop duoi hinh luoi dao sac quanh (3.3, 0.1, -0.6)
  const tipP = tailCurve.getPointAt(1.0);
  const tipTan = tailCurve.getTangentAt(1.0).normalize();
  _tmpQ.setFromUnitVectors(_upY, tipTan);
  _tmpM.compose(tipP, _tmpQ, _tmpS);
  const bladePts = [[0, -0.10], [0.24, 0.14], [0.15, 0.44], [0, 0.72], [-0.15, 0.44], [-0.24, 0.14]];
  addM(extrudePolygon(bladePts, 0.055, { size: 0.014, thickness: 0.014, segments: 1 }), BI.tail6, PAL.bright, {
    matrix: _tmpM, uvScale: 2.2,
  }, 1.15);
  const bladeGlowPts = [[0, 0.04], [0.075, 0.24], [0, 0.56], [-0.075, 0.24]];
  addG(extrudePolygon(bladeGlowPts, 0.068, { size: 0.005, thickness: 0.005, segments: 1 }), BI.tail6, GLOW.amber, 0, {
    matrix: _tmpM,
  });

  // --------------------------------------------------------------------------
  // 8. MANG CANH DOI 5 KHOANG, RACH SAU NHIEU CHO (SkinnedMesh thu 3)
  // --------------------------------------------------------------------------
  const membraneGeo = buildWingMembraneGeometry();

  return {
    metalGeo: mergeSkinnedMetal(metalParts),
    glowGeo: mergeSkinnedGlow(glowParts),
    membraneGeo,
  };
}

/**
 * Dung mang canh doi nau xam toi 5 khoang (tu 5 ngon canh), mep rach sau nhieu cho, smooth weight 2 xuong.
 */
function buildWingMembraneGeometry() {
  const pos = [];
  const uv = [];
  const col = [];
  const sIdx = [];
  const sWgt = [];

  const pushVert = (p, u, v, hex, b0, w0, b1, w1) => {
    pos.push(p[0], p[1], p[2]);
    uv.push(u, v);
    _tmpCol.setHex(hex);
    col.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
    sIdx.push(b0, b1, 0, 0);
    sWgt.push(w0, w1, 0, 0);
  };

  const addBay = (side, a0, a1, b0, b1, bTop0, bTop1, scallopDepth) => {
    const nu = 8;
    const nv = 5;
    const grid = [];

    for (let iv = 0; iv <= nv; iv++) {
      const v = iv / nv;
      const row = [];
      for (let iu = 0; iu <= nu; iu++) {
        const u = iu / nu;
        const ax = lerp(a0[0], a1[0], v), ay = lerp(a0[1], a1[1], v), az = lerp(a0[2], a1[2], v);
        const bx = lerp(b0[0], b1[0], v), by = lerp(b0[1], b1[1], v), bz = lerp(b0[2], b1[2], v);
        let x = lerp(ax, bx, u);
        let y = lerp(ay, by, u);
        let z = lerp(az, bz, u);

        // Mep duoi luon sau kieu canh doi + 2-3 vet rach nhon sau tu nhien
        const arch = Math.sin(u * Math.PI);
        const pull = v*v*arch*scallopDepth*.56;
        x=lerp(x,lerp(a0[0],b0[0],u),pull);
        y=lerp(y,lerp(a0[1],b0[1],u),pull);
        z-=arch*v*.16 + .035;
        const hex = iv===nv ? 0xffceb1 : iu===0 || iu===nu ? 0x899ab3 : 0xddeaff;
        const b0i=bTop0, b1i=bTop1;
        const w1=u, w0=1-u;
        row.push({ p: [x, y, z], u, v, hex, b0: b0i, w0, b1: b1i, w1 });
      }
      grid.push(row);
    }

    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const q00 = grid[iv][iu];
        const q10 = grid[iv][iu + 1];
        const q11 = grid[iv + 1][iu + 1];
        const q01 = grid[iv + 1][iu];
        const emit = (q) => pushVert(q.p, q.u, q.v, q.hex, q.b0, q.w0, q.b1, q.w1);
        if (side > 0) {
          emit(q00); emit(q11); emit(q01);
          emit(q00); emit(q10); emit(q11);
        } else {
          emit(q00); emit(q01); emit(q11);
          emit(q00); emit(q11); emit(q10);
        }
      }
    }
  };

  for (let si = 0; si < 2; si++) {
    const s = SIDES[si];

    const bArm   = s < 0 ? BI.wingArmL  : BI.wingArmR;
    const bHand  = s < 0 ? BI.wingHandL : BI.wingHandR;
  

    const root  = [s * 0.84,  0.92, -0.34];
    const body  = [s * 0.86, -0.34, -0.24];
    const joint = [s * 2.50,  1.35, -0.20];
    const t0    = [s * 5.24,  3.60, -0.58];
    const t1    = [s * 5.32,  2.66, -0.54];
    const t2    = [s * 5.02,  1.14, -0.46];
    const t3    = [s * 4.26,  0.12, -0.40];
    const t4    = [s * 2.48, -0.72, -0.30];

    // Các ngón và màng cùng quay quanh cổ cánh. Mép trong neo dần vào thân.
    const inner=[s*1.75,-.46,-.32];
    const fan=[t0,t1,t2,t3,t4,inner];
    for(let k=0;k<5;k++) addBay(s,joint,fan[k],joint,fan[k+1],bHand,bHand,.28);
    addBay(s,joint,inner,root,body,bHand,bArm,.35);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWgt, 4));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Các lát khí nóng dọc đường phun, vẽ xa trước, gần sau trong một lượt.
function buildFlameSlices(){
  const positions=[],indices=[];
  for(let i=0;i<24;i++){
    const z=i/23, j=i*4;
    positions.push(-1,-1,z, 1,-1,z, 1,1,z, -1,1,z);
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  // Dải lửa liên tục chạy giữa các lớp khí, kéo dài theo trục phun.
  const j=positions.length/3;
  positions.push(-1,-1,2, 1,-1,2, 1,1,2, -1,1,2);
  indices.push(j,j+1,j+2,j,j+2,j+3);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  return g;
}

function flameNoise(){
  const pixels=new Uint8Array(128*128);
  let seed=98761;
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pixels[i]=seed>>>24;
  }
  const tex=new THREE.DataTexture(pixels,128,128,THREE.RedFormat);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}

/**
 * Hinh ngon lua phan luc 3 canh bat cheo gop thanh 1 geometry (1 lenh ve cho 2 dong co).
 */
function buildPlumeGeometry() {
  const planes = [0, 1, 2].map((i) =>
    bakePart(new THREE.PlaneGeometry(1, 1), { pos: [0, -0.48, 0], rot: [0, (i * Math.PI) / 3, 0] })
  );
  let total = 0;
  for (let i = 0; i < planes.length; i++) total += planes[i].attributes.position.count;
  const pos = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let off = 0;
  for (let i = 0; i < planes.length; i++) {
    const p = planes[i].attributes.position;
    const u = planes[i].attributes.uv;
    pos.set(p.array.subarray(0, p.count * 3), off * 3);
    uv.set(u.array.subarray(0, p.count * 2), off * 2);
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

// ============================================================================
// HAM CHINH XUAT RA: createDragon(scene, kit)
// ============================================================================

// Một atlas trong suốt dùng chung cho sáu lớp. Giữ mô hình dự phòng nếu thiếu ảnh.
const artURL = new URL('../../assets/rong-do.webp', import.meta.url);
const portraitMap = typeof Image === 'undefined' ? null :
  await new THREE.TextureLoader().loadAsync(artURL.href).catch(()=>null);
if (portraitMap) portraitMap.colorSpace=THREE.SRGBColorSpace;

// Mốc pixel trên ảnh 1536 x 1024. Uốn bề mặt theo khoảng cách của từng khớp
// tới máy ảnh, giữ tâm lõi, hộp sọ và hai ổ cánh tại đúng điểm ngắm.
// Khop hang va goi cua hai chan, tinh theo diem anh trong rong-do.webp
const KHOP_CHAN = { L: { hang: [668, 716], goi: [492, 782] }, R: { hang: [872, 742], goi: [1000, 822] } };
const choAnh = (u, v) => new THREE.Vector3((u - 665) / 161 - smoothstep(650, 940, v) * .39, .15 + (554 - v) / 161, .26);

function buildPortrait(skeleton, metal, glow) {
  // Mỗi mảng có đường cắt và hệ xương riêng. Chỉ giữ ô lưới giao với
  // mảng đó. Các đường cắt chồng nhẹ ở gáy, bản lề hàm và gốc đuôi.
  const geo=new THREE.BufferGeometry();
  const pos=[],uv=[],ids=[],weights=[],region=[],indices=[],layers=[];
  const cuts=[
    ['body',260,343,1260,1024],
    ['wingL',0,70,650,590],
    ['wingR',790,70,1536,590],
    ['head',516,0,924,410],
    ['jaw',551,182,708,345],
    ['tail',924,470,1536,831],
    ['legL',260,620,730,1024],
    ['legR',780,650,1270,1024]
  ];
  for(let k=0;k<cuts.length;k++){
    const [name,x0,y0,x1,y1]=cuts[k], start=indices.length;
    const step=k===4?4:10;
    const cols=Math.ceil((x1-x0)/step)+1;
    const rows=Math.ceil((y1-y0)/step)+1;
    for(let row=0;row<rows;row++) for(let col=0;col<cols;col++){
      const u=Math.min(x1,x0+step*col),v=Math.min(y1,y0+step*row);
      const left=u<700, inner=left?u-435:1056-u;
      const split=left?Math.min(522+Math.max(0,v-300)*.66,612):Math.max(928-Math.max(0,v-290)*.44,822);
      const edge=left?Math.min(577,477+(510-u)*.57):Math.min(571,458+(u-936)*.62,476+(1460-u)*.24);
      const wing=Math.min(left?split-u:u-split,edge-v);
      const head=Math.min(370-v,u-528,918-u);
      const jaw=Math.min(v-232+(u-627)*.54,674-u,338-v);
      const tail=Math.min(u-966-Math.max(0,v-689)*.35,817-v,755+Math.max(0,u-990)*.4-v);
      // Hai chan la manh rieng nam sau than: cat o hang, chua mong vuot tay va goc duoi lai
      const hangL=((653-u)*138+(v-645)*38)/143, tranhTay=v-640-Math.max(0,560-u)*.75;
      const hangR=((u-822)*123+(v-799)*130)/179;
      const mask=k===6?Math.min(hangL+34,tranhTay):k===7?Math.min(hangR+34+42*smoothstep(895,950,u),3-tail):
        k===0?Math.min(-wing+1,4-head,15-tail,8-Math.min(hangL,tranhTay),8+26*smoothstep(880,930,u)-Math.min(hangR,40-tail)):
        k===1||k===2?wing:k===3?Math.min(head,-jaw+3,-wing):
        k===4?jaw:Math.min(tail+lerp(20,2,smoothstep(690,740,v)),-wing);
      const legs=smoothstep(650,940,v);
      const neck=1-smoothstep(275,480,v);
      let x=(u-665)/161-legs*.39+neck*.062;
      let y=.15+(554-v)/161;
      let z=1-.68*smoothstep(560,780,v)+neck*.35;
      let base=BI.chest,part=BI.head,blend=neck;
      const wingLayer=k===1||k===2;
      if(k>5){
        z-=.06;
        base=k===6?BI.thighL:BI.thighR;part=k===6?BI.shinL:BI.shinR;
        blend=k===6?smoothstep(-30,42,(492-u)*.5+(v-782)*.87):smoothstep(-30,42,(u-1000)*.5+(v-822)*.87);
      }else if(wingLayer){
        const anchor=smoothstep(28,172,inner);
        x=(left?-2.5:2.5)+(u-(left?435:1056))/157+(left?.85:-.34)*anchor;
        y=1.35+(197-v)/173+.76*anchor;
        z=-.2-.42*Math.abs(inner)/450+.87*anchor;
        part=left?BI.wingHandL:BI.wingHandR;
        blend=1-anchor;
      }else if(k===4){
        base=BI.head;part=BI.jaw;blend=smoothstep(0,56,676-u);
        z+=.018;
      }else if(k===5){
        const t=smoothstep(1040,1450,u);
        z=lerp(z,-.74,t);x-=t*.21;
        base=BI.pelvis;part=BI.tail3;blend=t*.62;
        x-=.07*(1-t);
      }else if(v>256 && v<=460){
        // Giữ hai mép cắt ở gáy trên cùng xương để cổ không hở khi lắc.
        if(v<370){base=BI.head;part=BI.neck2;blend=smoothstep(256,370,v);}
        else{base=BI.neck2;part=BI.chest;blend=smoothstep(370,460,v);}
      }else if(v>460){
        const arm=(1-smoothstep(624,724,v))*smoothstep(458,590,v)*
          (left?1-smoothstep(409,575,u):smoothstep(760,883,u));
        if(arm>.02){
          part=left?BI.armUpL:BI.armUpR;blend=arm*.72;
        }else{
          part=BI.pelvis;blend=smoothstep(574,690,v);
        }
      }
      const i=region.length;
      region.push(mask);pos.push(x,y,z);uv.push(u/1536,1-v/1024);
      ids.push(base,part,0,0);weights.push(1-blend,blend,0,0);
      if(col&&row&&Math.max(mask,region[i-1],region[i-cols],region[i-cols-1])>=0)
        indices.push(i-cols-1,i-1,i-cols,i-cols,i-1,i);
    }
    layers.push({name,start,count:indices.length-start});
  }
  geo.userData.layers=layers;
  geo.setIndex(indices);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('boundary',new THREE.Float32BufferAttribute(region,1));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mat=new THREE.MeshBasicMaterial({map:portraitMap,alphaTest:.38,toneMapped:false,side:THREE.DoubleSide});
  const fall={value:0};
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,metal,glow,{fall});
    sh.vertexShader=sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float boundary; varying float maskEdge; varying vec3 worldP;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        maskEdge=boundary; worldP=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying float maskEdge; varying vec3 worldP;
      uniform vec3 hit;
      uniform float heat,damage,uPulse,uPhaseRed,uCharge,uWingL,uWingR,fall;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        if(maskEdge<0.) discard;
        vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1536.,1024.);
        float core=1.-smoothstep(20.,82.,distance(px,vec2(665.,554.)));
        float mouth=1.-smoothstep(12.,78.,distance(px,vec2(620.,230.)));
        float broken=(1.-smoothstep(380.,524.,px.y))*(px.x<512.?1.-uWingL:px.x>937.?1.-uWingR:0.);
        float seam=smoothstep(.13,.58,diffuseColor.r-diffuseColor.b);
        diffuseColor.rgb*=1.-.82*broken;
        diffuseColor.rgb+=vec3(.56,.065,.005)*seam*uPhaseRed+vec3(.08,.49,1.)*mouth*uCharge;
        diffuseColor.rgb+=vec3(1.,.38,.035)*core*(uPulse-.48);
        diffuseColor.rgb+=vec3(1.5,.18,.01)*heat*(1.-smoothstep(.1,.76,distance(worldP,hit)));
        vec2 cell=floor((px+14.*sin(px.yx*.041))/vec2(24.,22.));
        float fissure=abs(sin(px.x*.041+sin(px.y*.072)*.6)+.7*sin(px.y*.057));
        float crack=damage*(1.-smoothstep(.008,.056,fissure))*seam;
        diffuseColor.rgb+=vec3(1.,.28,.03)*crack;
        if(fall>0. && fract(sin(dot(cell,vec2(42.36,17.17)))*4123.12)<fall) discard;`);
  };
  const mesh=new THREE.SkinnedMesh(geo,mat);
  mesh.bind(skeleton,new THREE.Matrix4());
  mesh.frustumCulled=false;
  return {mesh,fall};
}

export function createDragon(scene, kit) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const rig = new THREE.Group();
  root.add(rig);

  // 1. Khoi tao 27 xuong + bo xuong dung chung cho ca 3 SkinnedMesh
  const bones = [];
  const restWorld = [];
  const restLocal = [];

  for (let i = 0; i < BONE_DEFS.length; i++) {
    const [name, pIdx, wx, wy, wz] = BONE_DEFS[i];
    const bone = new THREE.Bone();
    bone.name = name;
    const rw = new THREE.Vector3(wx, wy, wz);
    restWorld.push(rw);

    if (pIdx < 0) {
      bone.position.copy(rw);
      rig.add(bone);
    } else {
      const pw = restWorld[pIdx];
      bone.position.set(wx - pw.x, wy - pw.y, wz - pw.z);
      bones[pIdx].add(bone);
    }
    restLocal.push(bone.position.clone());
    bones.push(bone);
  }

  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const idMat = new THREE.Matrix4();

  // 2. Dung 3 khoi hinh chinh (kim loai, phat sang, mang canh)
  const { metalGeo, glowGeo, membraneGeo } = portraitMap ? {
    // Giáp rời 3D chỉ bật khi chuỗi nổ chạm vai.
    metalGeo:mergeSkinnedMetal(BONE_DEFS.slice(27).map((def,i)=>({
      bone:27+i,hex:i%3?PAL.steel:PAL.bronze,
      geo:bakePart(new THREE.IcosahedronGeometry(.18,0),{
        pos:[def[2],def[3],def[4]+.32],scale:[1.34,.65,.25],rot:[.3,i,.4]
      })
    }))),glowGeo:new THREE.BufferGeometry(),membraneGeo:new THREE.BufferGeometry()
  } : buildDragonGeometries();

  // Chat lieu thep sung xam than dam tao rieng cho rong
  const metalUniforms = {
    hit: { value: new THREE.Vector3() },
    heat: { value: 0 },
    damage: { value: 0 },
  };
  const metalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(1.04,1.01,.99), vertexColors:true,
    metalness:.74, roughness:.38, envMapIntensity:.73,
  });
  metalMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,metalUniforms);
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlate, vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vPlate=position;
        vWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlate,vWorld; uniform vec3 hit; uniform float heat,damage;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ruby=smoothstep(.055,.23,diffuseColor.r-diffuseColor.g);
        vec3 p=vPlate*vec3(31.,220.,53.);
        float grain=fract(52.982*fract(dot(floor(p),vec3(.06711,.00584,.041))));
        float wear=sin(vPlate.y*18.+sin(vPlate.x*9.)+vPlate.z*11.);
        diffuseColor.rgb*=.89+.17*grain+.1*wear;
        diffuseColor.rgb+=vec3(.075,.042,.016)*ruby*smoothstep(.945,.994,grain);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Sơn đỏ phủ bóng trên thép. Ánh đỏ ở rìa theo hướng nhìn.
        float lacquer=smoothstep(.07,.31,diffuseColor.r-diffuseColor.g);
        float edgeLight=1.-abs(dot(normal,normalize(vViewPosition)));
        totalEmissiveRadiance+=lacquer*vec3(.8,.006,.012)*(.038+.14*edgeLight*edgeLight);
        float localHeat=heat*(1.-smoothstep(.12,.72,distance(vWorld,hit)));
        float fissure=0.;
        if(damage>0. && vPlate.z>.49 && abs(vPlate.x)>.39 && abs(vPlate.x)<1.35 && abs(vPlate.y)<.91){
          float x=abs(vPlate.x);
          float y=vPlate.y-.6*x+.23;
          float line=abs(y+.055*sin(x*39.)+.022*sin(x*83.)+.016*sin(x*129.));
          fissure=damage*(1.-smoothstep(.003,.027,line));
        }
        totalEmissiveRadiance+=vec3(2.1,.29,.012)*(localHeat+fissure);`);
  };

  const glowUniforms = {
    uPulse: { value: 1.0 },
    uCharge: { value: 0.0 },
    uPhaseRed: { value: 0.0 },
    uWingL: { value: 1.0 },
    uWingR: { value: 1.0 },
    uOverload: { value: 0.0 },
  };
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    toneMapped: false,
  });
  glowMat.onBeforeCompile = (sh) => {
    sh.uniforms.uPulse = glowUniforms.uPulse;
    sh.uniforms.uCharge = glowUniforms.uCharge;
    sh.uniforms.uPhaseRed = glowUniforms.uPhaseRed;
    sh.uniforms.uWingL = glowUniforms.uWingL;
    sh.uniforms.uWingR = glowUniforms.uWingR;
    sh.uniforms.uOverload = glowUniforms.uOverload;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTag;\nvarying float vTag;\nvarying vec3 vRong;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag = aTag;\nvRong = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vTag;\nvarying vec3 vRong;\nuniform float uPulse;\nuniform float uCharge;\nuniform float uPhaseRed;\nuniform float uWingL;\nuniform float uWingR;\nuniform float uOverload;'
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 gCol = diffuseColor.rgb;
        if (vTag < 0.5) {
          gCol = mix(gCol, vec3(1.25, 0.22, 0.05), min(1.,uPhaseRed * 1.7)) * (uPulse * .52 + uPhaseRed * 1.34 + uOverload * 1.3);
        } else if (vTag < 1.5) {
          float rim = smoothstep(.045,.26,length(vRong.xy-vec2(0.,.15)));
          vec3 hot = gCol.b > gCol.r ? gCol : mix(vec3(1.6,1.25,.85),vec3(1.,.28,.035),rim);
          gCol = mix(hot * (0.18 + uPulse * 0.84), vec3(2.1, 1.9, 1.5), clamp(uCharge * 0.75 + uOverload * 1.15, 0.0, 1.0));
        } else if (vTag < 2.5) {
          float depth=1.-smoothstep(1.48,2.27,vRong.z);
          float heatBand=clamp(depth+.13*sin(28.*vRong.z+vRong.x*17.)+.28*uCharge,0.,1.);
          float vien=length((vRong.xy-vec2(0.,2.20))*vec2(1.,1.25))+.012*sin(atan(vRong.y-2.2,vRong.x)*11.);
          heatBand*=1.-.92*smoothstep(.03,.225-.05*(1.-uCharge),vien);
          gCol=mix(vec3(.001,.010,.10),vec3(.006,.30,1.25),heatBand);
          gCol=mix(gCol,vec3(.38,.8,1.45),smoothstep(.74,1.,heatBand));
        } else if (vTag < 3.5) {
          gCol = mix(vec3(0.05, 0.06, 0.08), gCol * (1.04 + uPulse * 0.14), uWingL);
        } else if (vTag < 4.5) {
          gCol = mix(vec3(0.05, 0.06, 0.08), gCol * (1.04 + uPulse * 0.14), uWingR);
        } else {
          gCol = mix(gCol, vec3(1.40, 0.28, 0.06), uPhaseRed * 0.60) * (1.12 + uCharge * 0.48 + uOverload);
        }
        diffuseColor.rgb = gCol;`
      );
  };

  // Mang canh doi nau xam toi, hoi trong o mep
  const membraneTex = makeWingMembraneTexture();
  const membraneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: membraneTex,
    vertexColors: true,
    metalness: 0.22,
    roughness: 0.78,
    envMapIntensity: 0.65,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
  });
  membraneMat.forceSinglePass = true;

  // Lenh ve 1: Toan bo khoi kim loai
  const metalMesh = new THREE.SkinnedMesh(metalGeo, metalMat);
  metalMesh.frustumCulled = false;
  metalMesh.bind(skeleton, idMat);
  rig.add(metalMesh);

  // Lenh ve 2: Toan bo phan phat sang (chung Skeleton)
  const glowMesh = new THREE.SkinnedMesh(glowGeo, glowMat);
  glowMesh.frustumCulled = false;
  glowMesh.bind(skeleton, idMat);
  rig.add(glowMesh);

  // Lenh ve 3: Mang canh doi 5 khoang (chung Skeleton)
  const membraneMesh = new THREE.SkinnedMesh(membraneGeo, membraneMat);
  membraneMesh.frustumCulled = false;
  membraneMesh.bind(skeleton, idMat);
  rig.add(membraneMesh);
  const portrait=portraitMap && buildPortrait(skeleton,metalUniforms,glowUniforms);
  if(portrait){
    rig.add(portrait.mesh);
    metalMesh.visible=glowMesh.visible=membraneMesh.visible=false;
  }
  function showPortrait(enabled,fall){
    if(!portrait) return;
    portrait.mesh.visible=enabled;
    portrait.fall.value=fall;
    metalMesh.visible=glowMesh.visible=membraneMesh.visible=!enabled;
  }

  // Lenh ve 4: 2 luong lua phan luc xanh dai duoi canh (InstancedMesh, max 2)
  const plumeMat = new THREE.MeshBasicMaterial({
    map: makeJetPlumeTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  plumeMat.forceSinglePass = true;
  const plumeMesh = new THREE.InstancedMesh(buildPlumeGeometry(), plumeMat, 2);
  plumeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  plumeMesh.frustumCulled = false;
  plumeMesh.renderOrder = 4;
  plumeMesh.setColorAt(0, new THREE.Color(0x46f0ff));
  plumeMesh.setColorAt(1, new THREE.Color(0x46f0ff));
  root.add(plumeMesh);

  // Lenh ve 5: 3 khung ngam diem yeu (loi nguc + 2 khop canh), luon quay ve camera
  const reticleTex = makeWeakReticleTexture();
  const reticleMat = new THREE.MeshBasicMaterial({
    map: reticleTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const reticleMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), reticleMat, 3);
  reticleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  reticleMesh.frustumCulled = false;
  reticleMesh.renderOrder = 18;
  for (let i = 0; i < 3; i++) reticleMesh.setColorAt(i, new THREE.Color(0xff4c40));
  scene.add(reticleMesh);
  reticleMesh.visible = false;

  // Lenh ve 6: Luong lua phun cam vang co hinh ro rang (NormalBlending -> KHONG loa trang man hinh)
  const luaT={value:0}, flameFade={value:0};
  const breathMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{uT:luaT,uFade:flameFade,uNoise:{value:flameNoise()}},
    vertexShader:`
      uniform float uT;
      varying vec3 vFlame;
      void main(){
        if(position.z>1.5){
          vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
          vec4 tip=modelViewMatrix*vec4(0.,0.,.95,1.);
          vec2 delta=tip.xy/max(.01,-tip.z)-origin.xy/max(.01,-origin.z);
          vec2 across=vec2(delta.y,-delta.x)/max(.00001,length(delta));
          float span=position.y*.55+.45;
          // Nội suy sau phép chiếu để hai mép có cùng độ rộng tại cùng độ sâu.
          vec2 center=origin.xy/max(.01,-origin.z)+span*delta;
          float width=.46/max(.01,-tip.z);
          vec4 point=projectionMatrix*origin;
          point.xy=(center+across*position.x*width)*point.w*vec2(projectionMatrix[0].x,projectionMatrix[1].y);
          gl_Position=point/point.w;
          vFlame=vec3(position.x,span,2.);
          return;
        }
        float d=position.z;
        float a=d*17.-uT*12.;
        vec4 center=modelViewMatrix*vec4(0.,0.,d,1.);
        float radius=(.235+.57*d)*length(modelViewMatrix[0].xyz);
        center.xy+=radius*(position.xy+d*.24*vec2(sin(a),cos(a*1.37)));
        vFlame=position;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float uT,uFade;
      uniform sampler2D uNoise;
      varying vec3 vFlame;
      float noiseAt(vec2 p){return texture2D(uNoise,p/128.).r;}
      void main(){
        float d=vFlame.z;
        if(d>1.5){
          float h=vFlame.y;
          float lateral=vFlame.x/(.21+.85*max(h,0.));
          vec2 coord=vec2(lateral*3.,h*8.-uT*12.);
          float billow=noiseAt(coord)*.56+noiseAt(coord*2.47)*.29+noiseAt(coord*5.3)*.15;
          float axis=lateral+.105*sin(19.*h-uT*11.)*h+(billow-.5)*.55*h;
          float r=abs(axis)/(.56+billow*.68);
          float flame=exp(-r*r*9.)*(.32+1.18*billow)*(1.-smoothstep(.64,.98,abs(lateral)));
          float envelope=smoothstep(-.07,.02,h)*(1.-smoothstep(.48,1.,h+.24*(.5-billow)));
          float white=exp(-axis*axis*15.-h*h*55.);
          vec3 color=mix(vec3(.002,.046,.98),vec3(.018,.86,1.),smoothstep(.15,1.,flame));
          color=mix(color,vec3(.94,1.,1.),white);
          gl_FragColor=vec4(color,uFade*envelope*min(1.,1.6*flame));
          #include <colorspace_fragment>
          return;
        }
        vec2 p=vFlame.xy;
        float r=length(p);
        if(r>=1.) discard;
        vec2 q=p*3.+vec2(d*13.-uT*9.,d*5.-uT*3.);
        float gas=.55*noiseAt(q)+.3*noiseAt(q*2.4)+.15*noiseAt(q*6.1);
        float taper=1.-smoothstep(.38,1.,d);
        float haze=exp(-5.*r*r)*(1.-smoothstep(.63,1.,r));
        float density=haze*taper*(.045+.39*smoothstep(.22,.78,gas));
        float hot=exp(-15.*r*r-18.*d);
        float blue=clamp(.12+.85*gas+.38*haze-.64*d,0.,1.);
        vec3 col=mix(vec3(.002,.024,.88),vec3(.018,.68,1.),blue*blue);
        col=mix(col,vec3(.96,1.,1.),smoothstep(.1,.85,hot));
        gl_FragColor=vec4(col,uFade*min(1.,density+hot));
        #include <colorspace_fragment>
      }`
  });
  const breathMesh=new THREE.Mesh(buildFlameSlices(),breathMat);
  breathMesh.frustumCulled = false;
  breathMesh.visible = false;
  breathMesh.renderOrder = 6;
  scene.add(breathMesh);

  // Lenh ve 7: Hat sang, quang gon (khong tran ra ngoai), tia lua hut, tia dien, no
  const MAX_SPARKS = 140;
  const sparkMat = new THREE.MeshBasicMaterial({
    map: makeEmberGlowTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 7;
  sparkMesh.setColorAt(0, new THREE.Color(0xffffff));
  sparkMesh.visible = false;
  scene.add(sparkMesh);

  // Lenh ve 8: Khoi xam mo nhieu cum nho bay len tu canh gay & vu no chet
  const MAX_SMOKE = 48;
  const smokeMat = new THREE.MeshBasicMaterial({
    map: makeSmokeTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const smokeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smokeMat, MAX_SMOKE);
  smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  smokeMesh.frustumCulled = false;
  smokeMesh.renderOrder = 5;
  smokeMesh.setColorAt(0, new THREE.Color(0x9ca2aa));
  smokeMesh.visible = false;
  scene.add(smokeMesh);

  // ============================================================================
  // POOL HAT KHONG CAP PHAT TRONG UPDATE()
  // ============================================================================
  const sparks = new Array(MAX_SPARKS);
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparks[i] = {
      active: false,
      kind: 0,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      age: 0, life: 1,
      size0: 0.2, size1: 0.05,
      r: 1, g: 0.6, b: 0.2,
      rot: 0, vrot: 0,
    };
  }
  let sparkCursor = 0;

  const smokes = new Array(MAX_SMOKE);
  for (let i = 0; i < MAX_SMOKE; i++) {
    smokes[i] = {
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      age: 0, life: 1,
      size0: 0.22, size1: 0.68,
      shade: 0.56,
      rot: 0, vrot: 0,
    };
  }
  let smokeCursor = 0;

  let rngState = 0x13579bdf;
  const rnd = () => {
    rngState = (rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function spawnSpark(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, kind = 0) {
    const idx = 5 + (sparkCursor % (MAX_SPARKS - 5));
    sparkCursor++;
    const p = sparks[idx];
    p.active = true;
    p.kind = kind;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size0 = s0;
    p.size1 = s1;
    p.r = r; p.g = g; p.b = b;
    p.rot = rnd() * TWO_PI;
    p.vrot = (rnd() - 0.5) * 5;
  }

  function spawnSmoke(x, y, z, vx, vy, vz, life, s0, s1, shade = 0.58) {
    const idx = smokeCursor % MAX_SMOKE;
    smokeCursor++;
    const p = smokes[idx];
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size0 = s0;
    p.size1 = s1;
    p.shade = shade;
    p.rot = rnd() * TWO_PI;
    p.vrot = (rnd() - 0.5) * 1.4;
  }

  function clearPools() {
    for (let i = 0; i < MAX_SPARKS; i++) sparks[i].active = false;
    for (let i = 0; i < MAX_SMOKE; i++) smokes[i].active = false;
  }

  // ============================================================================
  // TRANG THAI DIEN HOAT (0 cap phat trong update)
  // ============================================================================
  let activeId = null;
  let introT = 0;
  let flapPhase = 0;
  let flySpeed = 0;
  let flyClimb = 0;
  let lastCui = 0;
  let coChan = 0; // 0 dung xoe chan, 1 co chan bay
  let breathTimer = 0;
  let staggerPulse = 0;
  let phaseRoar = 0;
  let prevWingL = 1;
  let prevWingR = 1;

  let dying = false;
  let deathT = 0;
  let deathBlastIdx = 0;

  let lastX = 0, lastY = 0, lastZ = -11, lastFacing = 0;

  let emitChargeAcc = 0;
  let emitStaggerAcc = 0;
  let emitWingLAcc = 0;
  let emitWingRAcc = 0;
  let emitBreathAcc = 0;
  let emitDissolveAcc = 0, leakAcc=0;

  const _camPos = new THREE.Vector3();
  const _camQuat = new THREE.Quaternion();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _coreW = new THREE.Vector3();
  const _mouthW = new THREE.Vector3();
  const _wingLW = new THREE.Vector3();
  const _wingRW = new THREE.Vector3();
  const _jetPos = new THREE.Vector3();
  const _jetDir = new THREE.Vector3();
  const _q1 = new THREE.Quaternion();
  const _qSpin = new THREE.Quaternion();
  const _s1 = new THREE.Vector3();
  const _m1 = new THREE.Matrix4();
  const _mInv = new THREE.Matrix4();
  const _col = new THREE.Color();
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _yDown = new THREE.Vector3(0, -1, 0);

  // Vi tri va huong hong phan luc trong khong gian cuc bo cua bone wingHandL / wingHandR
  const _jetLocalL = new THREE.Vector3(-1.08, -0.88, 0.10);
  const _jetDirLocalL = new THREE.Vector3(-0.88, -0.74, 0.04).normalize();
  const _jetLocalR = new THREE.Vector3( 1.08, -0.88, 0.10);
  const _jetDirLocalR = new THREE.Vector3( 0.88, -0.74, 0.04).normalize();

  const DEATH_BLASTS = [
    [BI.wingHandL,0,.15,.10], [BI.wingHandR,0,.15,.31],
    [BI.armUpL,0,.38,.59], [BI.armUpR,0,.38,.85],
    [BI.neck2,0,.42,1.13], [BI.chest,0,.9,1.58], [BI.chest,0,.9,2.19],
  ];

  function burstExplosion(wx, wy, wz, big = false) {
    const cnt = big ? 16 : 9;
    for (let i = 0; i < cnt; i++) {
      const a = rnd() * TWO_PI;
      const elev = (rnd() - 0.35) * 2.0;
      const sp = (big ? 2.6 : 1.6) + rnd() * (big ? 3.8 : 2.2);
      const hot = rnd() > 0.45;
      spawnSpark(
        wx + (rnd() - 0.5) * 0.45,
        wy + (rnd() - 0.5) * 0.45,
        wz + (rnd() - 0.5) * 0.45,
        Math.cos(a) * sp,
        Math.sin(elev) * sp + 0.8,
        Math.sin(a) * sp,
        0.30 + rnd() * 0.34,
        (big ? 0.92 : 0.56) * (0.7 + rnd() * 0.5),
        0.10,
        1.25,
        hot ? 0.88 : 0.42,
        hot ? 0.36 : 0.08
      );
    }
    const smk = big ? 7 : 4;
    for (let i = 0; i < smk; i++) {
      spawnSmoke(
        wx + (rnd() - 0.5) * 0.55,
        wy + (rnd() - 0.5) * 0.45,
        wz + (rnd() - 0.5) * 0.55,
        (rnd() - 0.5) * 1.2,
        0.9 + rnd() * 1.2,
        (rnd() - 0.5) * 1.2,
        0.85 + rnd() * 0.65,
        big ? 0.52 : 0.28,
        big ? 1.45 : 0.88,
        0.58
      );
    }
  }

  function resetBonePose() {
    for (let i = 0; i < bones.length; i++) {
      bones[i].position.copy(restLocal[i]);
      bones[i].rotation.set(0, 0, 0);
      bones[i].scale.set(1, 1, 1);
    }
  }

  function hide() {
    root.visible = false;
    plumeMesh.visible = false;
    reticleMesh.visible = false;
    breathMesh.visible = false;
    sparkMesh.visible = false;
    smokeMesh.visible = false;
    dying = false;
    deathT = 0;
    deathBlastIdx = 0;
    breathTimer = 0;
    staggerPulse = 0;
    phaseRoar = 0;
    activeId = null;
    metalUniforms.heat.value=0;
    leakAcc=emitDissolveAcc=emitChargeAcc=emitBreathAcc=emitStaggerAcc=emitWingLAcc=emitWingRAcc=0;
    introT = 0;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    rig.scale.set(1, 1, 1);
    clearPools();
  }

  function handleEvent(ev) {
    if (!ev || !ev.type) return;
    switch (ev.type) {
      case 'droneHit':
        if(ev.part && ev.id===activeId && Number.isFinite(ev.x)){
          metalUniforms.hit.value.set(ev.x,ev.y,ev.z);
          metalUniforms.heat.value=1;
          spawnSpark(ev.x,ev.y,ev.z,0,0,.4,.12,.82,.06,1.45,.23,.012);
        }
        break;
      case 'dragonBreath': {
        breathTimer = 0.60;
        break;
      }
      case 'dragonStagger': {
        staggerPulse = 1.0;
        breathTimer = 0;
        for (let i = 0; i < 12; i++) {
          spawnSpark(
            _coreW.x + (rnd() - 0.5) * 1.4,
            _coreW.y + 0.5 + (rnd() - 0.5) * 1.4,
            _coreW.z + (rnd() - 0.5) * 0.8,
            (rnd() - 0.5) * 3.2,
            (rnd() - 0.5) * 3.2,
            (rnd() - 0.5) * 3.2,
            0.20 + rnd() * 0.22,
            0.34, 0.06,
            0.35, 1.15, 1.45
          );
        }
        break;
      }
      case 'dragonPart': {
        const isL = ev.part === 'wingL';
        const pt = isL ? _wingLW : _wingRW;
        if (Number.isFinite(ev.x) && pt.lengthSq() < 0.01) {
          burstExplosion(ev.x, ev.y, ev.z, false);
        } else {
          burstExplosion(pt.x, pt.y, pt.z, false);
        }
        break;
      }
      case 'dragonPhase': {
        phaseRoar = 1.0;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TWO_PI;
          spawnSpark(
            _coreW.x, _coreW.y, _coreW.z,
            Math.cos(a) * 3.8, Math.sin(a) * 2.8, 1.2,
            0.40, 0.52, 0.08,
            1.35, 0.40, 0.10
          );
        }
        break;
      }
      case 'droneDown': {
        if (ev.droneType === 'dragon') {
          dying = true;
          deathT = 0;
          deathBlastIdx = 0;
          breathTimer = 0;
          if (Number.isFinite(ev.x) && !root.visible) {
            lastX = ev.x;
            lastY = ev.y;
            lastZ = ev.z;
            lastFacing = Math.atan2(-lastX, -lastZ);
          }
          root.visible = true;
          emitDissolveAcc=0;
        }
        break;
      }
      default:
        break;
    }
  }

  function pushHalo(idx, wx, wy, wz, size, r, g, b) {
    if (idx >= MAX_SPARKS) return idx;
    _v1.set(wx, wy, wz);
    _s1.set(size, size, 1);
    _m1.compose(_v1, _camQuat, _s1);
    sparkMesh.setMatrixAt(idx, _m1);
    sparkMesh.setColorAt(idx, _col.setRGB(r, g, b));
    return idx + 1;
  }

  function poseWing(side, hp, flapWave, flapLag, stagger, charging, introRem, t) {
    const bArm  = side < 0 ? BI.wingArmL  : BI.wingArmR;
    const bHand = side < 0 ? BI.wingHandL : BI.wingHandR;

    if (hp > 0.01) {
      // wingArm dao dong rat nhe -> khop canh tai (±2.50, 1.35, -0.20) on dinh
      bones[bArm].rotation.z  = side * (side*.036 + flapWave * 0.029 - stagger * 0.025);
      bones[bArm].rotation.y  = side * (-flapWave * 0.014);
      bones[bHand].rotation.z = side * (flapWave * (0.30 + flySpeed*.24) - stagger * 0.14 - introRem * 1.08 + side*.155);
      bones[bHand].rotation.y = side * (-flapLag * (0.34 + flySpeed*.26) - charging * 0.14);
    } else {
      const jitter = Math.sin(t * 11 + side * 2) * 0.035;
      bones[bArm].rotation.z  = -side * 0.10;
      bones[bHand].rotation.z = -side * (0.58 + jitter);
      bones[bHand].rotation.x = 0.26;
      bones[bHand].rotation.y = side * 0.24;

    }
  }

  function placePlume(idx, bone, localPos, localDir, alive, phaseOff, t, charging) {
    if (!alive) return idx;
    _jetPos.copy(localPos).applyMatrix4(bone.matrixWorld);
    _jetDir.copy(localDir).transformDirection(bone.matrixWorld).normalize();
    _mInv.copy(root.matrixWorld).invert();
    _jetPos.applyMatrix4(_mInv);
    _jetDir.transformDirection(_mInv).normalize();

    _q1.setFromUnitVectors(_yDown, _jetDir);
    const flick = 0.94 + 0.14 * Math.sin(t * 28 + phaseOff) + charging * 0.24;
    // Luong lua xanh dai va to ro de nhin thang thay ro nhu anh mau
    _s1.set(0.76, 2.35 * flick, 0.76);
    _m1.compose(_jetPos, _q1, _s1);
    plumeMesh.setMatrixAt(idx, _m1);
    plumeMesh.setColorAt(idx, _col.setRGB(0.36, 0.96, 1.35));
    return idx + 1;
  }

  function pushReticle(idx, wx, wy, wz, size, pulseS, blink) {
    _v1.set(wx, wy, wz);
    _s1.set(size * pulseS, size * pulseS, 1);
    _m1.compose(_v1, _camQuat, _s1);
    reticleMesh.setMatrixAt(idx, _m1);
    reticleMesh.setColorAt(idx, _col.setRGB(1.0 * blink, 0.30 * blink, 0.26 * blink));
    return idx + 1;
  }

  function updateParticlesAndSprites(dts, t, charge, wingL, wingR, showHalos, deathOverload) {
    let sCount = 0;

    // 1. Quang sang gon (khong phu loang ra ngoai rong hay phong)
    if (showHalos) {
      const coreS = 0.88 + 0.10 * Math.sin(t * 6.5) + charge * 0.34 + deathOverload * 1.25;
      const coreB = 0.65 + charge * 0.35 + deathOverload * 0.75;
      sCount = pushHalo(
        sCount, _coreW.x, _coreW.y, _coreW.z, coreS,
        0.95 * coreB, (0.56 + charge * 0.25) * coreB, (0.24 + charge * 0.30) * coreB
      );

      // Quang hong gon trong vung mieng khi gong / phun lua (khong loa trang man hinh)
      const mouthAmt = Math.max(charge, breathTimer > 0 ? 0.85 : 0);
      if (mouthAmt > 0.08) {
        const ms = 0.42 + mouthAmt * 0.46 + 0.06 * Math.sin(t * 18);
        sCount = pushHalo(
          sCount, _mouthW.x, _mouthW.y, _mouthW.z, ms,
          0.06 * mouthAmt, 0.56 * mouthAmt, 1.6 * mouthAmt
        );
      }

      if (wingL > 0.01) {
        const ws = 0.66 + 0.06 * Math.sin(t * 5.2);
        sCount = pushHalo(sCount, _wingLW.x, _wingLW.y, _wingLW.z, ws, 0.16, 0.72, 0.95);
      }
      if (wingR > 0.01) {
        const ws = 0.66 + 0.06 * Math.sin(t * 5.2 + 1.2);
        sCount = pushHalo(sCount, _wingRW.x, _wingRW.y, _wingRW.z, ws, 0.16, 0.72, 0.95);
      }
    }

    // 2. Cap nhat cac hat tia lua / hut nang luong / tia dien / manh sang
    for (let i = 5; i < MAX_SPARKS; i++) {
      const p = sparks[i];
      if (!p.active) continue;
      p.age += dts;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const u = p.age / p.life;
      if (p.kind === 1) {
        const pull = 1 - Math.exp(-8.5 * dts);
        p.x = lerp(p.x, _mouthW.x, pull);
        p.y = lerp(p.y, _mouthW.y, pull);
        p.z = lerp(p.z, _mouthW.z, pull);
      } else {
        p.x += p.vx * dts;
        p.y += (p.vy-.5*dts) * dts;
        p.z += p.vz * dts;
        p.vy -= 1.0 * dts;
      }
      p.rot += p.vrot * dts;

      if (sCount < MAX_SPARKS) {
        const fade = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
        const sz = lerp(p.size0, p.size1, u);
        _v1.set(p.x, p.y, p.z);
        _qSpin.setFromAxisAngle(_zAxis, p.rot);
        _q1.multiplyQuaternions(_camQuat, _qSpin);
        _s1.set(sz, sz, 1);
        _m1.compose(_v1, _q1, _s1);
        sparkMesh.setMatrixAt(sCount, _m1);
        sparkMesh.setColorAt(sCount, _col.setRGB(p.r * fade, p.g * fade, p.b * fade));
        sCount++;
      }
    }

    sparkMesh.count = sCount;
    sparkMesh.visible = sCount > 0;
    if (sCount > 0) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    }

    // 3. Cap nhat khoi xam mo nhieu cum nho bay len (xoay nhe, phan tan tu nhien)
    let kCount = 0;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smokes[i];
      if (!p.active) continue;
      p.age += dts;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const u = p.age / p.life;
      p.x += (p.vx + Math.sin(t * 2.4 + i) * 0.14) * dts;
      p.y += p.vy * dts;
      p.z += p.vz * dts;
      p.vx *= Math.exp(-1.4 * dts);
      p.vz *= Math.exp(-1.4 * dts);
      p.rot += p.vrot * dts;

      // Cum nho phong to dan va thu gon nhe cuoi doi de tan mem (tranh dam dac den)
      const fadeEnv = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
      const sz = lerp(p.size0, p.size1, u) * (0.45 + 0.55 * fadeEnv);
      const tone = lerp(p.shade * 0.85, p.shade * 1.15, u);
      _v1.set(p.x, p.y, p.z);
      _qSpin.setFromAxisAngle(_zAxis, p.rot);
      _q1.multiplyQuaternions(_camQuat, _qSpin);
      _s1.set(sz, sz, 1);
      _m1.compose(_v1, _q1, _s1);
      smokeMesh.setMatrixAt(kCount, _m1);
      smokeMesh.setColorAt(kCount, _col.setRGB(tone, tone * 1.02, tone * 1.05));
      kCount++;
    }

    smokeMesh.count = kCount;
    smokeMesh.visible = kCount > 0;
    if (kCount > 0) {
      smokeMesh.instanceMatrix.needsUpdate = true;
      if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;
    }
  }

  // ============================================================================
  // CAP NHAT MOI KHUNG HINH: update(d, camera, dt, time)
  // ============================================================================
  /** Xoay mot xuong quanh khop tren hinh ve (khop khong trung goc xuong). */
  function xoayKhop(index,khop,rx,rz){
    const b=bones[index];
    b.rotation.set(rx,0,rz);
    _v1.copy(khop).sub(_v2.setFromMatrixPosition(_mInv.copy(skeleton.boneInverses[index]).invert()));
    b.position.add(_v1).sub(_v1.applyQuaternion(b.quaternion));
  }
  const khopChan=[KHOP_CHAN.L,KHOP_CHAN.R].map(k=>({hang:choAnh(...k.hang),goi:choAnh(...k.goi)}));

  function pin(index,x,y,z,limit,dz=0){
    const b=bones[index];
    _mInv.copy(b.parent.matrixWorld).invert();
    _v1.set(x,y,z).applyMatrix4(rig.matrixWorld).applyMatrix4(_mInv);
    _v2.set(0,0,dz).applyQuaternion(b.quaternion).add(b.position);
    _v1.sub(_v2);
    const len=_v1.length();
    if(len>limit){
      b.position.addScaledVector(_v1,1-limit/len);
      b.updateMatrixWorld(true);
    }
  }

  function update(d, camera, dt, time) {
    const dts = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    const t = Number.isFinite(time) ? time : 0;

    if (camera) {
      camera.getWorldPosition(_camPos);
      camera.getWorldQuaternion(_camQuat);
    } else {
      _camPos.set(0, 0, 0);
      _camQuat.identity();
    }

    // --- CHE DO CANH CHET 2.6 GIAY ---
    if (dying) {
      deathT += dts;
      if (deathT >= 2.6 - 1e-8) {
        hide();
        return;
      }

      root.visible = true;
      reticleMesh.visible = false;
      breathMesh.visible = false;
      plumeMesh.visible = false;

      const u = clamp(deathT / 2.6, 0, 1);
      const overload = smoothstep(0.0, 0.32, u);
      const slump = smoothstep(0.35, 0.92, u);
      const dissolve = smoothstep(.845, .98, u);
      showPortrait(!!portrait,smoothstep(1.56,2.35,deathT));
      if(portrait) metalMesh.visible=deathT>.56 && deathT<2.47;
      const shake = (1 - dissolve) * 0.14;

      root.position.set(
        lastX + Math.sin(t * 52) * shake,
        lastY - slump * Math.max(2.15, lastY + 0.4) + Math.cos(t * 47) * shake * 0.6,
        lastZ + Math.sin(t * 39) * shake * 0.5
      );
      const finalYaw=portrait?Math.atan2(_camPos.x-lastX,_camPos.z-lastZ):lastFacing;
      root.rotation.order='YXZ';
      const xaRoi=Math.hypot(lastX-_camPos.x,lastZ-_camPos.z), day=xaRoi<6.5?slump*(6.5/Math.max(.5,xaRoi)-1):0; // ha luc o tren dau thi roi ra xa, khong roi trung nguoi choi
      root.position.x+=(lastX-_camPos.x)*day; root.position.z+=(lastZ-_camPos.z)*day;
      root.rotation.set(lastCui*(1-slump)+slump*.18,finalYaw+Math.sin(t*24)*.05*(1-dissolve),slump*.16);

      const sc = Math.max(0.001, 1 - dissolve * 0.96);
      rig.position.set(0, 0, 0);
      rig.rotation.set(0, 0, 0);
      rig.scale.setScalar(sc);

      resetBonePose();
      bones[BI.chest].rotation.x = slump * 0.34;
      bones[BI.neck1].rotation.x = slump * 0.22;
      bones[BI.neck2].rotation.x = slump * 0.28;
      bones[BI.head].rotation.x  = slump * 0.40 + Math.sin(t * 30) * 0.08;
      bones[BI.head].rotation.z  = 0.12;
      if(portrait){
        bones[BI.jaw].position.set(.13,-.15,.13);
        bones[BI.jaw].rotation.z=.19-slump*.29;
      }else bones[BI.jaw].rotation.x=.85*(1-slump*.5);
      bones[BI.wingArmL].rotation.z  = 0.55 * slump + 0.18;
      bones[BI.wingHandL].rotation.z = 0.72 * slump + 0.24;
      bones[BI.wingArmR].rotation.z  = -0.55 * slump - 0.18;
      bones[BI.wingHandR].rotation.z = -0.72 * slump - 0.24;
      bones[BI.armUpL].rotation.z    = 0.35 * slump;
      bones[BI.armUpR].rotation.z    = -0.35 * slump;

      for(let i=27;i<bones.length;i++){
        const side=i<32?-1:1, k=(i-27)%5;
        const age=Math.max(0,deathT-.56-k*.16-(side>0?.2:0));
        const piece=bones[i];
        piece.position.x+=side*age*(2.4+k*.53);
        piece.position.y+=age*(3.7-k*.67-3.15*age);
        piece.position.z+=age*(1.3+k*.28);
        piece.rotation.set(age*5,age*side*4,age*3);
      }
      bones[BI.thighL].rotation.x=bones[BI.thighR].rotation.x=-slump*.78;
      bones[BI.shinL].rotation.x=bones[BI.shinR].rotation.x=slump*1.18;
      metalUniforms.heat.value=0;
      metalUniforms.damage.value=overload;
      glowUniforms.uOverload.value = overload * 1.3;
      glowUniforms.uCharge.value = overload;
      glowUniforms.uWingL.value = 0;
      glowUniforms.uWingR.value = 0;
      membraneMat.opacity = Math.max(0.05, 0.94 * (1 - dissolve));

      root.updateMatrixWorld(true);
      _coreW.set(0, 0.0, 0.90).applyMatrix4(bones[BI.chest].matrixWorld);
      _mouthW.set(0, -0.11, 0.80).applyMatrix4(bones[BI.head].matrixWorld);

      while (deathBlastIdx < DEATH_BLASTS.length && deathT >= DEATH_BLASTS[deathBlastIdx][3]) {
        const b = DEATH_BLASTS[deathBlastIdx++];
        _v1.set(0,b[1],b[2]).applyMatrix4(bones[b[0]].matrixWorld);
        if(deathBlastIdx===DEATH_BLASTS.length)
          spawnSpark(_v1.x,_v1.y,_v1.z+1,0,0,0,.16,9,1,2,1.4,.65);
        burstExplosion(_v1.x, _v1.y, _v1.z, deathBlastIdx === DEATH_BLASTS.length);
      }

      if (deathT > 1.35) {
        emitDissolveAcc += dts * 48;
        while (emitDissolveAcc >= 1) {
          emitDissolveAcc -= 1;
          _v1.set((rnd() - 0.5) * 3.8, (rnd() - 0.5) * 3.8, (rnd() - 0.5) * 1.6).applyMatrix4(root.matrixWorld);
          const isCyan = rnd() > 0.68;
          spawnSpark(
            _v1.x, _v1.y, _v1.z,
            (rnd() - 0.5) * 2.4,
            1.4 + rnd() * 2.6,
            (rnd() - 0.5) * 2.4,
            0.45 + rnd() * 0.45,
            0.40, 0.04,
            isCyan ? 0.30 : 1.35,
            isCyan ? 1.15 : 0.70,
            isCyan ? 1.45 : 0.18
          );
        }
      }

      updateParticlesAndSprites(dts, t, overload, 0, 0, dissolve < 0.82, overload * (1 - dissolve * 0.5));
      return;
    }

    // --- KHONG CO RONG SONG ---
    if (!d || d.dead) {
      if (root.visible) hide();
      return;
    }

    // --- RONG DANG SONG ---
    const x = Number.isFinite(d.x) ? d.x : 0;
    const y = Number.isFinite(d.y) ? d.y : 0;
    const z = Number.isFinite(d.z) ? d.z : -11;
    const facing = portrait && (_camPos.x!==0 || _camPos.z!==0)
      ? Math.atan2(_camPos.x-x,_camPos.z-z)
      : Number.isFinite(d.facing) ? d.facing : Math.atan2(-x,-z);
    const charging = clamp(Number.isFinite(d.charging) ? d.charging : 0, 0, 1);
    const phase = d.phase === 3 ? 3 : d.phase === 2 ? 2 : 1;
    const staggerIn = clamp(Number.isFinite(d.stagger) ? d.stagger : 0, 0, 1);
    const wingL = clamp(d.wings && Number.isFinite(d.wings.L) ? d.wings.L : 1, 0, 1);
    const wingR = clamp(d.wings && Number.isFinite(d.wings.R) ? d.wings.R : 1, 0, 1);

    const curId = d.id !== undefined ? d.id : '__dragon__';
    if (activeId !== curId || !root.visible) {
      activeId = curId;
      introT = flySpeed = flyClimb = 0;
      prevWingL = wingL;
      prevWingR = wingR;
      breathTimer = 0;
      staggerPulse = 0;
      phaseRoar = 0;
      clearPools();
      root.visible = true;
      membraneMat.opacity = 0.94;
    }

    const cui = Math.atan2(y-_camPos.y, Math.hypot(x-_camPos.x, z-_camPos.z)); // cui xuong nhin nguoi choi, khop diemRong trong game.js
    lastX = x; lastY = y; lastZ = z; lastFacing = facing; lastCui = cui;

    if (introT < 1.6) introT = Math.min(1.6, introT + dts);
    const introU = introT / 1.6;
    const introRem = Math.pow(1 - introU, 3);

    if (breathTimer > 0) breathTimer = Math.max(0, breathTimer - dts);
    staggerPulse = Math.max(0, staggerPulse - dts * 1.6);
    phaseRoar = Math.max(0, phaseRoar - dts * 1.4);
    const stagger = Math.max(staggerIn, staggerPulse);
    const breathAmt = breathTimer > 0 ? Math.min(1, breathTimer / 0.12) : 0;

    root.position.set(x, y, z);
    root.scale.setScalar(TO_CUA_RONG);
    root.rotation.set(cui, facing, d.nghieng || 0, 'YXZ');
    rig.position.set(0, introRem * 4.6, -introRem * 18.0);
    rig.rotation.set(introRem * 0.28, 0, 0);
    rig.scale.setScalar(1);

    const speedMul = phase === 3 ? 1.45 : phase === 2 ? 1.22 : 1.0;
    const introFlapBoost = 1 + .35*(1-smoothstep(1.45,1.6,introT));
    // Bay nhanh hoac len cao thi vo canh gap, sai rong va duoi chan ra sau; bay cham lai thi tho nhe nhu cu
    const vx=Number.isFinite(d.vx)?d.vx:0, vy=Number.isFinite(d.vy)?d.vy:0, vz=Number.isFinite(d.vz)?d.vz:0;
    flySpeed+=(clamp(Math.hypot(vx,vy,vz)/3.4,0,1.2)-flySpeed)*(1-Math.exp(-4*dts));
    flyClimb+=(clamp(vy/1.6,-1,1)-flyClimb)*(1-Math.exp(-4*dts));
    flapPhase += dts * (TWO_PI / 1.8) * speedMul * introFlapBoost * (1 + flySpeed*.35 + Math.max(0,flyClimb)*.35);
    const flapWave = Math.sin(flapPhase) + 0.22 * Math.sin(flapPhase * 2);
    const flapLag  = Math.sin(flapPhase - 0.72) + 0.18 * Math.sin((flapPhase - 0.72) * 2);
    const breathCycle = Math.sin(flapPhase*.60);

    _v1.subVectors(_camPos, root.position);
    const cosF = Math.cos(-facing);
    const sinF = Math.sin(-facing);
    const lx = _v1.x * cosF + _v1.z * sinF;
    const lz0 = -_v1.x * sinF + _v1.z * cosF;
    const ly = _v1.y * Math.cos(cui) + lz0 * Math.sin(cui) - 2.35;
    const lz = lz0 * Math.cos(cui) - _v1.y * Math.sin(cui);
    const front=!!portrait;
    showPortrait(front,0);
    const lookYaw = clamp(Math.atan2(lx, Math.max(1.5, lz)), -0.32, 0.32);
    const lookPitch = clamp(-Math.atan2(ly, Math.max(2.0, lz)), -0.20, 0.24);

    // --- DIEN HOAT XUONG (giu 4 toa do hitbox chuan xac) ---
    resetBonePose();

    const hoverY = -Math.sin(flapPhase - 0.65) * 0.048 + breathCycle * 0.016;
    bones[BI.pelvis].position.y = restLocal[BI.pelvis].y + hoverY;
    bones[BI.pelvis].position.z = restLocal[BI.pelvis].z - stagger * 0.14;
    bones[BI.pelvis].rotation.y=.28+.065*Math.sin(t*1.6);
    bones[BI.pelvis].rotation.x = -stagger * 0.08 + breathCycle * 0.015;
    bones[BI.pelvis].rotation.z = Math.sin(t * 1.1) * 0.016 + Math.sin(t * 26) * stagger * 0.03;

    bones[BI.chest].rotation.x = breathCycle * 0.024 - charging * 0.05 + breathAmt * 0.05 - stagger * 0.05;
    bones[BI.chest].rotation.y = -.35 + Math.sin(t*.9)*.045;
    bones[BI.chest].position.x-=.024;

    const neckBack = -charging * 0.055 - phaseRoar * 0.05 + breathAmt * 0.065 + stagger * 0.075;
    bones[BI.neck1].rotation.x = neckBack;
    bones[BI.neck1].rotation.y = lookYaw * 0.18 + Math.sin(t * 1.45) * 0.022;

    bones[BI.neck2].rotation.x = neckBack * 0.95 + breathCycle * 0.02;
    bones[BI.neck2].rotation.y = lookYaw * 0.22 + Math.sin(t * 1.45 - 0.5) * 0.022;

    bones[BI.neck3].rotation.x = neckBack * 0.85;
    bones[BI.neck3].rotation.y = lookYaw * 0.24;

    // Dau nghieng nhe ~0.12 rad quanh truc Z cho bot doi xung, nhin theo nguoi choi
    bones[BI.head].rotation.x = lookPitch - charging * 0.20 - phaseRoar * 0.16 + breathAmt * 0.08 + stagger * 0.26 + Math.sin(t * 2.2) * 0.028;
    bones[BI.head].rotation.y = lookYaw * .72 - .12 + Math.sin(t * 1.7) * .085;
    bones[BI.head].rotation.z = 0.045 + Math.sin(t * 1.3) * 0.028 + Math.sin(t * 22) * stagger * 0.06;

    // Ham duoi mac dinh mo ~25 do (~0.44 rad) lo hong lua va 2 ham rang nhon
    const introRoar = introU > 0.55 && introU < 0.96 ? Math.sin(((introU - 0.55) / 0.41) * Math.PI) * 0.52 : 0;
    const jawOpen = 0.31 + 0.07 * Math.sin(t * 2.6) + charging * 0.46 + breathAmt * 0.50 + phaseRoar * 0.44 + introRoar - stagger * 0.12;
    if(front){
      // Xương hàm xoay quanh bản lề bên phải của miệng trên hình.
      bones[BI.jaw].position.set(.13,-.15,.13);
      bones[BI.jaw].rotation.z=clamp((jawOpen-.57)*.71,-.24,.29);
      // Tích lực, giật tới trong 0,14 giây rồi trả về tư thế thở.
      const age=.60-breathTimer;
      const draw=breathTimer>0?1-smoothstep(0,.14,age):smoothstep(.18,1,charging);
      const strike=smoothstep(0,.14,age)*(1-smoothstep(.18,.58,age));
      const sway=Math.sin(flapPhase*.68);
      bones[BI.neck2].position.x+=.135*Math.sin(flapPhase*.68-.72);
      bones[BI.neck2].rotation.z=.09*sway;
      bones[BI.head].position.x+=.12*sway;
      bones[BI.head].position.z+=.26*(strike-draw);
      bones[BI.head].rotation.x=bones[BI.head].rotation.x*.48-.18*draw+.12*strike;
      bones[BI.head].rotation.z+=.135*sway-.235*draw+.16*strike;
      bones[BI.head].rotation.y+=.115*Math.sin(flapPhase*.68-.42);
      bones[BI.chest].scale.set(1+breathCycle*.019,1+breathCycle*.012,1);
    }else bones[BI.jaw].rotation.x = clamp(jawOpen, 0.20, 0.98);

    // Hai tay bat doi xung chuyen dong theo nhip tho & gong
    for (let si = 0; si < 2; si++) {
      const s = SIDES[si];
      const bUp = s < 0 ? BI.armUpL : BI.armUpR;
      const bLo = s < 0 ? BI.armLoL : BI.armLoR;
      const spread = (charging * 0.22 + phaseRoar * 0.20 + breathAmt * 0.14) * -s;
      bones[bUp].rotation.z = spread + s * (0.04 * breathCycle + stagger * 0.14)+.15*Math.sin(flapPhase*.83+s*1.2);
      bones[bUp].rotation.x = (s > 0 ? -0.10 : 0.04) + Math.sin(t * 1.8 + s) * 0.06 - charging * 0.16 + stagger * 0.14;
      bones[bLo].rotation.x = (s > 0 ? -0.14 : -0.04) + Math.sin(t * 2.4 + s * 1.4) * 0.09 - charging * 0.14;
    }

    // Dang bay thi co hai chan ra sau, treo sat duoi bung; lay da phun lua hoac choang thi buong xuong ghim lai
    coChan += ((introRem > .05 ? .5 : stagger > .1 ? .25 : charging > 0 ? .6 : 1) - coChan) * (1 - Math.exp(-3 * dts));
    for (let si = 0; si < 2; si++) {
      const s = SIDES[si];
      const bTh = s < 0 ? BI.thighL : BI.thighR;
      const bSh = s < 0 ? BI.shinL : BI.shinR;
      const stride=Math.sin(flapPhase*.72+s*1.42);
      if(front){
        const du=Math.sin(flapPhase*.72+s*1.42-.9);
        xoayKhop(bTh,khopChan[si].hang,coChan*(.24+flySpeed*.12)+.05*du,.07*stride-s*coChan*(s<0?.52:.46));
        xoayKhop(bSh,khopChan[si].goi,coChan*(.52+flySpeed*.12)+.08*du,-s*coChan*(s<0?.40:.42));
      }else{
        bones[bTh].rotation.z=.158*stride;
        bones[bTh].rotation.x=(s<0?-.23:.12)+.18*Math.sin(flapPhase*.72+s*1.42-.9)+introRem*.30+flySpeed*.34;
        bones[bSh].rotation.x = (s<0?.63:-.06) -Math.sin(flapPhase - 1.2 + s * 0.3) * 0.05 - introRem * 0.24;
      }
    }

    // Doi canh doi 5 ngon
    poseWing(-1, wingL, flapWave, flapLag, stagger, charging, introRem, t);
    poseWing(1, wingR, flapWave, flapLag, stagger, charging, introRem, t);

    // Giới hạn sai số tích lũy của chuỗi xương theo hệ trục thân.
    rig.updateMatrixWorld(true);
    pin(BI.chest,0,.15,1,.065,.90);
    pin(BI.head,0,2.35,1.35,.113,.13);
    if(wingL>0) pin(BI.wingHandL,-2.5,1.35,-.2,.095);
    if(wingR>0) pin(BI.wingHandR,2.5,1.35,-.2,.095);

    // Duoi uon luon song muot ben phai
    const tailTime = flapPhase*.38;
    for (let i = 0; i < 6; i++) {
      const bi = BI.tail1 + i;
      const amp = 0.055 + i * 0.022;
      bones[bi].rotation.z=.068*Math.sin(tailTime-i*.56);
      bones[bi].rotation.y = Math.sin(tailTime - i * 0.62) * amp;
      bones[bi].rotation.x = Math.cos(tailTime * 0.8 - i * 0.55) * (amp * 0.60);
    }

    metalUniforms.heat.value=Math.max(0,metalUniforms.heat.value-dts/.12);
    metalUniforms.damage.value=phase===3?1:0;
    if(phase===3){
      bones[27].rotation.z=.31;
      bones[33].rotation.y=-.39;
      bones[33].position.x+=.105;
      leakAcc+=dts*16;
      while(leakAcc>=1){
        leakAcc--;
        const side=rnd()<.5?-1:1;
        _v1.set(side*.8,side<0?.62:.26,.94).applyMatrix4(bones[BI.chest].matrixWorld);
        spawnSmoke(_v1.x,_v1.y,_v1.z,side*.38,1.16,.18,1.04,.24,.93,.33);
        spawnSpark(_v1.x,_v1.y,_v1.z,side*rnd()*1.8,1+rnd()*2,.7,.56,.16,.02,1.5,.32,.03);
      }
    }
    glowUniforms.uPulse.value=.94+(phase===3?.46:.13)*Math.sin(t*(phase===3?16:5.8));
    glowUniforms.uCharge.value = Math.max(charging, breathAmt * 0.85);
    glowUniforms.uPhaseRed.value = phase === 3 ? 0.88 : phase === 2 ? 0.64 : 0.0;
    glowUniforms.uWingL.value = wingL > 0.01 ? 1.0 : 0.0;
    glowUniforms.uWingR.value = wingR > 0.01 ? 1.0 : 0.0;
    glowUniforms.uOverload.value = 0;

    root.updateMatrixWorld(true);
    _coreW.set(0, 0.0, 0.90).applyMatrix4(bones[BI.chest].matrixWorld);
    _mouthW.set(0, -0.11, 0.80).applyMatrix4(bones[BI.head].matrixWorld);
    _wingLW.set(0, 0, 0).applyMatrix4(bones[BI.wingHandL].matrixWorld);
    _wingRW.set(0, 0, 0).applyMatrix4(bones[BI.wingHandR].matrixWorld);

    if(front) _mouthW.set(-.218,-.18,.16).applyMatrix4(bones[BI.head].matrixWorld);

    // --- LUA PHAN LUC XANH DAI DUOI 2 CANH ---
    let pCount = 0;
    pCount = placePlume(pCount, bones[BI.wingHandL], _jetLocalL, _jetDirLocalL, wingL > 0.01, 0, t, charging);
    pCount = placePlume(pCount, bones[BI.wingHandR], _jetLocalR, _jetDirLocalR, wingR > 0.01, 2.1, t, charging);
    plumeMesh.count = pCount;
    plumeMesh.visible = !front && pCount > 0;
    if (pCount > 0) {
      plumeMesh.instanceMatrix.needsUpdate = true;
      if (plumeMesh.instanceColor) plumeMesh.instanceColor.needsUpdate = true;
    }

    // --- 3 KHUNG NGAM DIEM YEU ---
    let rCount = 0;
    const blink = 0.78 + 0.22 * Math.sin(t * 6.5);
    const pulseS = 1.0 + 0.05 * Math.sin(t * 6.5);
    if (introU > 0.55) {
      rCount = pushReticle(rCount, _coreW.x, _coreW.y, _coreW.z, 1.08, pulseS, blink);
      if (wingL > 0.01) rCount = pushReticle(rCount, _wingLW.x, _wingLW.y, _wingLW.z, 1.18, pulseS, blink);
      if (wingR > 0.01) rCount = pushReticle(rCount, _wingRW.x, _wingRW.y, _wingRW.z, 1.18, pulseS, blink);
    }
    reticleMesh.count = rCount;
    reticleMesh.visible = rCount > 0;
    if (rCount > 0) {
      reticleMesh.instanceMatrix.needsUpdate = true;
      if (reticleMesh.instanceColor) reticleMesh.instanceColor.needsUpdate = true;
    }

    // --- LUONG LUA PHUN CO HINH CAM VANG (KHONG LOA TRANG MAN HINH, THAY RO RONG VA PHONG) ---
    if (breathTimer > 0) {
      const bu = 1 - breathTimer / 0.60;
      const extend = smoothstep(0.0, 0.16, bu);
      const fade = 1 - smoothstep(0.72, 1.0, bu);
      _v2.subVectors(_camPos, _mouthW);
      if(front){
        _v2.x-=.84*Math.cos(facing);
        _v2.z+=.84*Math.sin(facing);
      }
      _v2.y -= .83; // hoi chech xuong de thay ro hinh luong lua tu mieng phong toi, khong chui kin ong kinh
      const rawDist = _v2.length();
      const streamLen = Math.min(clamp(rawDist * 0.68, 2.8, 7.6), Math.max(2.4, rawDist - 2.2));
      if (rawDist > 1e-4) _v2.multiplyScalar(1 / rawDist);
      else _v2.set(0, -0.15, 0.988);

      breathMesh.visible = true;
      luaT.value = t;
      breathMesh.position.copy(_mouthW);
      _q1.setFromUnitVectors(_zAxis, _v2);
      breathMesh.quaternion.copy(_q1);
      const widthPulse = (0.92 + 0.14 * Math.sin(t * 38)) * (0.72 + 0.28 * fade);
      breathMesh.scale.set(widthPulse, widthPulse, streamLen * extend);
      flameFade.value=fade*extend;

      // Tia lua nho chay doc theo luong lua (khong tran ra ngoai luong)
      emitBreathAcc += dts * 54;
      while (emitBreathAcc >= 1) {
        emitBreathAcc -= 1;
        const spread = 2.65;
        spawnSpark(
          _mouthW.x + (rnd() - 0.5) * 0.18,
          _mouthW.y + (rnd() - 0.5) * 0.18,
          _mouthW.z + (rnd() - 0.5) * 0.18,
          _v2.x * 11 + (rnd() - 0.5) * spread,
          _v2.y * 11 + (rnd() - 0.5) * spread,
          _v2.z * 11 + (rnd() - 0.5) * spread,
          0.27 + rnd() * 0.24,
          0.075, 0.095,
          0.05, 0.56 + rnd() * 0.28, 1.55
        );
      }
    } else {
      breathMesh.visible = false;
    }

    // --- HAT LUA HUT VAO MIENG KHI DANG GONG ---
    if (charging > 0.05) {
      emitChargeAcc += dts * (10 + charging * 30);
      while (emitChargeAcc >= 1) {
        emitChargeAcc -= 1;
        const a = rnd() * TWO_PI;
        const rad = 0.55 + rnd() * 0.85;
        spawnSpark(
          _mouthW.x + Math.cos(a) * rad,
          _mouthW.y + Math.sin(a) * rad * 0.75,
          _mouthW.z + (rnd() - 0.2) * 0.7,
          0, 0, 0,
          0.24 + rnd() * 0.14,
          0.18 + charging * 0.12, 0.03,
          0.08, 0.42 + charging * 0.35, 1.55,
          1
        );
      }
    }

    // --- TIA DIEN KHI BI CHOANG ---
    if (stagger > 0.08) {
      emitStaggerAcc += dts * (16 * stagger);
      while (emitStaggerAcc >= 1) {
        emitStaggerAcc -= 1;
        spawnSpark(
          _coreW.x + (rnd() - 0.5) * 1.5,
          _coreW.y + 0.5 + (rnd() - 0.5) * 1.6,
          _coreW.z + (rnd() - 0.5) * 0.8,
          (rnd() - 0.5) * 2.2,
          (rnd() - 0.5) * 2.2,
          (rnd() - 0.5) * 2.2,
          0.14 + rnd() * 0.14,
          0.30, 0.05,
          0.35, 1.15, 1.50
        );
      }
    }

    // --- CANH GAY: NO + NHIEU CUM KHOI XAM MO NHO BAY LEN + TIA LUA ---
    if (prevWingL > 0.01 && wingL <= 0.01) burstExplosion(_wingLW.x, _wingLW.y, _wingLW.z, false);
    if (prevWingR > 0.01 && wingR <= 0.01) burstExplosion(_wingRW.x, _wingRW.y, _wingRW.z, false);
    prevWingL = wingL;
    prevWingR = wingR;

    if (wingL <= 0.01) {
      emitWingLAcc += dts * 12;
      while (emitWingLAcc >= 1) {
        emitWingLAcc -= 1;
        spawnSmoke(
          _wingLW.x + (rnd() - 0.5) * 0.52,
          _wingLW.y + (rnd() - 0.3) * 0.34,
          _wingLW.z + (rnd() - 0.5) * 0.42,
          (rnd() - 0.5) * 0.72, 1.35 + rnd() * 0.85, (rnd() - 0.5) * 0.58,
          1.05 + rnd() * 0.55, 0.16 + rnd() * 0.08, 0.56 + rnd() * 0.24, 0.56 + rnd() * 0.14
        );
        if (rnd() > 0.58) {
          spawnSpark(
            _wingLW.x + (rnd() - 0.5) * 0.25,
            _wingLW.y + (rnd() - 0.5) * 0.20,
            _wingLW.z + (rnd() - 0.5) * 0.25,
            (rnd() - 0.5) * 2.2, 0.8 + rnd() * 1.4, (rnd() - 0.5) * 2.2,
            0.22 + rnd() * 0.20, 0.20, 0.04,
            1.25, 0.65, 0.16
          );
        }
      }
    }

    if (wingR <= 0.01) {
      emitWingRAcc += dts * 12;
      while (emitWingRAcc >= 1) {
        emitWingRAcc -= 1;
        spawnSmoke(
          _wingRW.x + (rnd() - 0.5) * 0.52,
          _wingRW.y + (rnd() - 0.3) * 0.34,
          _wingRW.z + (rnd() - 0.5) * 0.42,
          (rnd() - 0.5) * 0.72, 1.35 + rnd() * 0.85, (rnd() - 0.5) * 0.58,
          1.05 + rnd() * 0.55, 0.16 + rnd() * 0.08, 0.56 + rnd() * 0.24, 0.56 + rnd() * 0.14
        );
        if (rnd() > 0.58) {
          spawnSpark(
            _wingRW.x + (rnd() - 0.5) * 0.25,
            _wingRW.y + (rnd() - 0.5) * 0.20,
            _wingRW.z + (rnd() - 0.5) * 0.25,
            (rnd() - 0.5) * 2.2, 0.8 + rnd() * 1.4, (rnd() - 0.5) * 2.2,
            0.22 + rnd() * 0.20, 0.20, 0.04,
            1.25, 0.65, 0.16
          );
        }
      }
    }

    updateParticlesAndSprites(dts, t, charging, wingL, wingR, true, 0);
  }

  return { update, hide, handleEvent, root };
}
