import * as THREE from 'three';

/*
 * Doi tay nguoi that deo gang chien thuat ho ngon va tay ao vai mo xan nhe.
 * He truc ban tay: long ban tay +Z (ve phia vat dang cam), ngon tay +Y, co tay -Y, ngon cai o phia x = cai (phai +1, trai -1).
 */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const kep = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const doan = (t, a, b) => kep((t - a) / (b - a));
const em = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, u) => a + (b - a) * u;
const gauss = (x, m, s) => {
  const d = (x - m) / s;
  return Math.exp(-d * d);
};

// ============================================================================
// 1. HOA VAN THU CONG BANG CANVAS: da nguoi 512px, vai gang, da lot mo, tay ao
// ============================================================================

function taoCanvas(size, draw) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  // Ve bang CPU: hang nghin net li ti ve theo kieu nay nhanh hon day tung lenh sang GPU
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (ctx) draw(ctx, size);
  return c;
}

/** Ghi thang diem anh cho hoa van det, thay cho hang nghin lenh fillRect. mau(x, y) -> [r, g, b] cho o canh `o` px */
function detVai(ctx, n, o, mau) {
  const im = ctx.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y += o) {
    for (let x = 0; x < n; x += o) {
      mau(x, y, (x0, y0, w, h, r, g, b) => {
        for (let j = y0; j < y0 + h; j++) {
          for (let i = x0; i < x0 + w; i++) {
            const k = (j * n + i) * 4;
            d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
          }
        }
      });
    }
  }
  ctx.putImageData(im, 0, 0);
}

function taoTex(canvas, isColor) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeRng(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

function taoChatLieu(kit) {
  const envMap = kit?.materials?.gunmetal?.envMap || null;

  // --- 1A. Da nguoi that 512x512: tong am #C9936E..#D8A47F, lo chan long, van ngang, loang nhe ---
  const SKIN_SZ = 512;
  const daNguoiMapC = taoCanvas(SKIN_SZ, (ctx, n) => {
    const r = makeRng(1101);
    ctx.fillStyle = '#cf9974';
    ctx.fillRect(0, 0, n, n);

    // Loang mau tu nhien rat nhe (tong hong am va nau vang nhe)
    for (let i = 0; i < 90; i++) {
      const x = r() * n;
      const y = r() * n;
      const rad = 22 + r() * 58;
      const warm = r() > 0.45;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      if (warm) {
        g.addColorStop(0, 'rgba(218, 152, 118, 0.09)');
        g.addColorStop(1, 'rgba(218, 152, 118, 0)');
      } else {
        g.addColorStop(0, 'rgba(176, 122, 88, 0.08)');
        g.addColorStop(1, 'rgba(176, 122, 88, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Van da ngang cuc manh
    for (let y = 0; y < n; y += 6) {
      const alpha = 0.028 + r() * 0.025;
      ctx.strokeStyle = `rgba(128, 76, 52, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + r() * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 32; x <= n; x += 32) {
        ctx.lineTo(x, y + (r() - 0.5) * 2.4);
      }
      ctx.stroke();
    }

    // Lo chan long & hat da min
    for (let i = 0; i < 6500; i++) {
      const x = r() * n;
      const y = r() * n;
      const rad = 0.65 + r() * 1.15;
      const dark = r() < 0.62;
      ctx.fillStyle = dark
        ? `rgba(136, 86, 58, ${(0.06 + r() * 0.08).toFixed(3)})`
        : `rgba(232, 186, 152, ${(0.05 + r() * 0.06).toFixed(3)})`;
      ctx.fillRect(x, y, rad, rad);
    }
  });

  const daNguoiBumpC = taoCanvas(SKIN_SZ, (ctx, n) => {
    const r = makeRng(1101);
    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, n, n);

    // Van da ngang
    for (let y = 0; y < n; y += 6) {
      const v = 104 + ((r() * 18) | 0);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 0.9 + r() * 0.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 32; x <= n; x += 32) {
        ctx.lineTo(x, y + (r() - 0.5) * 2.2);
      }
      ctx.stroke();
    }

    // Lo chan long lom nhe va vi mo da
    for (let i = 0; i < 7500; i++) {
      const x = r() * n;
      const y = r() * n;
      const sz = 0.8 + r() * 1.3;
      const lum = r() < 0.58 ? 82 + ((r() * 34) | 0) : 138 + ((r() * 36) | 0);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x, y, sz, sz);
    }
  });

  // --- 1B. Vai gang chien thuat mau than chi / den olive sam (chong chay sang duoi ACES 1.18) ---
  const SZ = 256;
  const vaiGangMapC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(2202);
    ctx.fillStyle = '#232724';
    ctx.fillRect(0, 0, n, n);
    // Soi det cheo micro-ripstop
    detVai(ctx, n, 4, (x, y, to) => {
      const par = ((x >> 2) + (y >> 2)) & 1;
      const j = (r() - 0.5) * 7;
      const b = (par ? 41 : 33) + j;
      const b2 = (par ? 34 : 42) + j;
      to(x, y, 4, 2, b, b + 3, b + 1);
      to(x, y + 2, 2, 2, b2, b2 + 3, b2 + 1);
      to(x + 2, y + 2, 2, 2, 35, 39, 36);
    });
    // Luoi ripstop gia cuong manh
    ctx.fillStyle = 'rgba(68, 76, 70, 0.22)';
    for (let i = 0; i < n; i += 32) {
      ctx.fillRect(i, 0, 1, n);
      ctx.fillRect(0, i, n, 1);
    }
    // Duong chi may gan mep
    ctx.strokeStyle = 'rgba(92, 98, 90, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(n, 12);
    ctx.moveTo(0, n - 12); ctx.lineTo(n, n - 12);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  const vaiGangBumpC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(2303);
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, n, n);
    detVai(ctx, n, 4, (x, y, to) => {
      const par = ((x >> 2) + (y >> 2)) & 1;
      const v1 = (par ? 168 : 96) + (r() - 0.5) * 16;
      const v2 = (par ? 102 : 164) + (r() - 0.5) * 16;
      to(x, y, 4, 2, v1, v1, v1);
      to(x, y + 2, 2, 2, v2, v2, v2);
      to(x + 2, y + 2, 2, 2, 124, 124, 124);
    });
    ctx.strokeStyle = 'rgba(240,240,240,0.58)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(n, 12);
    ctx.moveTo(0, n - 12); ctx.lineTo(n, n - 12);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // --- 1C. Da lon / da lot mo (roughness >= 0.80, mau than dam, hat min & duong chi) ---
  const daLotMapC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(3303);
    ctx.fillStyle = '#1d2021';
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const x = r() * n;
      const y = r() * n;
      const rad = 1.0 + r() * 1.9;
      const lum = 25 + ((r() * 16) | 0);
      ctx.fillStyle = `rgb(${lum},${lum + 2},${lum + 1})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Van ma sat mo tinh te
    ctx.strokeStyle = 'rgba(12, 14, 15, 0.42)';
    ctx.lineWidth = 1;
    for (let i = -n; i < n * 2; i += 18) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + n, n); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, n); ctx.lineTo(i + n, 0); ctx.stroke();
    }
    // Chi may vien
    ctx.strokeStyle = 'rgba(84, 90, 84, 0.48)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(n, 10);
    ctx.moveTo(0, n - 10); ctx.lineTo(n, n - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  const daLotBumpC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(3303);
    ctx.fillStyle = '#6c6c6c';
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const x = r() * n;
      const y = r() * n;
      const rad = 1.0 + r() * 1.9;
      const lum = 115 + ((r() * 75) | 0);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(34,34,34,0.5)';
    ctx.lineWidth = 1.1;
    for (let i = -n; i < n * 2; i += 18) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + n, n); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, n); ctx.lineTo(i + n, 0); ctx.stroke();
    }
  });

  // --- 1D. Tay ao vai mo xanh reu dam (roughness 0.95, soi det cheo twill) ---
  const aoMapC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(4404);
    ctx.fillStyle = '#202821';
    ctx.fillRect(0, 0, n, n);
    // Det cheo cotton/canvas 45 do
    detVai(ctx, n, 2, (x, y, to) => {
      const base = ((((x + y) >> 1) & 3) < 2 ? 36 : 29) + (r() - 0.5) * 6;
      to(x, y, 2, 2, base, base + 7, base + 1);
    });
    // Soi vai doc ngang nhe
    ctx.fillStyle = 'rgba(58, 68, 56, 0.14)';
    for (let i = 0; i < n; i += 16) {
      ctx.fillRect(i, 0, 1, n);
      ctx.fillRect(0, i, n, 1);
    }
  });

  const aoBumpC = taoCanvas(SZ, (ctx, n) => {
    const r = makeRng(4505);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, n, n);
    detVai(ctx, n, 2, (x, y, to) => {
      const v = ((((x + y) >> 1) & 3) < 2 ? 156 : 102) + (r() - 0.5) * 20;
      to(x, y, 2, 2, v, v, v);
    });
  });

  const da = new THREE.MeshStandardMaterial({
    color: 0xdcb8a4, // den trong game manh, ha xuong de len hinh dung tong da am
    map: taoTex(daNguoiMapC, true),
    bumpMap: taoTex(daNguoiBumpC, false),
    bumpScale: 0.0013,
    roughness: 0.82,
    metalness: 0.0,
    envMap,
    envMapIntensity: 0.30,
    vertexColors: true,
  });

  const mong = new THREE.MeshStandardMaterial({
    color: 0xd3a28c,
    roughness: 0.46,
    metalness: 0.0,
    envMap,
    envMapIntensity: 0.46,
    vertexColors: true,
  });

  const vaiGang = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: taoTex(vaiGangMapC, true),
    bumpMap: taoTex(vaiGangBumpC, false),
    bumpScale: 0.0026,
    roughness: 0.88,
    metalness: 0.0,
    envMap,
    envMapIntensity: 0.28,
    vertexColors: true,
  });

  const daLot = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: taoTex(daLotMapC, true),
    bumpMap: taoTex(daLotBumpC, false),
    bumpScale: 0.0028,
    roughness: 0.82,
    metalness: 0.0,
    envMap,
    envMapIntensity: 0.30,
    vertexColors: true,
  });

  const ao = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: taoTex(aoMapC, true),
    bumpMap: taoTex(aoBumpC, false),
    bumpScale: 0.0032,
    roughness: 0.95,
    metalness: 0.0,
    envMap,
    envMapIntensity: 0.22,
    vertexColors: true,
  });

  return { da, mong, vaiGang, daLot, ao };
}

// ============================================================================
// 2. CONG CU GHEP HINH CO VERTEX COLOR & DUNG ONG / VO CONG MUOT
// ============================================================================

/** Ghep danh sach BufferGeometry giu day du position, normal, uv va color (vertexColors) */
function mergeGeo(geometries) {
  const list = [];
  let totalVerts = 0;

  for (let i = 0; i < geometries.length; i++) {
    const src = geometries[i];
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src;
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    if (count === 0) continue;
    list.push(g);
    totalVerts += count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  let vOffset = 0;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;
    const cAttr = g.attributes.color;
    const count = pAttr.count;

    positions.set(pAttr.array.subarray(0, count * 3), vOffset * 3);
    normals.set(nAttr.array.subarray(0, count * 3), vOffset * 3);
    if (uAttr) {
      uvs.set(uAttr.array.subarray(0, count * 2), vOffset * 2);
    }
    if (cAttr) {
      colors.set(cAttr.array.subarray(0, count * 3), vOffset * 3);
    } else {
      colors.fill(1, vOffset * 3, (vOffset + count) * 3);
    }
    vOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Dung ong lien mach tu mang lat cat.
 * Moi lat: { pts: Vector3[M+1], cols?: [r,g,b][M+1], v: number }.
 * Quy uoc: (tang_i) x (tang_j) huong RA NGOAI.
 */
function buildLoftTube(rings, opts = {}) {
  const { capStart = false, capEnd = false, uRepeat = 1, vScale = 1 } = opts;
  const nR = rings.length;
  const M = rings[0].pts.length - 1;
  const cols = M + 1;

  const extraVerts = (capStart ? 1 : 0) + (capEnd ? 1 : 0);
  const totalVerts = nR * cols + extraVerts;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  for (let i = 0; i < nR; i++) {
    const ring = rings[i];
    const vCoord = ring.v * vScale;
    const rCols = ring.cols;
    for (let j = 0; j <= M; j++) {
      const idx = i * cols + j;
      const p = ring.pts[j];
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;
      uvs[idx * 2] = (j / M) * uRepeat;
      uvs[idx * 2 + 1] = vCoord;
      const c = rCols ? rCols[j] : null;
      colors[idx * 3] = c ? c[0] : 1;
      colors[idx * 3 + 1] = c ? c[1] : 1;
      colors[idx * 3 + 2] = c ? c[2] : 1;
    }
  }

  let cursor = nR * cols;
  let startCenterIdx = -1;
  let endCenterIdx = -1;

  if (capStart) {
    startCenterIdx = cursor++;
    const c = V(0, 0, 0);
    let cr = 0, cg = 0, cb = 0;
    const r0 = rings[0];
    for (let j = 0; j < M; j++) {
      c.add(r0.pts[j]);
      if (r0.cols) { cr += r0.cols[j][0]; cg += r0.cols[j][1]; cb += r0.cols[j][2]; }
      else { cr += 1; cg += 1; cb += 1; }
    }
    c.multiplyScalar(1 / M);
    positions[startCenterIdx * 3] = c.x;
    positions[startCenterIdx * 3 + 1] = c.y;
    positions[startCenterIdx * 3 + 2] = c.z;
    uvs[startCenterIdx * 2] = 0.5 * uRepeat;
    uvs[startCenterIdx * 2 + 1] = r0.v * vScale;
    colors[startCenterIdx * 3] = cr / M;
    colors[startCenterIdx * 3 + 1] = cg / M;
    colors[startCenterIdx * 3 + 2] = cb / M;
  }

  if (capEnd) {
    endCenterIdx = cursor++;
    const c = V(0, 0, 0);
    let cr = 0, cg = 0, cb = 0;
    const rLast = rings[nR - 1];
    for (let j = 0; j < M; j++) {
      c.add(rLast.pts[j]);
      if (rLast.cols) { cr += rLast.cols[j][0]; cg += rLast.cols[j][1]; cb += rLast.cols[j][2]; }
      else { cr += 1; cg += 1; cb += 1; }
    }
    c.multiplyScalar(1 / M);
    positions[endCenterIdx * 3] = c.x;
    positions[endCenterIdx * 3 + 1] = c.y;
    positions[endCenterIdx * 3 + 2] = c.z;
    uvs[endCenterIdx * 2] = 0.5 * uRepeat;
    uvs[endCenterIdx * 2 + 1] = rLast.v * vScale;
    colors[endCenterIdx * 3] = cr / M;
    colors[endCenterIdx * 3 + 1] = cg / M;
    colors[endCenterIdx * 3 + 2] = cb / M;
  }

  const indices = [];
  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < M; j++) {
      const v00 = i * cols + j;
      const v10 = (i + 1) * cols + j;
      const v01 = v00 + 1;
      const v11 = v10 + 1;
      indices.push(v00, v10, v11, v00, v11, v01);
    }
  }
  if (capStart) {
    for (let j = 0; j < M; j++) indices.push(j, j + 1, startCenterIdx);
  }
  if (capEnd) {
    const base = (nR - 1) * cols;
    for (let j = 0; j < M; j++) indices.push(base + j, endCenterIdx, base + j + 1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();

  // Han muot phap tuyen tai duong noi UV (j = 0 va j = M)
  const nor = g.attributes.normal;
  for (let i = 0; i < nR; i++) {
    const a = i * cols;
    const b = i * cols + M;
    const nx = nor.getX(a) + nor.getX(b);
    const ny = nor.getY(a) + nor.getY(b);
    const nz = nor.getZ(a) + nor.getZ(b);
    const len = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(a, nx / len, ny / len, nz / len);
    nor.setXYZ(b, nx / len, ny / len, nz / len);
  }

  return g.toNonIndexed();
}

/**
 * Dung vo cong co do day va vertex color (dung cho mieng dem gang va mong tay).
 * evalGrid(u, v) -> { out: Vector3, inn: Vector3, u?, v?, col?: [r,g,b] }.
 */
function buildCurvedShell(uSteps, vSteps, evalGrid, opts = {}) {
  const { includeInner = false, flip = false, uvScaleU = 1, uvScaleV = 1 } = opts;
  const cols = uSteps + 1;
  const rows = vSteps + 1;

  const outPts = new Array(rows * cols);
  const innPts = new Array(rows * cols);
  const uArr = new Float32Array(rows * cols);
  const vArr = new Float32Array(rows * cols);
  const cArr = new Float32Array(rows * cols * 3);

  for (let iv = 0; iv <= vSteps; iv++) {
    for (let iu = 0; iu <= uSteps; iu++) {
      const idx = iv * cols + iu;
      const sample = evalGrid(iu / uSteps, iv / vSteps, iu, iv);
      outPts[idx] = sample.out;
      innPts[idx] = sample.inn;
      uArr[idx] = (sample.u ?? iu / uSteps) * uvScaleU;
      vArr[idx] = (sample.v ?? iv / vSteps) * uvScaleV;
      const col = sample.col;
      cArr[idx * 3] = col ? col[0] : 1;
      cArr[idx * 3 + 1] = col ? col[1] : 1;
      cArr[idx * 3 + 2] = col ? col[2] : 1;
    }
  }

  // Xac dinh chieu tam giac tai tam luoi so voi vector (out - inn)
  const cU = Math.min(uSteps - 1, uSteps >> 1);
  const cV = Math.min(vSteps - 1, vSteps >> 1);
  const p00 = outPts[cV * cols + cU];
  const p10 = outPts[cV * cols + cU + 1];
  const p01 = outPts[(cV + 1) * cols + cU];
  const pIn = innPts[cV * cols + cU];
  const eU = p10.clone().sub(p00);
  const eV = p01.clone().sub(p00);
  const outDir = p00.clone().sub(pIn);
  let windFlip = flip;
  if (eU.cross(eV).dot(outDir) < 0) windFlip = !windFlip;

  const parts = [];

  // 1. Mat ngoai muot
  {
    const pos = new Float32Array(rows * cols * 3);
    const uv = new Float32Array(rows * cols * 2);
    for (let i = 0; i < rows * cols; i++) {
      pos[i * 3] = outPts[i].x;
      pos[i * 3 + 1] = outPts[i].y;
      pos[i * 3 + 2] = outPts[i].z;
      uv[i * 2] = uArr[i];
      uv[i * 2 + 1] = vArr[i];
    }
    const idx = [];
    for (let iv = 0; iv < vSteps; iv++) {
      for (let iu = 0; iu < uSteps; iu++) {
        const a = iv * cols + iu;
        const b = a + 1;
        const c = a + cols + 1;
        const d = a + cols;
        if (!windFlip) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cArr), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }

  // 2. Mat trong (tuy chon)
  if (includeInner) {
    const pos = new Float32Array(rows * cols * 3);
    const uv = new Float32Array(rows * cols * 2);
    for (let i = 0; i < rows * cols; i++) {
      pos[i * 3] = innPts[i].x;
      pos[i * 3 + 1] = innPts[i].y;
      pos[i * 3 + 2] = innPts[i].z;
      uv[i * 2] = uArr[i];
      uv[i * 2 + 1] = vArr[i];
    }
    const idx = [];
    for (let iv = 0; iv < vSteps; iv++) {
      for (let iu = 0; iu < uSteps; iu++) {
        const a = iv * cols + iu;
        const b = a + 1;
        const c = a + cols + 1;
        const d = a + cols;
        if (!windFlip) idx.push(a, c, b, a, d, c);
        else idx.push(a, b, c, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cArr), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }

  // 3. 4 vien canh om sat
  const rimPos = [];
  const rimUv = [];
  const rimCol = [];
  const pushTri = (pa, pb, pc, ua, va, ub, vb, uc, vc, ca, cb, cc) => {
    if (!windFlip) {
      rimPos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, pc.x, pc.y, pc.z);
      rimUv.push(ua, va, ub, vb, uc, vc);
      rimCol.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    } else {
      rimPos.push(pa.x, pa.y, pa.z, pc.x, pc.y, pc.z, pb.x, pb.y, pb.z);
      rimUv.push(ua, va, uc, vc, ub, vb);
      rimCol.push(ca[0], ca[1], ca[2], cc[0], cc[1], cc[2], cb[0], cb[1], cb[2]);
    }
  };
  const colAt = (i) => [cArr[i * 3] * 0.9, cArr[i * 3 + 1] * 0.9, cArr[i * 3 + 2] * 0.9];
  const pushQuad = (a, b, u0, u1) => {
    const ca = colAt(a), cb = colAt(b);
    pushTri(outPts[a], innPts[a], innPts[b], u0, 0.08, u0, 0, u1, 0, ca, ca, cb);
    pushTri(outPts[a], innPts[b], outPts[b], u0, 0.08, u1, 0, u1, 0.08, ca, cb, cb);
  };

  for (let iu = 0; iu < uSteps; iu++) pushQuad(iu, iu + 1, uArr[iu], uArr[iu + 1]);
  for (let iu = 0; iu < uSteps; iu++) {
    const a = vSteps * cols + iu;
    pushQuad(a + 1, a, uArr[a + 1], uArr[a]);
  }
  for (let iv = 0; iv < vSteps; iv++) {
    const a = iv * cols, b = (iv + 1) * cols;
    pushQuad(b, a, vArr[b], vArr[a]);
  }
  for (let iv = 0; iv < vSteps; iv++) {
    const a = iv * cols + uSteps, b = (iv + 1) * cols + uSteps;
    pushQuad(a, b, vArr[a], vArr[b]);
  }

  const rimG = new THREE.BufferGeometry();
  rimG.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
  rimG.setAttribute('uv', new THREE.Float32BufferAttribute(rimUv, 2));
  rimG.setAttribute('color', new THREE.Float32BufferAttribute(rimCol, 3));
  rimG.computeVertexNormals();
  parts.push(rimG);

  return mergeGeo(parts);
}

// ============================================================================
// 3. DUONG CONG KHOP NGON TAY BO TRON MEM
// ============================================================================

function sampleRoundedPolyline(pts, nSamples, blendFrac = 0.25) {
  const segs = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = pts[i + 1].clone().sub(pts[i]);
    const len = d.length() || 1e-6;
    segs.push({ a: pts[i], b: pts[i + 1], dir: d.divideScalar(len), len, start: totalLen });
    totalLen += len;
  }

  const joints = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const r = Math.min(segs[i - 1].len, segs[i].len) * blendFrac;
    joints.push({
      sMid: segs[i].start,
      r,
      pIn: pts[i].clone().addScaledVector(segs[i - 1].dir, -r),
      pCtrl: pts[i].clone(),
      pOut: pts[i].clone().addScaledVector(segs[i].dir, r),
    });
  }

  function evalAt(sDist) {
    for (let j = 0; j < joints.length; j++) {
      const jt = joints[j];
      if (sDist >= jt.sMid - jt.r && sDist <= jt.sMid + jt.r && jt.r > 1e-6) {
        const u = (sDist - (jt.sMid - jt.r)) / (2 * jt.r);
        const om = 1 - u;
        const pos = V(
          om * om * jt.pIn.x + 2 * om * u * jt.pCtrl.x + u * u * jt.pOut.x,
          om * om * jt.pIn.y + 2 * om * u * jt.pCtrl.y + u * u * jt.pOut.y,
          om * om * jt.pIn.z + 2 * om * u * jt.pCtrl.z + u * u * jt.pOut.z
        );
        const tan = V(
          2 * om * (jt.pCtrl.x - jt.pIn.x) + 2 * u * (jt.pOut.x - jt.pCtrl.x),
          2 * om * (jt.pCtrl.y - jt.pIn.y) + 2 * u * (jt.pOut.y - jt.pCtrl.y),
          2 * om * (jt.pCtrl.z - jt.pIn.z) + 2 * u * (jt.pOut.z - jt.pCtrl.z)
        ).normalize();
        return { pos, tan };
      }
    }
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (sDist <= sg.start + sg.len + 1e-6 || i === segs.length - 1) {
        const local = kep((sDist - sg.start) / sg.len) * sg.len;
        return {
          pos: sg.a.clone().addScaledVector(sg.dir, local),
          tan: sg.dir.clone(),
        };
      }
    }
    const last = segs[segs.length - 1];
    return { pos: last.b.clone(), tan: last.dir.clone() };
  }

  const samples = [];
  for (let i = 0; i < nSamples; i++) {
    const frac = i / (nSamples - 1);
    const sDist = frac * totalLen;
    const { pos, tan } = evalAt(sDist);
    samples.push({ pos, tan, s: frac, arc: sDist });
  }
  return { samples, totalLen, segStarts: segs.map((sg) => sg.start / totalLen) };
}

// ============================================================================
// 4. DUNG BAN TAY: GANG HO NGON + NGON DA THAT + MONG TAY LUN TRONG THIT
// ============================================================================

/**
 * Mat cat ban tay & co gang tai (v in [0..1], a in [0..2PI]).
 * v = 0: mep co gang om sat co tay (y = -0.086); v = 1: vom khop goc ngon (y ~ +0.050).
 */
function evalPalmSurface(cai, v, a, cupAmt = 0.35) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const sx = cai * ca; // +1 phia ngon cai, -1 phia ngon ut
  const sz = sa;       // +1 long ban tay (+Z), -1 mu ban tay (-Z)

  const knuckleY = 0.0495 - 0.0055 * (sx - 0.16) * (sx - 0.16) + 0.0036 * sx;
  const webDip = v > 0.72
    ? em((v - 0.72) / 0.28) * (
        gauss(sx, 0.45, 0.11) +
        gauss(sx, 0.01, 0.11) +
        gauss(sx, -0.45, 0.11)
      ) * 0.0034
    : 0;

  const yStart = -0.086;
  const y = lerp(yStart, knuckleY, v) - webDip;

  // Co tay thon gon om sat da co tay (rx ~ 0.0345, rz ~ 0.0285 -> khop cang tay, khong venh vong!)
  const wWrist = 0.0352 * (v < 0.06 ? lerp(0.965, 1.0, v / 0.06) : 1.0);
  const wPalm = 0.0550;
  const palmExpand = em(doan(v, 0.14, 0.56));
  let rx = lerp(wWrist, wPalm, palmExpand);
  rx += (sx > 0 ? 1 : 0) * gauss(v, 0.44, 0.19) * sx * 0.0072;
  rx -= (sx < 0 ? 1 : 0) * em(doan(v, 0.65, 0.98)) * (-sx) * 0.0040;

  const dWrist = 0.0292 * (v < 0.06 ? lerp(0.965, 1.0, v / 0.06) : 1.0);
  let rzBack = lerp(dWrist, 0.0192, em(doan(v, 0.10, 0.50)));
  let rzPalm = lerp(dWrist, 0.0198, em(doan(v, 0.10, 0.50)));

  const topClose = em(doan(v, 0.88, 1.0));
  rzBack = lerp(rzBack, 0.0082, topClose);
  rzPalm = lerp(rzPalm, 0.0082, topClose);
  rx = lerp(rx, rx * 0.92, topClose);

  const pExp = lerp(2.02, 2.42, em(doan(v, 0.16, 0.52)));
  const rNorm = Math.pow(
    Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp),
    -1 / pExp
  );

  const x = ca * rNorm * rx;
  let z = sa * rNorm * (sz >= 0 ? rzPalm : rzBack);

  const palmMask = em(doan(v, 0.16, 0.36)) * (1 - topClose * 0.85);
  if (sz > 0) {
    const thenar = gauss(sx, 0.56, 0.38) * gauss(v, 0.44, 0.22) * Math.pow(sz, 0.85);
    const hypo = gauss(sx, -0.68, 0.32) * gauss(v, 0.52, 0.26) * Math.pow(sz, 0.85);
    const hollow = gauss(sx, -0.04, 0.34) * gauss(v, 0.58, 0.20) * sz;
    const metaPad = gauss(v, 0.82, 0.11) * (1 - 0.3 * sx * sx) * sz;
    z += (thenar * 0.0110 + hypo * 0.0058 - hollow * 0.0036 + metaPad * 0.0034) * palmMask;
  } else {
    const absSz = -sz;
    const dorsalArch = (1 - sx * sx) * Math.pow(absSz, 0.9) * palmMask;
    const tendons = (
      gauss(sx, 0.68, 0.12) +
      gauss(sx, 0.23, 0.12) +
      gauss(sx, -0.22, 0.12) +
      gauss(sx, -0.66, 0.12)
    ) * gauss(v, 0.72, 0.20) * absSz;
    z -= dorsalArch * 0.0040 + tendons * 0.0018;
  }

  const cup = cupAmt * em(doan(v, 0.24, 0.85)) * sx * sx;
  z += cup * 0.0052;
  z *= 1 - webDip * 34;

  return V(x, y, z);
}

/** Phap tuyen ngoai chinh xac tai mat cat ban tay (de quai dan co tay om sat <= 0.002) */
function evalPalmNormal(cai, v, a, cupAmt) {
  const epsA = 0.025;
  const epsV = 0.008;
  const v0 = Math.max(0, v - epsV);
  const v1 = Math.min(1, v + epsV);
  const dV = evalPalmSurface(cai, v1, a, cupAmt).sub(evalPalmSurface(cai, v0, a, cupAmt));
  const dA = evalPalmSurface(cai, v, a + epsA, cupAmt).sub(evalPalmSurface(cai, v, a - epsA, cupAmt));
  const n = dV.cross(dA);
  const len = n.length();
  return len > 1e-7 ? n.divideScalar(len) : V(Math.cos(a), 0, Math.sin(a));
}

/** Dung mong tay cong om lung dau ngon, nam lun trong thit voi vien trang nhat */
function buildFingernail(frames, iStart, iEnd, halfArc, nailLift, mongList) {
  const uS = 6;
  const vS = 5;
  const g = buildCurvedShell(uS, vS, (u, v) => {
    const fi = lerp(iStart, iEnd, v);
    const i0 = Math.min(frames.length - 2, Math.max(0, Math.floor(fi)));
    const frac = fi - i0;
    const f0 = frames[i0];
    const f1 = frames[i0 + 1];

    const pos = f0.pos.clone().lerp(f1.pos, frac);
    const R = f0.R.clone().lerp(f1.R, frac).normalize();
    const B = f0.B.clone().lerp(f1.B, frac).normalize();
    const rx = lerp(f0.rx, f1.rx, frac);
    const rz = lerp(f0.rz, f1.rz, frac);

    // Chieu rong mong thuon mem o chan mong (v=0) va bo tron o dau mong (v=1)
    const widthShape = (0.70 + 0.30 * em(doan(v, 0, 0.35))) * (1 - 0.26 * em(doan(v, 0.72, 1)));
    const ang = -Math.PI * 0.5 + (u - 0.5) * 2 * halfArc * widthShape;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const nDir = R.clone().multiplyScalar(ca).addScaledVector(B, sa).normalize();

    // Mep chan mong va hai mep ben lun sau vao thit; giua ban mong noi mem ~0.45mm, dau mong hoi nhu nhe
    const edgeU = Math.sin(u * Math.PI);
    const cutFade = em(doan(v, 0.0, 0.22));
    const tipFree = em(doan(v, 0.72, 1.0));
    const recess = -0.00075 * (1 - Math.pow(edgeU, 0.55) * cutFade) + 0.00028 * tipFree;
    const crown = nailLift * Math.pow(edgeU, 0.45) * (0.28 + 0.72 * cutFade);

    const skinP = pos.clone().addScaledVector(R, ca * rx).addScaledVector(B, sa * rz);
    const outP = skinP.clone().addScaledVector(nDir, recess + crown);
    const innP = skinP.clone().addScaledVector(nDir, -0.0010);

    // Mau mong: chan mong hoi sang (lunula), giua hong nhat, vien dau mong trang nhat
    let cr, cg, cb;
    if (v < 0.22) {
      const k = v / 0.22;
      cr = lerp(0.86, 1.02, k);
      cg = lerp(0.76, 0.96, k);
      cb = lerp(0.72, 0.94, k);
    } else if (v < 0.76) {
      const k = (v - 0.22) / 0.54;
      cr = lerp(1.01, 0.98, k);
      cg = lerp(0.89, 0.84, k);
      cb = lerp(0.86, 0.81, k);
    } else {
      const k = em((v - 0.76) / 0.24);
      cr = lerp(0.98, 1.06, k);
      cg = lerp(0.84, 0.98, k);
      cb = lerp(0.81, 0.95, k);
    }
    const sideAo = 0.88 + 0.12 * Math.pow(edgeU, 0.4);
    return {
      out: outP,
      inn: innP,
      u,
      v,
      col: [cr * sideAo, cg * sideAo, cb * sideAo],
    };
  }, { includeInner: false });
  mongList.push(g);
}

/**
 * Dung mot ngon tay:
 * - Goc ngon (toi ~1/3 dot goc): vai gang ho ngon voi vien vai day + duong chi.
 * - Tu 1/3 dot goc toi dau ngon: DA NGUOI THAT lien ong, phinh khop, nep da, bung ngon day, mong tay.
 */
function buildSingleFinger(cai, cfg, vaiList, daList, mongList) {
  const { xBase, yBase, zBase, lengths, curls, rBase, splay, roll, fingerIdx } = cfg;

  const splayX = Math.sin(cai * splay);
  const splayY = Math.cos(splay);
  const pRoot = V(xBase - splayX * 0.009, yBase - 0.009, zBase);
  const p0 = V(xBase, yBase, zBase);

  let th = 0;
  const pts = [pRoot, p0];
  let cur = p0.clone();
  for (let k = 0; k < 3; k++) {
    th += curls[k];
    const cy = Math.cos(th);
    const sz = Math.sin(th);
    cur = cur.clone().add(V(splayX * cy * lengths[k], splayY * cy * lengths[k], sz * lengths[k]));
    pts.push(cur);
  }

  const N_BODY = 20;
  const N_DOME = 4;
  const M = 14;
  const CUT_IDX = 4; // ~1/3 dot goc: ranh gioi mep gang ho ngon -> da that

  const { samples, segStarts } = sampleRoundedPolyline(pts, N_BODY, 0.26);
  const sMCP = segStarts[1];
  const sPIP = segStarts[2];
  const sDIP = segStarts[3];
  const sCut = samples[CUT_IDX].s;

  const baseR = V(Math.cos(cai * splay), -Math.sin(cai * splay), 0).normalize();
  const qRoll = new THREE.Quaternion();

  const frames = [];
  for (let i = 0; i < N_BODY; i++) {
    const sp = samples[i];
    const T = sp.tan.clone().normalize();
    const R = baseR.clone().addScaledVector(T, -baseR.dot(T)).normalize();
    if (roll !== 0) {
      qRoll.setFromAxisAngle(T, cai * roll * sp.s);
      R.applyQuaternion(qRoll);
    }
    const B = new THREE.Vector3().crossVectors(R, T).normalize(); // +B la bung ngon (+Z)

    const s = sp.s;
    const taper = lerp(1.04, 0.72, Math.pow(s, 0.88));
    const swMCP = gauss(s, sMCP, 0.070) * 0.055;
    const swPIP = gauss(s, sPIP, 0.062) * 0.080;
    const swDIP = gauss(s, sDIP, 0.052) * 0.055;
    const waist1 = -gauss(s, (sMCP + sPIP) * 0.5, 0.080) * 0.045;
    const waist2 = -gauss(s, (sPIP + sDIP) * 0.5, 0.068) * 0.038;
    const padSwell = gauss(s, 0.90, 0.070) * 0.045; // bung dau ngon day
    const scaleR = taper + swMCP + swPIP + swDIP + waist1 + waist2 + padSwell;

    frames.push({
      pos: sp.pos,
      R,
      T,
      B,
      rx: rBase * scaleR * 1.03,
      rz: rBase * scaleR * 0.95,
      s,
      arc: sp.arc,
    });
  }

  // Vom dau ngon bo tron hoi det
  const lastF = frames[frames.length - 1];
  const tipLen = rBase * 0.94;
  for (let d = 1; d <= N_DOME; d++) {
    const phi = (d / N_DOME) * (Math.PI * 0.485);
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    frames.push({
      pos: lastF.pos.clone().addScaledVector(lastF.T, tipLen * sPhi),
      R: lastF.R,
      T: lastF.T,
      B: lastF.B,
      rx: lastF.rx * cPhi,
      rz: lastF.rz * cPhi * 0.85,
      s: 1 + d * 0.025,
      arc: lastF.arc + tipLen * sPhi,
    });
  }

  // Tao 1 lat cho ong da ngon (co nep da lung khop, nep gap bung khop, hoi lom cho mong tay va vertex color)
  const makeSkinRing = (f) => {
    const ptsRing = [];
    const colsRing = [];
    const s = f.s;
    const tipMask = em(doan(s, 0.74, 0.99));
    const nailZone = em(doan(s, sDIP + 0.05, 0.95)) * (1 - em(doan(s, 1.03, 1.08)));
    const creasePIP = gauss(s, sPIP, 0.038);
    const creaseDIP = gauss(s, sDIP, 0.032);
    const dorsalWave = Math.cos((s - sPIP) * 165) * creasePIP + Math.cos((s - sDIP) * 185) * creaseDIP * 0.85;
    const bendAmt = kep((curls[1] - 0.15) / 0.85);
    const cuffAo = lerp(0.62, 1.0, em(doan(s, sCut - 0.02, sCut + 0.09)));

    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a); // > 0: bung ngon, < 0: lung ngon

      let lx = ca * f.rx;
      let lz = sa * f.rz;

      // Bung dau ngon day mem, mat lung dau ngon hoi det & lom nhe cho mong tay nam lun
      if (tipMask > 0) {
        if (sa > 0) {
          lz *= 1 + 0.06 * tipMask * sa - 0.14 * em(doan(s, 0.93, 1.05)) * sa;
        } else {
          lz *= 1 - 0.15 * tipMask * (-sa);
        }
      }
      if (nailZone > 0 && sa < -0.45) {
        const bed = Math.pow((-sa - 0.45) / 0.55, 0.7) * nailZone;
        lz += bed * 0.00072; // lom nhe vao trong de mong tay om lun trong thit
      }

      // Nep da ngang o lung khop (-B) va nep gap o bung khop (+B)
      if (s < 0.96) {
        if (sa < -0.18) {
          lz += sa * dorsalWave * 0.00058;
        } else if (sa > 0.22) {
          lz -= sa * (creasePIP * 0.0013 + creaseDIP * 0.00095) * (0.4 + 0.6 * bendAmt);
        }
      }

      ptsRing.push(f.pos.clone().addScaledVector(f.R, lx).addScaledVector(f.B, lz));

      // Mau da khong deu (vertex color 0.58..1.05): khop & dau ngon hoi hong, ke ngon & nep gap sam
      let cr = 0.97, cg = 0.94, cb = 0.91;

      // Hong nhe o lung dot khop & dau ngon
      const knuckleBlush = (creasePIP * 0.9 + creaseDIP * 0.75) * Math.max(0, -sa);
      const tipBlush = em(doan(s, 0.80, 1.02)) * 0.85;
      const blush = Math.min(1, knuckleBlush * 0.65 + tipBlush * 0.55);
      cr += blush * 0.07;
      cg -= blush * 0.05;
      cb -= blush * 0.06;

      // Nep gap mat bung & ke ngon ben canh sam hon
      const palmCrease = (creasePIP * 0.22 + creaseDIP * 0.16) * Math.max(0, sa);
      const dorsalCrease = Math.max(0, -dorsalWave) * 0.08 * Math.max(0, -sa);
      const hasLeftNeighbor = fingerIdx > 0;
      const hasRightNeighbor = fingerIdx < 3;
      const sideFace = Math.abs(ca);
      const webMask = (1 - em(doan(s, sCut, sPIP))) * Math.max(0, sideFace - 0.45) / 0.55;
      const webSide = ((ca * cai < 0 && hasRightNeighbor) || (ca * cai > 0 && hasLeftNeighbor)) ? 1 : 0.35;
      const webAo = webMask * webSide * 0.24;

      // Vien chan mong hoi sam tao do lun
      const cutShadow = gauss(s, sDIP + 0.08, 0.025) * Math.max(0, -sa - 0.3) * 0.22;

      const shade = Math.max(0.56, cuffAo * (1 - palmCrease - dorsalCrease - webAo - cutShadow));
      colsRing.push([
        Math.min(1.05, cr * shade),
        Math.min(1.04, cg * shade * (1 - (1 - shade) * 0.12)),
        Math.min(1.02, cb * shade * (1 - (1 - shade) * 0.18)),
      ]);
    }
    return { pts: ptsRing, cols: colsRing, v: f.arc };
  };

  // Tao 1 lat cho ong vai gang goc ngon (day hon da 1.4mm, vien gap 2.3mm o CUT_IDX)
  const makeFabricRing = (f, radOff, shadeMul = 1.0) => {
    const ptsRing = [];
    const colsRing = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const p = f.pos.clone()
        .addScaledVector(f.R, ca * (f.rx + radOff))
        .addScaledVector(f.B, sa * (f.rz + radOff));
      ptsRing.push(p);
      const webDark = 1 - Math.abs(ca) * 0.16;
      const c = shadeMul * webDark;
      colsRing.push([c, c, c]);
    }
    return { pts: ptsRing, cols: colsRing, v: f.arc };
  };

  const uvV = 1 / (2 * Math.PI * rBase);

  // 1. Goc ngon vai gang ho ngon (tu goc trong ban tay toi CUT_IDX ~ 1/3 dot goc, co vien vai day)
  const stubRings = [];
  for (let i = 0; i < CUT_IDX; i++) {
    stubRings.push(makeFabricRing(frames[i], 0.0014, lerp(0.84, 0.98, i / CUT_IDX)));
  }
  const fCut = frames[CUT_IDX];
  const fPre = frames[CUT_IDX - 1];
  const fEdgeMid = {
    ...fCut,
    pos: fPre.pos.clone().lerp(fCut.pos, 0.82),
    arc: lerp(fPre.arc, fCut.arc, 0.82),
  };
  const fEdgeTip = {
    ...fCut,
    pos: fCut.pos.clone().addScaledVector(fCut.T, 0.0012),
    arc: fCut.arc + 0.0012,
  };
  const fEdgeEnd = {
    ...fCut,
    pos: fCut.pos.clone().addScaledVector(fCut.T, 0.0017),
    arc: fCut.arc + 0.0017,
  };
  stubRings.push(makeFabricRing(fEdgeMid, 0.0022, 1.02)); // vien vai day may chi
  stubRings.push(makeFabricRing(fEdgeTip, 0.0016, 0.94)); // bo tron mep vien
  stubRings.push(makeFabricRing(fEdgeEnd, 0.0001, 0.66)); // ep sat vao da ngon
  vaiList.push(buildLoftTube(stubRings, { capStart: false, capEnd: false, uRepeat: 1, vScale: uvV }));

  // 2. Toan bo phan da that cua ngon tay (bat dau an nhe 4mm ben trong vien gang -> dau ngon)
  const skinRings = [];
  for (let i = CUT_IDX - 1; i < frames.length; i++) {
    skinRings.push(makeSkinRing(frames[i]));
  }
  daList.push(buildLoftTube(skinRings, { capStart: false, capEnd: true, uRepeat: 1.15, vScale: uvV * 0.85 }));

  // 3. Mong tay nham nhe (dai ~0.012m) om lung dau ngon
  const iNailStart = lerp(sDIP, 1.0, 0.50) * (N_BODY - 1);
  const iNailEnd = (N_BODY - 1) + 0.55;
  buildFingernail(frames, iNailStart, iNailEnd, 0.66, 0.00058, mongList);
}

/**
 * Dung ngon cai: gang phu toi khop giua (MCP..1/2 dot 1), tu do toi dau ngon la DA THAT + MONG TAY.
 */
function buildThumb(cai, pts, rBase, vaiList, daList, mongList) {
  const N_BODY = 16;
  const N_DOME = 4;
  const M = 14;
  const T_CUT = 7; // ho ngon cai tu khop giua

  const { samples, segStarts } = sampleRoundedPolyline(pts, N_BODY, 0.28);
  const sMCP = segStarts[1];
  const sIP = segStarts[2];
  const sCut = samples[T_CUT].s;

  const T0 = samples[0].tan.clone().normalize();
  const palmHint = V(-cai * 0.94, 0.34, -0.04).normalize();
  let Bcur = palmHint.clone().addScaledVector(T0, -palmHint.dot(T0)).normalize();
  let Rcur = new THREE.Vector3().crossVectors(T0, Bcur).normalize();
  if (new THREE.Vector3().crossVectors(Rcur, T0).dot(Bcur) < 0) Rcur.negate();

  const qStep = new THREE.Quaternion();
  const frames = [];
  for (let i = 0; i < N_BODY; i++) {
    const sp = samples[i];
    const T = sp.tan.clone().normalize();
    if (i > 0) {
      qStep.setFromUnitVectors(samples[i - 1].tan, T);
      Rcur = Rcur.clone().applyQuaternion(qStep);
      Rcur.addScaledVector(T, -Rcur.dot(T)).normalize();
      Bcur = new THREE.Vector3().crossVectors(Rcur, T).normalize();
    }
    const s = sp.s;
    const baseFlare = gauss(s, 0.0, 0.22) * 0.32;
    const taper = lerp(1.06, 0.78, Math.pow(s, 0.85));
    const swIP = gauss(s, sIP, 0.075) * 0.080;
    const waist = -gauss(s, (sMCP + sIP) * 0.5, 0.095) * 0.040;
    const padSwell = gauss(s, 0.88, 0.080) * 0.050;
    const sc = taper + baseFlare + swIP + waist + padSwell;
    frames.push({
      pos: sp.pos,
      R: Rcur.clone(),
      T,
      B: Bcur.clone(),
      rx: rBase * sc * 1.10,
      rz: rBase * sc * 0.90,
      s,
      arc: sp.arc,
    });
  }

  const lastF = frames[frames.length - 1];
  const tipLen = rBase * 0.96;
  for (let d = 1; d <= N_DOME; d++) {
    const phi = (d / N_DOME) * (Math.PI * 0.485);
    frames.push({
      pos: lastF.pos.clone().addScaledVector(lastF.T, tipLen * Math.sin(phi)),
      R: lastF.R,
      T: lastF.T,
      B: lastF.B,
      rx: lastF.rx * Math.cos(phi),
      rz: lastF.rz * Math.cos(phi) * 0.84,
      s: 1 + d * 0.025,
      arc: lastF.arc + tipLen * Math.sin(phi),
    });
  }

  const makeSkinRing = (f) => {
    const ptsRing = [];
    const colsRing = [];
    const s = f.s;
    const tipMask = em(doan(s, 0.68, 0.99));
    const nailZone = em(doan(s, sIP + 0.06, 0.95)) * (1 - em(doan(s, 1.03, 1.08)));
    const creaseIP = gauss(s, sIP, 0.048);
    const wave = Math.cos((s - sIP) * 145) * creaseIP;
    const cuffAo = lerp(0.62, 1.0, em(doan(s, sCut - 0.02, sCut + 0.10)));

    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let lx = ca * f.rx;
      let lz = sa * f.rz;
      if (tipMask > 0) {
        if (sa > 0) lz *= 1 + 0.05 * tipMask * sa - 0.14 * em(doan(s, 0.93, 1.05)) * sa;
        else lz *= 1 - 0.16 * tipMask * (-sa);
      }
      if (nailZone > 0 && sa < -0.45) {
        lz += Math.pow((-sa - 0.45) / 0.55, 0.7) * nailZone * 0.00078;
      }
      if (s < 0.96) {
        if (sa < -0.2) lz += sa * wave * 0.00062;
        else if (sa > 0.25) lz -= sa * creaseIP * 0.0012;
      }
      ptsRing.push(f.pos.clone().addScaledVector(f.R, lx).addScaledVector(f.B, lz));

      let cr = 0.97, cg = 0.94, cb = 0.91;
      const blush = Math.min(1, creaseIP * Math.max(0, -sa) * 0.55 + em(doan(s, 0.78, 1.02)) * 0.50);
      cr += blush * 0.07;
      cg -= blush * 0.05;
      cb -= blush * 0.06;
      const creaseSh = creaseIP * Math.max(0, sa) * 0.20 + gauss(s, sIP + 0.09, 0.03) * Math.max(0, -sa - 0.3) * 0.22;
      const shade = Math.max(0.56, cuffAo * (1 - creaseSh));
      colsRing.push([
        Math.min(1.05, cr * shade),
        Math.min(1.04, cg * shade * (1 - (1 - shade) * 0.12)),
        Math.min(1.02, cb * shade * (1 - (1 - shade) * 0.18)),
      ]);
    }
    return { pts: ptsRing, cols: colsRing, v: f.arc };
  };

  const makeFabricRing = (f, radOff, shadeMul = 1.0) => {
    const ptsRing = [];
    const colsRing = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      ptsRing.push(
        f.pos.clone()
          .addScaledVector(f.R, Math.cos(a) * (f.rx + radOff))
          .addScaledVector(f.B, Math.sin(a) * (f.rz + radOff))
      );
      colsRing.push([shadeMul, shadeMul, shadeMul]);
    }
    return { pts: ptsRing, cols: colsRing, v: f.arc };
  };

  const uvV = 1 / (2 * Math.PI * rBase);

  // Goc ngon cai phu vai gang + vien may day o khop giua
  const stubRings = [];
  for (let i = 0; i < T_CUT; i++) {
    stubRings.push(makeFabricRing(frames[i], 0.0014, lerp(0.84, 0.98, i / T_CUT)));
  }
  const fCut = frames[T_CUT];
  const fPre = frames[T_CUT - 1];
  const fEdgeMid = { ...fCut, pos: fPre.pos.clone().lerp(fCut.pos, 0.82), arc: lerp(fPre.arc, fCut.arc, 0.82) };
  const fEdgeTip = { ...fCut, pos: fCut.pos.clone().addScaledVector(fCut.T, 0.0012), arc: fCut.arc + 0.0012 };
  const fEdgeEnd = { ...fCut, pos: fCut.pos.clone().addScaledVector(fCut.T, 0.0017), arc: fCut.arc + 0.0017 };
  stubRings.push(makeFabricRing(fEdgeMid, 0.0023, 1.02));
  stubRings.push(makeFabricRing(fEdgeTip, 0.0016, 0.94));
  stubRings.push(makeFabricRing(fEdgeEnd, 0.0001, 0.66));
  vaiList.push(buildLoftTube(stubRings, { capStart: false, capEnd: false, uRepeat: 1, vScale: uvV }));

  // Phan da that ngon cai
  const skinRings = [];
  for (let i = T_CUT - 1; i < frames.length; i++) skinRings.push(makeSkinRing(frames[i]));
  daList.push(buildLoftTube(skinRings, { capStart: false, capEnd: true, uRepeat: 1.15, vScale: uvV * 0.85 }));

  // Mong ngon cai (rong & dai ~0.0125m)
  const iNailStart = lerp(sIP, 1.0, 0.50) * (N_BODY - 1);
  const iNailEnd = (N_BODY - 1) + 0.55;
  buildFingernail(frames, iNailStart, iNailEnd, 0.70, 0.00062, mongList);
}

/**
 * Dung tron bo 1 ban tay (so luong dinh co dinh tuyet doi de morph tay trai khong lech dinh).
 */
function hinhTay(cai, poseCfg) {
  const vaiGang = [], daLot = [], da = [], mong = [];
  const { fingers, thumbPts, cupAmt } = poseCfg;

  // --- 1. Than gang ho ngon (18 lat x 22 canh) ---
  const P_RINGS = 18;
  const P_SIDES = 22;
  const palmRings = [];
  for (let i = 0; i < P_RINGS; i++) {
    const v = i / (P_RINGS - 1);
    const pts = [];
    const cols = [];
    for (let j = 0; j <= P_SIDES; j++) {
      const a = (j / P_SIDES) * Math.PI * 2;
      pts.push(evalPalmSurface(cai, v, a, cupAmt));
      const sx = cai * Math.cos(a);
      const sz = Math.sin(a);
      // Do bong tu nhien cho vai gang: sam nhe o khe giua long ban tay & ke goc ngon
      const hollowAo = sz > 0 ? gauss(sx, 0, 0.38) * gauss(v, 0.56, 0.22) * sz * 0.20 : 0;
      const webAo = v > 0.78 ? em((v - 0.78) / 0.22) * (gauss(sx, 0.45, 0.12) + gauss(sx, 0.0, 0.12) + gauss(sx, -0.45, 0.12)) * 0.24 : 0;
      const strapAo = gauss(v, 0.10, 0.08) * 0.12;
      const c = Math.max(0.68, 1.0 - hollowAo - webAo - strapAo);
      cols.push([c, c, c]);
    }
    palmRings.push({ pts, cols, v: v * 0.140 });
  }
  vaiGang.push(buildLoftTube(palmRings, { capStart: false, capEnd: true, uRepeat: 4, vScale: 13.5 }));

  // Lop mep gap trong co gang om sat da co tay (khong ho lung khi xoay co tay)
  const hemRings = [];
  for (let k = 0; k < 3; k++) {
    const scale = k === 0 ? 1.0 : k === 1 ? 0.955 : 0.92;
    const dy = k === 0 ? 0 : k === 1 ? 0.0025 : 0.009;
    const pts = [];
    const cols = [];
    for (let j = 0; j <= P_SIDES; j++) {
      const a = (j / P_SIDES) * Math.PI * 2;
      const p = evalPalmSurface(cai, 0, a, cupAmt);
      pts.push(V(p.x * scale, p.y + dy, p.z * scale));
      const sh = k === 2 ? 0.55 : 0.78;
      cols.push([sh, sh, sh]);
    }
    hemRings.push({ pts, cols, v: k * 0.005 });
  }
  vaiGang.push(buildLoftTube([hemRings[2], hemRings[1], hemRings[0]], { capStart: false, capEnd: false, uRepeat: 4, vScale: 13.5 }));

  // --- 2. Mieng da lot mo long ban tay (+Z) ---
  const palmPad = buildCurvedShell(8, 6, (u, v) => {
    const a = lerp(0.14 * Math.PI, 0.86 * Math.PI, u);
    const vv = lerp(0.24, 0.84, v);
    const base = evalPalmSurface(cai, vv, a, cupAmt);
    const nDir = evalPalmNormal(cai, vv, a, cupAmt);
    const edge = Math.pow(Math.sin(u * Math.PI) * Math.sin(v * Math.PI), 0.35);
    const groove = 1 - 0.34 * gauss(u - 0.5, cai * 0.12, 0.06);
    const thick = (0.0009 + 0.0014 * edge) * groove;
    const sh = 0.84 + 0.16 * edge * groove;
    return {
      out: base.clone().addScaledVector(nDir, thick),
      inn: base.clone().addScaledVector(nDir, -0.0004),
      u: u * 1.4,
      v: v * 1.2,
      col: [sh, sh, sh],
    };
  }, { includeInner: false });
  daLot.push(palmPad);

  // --- 3. Mieng dem mem vai/da lon o mu ban tay va khop dot ngon (khong giap cung, khong den) ---
  const dorsalPad = buildCurvedShell(14, 6, (u, v) => {
    const halfSpan = lerp(0.68, 0.86, Math.sin(v * Math.PI * 0.65 + 0.35));
    const sx = lerp(halfSpan, -halfSpan, u);
    const xAngle = Math.acos(Math.max(-0.96, Math.min(0.96, cai * sx)));
    const a = -xAngle;
    const vv = lerp(0.46, 0.90, v);
    const base = evalPalmSurface(cai, vv, a, cupAmt);
    const nDir = evalPalmNormal(cai, vv, a, cupAmt);

    // 4 go dem mem nhe tren khop + ranh may chia o dem
    const knucklePuffs = (
      gauss(sx, 0.66, 0.16) * 0.95 +
      gauss(sx, 0.22, 0.16) * 1.05 +
      gauss(sx, -0.22, 0.16) * 0.95 +
      gauss(sx, -0.64, 0.15) * 0.82
    ) * gauss(v, 0.78, 0.24);
    const quiltSeam = 1 - 0.38 * gauss(v, 0.48, 0.055);
    const edgeU = Math.pow(Math.sin(u * Math.PI), 0.38);
    const edgeV = Math.pow(Math.sin(v * Math.PI), 0.38);
    const h = (0.0014 + 0.0024 * knucklePuffs) * (0.28 + 0.72 * edgeU * edgeV) * quiltSeam;
    const sh = 0.80 + 0.20 * edgeU * edgeV * quiltSeam;
    return {
      out: base.clone().addScaledVector(nDir, h),
      inn: base.clone().addScaledVector(nDir, -0.0005),
      u: u * 1.3,
      v: v * 0.8,
      col: [sh, sh, sh],
    };
  }, { includeInner: false });
  daLot.push(dorsalPad);

  // --- 4. Quai dan co tay OM SAT (tinh dung theo mat cat co tay + phap tuyen thuc, ho toi da 0.0016m) ---
  const strapRings = [];
  const S_SIDES = 22;
  const strapV = [0.025, 0.036, 0.142, 0.154];
  const strapLift = [0.0002, 0.0015, 0.0015, 0.0002];
  for (let k = 0; k < 4; k++) {
    const vv = strapV[k];
    const lift = strapLift[k];
    const pts = [];
    const cols = [];
    for (let j = 0; j <= S_SIDES; j++) {
      const a = (j / S_SIDES) * Math.PI * 2;
      const p = evalPalmSurface(cai, vv, a, cupAmt);
      const nDir = evalPalmNormal(cai, vv, a, cupAmt);
      // Mep chong quai dan (velcro tab) chi day them 0.0004m tren mu co tay -> tong <= 0.0019m
      const tab = (k === 1 || k === 2)
        ? gauss(Math.sin(a), -0.92, 0.42) * gauss(cai * Math.cos(a), 0.15, 0.50) * 0.0004
        : 0;
      pts.push(p.addScaledVector(nDir, lift + tab));
      const sh = (k === 0 || k === 3) ? 0.72 : 0.96;
      cols.push([sh, sh, sh]);
    }
    strapRings.push({ pts, cols, v: k * 0.009 });
  }
  daLot.push(buildLoftTube(strapRings, { capStart: false, capEnd: false, uRepeat: 4, vScale: 12 }));

  // --- 5. Bon ngon tay (goc vai gang -> 2/3 ngon da that + mong tay) ---
  for (let i = 0; i < 4; i++) {
    buildSingleFinger(cai, fingers[i], vaiGang, da, mong);
  }

  // --- 6. Ngon cai (ho tu khop giua -> da that + mong tay) ---
  buildThumb(cai, thumbPts, 0.0136, vaiGang, da, mong);

  return {
    vaiGang: mergeGeo(vaiGang),
    daLot: mergeGeo(daLot),
    da: mergeGeo(da),
    mong: mergeGeo(mong),
  };
}

// ============================================================================
// 5. DUNG CANG TAY: CO TAY & CANG TAY DA THAT LO 0.068m + TAY AO VAI MO XAN NHE
// ============================================================================

/** Mat cat co tay & cang tay nguoi that (thon co tay, co mat ca tay, phinh nhe co cang tay) */
function evalArmSkinPoint(cai, y, a) {
  const t = kep((y + 0.014) / 0.115);
  // Khop chinh xac voi co gang (rx ~ 0.0338, rz ~ 0.0282 tai y = 0)
  let rx = lerp(0.0338, 0.0435, Math.pow(t, 0.90));
  let rz = lerp(0.0282, 0.0365, Math.pow(t, 0.92));

  // Thon nhe ngay khop co tay (y ~ 0.008..0.024)
  const wristPinch = gauss(y, 0.014, 0.014) * 0.0014;
  rx -= wristPinch;
  rz -= wristPinch * 0.85;

  // Thu nho dau lot ben trong co gang (y < 0)
  if (y < 0) {
    const tuck = em(doan(y, -0.014, 0.0));
    rx = lerp(0.027, rx, tuck);
    rz = lerp(0.023, rz, tuck);
  }

  const ca = Math.cos(a);
  const sa = Math.sin(a);

  // Mat ca tay (ulna styloid bump) o phia ngoai (ngon ut) gan co tay
  const ulnaSide = -cai; // phai (+1) -> ngoai la -X? Tuy noiCang, tao nho nhe ca hai ben nhung noi hon ben ulna
  const ulnaBump = gauss(y, 0.016, 0.011) * Math.pow(Math.max(0, ca * ulnaSide * 0.85 + sa * 0.42), 2.5) * 0.0028;

  // Gan nhe chay doc co tay ve cang tay
  const tendonMask = em(doan(y, 0.006, 0.022)) * (1 - em(doan(y, 0.068, 0.095)));
  const tendons = (
    gauss(ca, 0.25, 0.16) +
    gauss(ca, -0.25, 0.16)
  ) * Math.max(0, sa) * tendonMask * 0.00095;

  const flatZ = sa > 0 ? 1 - 0.04 * sa * sa : 1;
  return V(
    ca * (rx + ulnaBump),
    y,
    sa * (rz * flatZ + tendons + ulnaBump * 0.4)
  );
}

/** Mat cat tay ao vai mo tu mep xan (y = 0.070) ve khuyu (y = 0.88), thon dung dang cang tay */
function evalSleevePoint(y, a) {
  const t = kep((y - 0.070) / 0.810);
  // Dang cang tay giai phau: co cang tay phinh em giua duong roi thon tiep ve khuyu
  const belly = Math.sin(Math.min(1, t * 1.18) * Math.PI) * 0.0095;
  let rx = lerp(0.0455, 0.071, Math.pow(t, 0.72)) + belly;
  let rz = lerp(0.0395, 0.062, Math.pow(t, 0.74)) + belly * 0.85;

  // Nep nhan vong lech nhau phia tren mep xan (y = 0.120..0.38)
  const wMask = em(doan(y, 0.118, 0.148)) * (1 - em(doan(y, 0.29, 0.42)));
  const fold1 = Math.sin(y * 74 + Math.sin(a + 0.5) * 2.1 + Math.cos(a * 2) * 0.9);
  const fold2 = Math.sin(y * 126 - Math.cos(a * 2 - 0.4) * 1.6);
  const fold3 = Math.sin(y * 42 + a * 1.0 + 1.2) * 0.45;
  const wrinkle = wMask * (fold1 * 0.52 + fold2 * 0.28 + fold3 * 0.20) * 0.0032;

  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // Vai hoi ru nhe phia mat duoi (-Z)
  const drape = sa < 0 ? (-sa) * 0.0022 * em(doan(y, 0.14, 0.35)) : 0;

  return {
    pt: V(ca * (rx + wrinkle), y, sa * (rz + wrinkle) - drape),
    wrinkle,
  };
}

function buildForearm(cai, mat) {
  const M = 20;

  // --- 1. Co tay & cang tay DA THAT lo ra 0.068m (tu y = -0.014 an trong gang toi y = 0.098 an trong tay ao) ---
  const N_SKIN = 16;
  const skinRings = [];
  for (let i = 0; i < N_SKIN; i++) {
    const frac = i / (N_SKIN - 1);
    const y = lerp(-0.014, 0.098, frac);
    const pts = [];
    const cols = [];

    // Do bong AO tai mep gang (y ~ 0) va duoi bong mep tay ao xan (y ~ 0.070)
    const gloveAo = lerp(0.60, 1.0, em(doan(y, -0.002, 0.022)));
    const sleeveAo = lerp(1.0, 0.56, em(doan(y, 0.052, 0.076)));
    const ulnaHL = gauss(y, 0.016, 0.012);

    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push(evalArmSkinPoint(cai, y, a));

      const ulnaLight = ulnaHL * Math.max(0, ca * (-cai) * 0.8 + sa * 0.4) * 0.05;
      const underShade = sa < 0 ? (-sa) * 0.09 : 0;
      const shade = Math.max(0.55, gloveAo * sleeveAo * (1 - underShade) + ulnaLight);
      cols.push([
        Math.min(1.04, 0.98 * shade),
        Math.min(1.02, 0.94 * shade * (1 - (1 - shade) * 0.10)),
        Math.min(1.00, 0.90 * shade * (1 - (1 - shade) * 0.16)),
      ]);
    }
    skinRings.push({ pts, cols, v: y + 0.014 });
  }
  const daCangGeo = buildLoftTube(skinRings, { capStart: true, capEnd: false, uRepeat: 2.2, vScale: 9.5 });

  // --- 2. Tay ao vai mo xan nhe: mep xan day hai lop (y = 0.068..0.118) + than ao co nep nhan lech nhau ---
  // Mieu ta profil doc cua mep xan hai lop: [y, extraR, shade]
  const cuffProfile = [
    { y: 0.088, dr: -0.0028, sh: 0.50 }, // lop trong giau duoi mep xan
    { y: 0.070, dr: -0.0012, sh: 0.62 }, // mep duoi lop trong sat da
    { y: 0.066, dr: +0.0030, sh: 0.88 }, // bo cong vien duoi mep xan
    { y: 0.072, dr: +0.0068, sh: 1.00 }, // lop ngoai mep xan (day hai lop)
    { y: 0.092, dr: +0.0072, sh: 0.96 }, // than mep xan (hoi nho lech theo goc a)
    { y: 0.114, dr: +0.0066, sh: 1.02 }, // mep tren cung cua phan xan
    { y: 0.119, dr: +0.0022, sh: 0.64 }, // khe bong do ngay tren bac mep xan
    { y: 0.123, dr: +0.0000, sh: 0.78 }, // chuyen sang than tay ao chinh
  ];

  const sleeveRings = [];
  for (let k = 0; k < cuffProfile.length; k++) {
    const cp = cuffProfile[k];
    const pts = [];
    const cols = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Mep xan hoi luon song lech nhe chu khong thang tăm tắp nhu ong nhua
      const cuffWave = Math.sin(a * 2 + 0.7) * 0.0028 + Math.cos(a * 3 - 0.5) * 0.0014;
      const yLocal = cp.y + (k >= 2 && k <= 6 ? cuffWave : 0);
      const base = evalSleevePoint(Math.max(0.070, yLocal), a).pt;
      const extra = cp.dr + (k >= 3 && k <= 5 ? Math.sin(a * 3 + k) * 0.0008 : 0);
      pts.push(V(base.x + ca * extra, yLocal, base.z + sa * extra));
      const c = cp.sh * (1 - (sa < 0 ? -sa * 0.08 : 0));
      cols.push([c, c, c]);
    }
    sleeveRings.push({ pts, cols, v: cp.y + k * 0.008 });
  }

  // Than tay ao tu y = 0.130 den y = 0.88 (22 lat, phan bo day o vung nep nhan 0.13..0.38)
  const N_BODY = 22;
  for (let i = 0; i < N_BODY; i++) {
    const frac = i / (N_BODY - 1);
    const y = lerp(0.130, 0.88, Math.pow(frac, 1.35));
    const pts = [];
    const cols = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const { pt, wrinkle } = evalSleevePoint(y, a);
      pts.push(pt);
      // Thung lung nep nhan sam hon dinh nep nhan -> nep vai noi ro
      const wShade = clampNum(0.92 + wrinkle * 32, 0.70, 1.04);
      const under = Math.sin(a) < 0 ? -Math.sin(a) * 0.10 : 0;
      const c = Math.max(0.62, wShade - under);
      cols.push([c, c, c]);
    }
    sleeveRings.push({ pts, cols, v: y + 0.06 });
  }

  const aoGeo = buildLoftTube(sleeveRings, { capStart: false, capEnd: false, uRepeat: 5, vScale: 13.5 });

  const cang = new THREE.Group();
  const mSkin = new THREE.Mesh(daCangGeo, mat.da);
  const mAo = new THREE.Mesh(aoGeo, mat.ao);
  mSkin.frustumCulled = false;
  mAo.frustumCulled = false;
  cang.add(mSkin, mAo);
  return cang;
}

function clampNum(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

// ============================================================================
// 6. CAU HINH TU THE NGON TAY (cam nam khit, xoe tach 8-9 do, ngon cai dang 45 do)
// ============================================================================

function taoCauHinhNgon(cai, { curlsList, lenScale, splayAngles, baoBang }) {
  // Ti le 4 ngon nguoi that: giua > ap ut ~ tro > ut
  const specs = [
    { x: 0.0405, y: 0.0460, l: [0.044, 0.032, 0.024], r: 0.0114, roll: -0.05 }, // Tro
    { x: 0.0138, y: 0.0495, l: [0.047, 0.035, 0.026], r: 0.0120, roll: 0.0 },   // Giua
    { x: -0.0128, y: 0.0455, l: [0.045, 0.033, 0.024], r: 0.0113, roll: 0.03 }, // Ap ut
    { x: -0.0380, y: 0.0385, l: [0.038, 0.027, 0.021], r: 0.0099, roll: 0.07 }, // Ut
  ];

  return specs.map((sp, i) => {
    const sc = Array.isArray(lenScale) ? lenScale[i] : lenScale;
    const lengths = baoBang && i > 0
      ? [sp.l[0] * sc[0], sp.l[1] * sc[1], sp.l[2] * sc[2]]
      : [sp.l[0] * sc, sp.l[1] * sc, sp.l[2] * sc];
    return {
      xBase: cai * sp.x,
      yBase: sp.y,
      zBase: 0.001,
      lengths,
      curls: curlsList[i],
      rBase: sp.r,
      splay: splayAngles[i],
      roll: sp.roll,
      fingerIdx: i,
    };
  });
}

function taoBanTay(cai, mat, coBop, baoBang) {
  let poseNam;
  let poseXoe = null;

  if (baoBang) {
    // Tay phai: ba ngon vong qua truoc bang co, dau ngon ap mat trai; ngon tro dat o co; ngon cai vong sau bang sang trai
    poseNam = {
      fingers: taoCauHinhNgon(cai, {
        curlsList: [
          [0.28, 0.44, 0.44], // Tro dat o co sung
          [0.78, 0.92, 1.04], // Giua om sat mat truoc & trai bang co
          [0.76, 0.94, 1.04], // Ap ut
          [0.58, 1.08, 1.06], // Ut
        ],
        lenScale: [
          1.02,
          [0.92, 1.31, 1.23],
          [0.95, 1.38, 1.25],
          [1.15, 1.61, 1.24],
        ],
        splayAngles: [0.02, 0.005, -0.01, -0.025],
        baoBang: true,
      }),
      thumbPts: [
        V(0.038, -0.032, 0.004),
        V(0.044, -0.045, 0.050),
        V(0.036, -0.022, 0.089),
        V(0.024, 0.022, 0.090),
      ],
      cupAmt: 0.55,
    };
  } else {
    // Tay trai: trang thai NAM (mo = 0) dung cho do nong / cam bang dan / keo quy lat, va XOE (mo = 1)
    poseNam = {
      fingers: taoCauHinhNgon(cai, {
        curlsList: [
          [0.94, 0.88, 0.60],
          [0.92, 0.86, 0.58],
          [0.95, 0.89, 0.61],
          [0.99, 0.92, 0.64],
        ],
        lenScale: 1.0,
        splayAngles: [0.03, 0.005, -0.015, -0.04],
        baoBang: false,
      }),
      // Ngon cai trai dai ro rang, ep doc suon trai op lot nong huong ve nong, thay ro 2 dot va mong
      thumbPts: [
        V(cai * 0.036, -0.030, 0.004),
        V(cai * 0.056, -0.006, 0.018),
        V(cai * 0.078, 0.018, 0.024),
        V(cai * 0.100, 0.036, 0.024),
      ],
      cupAmt: 0.44,
    };

    // Xoe tay: cac ngon tach nhau 8.3..8.9 do (~0.15 rad), ngon cai dang ~45 do, moi ngon cong khac nhau chut
    poseXoe = {
      fingers: taoCauHinhNgon(cai, {
        curlsList: [
          [0.16, 0.22, 0.16],
          [0.21, 0.27, 0.20],
          [0.27, 0.33, 0.24],
          [0.34, 0.38, 0.28],
        ],
        lenScale: 1.0,
        splayAngles: [0.21, 0.06, -0.085, -0.24], // tach giua cac ngon: 8.6, 8.3, 8.9 do
        baoBang: false,
      }),
      thumbPts: [
        V(cai * 0.036, -0.030, 0.004),
        V(cai * 0.062, -0.012, 0.009),
        V(cai * 0.088, 0.008, 0.011),
        V(cai * 0.112, 0.028, 0.008), // goc dang ~45 do so voi ngon tro
      ],
      cupAmt: 0.06,
    };
  }

  const nam = hinhTay(cai, poseNam);
  const xoe = coBop ? hinhTay(cai, poseXoe) : null;
  const g = new THREE.Group();
  const luoi = [];

  for (const k of ['vaiGang', 'daLot', 'da', 'mong']) {
    if (xoe) {
      nam[k].morphAttributes.position = [xoe[k].attributes.position];
      nam[k].morphAttributes.normal = [xoe[k].attributes.normal];
    }
    // Chat lieu luoi co morph BAT BUOC .clone() rieng de three.js khong dich lai shader moi khung hinh
    const m = new THREE.Mesh(nam[k], xoe ? mat[k].clone() : mat[k]);
    m.frustumCulled = false;
    if (xoe && !m.morphTargetInfluences) m.morphTargetInfluences = [0];
    g.add(m);
    luoi.push(m);
  }

  const cang = buildForearm(cai, mat);

  return {
    g,
    cang,
    mo(x) {
      if (xoe) {
        for (let i = 0; i < luoi.length; i++) luoi[i].morphTargetInfluences[0] = x;
      }
    },
  };
}

// ============================================================================
// 7. HE TU THE & DIEU KHIEN CHUYEN DONG (giu nguyen API va moc thoi gian, 0 cap phat trong update)
// ============================================================================

/** Tu the: vi tri long ban tay, huong ngon tay (+Y) va huong long ban tay (+Z) */
function tuThe(p, y, z) {
  const zz = z.clone().normalize();
  const yy = y.clone().addScaledVector(zz, -y.dot(zz)).normalize();
  const xx = new THREE.Vector3().crossVectors(yy, zz);
  return {
    p: p.clone(),
    q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz)),
  };
}

export function buildHands(kit, sung) {
  const mat = taoChatLieu(kit);
  const phai = taoBanTay(1, mat, false, true);
  const trai = taoBanTay(-1, mat, true, false);
  const cha = sung.recoilRoot;

  cha.add(phai.g, phai.cang, trai.g, trai.cang);

  // Tay phai om bang co, ngon tro dat tren co
  const P = tuThe(V(0.047, -0.158, 0.198), V(0.02, -0.25, -0.968), V(-1, 0, -0.04));
  phai.g.position.copy(P.p);
  phai.g.quaternion.copy(P.q);

  // Tay trai do duoi op lot nong: long ngua, ngon cai ep doc suon trai huong ve nong thay ro 2 dot & mong, 4 dau ngon vong len thay o mat phai
  const DO = tuThe(V(-0.016, -0.128, -0.405), V(0.76, 0.0, -0.65), V(0.22, 0.974, 0.04));
  // Tay trai moc can len dan (quy lat)
  const CAN = tuThe(V(-0.156, 0.010, -0.148), V(0.30, 0.12, -0.95), V(0.92, -0.10, 0.36));
  // Tay trai nam bang dan (pin): 4 ngon om mat truoc, ngon cai om mat trai-sau, khong xuyen khoi
  const PIN = tuThe(V(-0.062, -0.130, 0.018), V(0.04, 0.14, -0.988), V(0.985, 0, 0.16));

  // Bien tam cap phat san (khong cap phat trong update)
  const tam = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  const tam2 = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  const giu = { p: V(0, 0, 0), q: new THREE.Quaternion() };
  const _i = new THREE.Matrix4();
  const _co = V(0, 0, 0);
  const _k = V(0, 0, 0);
  const _y = V(0, 0, 0);
  const _z = V(0, 0, 0);
  const _x = V(0, 0, 0);
  const _b = new THREE.Matrix4();
  const _m = new THREE.Matrix4();

  const theoPin = (pin, ra) => {
    ra.p.copy(PIN.p).applyQuaternion(pin.quaternion).add(pin.position);
    ra.q.copy(pin.quaternion).multiply(PIN.q);
    return ra;
  };

  function dat(tu, den, u, vong = 0) {
    const g = trai.g;
    g.position.lerpVectors(tu.p, den.p, u);
    g.quaternion.slerpQuaternions(tu.q, den.q, u);
    if (vong) g.position.x -= Math.sin(u * Math.PI) * vong;
  }

  /** Cang tay noi tu co tay ve khuyu; khop sat voi mep gang y = -0.082 */
  function noiCang(t, khuyu) {
    _co.set(0, -0.082, 0).applyQuaternion(t.g.quaternion).add(t.g.position);
    _k.fromArray(khuyu).applyMatrix4(_i);
    _y.subVectors(_k, _co).normalize();
    _z.set(0, 0, 0).applyMatrix4(_i).sub(_co);
    _z.addScaledVector(_y, -_z.dot(_y)).normalize();
    _x.crossVectors(_y, _z);
    t.cang.position.copy(_co);
    t.cang.quaternion.setFromRotationMatrix(_b.makeBasis(_x, _y, _z));
  }

  const MO_DO = 0.28;
  const MO_PIN = 0.24;

  /** t: null hoac 0..1 tien do thay bang dan; khuyuTrai/khuyuPhai: vi tri khuyu tay theo camera */
  function update(t, khuyuTrai, khuyuPhai) {
    let mo = MO_DO;
    if (t == null) {
      dat(DO, DO, 0);
    } else if (t < 0.15) {
      const u = em(doan(t, 0.015, 0.145));
      dat(DO, theoPin(sung.pinCu, tam), u, 0.10);
      mo = MO_DO * (1 - u) + Math.sin(u * Math.PI) * 0.74 + u * MO_PIN;
    } else if (t < 0.28) {
      theoPin(sung.pinCu, giu);
      dat(giu, giu, 0);
      mo = MO_PIN;
    } else if (t < 0.36) {
      const u = em(doan(t, 0.28, 0.36));
      dat(giu, theoPin(sung.pinMoi, tam), u);
      mo = MO_PIN + Math.sin(u * Math.PI) * 0.68;
    } else if (t < 0.665) {
      theoPin(sung.pinMoi, tam);
      dat(tam, tam, 0);
      mo = MO_PIN;
    } else if (t < 0.725) {
      const u = em(doan(t, 0.665, 0.72));
      dat(theoPin(sung.pinMoi, tam), CAN, u, 0.05);
      mo = MO_PIN + Math.sin(u * Math.PI) * 0.56 - u * 0.06;
    } else {
      tam2.p.copy(CAN.p);
      tam2.q.copy(CAN.q);
      const keo = doan(t, 0.725, 0.785);
      tam2.p.z += 0.105 * (1 - (1 - keo) ** 2);
      mo = 0.18;
      if (t < 0.79) {
        dat(tam2, tam2, 0);
      } else {
        const u = em(doan(t, 0.79, 0.93));
        dat(tam2, DO, u, 0.09);
        mo = 0.18 * (1 - u) + MO_DO * u + Math.sin(u * Math.PI) * 0.72;
      }
    }

    trai.mo(Math.min(1, mo));
    sung.group.updateMatrix();
    cha.updateMatrix();
    _i.copy(_m.multiplyMatrices(sung.group.matrix, cha.matrix)).invert();
    noiCang(trai, khuyuTrai);
    noiCang(phai, khuyuPhai);
  }

  return { update, trai, phai };
}
