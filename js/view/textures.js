import * as THREE from 'three';

/**
 * Procedural CanvasTextures created once at startup (zero network calls).
 */
export function createViewTextures() {
  return {
    glowSoft: makeRadialGlow(128, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.42)', 'rgba(255,255,255,0)'),
    glowHot: makeRadialGlow(128, 'rgba(255,252,235,1)', 'rgba(255,176,48,0.58)', 'rgba(255,90,20,0)'),
    glowThreat: makeRadialGlow(128, 'rgba(255,240,235,1)', 'rgba(255,59,48,0.55)', 'rgba(200,15,15,0)'),
    rotorBlurAmber: makeRotorBlur(128, 'rgba(245,166,35,0.72)'),
    rotorBlurRed: makeRotorBlur(128, 'rgba(255,75,65,0.78)'),
    panelBump: makePanelBump(256),
    sightReticle: makeSightReticle(128),
    chargeRing: makeChargeRing(128),
  };
}

function makeRadialGlow(size, inner, mid, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRotorBlur(size, tipColor) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;
  const r = size * 0.46;

  // Faint swept disc body
  const discGrad = ctx.createRadialGradient(c, c, r * 0.16, c, c, r);
  discGrad.addColorStop(0, 'rgba(18,22,28,0.0)');
  discGrad.addColorStop(0.28, 'rgba(28,34,42,0.34)');
  discGrad.addColorStop(0.84, 'rgba(55,66,80,0.44)');
  discGrad.addColorStop(0.94, tipColor);
  discGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // 3 swept motion-blur blade wedges
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 3; i++) {
    const base = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.94, base, base + 0.58);
    ctx.closePath();
    ctx.fillStyle = 'rgba(180, 196, 214, 0.24)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.94, base, base + 0.16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(22, 26, 32, 0.52)';
    ctx.fill();
  }
  ctx.restore();

  // Crisp tip accent ring
  ctx.strokeStyle = tipColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(c, c, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePanelBump(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed machining lines
  for (let y = 0; y < size; y += 2) {
    const v = 122 + ((y * 17) % 14);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Machined panel seams and rivets
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.beginPath();
  ctx.moveTo(10, size * 0.5);
  ctx.lineTo(size - 10, size * 0.5);
  ctx.moveTo(size * 0.5, 10);
  ctx.lineTo(size * 0.5, size - 10);
  ctx.stroke();

  ctx.strokeStyle = '#b6b6b6';
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  // Corner fastener dots
  ctx.fillStyle = '#2d2d2d';
  const pts = [22, size - 22];
  for (let i = 0; i < pts.length; i++) {
    for (let j = 0; j < pts.length; j++) {
      ctx.beginPath();
      ctx.arc(pts[i], pts[j], 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

function makeSightReticle(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;

  ctx.strokeStyle = '#FFB830';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#F5A623';
  ctx.shadowBlur = 8;

  // Outer broken tactical ring
  const r = size * 0.34;
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + 0.32;
    ctx.beginPath();
    ctx.arc(c, c, r, a, a + 0.93);
    ctx.stroke();
  }

  // Center crisp dot
  ctx.fillStyle = '#FFF2CC';
  ctx.beginPath();
  ctx.arc(c, c, 3.6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeChargeRing(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;

  ctx.strokeStyle = '#FF453A';
  ctx.lineWidth = 6;
  ctx.shadowColor = '#FF3B30';
  ctx.shadowBlur = 10;

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.18;
    ctx.beginPath();
    ctx.arc(c, c, size * 0.4, a, a + 1.55);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
