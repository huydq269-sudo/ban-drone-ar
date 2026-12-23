import * as THREE from 'three';

/**
 * Deterministic PRNG for consistent procedural scratches, rivets, and noise.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Helper to create a canvas and 2D context.
 */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function makeCanvasTexture(canvas, { repeat = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generate paired Albedo + Roughness + Bump textures for brushed sci-fi armor plates
 * with panel seams, bright worn metallic edges, micro-grain, hex rivets, and optional
 * laser-etched technical markings (original non-brand markings for the plasma cannon).
 */
function createArmorTextureSet(opts) {
  const {
    baseHex,
    panelAltHex,
    seamHex,
    wearHex,
    baseRough = 0.30,
    seed = 101,
    brushStrength = 14,
    panelDensity = 2,
  } = opts;

  const size = 512;
  const rand = mulberry32(seed);

  const [cCol, ctxC] = makeCanvas(size, size);
  const [cRgh, ctxR] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);

  // Base fills
  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, size, size);

  const rVal = Math.round(baseRough * 255);
  ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
  ctxR.fillRect(0, 0, size, size);

  ctxB.fillStyle = 'rgb(138,138,138)';
  ctxB.fillRect(0, 0, size, size);

  // Subtle tonal panel sub-plates
  const grid = panelDensity;
  const cell = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      if ((gx + gy) % 2 === 1) {
        ctxC.fillStyle = panelAltHex;
        ctxC.globalAlpha = 0.45;
        ctxC.fillRect(gx * cell, gy * cell, cell, cell);
        ctxC.globalAlpha = 1;

        const r2 = Math.min(255, Math.max(20, rVal + 14));
        ctxR.fillStyle = `rgb(${r2},${r2},${r2})`;
        ctxR.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }
  }

  // Brushed anisotropic metallic grain
  for (let i = 0; i < 1600; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 30 + rand() * 140;
    const bright = rand() > 0.5;
    const a = (0.02 + rand() * 0.05) * (brushStrength / 14);
    ctxC.strokeStyle = bright ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 0.85})`;
    ctxC.lineWidth = 0.7 + rand() * 1.1;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + len, y + (rand() - 0.5) * 1.5);
    ctxC.stroke();

    const rv = bright ? Math.max(15, rVal - 22) : Math.min(245, rVal + 24);
    ctxR.strokeStyle = `rgba(${rv},${rv},${rv},0.22)`;
    ctxR.beginPath();
    ctxR.moveTo(x, y);
    ctxR.lineTo(x + len, y);
    ctxR.stroke();

    const bv = bright ? 152 : 124;
    ctxB.strokeStyle = `rgba(${bv},${bv},${bv},0.18)`;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x + len, y);
    ctxB.stroke();
  }

  // Subtle surface scuff smudges
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 12 + rand() * 36;
    const g = ctxR.createRadialGradient(x, y, 2, x, y, rad);
    const rv = Math.min(230, rVal + 32);
    g.addColorStop(0, `rgba(${rv},${rv},${rv},0.18)`);
    g.addColorStop(1, `rgba(${rv},${rv},${rv},0)`);
    ctxR.fillStyle = g;
    ctxR.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Crisp machined panel seams + bright edge-wear highlight along seam shoulders
  const drawSeam = (x1, y1, x2, y2) => {
    ctxC.strokeStyle = wearHex;
    ctxC.globalAlpha = 0.36;
    ctxC.lineWidth = 4.5;
    ctxC.beginPath();
    ctxC.moveTo(x1 + 1.5, y1 + 1.5);
    ctxC.lineTo(x2 + 1.5, y2 + 1.5);
    ctxC.stroke();
    ctxC.globalAlpha = 1;

    const rWear = Math.max(18, rVal - 40);
    ctxR.strokeStyle = `rgb(${rWear},${rWear},${rWear})`;
    ctxR.lineWidth = 5;
    ctxR.beginPath();
    ctxR.moveTo(x1 + 1, y1 + 1);
    ctxR.lineTo(x2 + 1, y2 + 1);
    ctxR.stroke();

    ctxB.strokeStyle = 'rgb(176,176,176)';
    ctxB.lineWidth = 4.5;
    ctxB.beginPath();
    ctxB.moveTo(x1 + 1.2, y1 + 1.2);
    ctxB.lineTo(x2 + 1.2, y2 + 1.2);
    ctxB.stroke();

    ctxC.strokeStyle = seamHex;
    ctxC.lineWidth = 2.2;
    ctxC.beginPath();
    ctxC.moveTo(x1, y1);
    ctxC.lineTo(x2, y2);
    ctxC.stroke();

    ctxR.strokeStyle = 'rgb(205,205,205)';
    ctxR.lineWidth = 2.4;
    ctxR.beginPath();
    ctxR.moveTo(x1, y1);
    ctxR.lineTo(x2, y2);
    ctxR.stroke();

    ctxB.strokeStyle = 'rgb(34,34,34)';
    ctxB.lineWidth = 2.4;
    ctxB.beginPath();
    ctxB.moveTo(x1, y1);
    ctxB.lineTo(x2, y2);
    ctxB.stroke();
  };

  for (let i = 0; i < grid; i++) {
    const p = Math.round(i * cell) + 2;
    drawSeam(0, p, size, p);
    drawSeam(p, 0, p, size);
  }
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const ox = gx * cell;
      const oy = gy * cell;
      drawSeam(ox + cell * 0.16, oy + cell * 0.52, ox + cell * 0.34, oy + cell * 0.34);
      drawSeam(ox + cell * 0.34, oy + cell * 0.34, ox + cell * 0.86, oy + cell * 0.34);
    }
  }

  // Countersunk micro-rivets along seam corners
  const drawRivet = (x, y) => {
    ctxC.fillStyle = seamHex;
    ctxC.beginPath();
    ctxC.arc(x, y, 3.2, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.fillStyle = wearHex;
    ctxC.globalAlpha = 0.55;
    ctxC.beginPath();
    ctxC.arc(x - 0.7, y - 0.7, 1.5, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.globalAlpha = 1;

    ctxB.fillStyle = 'rgb(52,52,52)';
    ctxB.beginPath();
    ctxB.arc(x, y, 3.4, 0, Math.PI * 2);
    ctxB.fill();
    ctxB.fillStyle = 'rgb(168,168,168)';
    ctxB.beginPath();
    ctxB.arc(x, y, 1.5, 0, Math.PI * 2);
    ctxB.fill();
  };

  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const ox = gx * cell;
      const oy = gy * cell;
      drawRivet(ox + 16, oy + 16);
      drawRivet(ox + cell - 16, oy + 16);
      drawRivet(ox + 16, oy + cell - 16);
      drawRivet(ox + cell - 16, oy + cell - 16);
    }
  }

  // Fine bright micro-scratches on high edges
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = (rand() - 0.5) * 0.8;
    const len = 8 + rand() * 24;
    ctxC.strokeStyle = wearHex;
    ctxC.globalAlpha = 0.16 + rand() * 0.18;
    ctxC.lineWidth = 0.9;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctxC.stroke();
  }
  ctxC.globalAlpha = 1;

  return {
    map: makeCanvasTexture(cCol, { srgb: true }),
    roughnessMap: makeCanvasTexture(cRgh, { srgb: false }),
    bumpMap: makeCanvasTexture(cBmp, { srgb: false }),
  };
}

/**
 * Generate realistic 2x2 diagonal twill Carbon Fiber PBR texture set for the cannon stock.
 */
function createCarbonTextureSet() {
  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cRgh, ctxR] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);

  ctxC.fillStyle = '#242930';
  ctxC.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(112,112,112)';
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(100,100,100)';
  ctxB.fillRect(0, 0, size, size);

  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const ix = (x / step) | 0;
      const iy = (y / step) | 0;
      const twill = (ix + iy) % 4;
      const isWarp = twill < 2;

      if (isWarp) {
        const g = ctxC.createLinearGradient(x, y, x + step, y);
        g.addColorStop(0, '#2a3038');
        g.addColorStop(0.5, '#525c69');
        g.addColorStop(1, '#262b33');
        ctxC.fillStyle = g;
        ctxC.fillRect(x + 0.5, y + 0.5, step - 1, step - 1);

        ctxR.fillStyle = 'rgb(74,74,74)';
        ctxR.fillRect(x + 1, y + 1, step - 2, step - 2);

        ctxB.fillStyle = 'rgb(185,185,185)';
        ctxB.fillRect(x + 1, y + 1, step - 2, step - 2);
      } else {
        const g = ctxC.createLinearGradient(x, y, x, y + step);
        g.addColorStop(0, '#1e2329');
        g.addColorStop(0.5, '#3b434e');
        g.addColorStop(1, '#1c2026');
        ctxC.fillStyle = g;
        ctxC.fillRect(x + 0.5, y + 0.5, step - 1, step - 1);

        ctxR.fillStyle = 'rgb(122,122,122)';
        ctxR.fillRect(x + 1, y + 1, step - 2, step - 2);

        ctxB.fillStyle = 'rgb(138,138,138)';
        ctxB.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  }

  return {
    map: makeCanvasTexture(cCol, { repeat: 3, srgb: true }),
    roughnessMap: makeCanvasTexture(cRgh, { repeat: 3, srgb: false }),
    bumpMap: makeCanvasTexture(cBmp, { repeat: 3, srgb: false }),
  };
}

/**
 * Generate ribbed tactical rubber grip bump & color texture.
 */
function createRubberGripTextureSet() {
  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);

  ctxC.fillStyle = '#252a31';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(90,90,90)';
  ctxB.fillRect(0, 0, size, size);

  const pitch = 16;
  for (let y = 0; y < size; y += pitch) {
    ctxC.fillStyle = '#313740';
    ctxC.fillRect(0, y + 2, size, pitch * 0.55);
    ctxC.fillStyle = '#181c21';
    ctxC.fillRect(0, y + pitch * 0.75, size, pitch * 0.25);

    ctxB.fillStyle = 'rgb(210,210,210)';
    ctxB.fillRect(0, y + 2, size, pitch * 0.55);
    ctxB.fillStyle = 'rgb(30,30,30)';
    ctxB.fillRect(0, y + pitch * 0.75, size, pitch * 0.25);
  }

  return {
    map: makeCanvasTexture(cCol, { repeat: 3, srgb: true }),
    bumpMap: makeCanvasTexture(cBmp, { repeat: 3, srgb: false }),
  };
}

/**
 * Generate textured plasma-cell energy map so glowing cores look alive and coiled.
 */
function createEnergyCellTexture(coreHex, midHex, edgeHex) {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, edgeHex);
  grad.addColorStop(0.25, midHex);
  grad.addColorStop(0.5, coreHex);
  grad.addColorStop(0.75, midHex);
  grad.addColorStop(1, edgeHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle sci-fi coil bands & micro energy filaments
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.lineWidth = 2.5;
  for (let y = 16; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  // Diagonal plasma surge ribs
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  for (let i = -256; i < 512; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 256);
    ctx.stroke();
  }

  return makeCanvasTexture(c, { srgb: true });
}

/**
 * Generate frameless floating Holographic Sight projection texture:
 * NO box outline — sleek translucent curved telemetry arcs, hex aim ring, and center dot.
 */
function createFramelessHoloTexture() {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft elliptical translucent holo field fading smoothly to 0 alpha well before edges
  const field = ctx.createRadialGradient(cx, cy, 18, cx, cy, 225);
  field.addColorStop(0.0, 'rgba(0, 242, 255, 0.08)');
  field.addColorStop(0.55, 'rgba(0, 230, 255, 0.11)');
  field.addColorStop(0.84, 'rgba(0, 215, 255, 0.04)');
  field.addColorStop(1.0, 'rgba(0, 200, 255, 0)');
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, size, size);

  // Faint horizontal scanlines restricted to central elliptical zone
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 200, 155, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(100, 248, 255, 0.09)';
  ctx.lineWidth = 1.5;
  for (let y = 96; y < 416; y += 10) {
    ctx.beginPath();
    ctx.moveTo(50, y);
    ctx.lineTo(462, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 14;

  // Left & right floating curved wing brackets (open top/bottom — completely frameless!)
  ctx.strokeStyle = 'rgba(130, 250, 255, 0.92)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 178, Math.PI * 0.72, Math.PI * 1.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 178, -Math.PI * 0.28, Math.PI * 0.28);
  ctx.stroke();

  // Outer fine secondary arcs
  ctx.strokeStyle = 'rgba(0, 232, 255, 0.54)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 202, Math.PI * 0.80, Math.PI * 1.20);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 202, -Math.PI * 0.20, Math.PI * 0.20);
  ctx.stroke();

  // Crisp inner hexagonal plasma-lock reticle
  ctx.strokeStyle = 'rgba(175, 253, 255, 0.96)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = cx + Math.cos(a) * 86;
    const py = cy + Math.sin(a) * 86;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Cardinal precision hairlines with generous center gap
  ctx.strokeStyle = 'rgba(205, 255, 255, 0.98)';
  ctx.lineWidth = 4;
  [
    [cx - 150, cy, cx - 38, cy],
    [cx + 38, cy, cx + 150, cy],
    [cx, cy - 122, cx, cy - 38],
    [cx, cy + 38, cx, cy + 122],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  // Tiny floating telemetry heat/charge ticks at bottom-left & bottom-right
  ctx.fillStyle = 'rgba(140, 252, 255, 0.85)';
  for (let k = 0; k < 4; k++) {
    ctx.fillRect(cx - 135 + k * 14, cy + 106, 9, 5);
    ctx.fillRect(cx + 84 + k * 14, cy + 106, 9, 5);
  }

  // Hot glowing pinpoint center dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Motion-blurred spinning rotor disc texture (realistic swept blades, matching mau-chinh-drone.png).
 */
function createRotorBlurTexture() {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const disc = ctx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r);
  disc.addColorStop(0, 'rgba(35, 42, 52, 0.45)');
  disc.addColorStop(0.28, 'rgba(30, 36, 44, 0.20)');
  disc.addColorStop(0.78, 'rgba(28, 34, 42, 0.28)');
  disc.addColorStop(0.94, 'rgba(130, 155, 175, 0.34)');
  disc.addColorStop(1, 'rgba(130, 155, 175, 0)');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  for (let b = 0; b < 2; b++) {
    const baseAng = b * Math.PI;
    for (let s = 0; s < 16; s++) {
      const t = s / 16;
      const a0 = baseAng + t * 0.65;
      const a1 = a0 + 0.09;
      const alpha = (1 - t) * 0.28;
      ctx.fillStyle = `rgba(22, 26, 32, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r * 0.96, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(210, 232, 250, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(baseAng) * r * 0.18, cy + Math.sin(baseAng) * r * 0.18);
    ctx.lineTo(cx + Math.cos(baseAng) * r * 0.94, cy + Math.sin(baseAng) * r * 0.94);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(175, 200, 220, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft additive luminous ion-thruster wash:
 * Concentrated glow right at the nozzle root, smoothly fanning and dissipating downward
 * with zero hard polygon clip edges (never looks like solid icicles/stalactites).
 */
function createThrusterPlumeTexture(coreRgb, midRgb, outerRgb) {
  const w = 128;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);

  // Layer 1: Wide airy outer dissipation wash (elliptical, fades cleanly to 0 before edges)
  ctx.save();
  ctx.translate(w * 0.5, h * 0.34);
  ctx.scale(0.56, 1.0);
  const gOuter = ctx.createRadialGradient(0, -18, 4, 0, 12, 118);
  gOuter.addColorStop(0.0, `rgba(${midRgb}, 0.58)`);
  gOuter.addColorStop(0.32, `rgba(${outerRgb}, 0.34)`);
  gOuter.addColorStop(0.68, `rgba(${outerRgb}, 0.10)`);
  gOuter.addColorStop(1.0, `rgba(${outerRgb}, 0.0)`);
  ctx.fillStyle = gOuter;
  ctx.beginPath();
  ctx.arc(0, 12, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer 2: Soft inner downward exhaust column (narrower, smooth taper)
  ctx.save();
  ctx.translate(w * 0.5, h * 0.24);
  ctx.scale(0.36, 1.0);
  const gMid = ctx.createRadialGradient(0, -14, 2, 0, 14, 88);
  gMid.addColorStop(0.0, `rgba(${coreRgb}, 0.88)`);
  gMid.addColorStop(0.28, `rgba(${midRgb}, 0.52)`);
  gMid.addColorStop(0.65, `rgba(${outerRgb}, 0.14)`);
  gMid.addColorStop(1.0, `rgba(${outerRgb}, 0.0)`);
  ctx.fillStyle = gMid;
  ctx.beginPath();
  ctx.arc(0, 14, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer 3: Concentrated hot bloom right at the nozzle root
  ctx.save();
  ctx.translate(w * 0.5, h * 0.11);
  ctx.scale(0.76, 0.52);
  const gRoot = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  gRoot.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  gRoot.addColorStop(0.35, `rgba(${coreRgb}, 0.72)`);
  gRoot.addColorStop(0.72, `rgba(${midRgb}, 0.22)`);
  gRoot.addColorStop(1.0, `rgba(${midRgb}, 0.0)`);
  ctx.fillStyle = gRoot;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Guarantee zero hard seam at very top edge (y = 0)
  ctx.globalCompositeOperation = 'destination-in';
  const maskY = ctx.createLinearGradient(0, 0, 0, h);
  maskY.addColorStop(0.0, 'rgba(0,0,0,0)');
  maskY.addColorStop(0.08, 'rgba(0,0,0,1)');
  maskY.addColorStop(0.82, 'rgba(0,0,0,1)');
  maskY.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskY;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Single large transparent hexagonal energy barrier panel for the Boss Drone:
 * Crystal-clear translucent interior with glowing crimson-coral rim and corner energy nodes.
 */
function createHexPanelTexture() {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rad = 204;

  const traceHex = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Very transparent radial energy fill (clear center so boss armor shines right through!)
  traceHex(rad);
  const fillGrad = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
  fillGrad.addColorStop(0.0, 'rgba(255, 42, 48, 0.04)');
  fillGrad.addColorStop(0.68, 'rgba(255, 52, 56, 0.10)');
  fillGrad.addColorStop(0.92, 'rgba(255, 78, 66, 0.28)');
  fillGrad.addColorStop(1.0, 'rgba(255, 110, 88, 0.42)');
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Subtle internal geometric tech lines (delicate, airy — never messy)
  ctx.save();
  traceHex(rad - 8);
  ctx.clip();
  traceHex(rad * 0.72);
  ctx.strokeStyle = 'rgba(255, 96, 84, 0.24)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 6 radial corner connector lines from inner hex to outer vertices
  ctx.strokeStyle = 'rgba(255, 115, 96, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rad * 0.72, cy + Math.sin(a) * rad * 0.72);
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    ctx.stroke();
  }
  ctx.restore();

  // Outer glowing crimson-orange hexagonal rim
  ctx.shadowColor = '#ff2a32';
  ctx.shadowBlur = 24;
  traceHex(rad);
  ctx.strokeStyle = 'rgba(255, 92, 76, 0.96)';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp bright hot inner rim highlight
  ctx.shadowBlur = 8;
  traceHex(rad - 2);
  ctx.strokeStyle = 'rgba(255, 214, 198, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 6 glowing vertex energy nodes
  ctx.fillStyle = '#ffeae0';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Radial additive glow sprite texture.
 */
function createGlowSpriteTexture(core = '#ffffff', mid = '#00f0ff', outer = 'rgba(0,240,255,0)') {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, core);
  g.addColorStop(0.18, core);
  g.addColorStop(0.42, mid);
  g.addColorStop(1.0, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sharp multi-ray star/spark flash sprite for muzzle flash & plasma impact.
 */
function createSparkBurstTexture() {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 96);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,220,140,0.95)');
  g.addColorStop(0.55, 'rgba(255,112,32,0.45)');
  g.addColorStop(1, 'rgba(255,70,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const rays = [0, 0.48, 1.02, 1.57, 2.08, 2.65, 3.14, 3.62, 4.18, 4.71, 5.26, 5.80];
  rays.forEach((ang, idx) => {
    const len = idx % 2 === 0 ? 122 : 84;
    const width = idx % 2 === 0 ? 7 : 4.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const rg = ctx.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,255,240,0.98)');
    rg.addColorStop(0.35, 'rgba(255,175,80,0.75)');
    rg.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Thin glowing shockwave ring texture for hit impact.
 */
function createShockwaveRingTexture() {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const g = ctx.createRadialGradient(cx, cx, 78, cx, cx, 124);
  g.addColorStop(0, 'rgba(255,170,80,0)');
  g.addColorStop(0.45, 'rgba(255,140,45,0.28)');
  g.addColorStop(0.76, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.88, 'rgba(255,120,30,0.65)');
  g.addColorStop(1, 'rgba(255,80,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Vong mong mau trang de nhuom theo mau tung loai drone */
function createWhiteRingTexture() {
  const size = 256, [c, ctx] = makeCanvas(size, size), m = size / 2, g = ctx.createRadialGradient(m, m, 84, m, m, 124);
  for (const [t, a] of [[0, 0], [0.4, 0.18], [0.66, 1], [0.8, 0.9], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Build a photorealistic Studio Strip-Light PMREM environment map.
 * Long high-intensity linear softbox strips give authentic brushed titanium & gunmetal sheen.
 */
function buildStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const roomMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#27313d'),
    side: THREE.BackSide,
  });
  const room = new THREE.Mesh(new THREE.BoxGeometry(28, 20, 28), roomMat);
  envScene.add(room);

  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a5046'), side: THREE.DoubleSide })
  );
  floorBounce.rotation.x = -Math.PI * 0.5;
  floorBounce.position.y = -8.5;
  envScene.add(floorBounce);

  const addStrip = (w, h, pos, rot, rgb) => {
    const col = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  addStrip(16, 2.2, [0, 8.8, -1.5], [Math.PI * 0.5, 0, 0.25], [4.6, 5.0, 5.6]);
  addStrip(14, 1.3, [-3.5, 8.4, 4.5], [Math.PI * 0.5, 0, -0.15], [3.2, 3.6, 4.2]);
  addStrip(12, 9.5, [-11.5, 1.5, -2.0], [0, Math.PI * 0.5, 0], [4.2, 4.5, 5.0]);
  addStrip(10, 3.0, [2.0, 5.2, 11.0], [0.3, Math.PI, 0], [3.0, 3.2, 3.5]);
  addStrip(11, 2.4, [11.2, 3.0, -5.5], [0, -Math.PI * 0.5, 0], [0.7, 3.4, 4.4]);
  addStrip(9, 2.0, [5.5, -3.5, -10.5], [-0.2, 0, 0], [3.6, 1.8, 0.65]);
  addStrip(10, 5.0, [11.5, -0.5, 4.0], [0, -Math.PI * 0.5, 0], [1.9, 2.1, 2.4]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });

  return rt.texture;
}

/**
 * Main exported kit factory: creates studio envMap, all PBR MeshStandardMaterials,
 * emissive materials, frameless holographic sight materials, and soft additive sprite textures.
 */
export function createKit(renderer) {
  const envMap = buildStudioEnvMap(renderer);

  const titanTex = createArmorTextureSet({
    baseHex: '#b4c0ce',
    panelAltHex: '#c6d1de',
    seamHex: '#2f3742',
    wearHex: '#ebf3fc',
    baseRough: 0.27,
    seed: 42,
    brushStrength: 15,
    panelDensity: 2,
  });

  const gunmetalTex = createArmorTextureSet({
    baseHex: '#596370',
    panelAltHex: '#687382',
    seamHex: '#222830',
    wearHex: '#9ba8b8',
    baseRough: 0.34,
    seed: 88,
    brushStrength: 13,
    panelDensity: 2,
  });

  const darkMetalTex = createArmorTextureSet({
    baseHex: '#38404a',
    panelAltHex: '#434c58',
    seamHex: '#181c22',
    wearHex: '#737f8e',
    baseRough: 0.42,
    seed: 137,
    brushStrength: 10,
    panelDensity: 3,
  });

  const carbonTex = createCarbonTextureSet();
  const rubberTex = createRubberGripTextureSet();

  const energyCyanTex = createEnergyCellTexture('#e6ffff', '#00f0ff', '#0088cc');
  const holoTex = createFramelessHoloTexture();
  const rotorTex = createRotorBlurTexture();
  const plumeTex = createThrusterPlumeTexture('255, 255, 255', '225, 225, 225', '150, 150, 150');
  const hexPanelTex = createHexPanelTexture();

  const materials = {
    // Bright brushed titanium silver armor (drones)
    titan: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: titanTex.map,
      roughnessMap: titanTex.roughnessMap,
      bumpMap: titanTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.95,
      envMapIntensity: 1.35,
    }),

    // Tactical gunmetal mid-steel
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunmetalTex.map,
      roughnessMap: gunmetalTex.roughnessMap,
      bumpMap: gunmetalTex.bumpMap,
      bumpScale: 0.007,
      metalness: 0.84,
      roughness: 0.95,
      envMapIntensity: 1.25,
    }),

    // Dark anodized charcoal frame / motors / recesses
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkMetalTex.map,
      roughnessMap: darkMetalTex.roughnessMap,
      bumpMap: darkMetalTex.bumpMap,
      bumpScale: 0.006,
      metalness: 0.74,
      roughness: 0.95,
      envMapIntensity: 1.15,
    }),

    // Machined brushed chrome/steel highlight trims
    chrome: new THREE.MeshStandardMaterial({
      color: 0xdce6f0,
      metalness: 0.94,
      roughness: 0.16,
      envMapIntensity: 1.5,
    }),

    // Warm titanium-bronze accent rings
    bronze: new THREE.MeshStandardMaterial({
      color: 0x9b7e62,
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.3,
    }),

    // Carbon-fiber diagonal weave stock
    carbon: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carbonTex.map,
      roughnessMap: carbonTex.roughnessMap,
      bumpMap: carbonTex.bumpMap,
      bumpScale: 0.009,
      metalness: 0.38,
      roughness: 0.92,
      envMapIntensity: 1.15,
    }),

    // Ribbed polymer / rubber grip pads
    rubber: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rubberTex.map,
      bumpMap: rubberTex.bumpMap,
      bumpScale: 0.012,
      metalness: 0.12,
      roughness: 0.76,
      envMapIntensity: 0.7,
    }),

    // Frameless floating holographic sight reticle (additive primary + subtle contrast backer)
    holoReticle: new THREE.MeshBasicMaterial({
      map: holoTex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),

    holoReticleUnder: new THREE.MeshBasicMaterial({
      map: holoTex,
      color: 0x0e8ca6,
      transparent: true,
      opacity: 0.48,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),

    // Emissive plasma cores
    glowCyan: new THREE.MeshStandardMaterial({
      color: 0x60f8ff,
      map: energyCyanTex,
      emissive: 0x00f0ff,
      emissiveMap: energyCyanTex,
      emissiveIntensity: 2.8,
      metalness: 0.1,
      roughness: 0.2,
      toneMapped: false,
    }),

    // Boss large transparent glowing hexagonal shield panels
    bossShieldPanelAdd: new THREE.MeshBasicMaterial({
      map: hexPanelTex,
      color: 0xff5848,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),

    bossShieldPanelEdge: new THREE.MeshBasicMaterial({
      map: hexPanelTex,
      color: 0xd8202c,
      transparent: true,
      opacity: 0.34,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };

  const textures = {
    glowCyan: createGlowSpriteTexture('#ffffff', 'rgba(0, 240, 255, 0.72)', 'rgba(0, 200, 255, 0)'),
    glowOrange: createGlowSpriteTexture('#fff8e0', 'rgba(255, 110, 24, 0.76)', 'rgba(255, 60, 0, 0)'),
    glowRed: createGlowSpriteTexture('#ffeae6', 'rgba(255, 24, 38, 0.80)', 'rgba(180, 0, 12, 0)'),
    glowWhite: createGlowSpriteTexture('#ffffff', 'rgba(255, 255, 255, 0.62)', 'rgba(255, 255, 255, 0)'),
    rotor: rotorTex,
    vongTrang: createWhiteRingTexture(),
    plume: plumeTex,
    sparkBurst: createSparkBurstTexture(),
    shockwaveRing: createShockwaveRingTexture(),
  };

  /**
   * Helper to build an additive glow Sprite with clean defaults.
   */
  function makeGlowSprite(texKey, scaleX, scaleY = scaleX, opacity = 0.85, color = 0xffffff) {
    const mat = new THREE.SpriteMaterial({
      map: textures[texKey],
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scaleX, scaleY, 1);
    return sp;
  }

  return {
    envMap,
    materials,
    textures,
    makeGlowSprite,
  };
}
