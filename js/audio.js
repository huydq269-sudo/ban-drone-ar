/**
 * Tong hop am thanh sung that ("doang doang"), co khi thay bang dan va hieu ung tran dau
 * bang WebAudio + DSP thuan (khong file ngoai, khong cham window o cap module).
 * createAudio() -> { unlock(), handleEvent(ev, pan), setMuted(bool), muted }
 */

const TWO_PI = Math.PI * 2;
const SHOT_VARIANTS = 5;
const SYNTH_SR = 44100;
const GUN_LEVEL = 0.95;
const CUE_NAMES = ['empty', 'thao', 'rutra', 'cam', 'sac', 'len'];
const COMBO_NOTES = [440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];

// ============================================================================
// 1. TIEN ICH DSP THUAN (on dinh tuyet doi, khong NaN, khong chia 0)
// ============================================================================

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function dbToLin(db) {
  return Math.pow(10, db / 20);
}

function sanitizeSr(sr) {
  return Number.isFinite(sr) && sr >= 8000 && sr <= 192000 ? Math.round(sr) : 44100;
}

function makeSeed(a, b, c) {
  let h = 2166136261 >>> 0;
  h = Math.imul(h ^ (a >>> 0), 16777619) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 16777619) >>> 0;
  h = Math.imul(h ^ (c >>> 0), 16777619) >>> 0;
  return h || 1;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Nhieu gan Gaussian chuan hoa dung RMS = 1.0, nam gon trong [-3, +3]
function randGauss(rng) {
  return (rng() + rng() + rng() - 1.5) * 2.0;
}

function createBiquad(type, sr, freq, q = 0.7071, gainDb = 0) {
  const flt = { type, sr, b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, z1: 0, z2: 0 };
  setBiquad(flt, freq, q, gainDb);
  return flt;
}

function setBiquad(flt, freq, q = 0.7071, gainDb = 0) {
  const sr = flt.sr;
  const f = clamp(freq, 15, sr * 0.44);
  const Q = clamp(q, 0.2, 24);
  const w0 = (TWO_PI * f) / sr;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * Q);

  let b0 = 1, b1 = 0, b2 = 0;
  let a0 = 1, a1 = 0, a2 = 0;

  if (flt.type === 'lowpass') {
    const omc = 1 - cosW0;
    b0 = omc * 0.5;
    b1 = omc;
    b2 = omc * 0.5;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (flt.type === 'highpass') {
    const opc = 1 + cosW0;
    b0 = opc * 0.5;
    b1 = -opc;
    b2 = opc * 0.5;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (flt.type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (flt.type === 'peaking') {
    const A = Math.pow(10, clamp(gainDb, -18, 18) / 40);
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  }

  const invA0 = 1 / (a0 || 1);
  flt.b0 = b0 * invA0;
  flt.b1 = b1 * invA0;
  flt.b2 = b2 * invA0;
  flt.a1 = a1 * invA0;
  flt.a2 = a2 * invA0;
}

function stepBiquad(flt, x) {
  const y = flt.b0 * x + flt.z1;
  flt.z1 = flt.b1 * x - flt.a1 * y + flt.z2;
  flt.z2 = flt.b2 * x - flt.a2 * y;
  return y;
}

function createOnePoleLP(sr, freq) {
  const f = clamp(freq, 5, sr * 0.45);
  return { a: 1 - Math.exp((-TWO_PI * f) / sr), y: 0 };
}

function stepOnePoleLP(flt, x) {
  flt.y += flt.a * (x - flt.y);
  return flt.y;
}

function softClip(x, drive = 1, bias = 0) {
  if (bias === 0) return Math.tanh(drive * x);
  return Math.tanh(drive * x + bias) - Math.tanh(bias);
}

function applyDcBlockerInPlace(buf, sr, fc = 24) {
  const R = Math.exp((-TWO_PI * clamp(fc, 5, 80)) / sr);
  let xPrev = 0;
  let yPrev = 0;
  for (let i = 0, n = buf.length; i < n; i++) {
    const x = buf[i];
    const y = x - xPrev + R * yPrev;
    xPrev = x;
    yPrev = y;
    buf[i] = y;
  }
}

// Cong huong kim loai tat nhanh: KHOA CUNG hang so tat <= 8.5 ms (khong bao gio ngan nhu chuong)
function addDampedModal(buf, startIdx, sr, freq, tauMs, amp, phase = 0) {
  const len = buf.length;
  const tauSec = clamp(tauMs, 1.0, 8.5) * 0.001;
  if (startIdx >= len || amp === 0 || freq <= 20 || freq >= sr * 0.45) return;

  const i0 = startIdx < 0 ? 0 : startIdx;
  const w = (TWO_PI * freq) / sr;
  const r = Math.exp(-1 / (tauSec * sr));
  const nMax = Math.ceil(tauSec * sr * 9.5) + 4;
  const nDur = Math.min(len - i0, nMax);
  if (nDur <= 0) return;

  const cr = r * Math.cos(w);
  const srw = r * Math.sin(w);
  const offset = i0 - startIdx;
  const a0 = offset > 0 ? amp * Math.pow(r, offset) : amp;
  const p0 = phase + w * offset;
  let re = a0 * Math.cos(p0);
  let im = a0 * Math.sin(p0);
  const atkSamp = Math.max(1, Math.min(nDur, Math.round(0.00018 * sr)));

  for (let n = 0; n < nDur; n++) {
    const env = n < atkSamp ? (n + 1) / atkSamp : 1;
    buf[i0 + n] += im * env;
    const nextRe = re * cr - im * srw;
    const nextIm = re * srw + im * cr;
    re = nextRe;
    im = nextIm;
  }
}

/**
 * Mot va cham co khi thuc te:
 * - Chum on tiep xuc 1.2..3.8 ms (bu do rong dai de dat dung muc danh dinh)
 * - Cong huong kim loai tat <= 8.5 ms va NHO HON chum on it nhat 8 dB
 * - Tuy chon than tram (150..400 Hz) cho cu dap bang dan / khoa nong
 */
function addImpactCluster(L, R, sr, rng, cfg) {
  const {
    timeMs,
    amp,
    pan = 0,
    modes = null,
    modeRatio = 0.24, // <= -12 dB so voi chum on tiep xuc
    noiseHz = 3600,
    noiseQ = 1.25,
    noiseDurMs = 2.4,
    noiseAmp = 1.0,
    bodyF0 = 0,
    bodyF1 = 0,
    bodyTauMs = 14,
    bodyAmp = 0,
    pitchScale = 1,
  } = cfg;

  const startIdx = Math.round((timeMs * 0.001) * sr);
  const len = L.length;
  if (startIdx >= len) return;

  const p = clamp(pan, -0.85, 0.85);
  const gL = Math.cos((p + 1) * Math.PI * 0.25);
  const gR = Math.sin((p + 1) * Math.PI * 0.25);

  // 1. Chum on tiep xuc 1..4 ms (chiem uu the it nhat +8 dB so voi cong huong)
  if (noiseAmp > 0) {
    const durMsClamped = clamp(noiseDurMs, 1.2, 3.8);
    const durSamp = Math.max(8, Math.round((durMsClamped * 0.001) * sr));
    const i0 = Math.max(0, startIdx);
    const nEnd = Math.min(len, startIdx + durSamp * 4);
    const bpL = createBiquad('bandpass', sr, noiseHz, noiseQ);
    const bpR = createBiquad('bandpass', sr, noiseHz * 1.03, noiseQ);
    const bw = Math.max(180, noiseHz / Math.max(0.4, noiseQ));
    const bwComp = Math.sqrt((sr * 0.5) / bw);
    const tauSamp = Math.max(3, durSamp * 0.45);
    const atkSamp = Math.max(1, Math.round(0.0002 * sr));

    for (let i = i0; i < nEnd; i++) {
      const k = i - startIdx;
      const env = (k < atkSamp ? (k + 1) / atkSamp : 1) * Math.exp(-k / tauSamp);
      const base = randGauss(rng);
      const xL = (base * 0.78 + randGauss(rng) * 0.22) * env;
      const xR = (base * 0.78 + randGauss(rng) * 0.22) * env;
      L[i] += stepBiquad(bpL, xL) * bwComp * amp * noiseAmp * gL;
      R[i] += stepBiquad(bpR, xR) * bwComp * amp * noiseAmp * gR;
    }
  }

  // 2. Cong huong kim loai tat nhanh (tau <= 8.5 ms, nho hon chum on >= 8 dB)
  if (modes && modes.length > 0 && modeRatio > 0) {
    let wSum = 0;
    for (let m = 0; m < modes.length; m++) wSum += modes[m].w || 1;
    const norm = wSum > 0 ? 1 / Math.sqrt(wSum) : 1;
    const modalGain = amp * noiseAmp * Math.min(0.28, modeRatio) * norm;

    for (let m = 0; m < modes.length; m++) {
      const md = modes[m];
      const f = md.f * pitchScale * (0.985 + rng() * 0.03);
      const tauMs = Math.min(8.5, md.tauMs * (0.9 + rng() * 0.16));
      const a = modalGain * (md.w || 1);
      const phL = rng() * TWO_PI;
      const phR = phL + (rng() - 0.5) * 0.6;
      addDampedModal(L, startIdx, sr, f, tauMs, a * gL, phL);
      addDampedModal(R, startIdx, sr, f, tauMs, a * gR, phR);
    }
  }

  // 3. Than va dap tram (dung cho tieng "COP" cam bang dan, khoa nong dap cu)
  if (bodyAmp > 0 && bodyF0 > 0) {
    const tauSec = clamp(bodyTauMs, 4, 24) * 0.001;
    const durSamp = Math.min(len - Math.max(0, startIdx), Math.ceil(tauSec * sr * 6.5));
    const tauPitch = Math.max(0.003, tauSec * 0.40);
    const atkSamp = Math.max(1, Math.round(0.00035 * sr));
    let phase = 0;

    for (let n = 0; n < durSamp; n++) {
      const idx = startIdx + n;
      if (idx < 0) continue;
      const t = n / sr;
      const f = bodyF1 + (bodyF0 - bodyF1) * Math.exp(-t / tauPitch);
      phase += (TWO_PI * f) / sr;
      const atk = n < atkSamp ? (n + 1) / atkSamp : 1;
      const env = atk * Math.exp(-t / tauSec);
      const val = softClip(Math.sin(phase) * env, 1.45, 0.14) * amp * bodyAmp;
      L[idx] += val * gL;
      R[idx] += val * gR;
    }
  }
}

// Ma sat hat (stick-slip) cho bang dan truot hoc & quy lat truot ray thep
function addFrictionSlide(L, R, sr, rng, cfg) {
  const {
    startMs,
    durMs,
    f0,
    f1,
    q = 1.5,
    grainHz = 120,
    amp = 0.45,
    pan = 0,
    crescendo = 0,
  } = cfg;

  const len = L.length;
  const i0 = Math.max(0, Math.round((startMs * 0.001) * sr));
  const durSamp = Math.max(16, Math.round((durMs * 0.001) * sr));
  const i1 = Math.min(len, i0 + durSamp);
  if (i0 >= i1) return;

  const p = clamp(pan, -0.85, 0.85);
  const gL = Math.cos((p + 1) * Math.PI * 0.25);
  const gR = Math.sin((p + 1) * Math.PI * 0.25);

  const bpL = createBiquad('bandpass', sr, f0, q);
  const bpR = createBiquad('bandpass', sr, f0 * 1.04, q);
  const texLp = createOnePoleLP(sr, 260);

  const bw0 = Math.max(200, ((f0 + f1) * 0.5) / Math.max(0.4, q));
  const bwComp = Math.sqrt((sr * 0.5) / bw0);

  let grainEnv = 0;
  const grainDecay = Math.exp(-1 / (0.0028 * sr));
  const grainProb = clamp(grainHz / sr, 0.0002, 0.05);
  const atkSamp = Math.max(8, Math.round(durSamp * 0.14));
  const relSamp = Math.max(8, Math.round(durSamp * 0.16));

  for (let i = i0; i < i1; i++) {
    const n = i - i0;
    const prog = n / durSamp;
    if ((n & 15) === 0) {
      const fc = f0 + (f1 - f0) * prog;
      setBiquad(bpL, fc, q);
      setBiquad(bpR, fc * 1.04, q);
    }
    if (rng() < grainProb) {
      grainEnv = Math.min(1.5, grainEnv + 0.5 + rng() * 0.7);
    }
    grainEnv *= grainDecay;

    const tex = 0.36 + 0.64 * stepOnePoleLP(texLp, grainEnv);
    let env = 1;
    if (n < atkSamp) env *= n / atkSamp;
    if (n > durSamp - relSamp) env *= (durSamp - n) / relSamp;
    if (crescendo !== 0) env *= clamp(1 + crescendo * (prog - 0.5), 0.3, 1.8);

    const base = randGauss(rng);
    const xL = (base * 0.8 + randGauss(rng) * 0.2) * env * tex;
    const xR = (base * 0.8 + randGauss(rng) * 0.2) * env * tex;
    L[i] += stepBiquad(bpL, xL) * bwComp * amp * gL;
    R[i] += stepBiquad(bpR, xR) * bwComp * amp * gR;
  }
}

function addCloseFoleyRoom(L, R, sr, wet = 0.12) {
  const len = L.length;
  const srcL = new Float32Array(L);
  const srcR = new Float32Array(R);
  const lpL = createOnePoleLP(sr, 2800);
  const lpR = createOnePoleLP(sr, 2600);
  for (let i = 0; i < len; i++) {
    srcL[i] = stepOnePoleLP(lpL, srcL[i]);
    srcR[i] = stepOnePoleLP(lpR, srcR[i]);
  }
  const tapsL = [[5.2, 0.40], [10.4, -0.26], [16.5, 0.16]];
  const tapsR = [[6.1, -0.38], [11.9, 0.25], [18.3, -0.15]];
  for (let k = 0; k < tapsL.length; k++) {
    const dL = Math.round((tapsL[k][0] * 0.001) * sr);
    const gL = tapsL[k][1] * wet;
    for (let i = dL; i < len; i++) L[i] += srcR[i - dL] * gL;
    const dR = Math.round((tapsR[k][0] * 0.001) * sr);
    const gR = tapsR[k][1] * wet;
    for (let i = dR; i < len; i++) R[i] += srcL[i - dR] * gR;
  }
}

function finalizeStereo(L, R, sr, targetPeak, fadeOutMs) {
  const len = L.length;
  if (len === 0) return { L, R };

  applyDcBlockerInPlace(L, sr, 24);
  applyDcBlockerInPlace(R, sr, 24);

  const fadeSamp = Math.min(Math.floor(len * 0.3), Math.max(8, Math.round((fadeOutMs * 0.001) * sr)));
  const fadeStart = len - fadeSamp;
  for (let i = 0; i < fadeSamp; i++) {
    const g = 0.5 * (1 + Math.cos((Math.PI * (i + 1)) / fadeSamp));
    L[fadeStart + i] *= g;
    R[fadeStart + i] *= g;
  }
  L[len - 1] = 0;
  R[len - 1] = 0;

  let peak = 0;
  for (let i = 0; i < len; i++) {
    const vl = Number.isFinite(L[i]) ? L[i] : 0;
    const vr = Number.isFinite(R[i]) ? R[i] : 0;
    L[i] = vl;
    R[i] = vr;
    const a = Math.abs(vl);
    const b = Math.abs(vr);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }

  if (peak > 1e-9) {
    const sc = targetPeak / peak;
    for (let i = 0; i < len; i++) {
      L[i] *= sc;
      R[i] *= sc;
    }
  }

  L[len - 1] = 0;
  R[len - 1] = 0;
  return { L, R };
}

// ============================================================================
// 2. TONG HOP PHAT SUNG THAT ("DOANG... AM") - 4 LOP, CAN BANG 4 DAI & DUOI VANG
// ============================================================================

const SHOT_VARIATIONS = [
  { pitch: 1.000, flt: 1.000, mechShift: -1.2, shellAmp: 0.026, shellStart: 196, tailTau: 0.112 },
  { pitch: 1.032, flt: 1.040, mechShift: +1.8, shellAmp: 0.014, shellStart: 224, tailTau: 0.109 },
  { pitch: 0.968, flt: 0.955, mechShift: -2.0, shellAmp: 0.030, shellStart: 185, tailTau: 0.115 },
  { pitch: 1.018, flt: 0.975, mechShift: +0.9, shellAmp: 0.012, shellStart: 242, tailTau: 0.110 },
  { pitch: 0.984, flt: 1.030, mechShift: +2.2, shellAmp: 0.024, shellStart: 210, tailTau: 0.113 },
];

function synthShot(variantIdx, sr) {
  const sampleRate = sanitizeSr(sr);
  const vIdx = ((variantIdx % SHOT_VARIATIONS.length) + SHOT_VARIATIONS.length) % SHOT_VARIATIONS.length;
  const vari = SHOT_VARIATIONS[vIdx];

  const durSec = 0.52;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const dryMono = new Float32Array(len);

  const rngCrack = mulberry32(makeSeed(11, vIdx, 101));
  const rngBody = mulberry32(makeSeed(22, vIdx, 202));
  const rngMech = mulberry32(makeSeed(33, vIdx, 303));
  const rngTail = mulberry32(makeSeed(44, vIdx, 404));

  const srNorm = Math.sqrt(sampleRate / 44100);
  const nyq = sampleRate * 0.5;

  // --- LOP 1: NO DANH DAU NONG (0..15 ms, len dinh trong 0..2 ms, cuc gat) ---
  const crackLen = Math.min(len, Math.round(0.042 * sampleRate));
  const crackAtk = Math.max(1, Math.round(0.00035 * sampleRate));
  const crackHiHp = createBiquad('highpass', sampleRate, 3800 * vari.flt, 0.7071);
  const crackHiLp = createBiquad('lowpass', sampleRate, Math.min(14500, sampleRate * 0.42), 0.7071);
  const crackMidHp = createBiquad('highpass', sampleRate, 1150 * vari.flt, 0.7071);
  const crackMidLp = createBiquad('lowpass', sampleRate, 3850 * vari.flt, 0.7071);
  const popHp = createBiquad('highpass', sampleRate, 280, 0.7071);
  const reflDelay = Math.round(0.00125 * sampleRate);

  for (let i = 0; i < crackLen; i++) {
    const t = i / sampleRate;
    const atk = i < crackAtk ? (i + 1) / crackAtk : 1;
    const env = atk * Math.exp(-t / 0.0058);
    const popEnv = atk * Math.exp(-t / 0.0014);

    const n0 = randGauss(rngCrack) * srNorm;
    const nSpiky = n0 * (0.74 + 0.26 * Math.min(2.6, n0 * n0));

    const hi = stepBiquad(crackHiLp, stepBiquad(crackHiHp, nSpiky)) * 1.44 * env;
    const mid = stepBiquad(crackMidLp, stepBiquad(crackMidHp, nSpiky)) * 2.68 * env;
    const pop = stepBiquad(popHp, nSpiky) * 0.42 * popEnv;
    const side = randGauss(rngCrack) * 0.14 * env;

    const vL = hi + mid + pop + side;
    const vR = hi + mid + pop - side;
    L[i] += vL;
    R[i] += vR;
    dryMono[i] += (vL + vR) * 0.5;

    const j = i + reflDelay;
    if (j < len) {
      L[j] += (hi + mid) * 0.10;
      R[j] += (hi + mid) * 0.14;
    }
  }

  // --- LOP 2: NO REN (0..140 ms): tram tut 190->35 Hz + nhieu 200..900 Hz + 1k..3.6k Hz qua tanh ---
  const roarLen = Math.min(len, Math.round(0.185 * sampleRate));
  const roarFadeStart = Math.floor(roarLen * 0.76);
  const roarFadeLen = Math.max(1, roarLen - roarFadeStart);

  // 2A. Than tram (< 250 Hz + hoa am 250..700 Hz qua tanh lech doi xung)
  const lowAtk = Math.max(1, Math.round(0.00055 * sampleRate));
  const lowRumbleHp = createBiquad('highpass', sampleRate, 56, 0.7071);
  const lowRumbleLp = createBiquad('lowpass', sampleRate, 235 * vari.pitch, 0.75);
  const lowOutHp = createBiquad('highpass', sampleRate, 46, 0.7071);

  // 2B. Ren trung-tram (200..920 Hz, qua bao hoa tanh cho gan)
  const midLowHp = createBiquad('highpass', sampleRate, 245 * vari.flt, 0.7071);
  const midLowLp = createBiquad('lowpass', sampleRate, 920 * vari.flt, 0.75);

  // 2C. Gan trung-cao (1050..3600 Hz)
  const barkHp = createBiquad('highpass', sampleRate, 1050 * vari.flt, 0.7071);
  const barkLp = createBiquad('lowpass', sampleRate, 3600 * vari.flt, 0.75);

  const fStart = 190 * vari.pitch;
  const fEnd = 35 * vari.pitch;
  let phaseLow = 0;

  for (let i = 0; i < roarLen; i++) {
    const t = i / sampleRate;
    const fade = i >= roarFadeStart ? 0.5 * (1 + Math.cos(Math.PI * ((i - roarFadeStart) / roarFadeLen))) : 1;

    // 2A: song tram tut nhanh 190 -> 35 Hz + on tram 56..235 Hz
    const f = fEnd + (fStart - fEnd) * Math.exp(-t / 0.011);
    phaseLow += (TWO_PI * f) / sampleRate;
    const atkLow = i < lowAtk ? (i + 1) / lowAtk : 1;
    const envLow = atkLow * Math.exp(-t / 0.025) * fade;

    const nLow = stepBiquad(lowRumbleLp, stepBiquad(lowRumbleHp, randGauss(rngBody) * srNorm)) * 3.8;
    const rawLow = (Math.sin(phaseLow) * 0.62 + nLow) * envLow;
    const satLow = stepBiquad(lowOutHp, softClip(rawLow, 1.95, 0.16)) * 1.26;

    // 2B: nhieu loc 245..920 Hz qua bao hoa tanh
    const envRoar = atkLow * (0.72 * Math.exp(-t / 0.021) + 0.28 * Math.exp(-t / 0.068)) * fade;
    const nMid = randGauss(rngBody) * srNorm;
    const midBand = stepBiquad(midLowLp, stepBiquad(midLowHp, nMid)) * 4.35;
    const satRoar = softClip(midBand * envRoar, 1.85, 0.10) * 0.88;

    // 2C: gan 1k..3.6k Hz
    const envBark = atkLow * (0.76 * Math.exp(-t / 0.016) + 0.24 * Math.exp(-t / 0.055)) * fade;
    const nHi = randGauss(rngBody) * srNorm;
    const barkBand = stepBiquad(barkLp, stepBiquad(barkHp, nHi)) * 2.22;
    const satBark = softClip(barkBand * envBark, 1.30, 0.05) * 0.72;

    const side = randGauss(rngBody) * 0.08 * envRoar;
    const sum = satLow + satRoar + satBark;
    L[i] += sum + side;
    R[i] += sum - side;
    dryMono[i] += sum;
  }

  // --- LOP 3: CO KHI (khoa nong giat 2..4.5 kHz cuc ngan -19..-21 dB + vo dan roi tre 180..250 ms) ---
  const boltBackMs = 21.5 + vari.mechShift;
  const boltFwdMs = 57.5 + vari.mechShift * 0.7;

  addImpactCluster(L, R, sampleRate, rngMech, {
    timeMs: boltBackMs,
    amp: 0.125, // ~ -19 dB so voi dinh
    pan: 0.15,
    modes: [
      { f: 2480, tauMs: 5.2, w: 0.9 },
      { f: 3420, tauMs: 4.4, w: 1.0 },
      { f: 4290, tauMs: 3.4, w: 0.7 },
    ],
    modeRatio: 0.20,
    noiseHz: 3300,
    noiseQ: 1.4,
    noiseDurMs: 2.0,
    noiseAmp: 1.0,
    pitchScale: vari.flt,
  });

  addImpactCluster(L, R, sampleRate, rngMech, {
    timeMs: boltFwdMs,
    amp: 0.105, // ~ -21 dB so voi dinh
    pan: 0.12,
    modes: [
      { f: 2680, tauMs: 5.5, w: 0.9 },
      { f: 3690, tauMs: 4.2, w: 1.0 },
      { f: 4460, tauMs: 3.2, w: 0.65 },
    ],
    modeRatio: 0.20,
    noiseHz: 3600,
    noiseQ: 1.5,
    noiseDurMs: 2.2,
    noiseAmp: 1.0,
    pitchScale: vari.flt,
  });

  // Vo dan roi leng keng rat nhe (-29..-34 dB, 2..3 lan nay, ngau nhien)
  let shellT = vari.shellStart;
  const bounces = vIdx % 2 === 0 ? 3 : 2;
  for (let b = 0; b < bounces; b++) {
    const bAmp = vari.shellAmp * Math.pow(0.68, b);
    addImpactCluster(L, R, sampleRate, rngMech, {
      timeMs: shellT,
      amp: bAmp,
      pan: 0.35 + rngMech() * 0.25,
      modes: [
        { f: 6150 + b * 240, tauMs: 6.2, w: 0.9 },
        { f: 8320 - b * 180, tauMs: 4.8, w: 1.0 },
        { f: 10400 + b * 160, tauMs: 3.6, w: 0.6 },
      ],
      modeRatio: 0.26,
      noiseHz: 7600,
      noiseQ: 1.6,
      noiseDurMs: 1.4,
      noiseAmp: 1.0,
      pitchScale: 0.96 + rngMech() * 0.08,
    });
    shellT += 48 + rngMech() * 28;
  }

  // --- LOP 4: DUOI VANG HAI TAI KHAC NHAU (phan xa som + duoi vang toi dan 120..450 ms) ---
  // Phan xa som tu khong gian ngoai troi / phong rong (hai tai lech thoi gian)
  const erLp = createOnePoleLP(sampleRate, 2200);
  const erSrc = new Float32Array(len);
  for (let i = 0; i < len; i++) erSrc[i] = stepOnePoleLP(erLp, dryMono[i]);

  const tapsL = [[9.4, 0.085], [16.8, -0.062], [25.6, 0.044], [36.2, -0.030]];
  const tapsR = [[11.2, -0.082], [19.1, 0.058], [28.9, -0.042], [39.8, 0.028]];
  for (let k = 0; k < tapsL.length; k++) {
    const dL = Math.round((tapsL[k][0] * 0.001) * sampleRate);
    const gL = tapsL[k][1];
    for (let i = dL; i < len; i++) L[i] += erSrc[i - dL] * gL;
    const dR = Math.round((tapsR[k][0] * 0.001) * sampleRate);
    const gR = tapsR[k][1];
    for (let i = dR; i < len; i++) R[i] += erSrc[i - dR] * gR;
  }

  // Duoi vang khuoc tan hai tai toi dan: 20ms -6dB, 50ms -12dB, 100ms -17dB, 140ms -21dB, 250ms -30dB, 400ms -40dB
  const tailHpL = createBiquad('highpass', sampleRate, 118, 0.7071);
  const tailHpR = createBiquad('highpass', sampleRate, 124, 0.7071);
  const tailLpL = createBiquad('lowpass', sampleRate, 2800, 0.7071);
  const tailLpR = createBiquad('lowpass', sampleRate, 2650, 0.7071);

  const tailTau = vari.tailTau;
  let bwCompL = 1;
  let bwCompR = 1;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    if ((i & 7) === 0) {
      const fcL = 385 + 2450 * Math.exp(-t / 0.095);
      const fcR = 365 + 2350 * Math.exp(-t / 0.098);
      setBiquad(tailLpL, fcL, 0.7071);
      setBiquad(tailLpR, fcR, 0.7071);
      bwCompL = Math.sqrt(nyq / Math.max(240, fcL - 118));
      bwCompR = Math.sqrt(nyq / Math.max(240, fcR - 124));
    }

    const rise = 1 - Math.exp(-t / 0.008);
    const envTail = rise * 0.42 * Math.exp(-t / tailTau);

    const nM = randGauss(rngTail);
    const nL = nM * 0.30 + randGauss(rngTail) * 0.954;
    const nR = nM * 0.30 + randGauss(rngTail) * 0.954;

    const yL = stepBiquad(tailLpL, stepBiquad(tailHpL, nL)) * bwCompL * envTail;
    const yR = stepBiquad(tailLpR, stepBiquad(tailHpR, nR)) * bwCompR * envTail;
    L[i] += yL;
    R[i] += yR;
  }

  return finalizeStereo(L, R, sampleRate, 0.95, 45);
}

// ============================================================================
// 2B. CHUONG CUA HAI BE: SET (nut roi + ho quang ret ret + am ren) va LUA (phut lua + dam)
// Dai chinh 500..3500 Hz: loa dien thoai khong phat noi duoi 400 Hz, tieng dat o do thi nghe nhu mat
// ============================================================================

const SET_BIEN = [
  { cao: 1.00, mau: 1 }, { cao: 1.09, mau: 2 }, { cao: 0.92, mau: 3 }, { cao: 1.04, mau: 4 },
];

function synthSet(v, sr) {
  const { cao, mau } = SET_BIEN[v % SET_BIEN.length];
  const len = Math.round(0.36 * sr), L = new Float32Array(len), R = new Float32Array(len);
  const rng = mulberry32(makeSeed(818, mau, 77));

  // 1. Nut: khong khi bi xe trong 5 ms dau
  const nutHp = createBiquad('highpass', sr, 750, 0.7071), nutLp = createBiquad('lowpass', sr, 8200, 0.7071);
  // 2. Ho quang: chuoi tia danh khong deu, moi tia dap vao ba khoang vang
  const vang = [[880, 2.6, 1.0], [1750, 2.8, 1.05], [3150, 2.4, 0.62]].map(([f, q, a]) => [createBiquad('bandpass', sr, f * cao, q), a]);
  let tiaKe = 0.0015, tia = 0;
  // 3. Dien u: rang cua gan vo, chi lay hoa am tren
  const uHp = createBiquad('highpass', sr, 420, 0.7071), uLp = createBiquad('lowpass', sr, 2400, 0.7071);
  let pha = 0, phaDam = 0;
  // 4. Am ren phia sau, hai tai khac nhau
  const renL = createBiquad('lowpass', sr, 1800, 0.7071), renR = createBiquad('lowpass', sr, 1700, 0.7071), renHp = createBiquad('highpass', sr, 170, 0.7071);
  let cuon = 1, cuonDich = 1;

  for (let i = 0; i < len; i++) {
    const t = i / sr, atk = Math.min(1, t / 0.00025);
    const nut = stepBiquad(nutLp, stepBiquad(nutHp, randGauss(rng))) * atk * Math.exp(-t / 0.0052) * 1.5;

    if (t >= tiaKe && t < 0.24) {
      tia = (0.45 + rng() * 0.85) * Math.exp(-t / 0.085);
      tiaKe = t + (0.0042 + 0.030 * t) * (0.55 + rng() * 0.95);
    }
    tia *= 1 - 1 / (0.0013 * sr);
    const dap = randGauss(rng) * tia;
    let hq = 0;
    for (const [flt, a] of vang) hq += stepBiquad(flt, dap) * a;
    hq = softClip(hq * 3.4, 1.7) * 0.72;

    pha = (pha + (128 - 90 * t) * cao / sr) % 1;
    const u = softClip(stepBiquad(uLp, stepBiquad(uHp, pha * 2 - 1)) * 2.6 * (0.55 + 0.45 * Math.min(1, tia * 4)), 1.6) * Math.min(1, t / 0.003) * Math.exp(-t / 0.062) * 0.42;

    phaDam += TWO_PI * (120 + 470 * Math.exp(-t / 0.016)) * cao / sr;
    const dam = softClip(Math.sin(phaDam) * atk * Math.exp(-t / 0.034), 2.6, 0.12) * 0.62;

    if ((i & 7) === 0) {
      const fc = 420 + 1900 * Math.exp(-t / 0.09);
      setBiquad(renL, fc, 0.7071); setBiquad(renR, fc * 0.94, 0.7071);
      if ((i & 1023) === 0) cuonDich = 0.45 + rng() * 0.95;
      cuon += (cuonDich - cuon) * 0.012;
    }
    const nen = stepBiquad(renHp, randGauss(rng)), env = (1 - Math.exp(-t / 0.009)) * Math.exp(-t / 0.105) * cuon * 0.95;
    const giua = nut + hq + u + dam;
    L[i] = giua + stepBiquad(renL, nen + randGauss(rng) * 0.6) * env;
    R[i] = giua + stepBiquad(renR, nen + randGauss(rng) * 0.6) * env;
  }
  return finalizeStereo(L, R, sr, 0.95, 60);
}

function synthLua(v, sr) {
  const cao = v ? 0.92 : 1.04;
  const len = Math.round(0.56 * sr), L = new Float32Array(len), R = new Float32Array(len);
  const rng = mulberry32(makeSeed(919, v + 1, 55));
  const phutL = createBiquad('bandpass', sr, 500, 0.75), phutR = createBiquad('bandpass', sr, 500, 0.75), xiHp = createBiquad('highpass', sr, 2100, 0.7071);
  let phaDam = 0, liem = 1, liemDich = 1;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    if ((i & 7) === 0) {
      const fc = (420 + 1650 * Math.min(1, t / 0.055) * Math.exp(-Math.max(0, t - 0.055) / 0.16)) * cao;
      setBiquad(phutL, fc, 0.75); setBiquad(phutR, fc * 1.06, 0.75);
      if ((i & 511) === 0) liemDich = 0.5 + rng() * 0.9; // lua liem phan phat
      liem += (liemDich - liem) * 0.03;
    }
    const env = Math.min(1, t / 0.011) * (0.72 * Math.exp(-t / 0.10) + 0.28 * Math.exp(-t / 0.24)) * liem;
    const nen = randGauss(rng), l = softClip(stepBiquad(phutL, nen + randGauss(rng) * 0.5) * env * 3.6, 1.7, 0.08), r = softClip(stepBiquad(phutR, nen + randGauss(rng) * 0.5) * env * 3.6, 1.7, 0.08);
    phaDam += TWO_PI * (62 + 330 * Math.exp(-t / 0.03)) * cao / sr;
    const dam = softClip(Math.sin(phaDam) * Math.min(1, t / 0.001) * Math.exp(-t / 0.075), 2.8, 0.15) * 0.6;
    const xi = stepBiquad(xiHp, randGauss(rng)) * Math.min(1, t / 0.006) * Math.exp(-t / 0.05) * 0.2;
    L[i] = l + dam + xi; R[i] = r + dam + xi;
  }
  return finalizeStereo(L, R, sr, 0.95, 120);
}

/** Tieng canh lap vong 1 giay, dau cuoi noi lien nhau. canh: sau nhip vo phanh phach. ong: re re */
function synthCanh(kieu, sr) {
  const len = sr, L = new Float32Array(len), R = new Float32Array(len), rng = mulberry32(makeSeed(727, kieu === 'ong' ? 2 : 1, 31));
  const loc = createBiquad('bandpass', sr, 760, 0.8), vai = createBiquad('highpass', sr, 260, 0.7071), tran = createBiquad('lowpass', sr, 2100, 0.7071);
  let dinh = 0;
  for (let vong = 0; vong < 2; vong++) { // vong dau chi de bo loc chay on dinh, vong sau moi ghi
    for (let i = 0; i < len; i++) {
      const t = i / sr; let v;
      if (kieu === 'ong') {
        const f = t * 176 % 1, h = t * 178 % 1;
        v = stepBiquad(tran, stepBiquad(vai, softClip((f * 2 - 1) + (h * 2 - 1) * 0.7, 1.6))) * (0.8 + 0.2 * Math.sin(TWO_PI * 11 * t));
      } else {
        const u = t * 6 % 1, vo = Math.min(1, u / 0.16) * Math.exp(-Math.max(0, u - 0.16) / 0.17) * (1 - u) ** 0.5;
        if ((i & 7) === 0) setBiquad(loc, 1250 - 700 * u, 0.8);
        v = stepBiquad(loc, randGauss(rng)) * vo * 2 + Math.sin(TWO_PI * 210 * t) * vo * vo * 0.35;
      }
      if (vong) { L[i] = R[i] = v; dinh = Math.max(dinh, Math.abs(v)); }
    }
  }
  for (let i = 0; i < len; i++) L[i] = R[i] = L[i] / dinh * 0.9;
  return { L, R };
}

// ============================================================================
// 3. TONG HOP 6 NHIP CO KHI THAY BANG DAN & HET DAN (KHONG NGAN CHUONG)
// ============================================================================

function synthCue(ten, sr) {
  const sampleRate = sanitizeSr(sr);
  const key = CUE_NAMES.includes(ten) ? ten : 'empty';
  const keyIdx = CUE_NAMES.indexOf(key) + 1;
  const rng = mulberry32(makeSeed(900, keyIdx, 777));

  if (key === 'empty') {
    // Kim hoa dap buong rong: "tach" kho, gon (60 ms)
    const len = Math.max(64, Math.round(0.060 * sampleRate));
    const L = new Float32Array(len);
    const R = new Float32Array(len);

    // Lay co nha
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 0.3,
      amp: 0.30,
      pan: 0.05,
      modes: [{ f: 3450, tauMs: 3.5, w: 0.8 }, { f: 5100, tauMs: 2.8, w: 0.6 }],
      modeRatio: 0.22,
      noiseHz: 4400,
      noiseQ: 1.6,
      noiseDurMs: 1.4,
      noiseAmp: 1.0,
    });
    // Kim hoa dap chinh
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 3.6,
      amp: 1.0,
      pan: 0.08,
      modes: [
        { f: 1850, tauMs: 6.5, w: 0.7 },
        { f: 2780, tauMs: 5.5, w: 1.0 },
        { f: 3920, tauMs: 4.5, w: 0.8 },
        { f: 5280, tauMs: 3.2, w: 0.5 },
      ],
      modeRatio: 0.24,
      noiseHz: 3700,
      noiseQ: 1.25,
      noiseDurMs: 2.3,
      noiseAmp: 1.0,
      bodyF0: 320,
      bodyF1: 180,
      bodyTauMs: 6.0,
      bodyAmp: 0.28,
    });
    // Nay nhe
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 7.4,
      amp: 0.32,
      pan: 0.12,
      modes: [{ f: 3150, tauMs: 4.5, w: 0.9 }, { f: 4650, tauMs: 3.4, w: 0.6 }],
      modeRatio: 0.22,
      noiseHz: 4600,
      noiseQ: 1.7,
      noiseDurMs: 1.5,
      noiseAmp: 1.0,
    });

    addCloseFoleyRoom(L, R, sampleRate, 0.09);
    return finalizeStereo(L, R, sampleRate, 0.54, 10);
  }

  if (key === 'thao') {
    // Bam lay nha bang dan: "cach" kep gon (90 ms)
    const len = Math.max(64, Math.round(0.090 * sampleRate));
    const L = new Float32Array(len);
    const R = new Float32Array(len);

    addFrictionSlide(L, R, sampleRate, rng, {
      startMs: 0, durMs: 12, f0: 2100, f1: 3000, q: 1.6, grainHz: 140, amp: 0.14, pan: -0.06,
    });
    // Click 1: an nut lay
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 3.2,
      amp: 0.72,
      pan: -0.06,
      modes: [
        { f: 2240, tauMs: 6.2, w: 0.85 },
        { f: 3320, tauMs: 5.0, w: 1.0 },
        { f: 4580, tauMs: 3.8, w: 0.65 },
      ],
      modeRatio: 0.24,
      noiseHz: 3400,
      noiseQ: 1.35,
      noiseDurMs: 2.2,
      noiseAmp: 1.0,
      bodyF0: 300,
      bodyF1: 175,
      bodyTauMs: 6.0,
      bodyAmp: 0.22,
    });
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 6.4,
      amp: 0.28,
      pan: -0.03,
      modes: [{ f: 3100, tauMs: 4.5, w: 0.9 }],
      modeRatio: 0.22,
      noiseHz: 4200,
      noiseQ: 1.7,
      noiseDurMs: 1.4,
      noiseAmp: 1.0,
    });
    // Click 2: lay nha khe + bang dan tut nhe
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 30.0,
      amp: 1.0,
      pan: 0.08,
      modes: [
        { f: 1960, tauMs: 7.0, w: 0.8 },
        { f: 2940, tauMs: 5.8, w: 1.0 },
        { f: 4120, tauMs: 4.5, w: 0.75 },
      ],
      modeRatio: 0.24,
      noiseHz: 3650,
      noiseQ: 1.25,
      noiseDurMs: 2.6,
      noiseAmp: 1.0,
      bodyF0: 340,
      bodyF1: 195,
      bodyTauMs: 8.5,
      bodyAmp: 0.34,
    });
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 34.8,
      amp: 0.42,
      pan: 0.03,
      modes: [{ f: 520, tauMs: 7.5, w: 0.85 }, { f: 1120, tauMs: 5.5, w: 0.6 }],
      modeRatio: 0.24,
      noiseHz: 1850,
      noiseQ: 1.1,
      noiseDurMs: 3.4,
      noiseAmp: 1.0,
    });

    addCloseFoleyRoom(L, R, sampleRate, 0.11);
    return finalizeStereo(L, R, sampleRate, 0.56, 12);
  }

  if (key === 'rutra') {
    // Bang dan truot ra: ma sat rao rao 115 ms -> cu khuc thoat khoi hoc (225 ms)
    const len = Math.max(64, Math.round(0.225 * sampleRate));
    const L = new Float32Array(len);
    const R = new Float32Array(len);

    addFrictionSlide(L, R, sampleRate, rng, {
      startMs: 0, durMs: 118, f0: 960, f1: 1950, q: 1.3, grainHz: 118, amp: 0.46, pan: -0.06, crescendo: 0.45,
    });
    addFrictionSlide(L, R, sampleRate, rng, {
      startMs: 6, durMs: 110, f0: 2600, f1: 4200, q: 1.7, grainHz: 155, amp: 0.24, pan: 0.05, crescendo: 0.50,
    });
    // Gan ma sat quet mep hoc
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 44, amp: 0.24, pan: -0.04,
      modes: [{ f: 480, tauMs: 6.5, w: 0.9 }, { f: 1450, tauMs: 4.8, w: 0.5 }],
      modeRatio: 0.22, noiseHz: 1750, noiseQ: 1.3, noiseDurMs: 3.0, noiseAmp: 1.0,
    });
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 82, amp: 0.28, pan: -0.02,
      modes: [{ f: 520, tauMs: 6.5, w: 0.9 }, { f: 1850, tauMs: 5.0, w: 0.5 }],
      modeRatio: 0.22, noiseHz: 1950, noiseQ: 1.4, noiseDurMs: 2.8, noiseAmp: 1.0,
    });
    // Cu khuc roi khoi hoc
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 118.0,
      amp: 0.98,
      pan: -0.08,
      modes: [
        { f: 340, tauMs: 8.2, w: 0.9 },
        { f: 680, tauMs: 6.8, w: 0.8 },
        { f: 1740, tauMs: 5.5, w: 0.55 },
        { f: 2950, tauMs: 4.5, w: 0.45 },
      ],
      modeRatio: 0.24,
      noiseHz: 1550,
      noiseQ: 1.0,
      noiseDurMs: 3.8,
      noiseAmp: 1.0,
      bodyF0: 255,
      bodyF1: 140,
      bodyTauMs: 16.0,
      bodyAmp: 0.62,
    });
    // Lay bat ve sau khi bang thoat han
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 127.5,
      amp: 0.52,
      pan: 0.10,
      modes: [{ f: 2480, tauMs: 6.0, w: 0.9 }, { f: 3680, tauMs: 4.8, w: 0.8 }],
      modeRatio: 0.22,
      noiseHz: 3800,
      noiseQ: 1.5,
      noiseDurMs: 2.2,
      noiseAmp: 1.0,
    });

    addCloseFoleyRoom(L, R, sampleRate, 0.12);
    return finalizeStereo(L, R, sampleRate, 0.62, 22);
  }

  if (key === 'cam') {
    // Dong bang moi: truot ngan 36 ms -> "COP" chac tay (than 150..400 Hz, to nhat trong cac nhip) -> lay khop sau 14 ms (255 ms)
    const len = Math.max(64, Math.round(0.255 * sampleRate));
    const L = new Float32Array(len);
    const R = new Float32Array(len);

    addFrictionSlide(L, R, sampleRate, rng, {
      startMs: 0, durMs: 37, f0: 1150, f1: 2650, q: 1.35, grainHz: 135, amp: 0.36, pan: -0.05, crescendo: 0.8,
    });

    // Cu dap "COP" chac tay
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 36.5,
      amp: 1.20,
      pan: 0.0,
      modes: [
        { f: 240, tauMs: 8.5, w: 1.0 },
        { f: 390, tauMs: 7.5, w: 0.9 },
        { f: 1450, tauMs: 6.0, w: 0.55 },
        { f: 2650, tauMs: 5.0, w: 0.50 },
      ],
      modeRatio: 0.24,
      noiseHz: 1380,
      noiseQ: 0.85,
      noiseDurMs: 3.8,
      noiseAmp: 1.0,
      bodyF0: 360,
      bodyF1: 155,
      bodyTauMs: 20.0,
      bodyAmp: 1.10,
    });
    // Chan dong thu cap cua than sung
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 40.0,
      amp: 0.64,
      pan: -0.04,
      modes: [{ f: 310, tauMs: 8.0, w: 0.9 }, { f: 2150, tauMs: 5.2, w: 0.55 }],
      modeRatio: 0.22,
      noiseHz: 2100,
      noiseQ: 1.15,
      noiseDurMs: 3.2,
      noiseAmp: 1.0,
      bodyF0: 255,
      bodyF1: 148,
      bodyTauMs: 14.0,
      bodyAmp: 0.50,
    });
    // Lay khoa bat khop (51 ms + nay 54.5 ms)
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 51.0,
      amp: 0.88,
      pan: 0.11,
      modes: [
        { f: 2380, tauMs: 7.2, w: 0.9 },
        { f: 3420, tauMs: 5.8, w: 1.0 },
        { f: 4680, tauMs: 4.2, w: 0.7 },
      ],
      modeRatio: 0.24,
      noiseHz: 3950,
      noiseQ: 1.35,
      noiseDurMs: 2.5,
      noiseAmp: 1.0,
      bodyF0: 370,
      bodyF1: 215,
      bodyTauMs: 8.0,
      bodyAmp: 0.28,
    });
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 54.6,
      amp: 0.36,
      pan: 0.14,
      modes: [{ f: 2940, tauMs: 5.5, w: 0.85 }, { f: 4280, tauMs: 4.0, w: 0.65 }],
      modeRatio: 0.22,
      noiseHz: 4700,
      noiseQ: 1.6,
      noiseDurMs: 1.7,
      noiseAmp: 1.0,
    });

    addCloseFoleyRoom(L, R, sampleRate, 0.14);
    for (let i = 0; i < len; i++) {
      L[i] = softClip(L[i], 1.45, 0.08);
      R[i] = softClip(R[i], 1.45, 0.08);
    }
    return finalizeStereo(L, R, sampleRate, 0.92, 26);
  }

  if (key === 'sac') {
    // Keo quy lat "roet" ve sau: ray thep truot + lo xo + cham cu (145 ms)
    const len = Math.max(64, Math.round(0.145 * sampleRate));
    const L = new Float32Array(len);
    const R = new Float32Array(len);

    // Chot can bat mo
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 1.0,
      amp: 0.38,
      pan: 0.08,
      modes: [{ f: 2820, tauMs: 5.0, w: 0.85 }, { f: 4250, tauMs: 3.8, w: 0.7 }],
      modeRatio: 0.22,
      noiseHz: 4100,
      noiseQ: 1.6,
      noiseDurMs: 1.8,
      noiseAmp: 1.0,
    });
    // Ray kim loai truot ("roet")
    addFrictionSlide(L, R, sampleRate, rng, {
      startMs: 3.5, durMs: 92, f0: 2050, f1: 5000, q: 1.5, grainHz: 175, amp: 0.48, pan: 0.10, crescendo: 0.55,
    });
    // Nhung khac lo xo rat nho doc hanh trinh
    for (let tMs = 15; tMs < 90; tMs += 7.5 + rng() * 4.5) {
      addImpactCluster(L, R, sampleRate, rng, {
        timeMs: tMs,
        amp: 0.14 + 0.08 * (tMs / 90),
        pan: -0.04 + rng() * 0.12,
        modes: [{ f: 2650, tauMs: 4.2, w: 0.8 }, { f: 4050, tauMs: 3.2, w: 0.6 }],
        modeRatio: 0.20,
        noiseHz: 3500,
        noiseQ: 1.8,
        noiseDurMs: 1.5,
        noiseAmp: 1.0,
        pitchScale: 0.94 + (tMs / 90) * 0.12,
      });
    }
    // Cham cu cuoi hanh trinh (96 ms + 100.5 ms)
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 96.0,
      amp: 1.0,
      pan: 0.12,
      modes: [
        { f: 1920, tauMs: 7.0, w: 0.85 },
        { f: 2860, tauMs: 5.8, w: 1.0 },
        { f: 3980, tauMs: 4.5, w: 0.75 },
      ],
      modeRatio: 0.24,
      noiseHz: 3450,
      noiseQ: 1.25,
      noiseDurMs: 3.0,
      noiseAmp: 1.0,
      bodyF0: 270,
      bodyF1: 155,
      bodyTauMs: 12.0,
      bodyAmp: 0.44,
    });
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 100.5,
      amp: 0.40,
      pan: 0.08,
      modes: [{ f: 2450, tauMs: 5.2, w: 0.8 }, { f: 3650, tauMs: 4.0, w: 0.7 }],
      modeRatio: 0.22,
      noiseHz: 4200,
      noiseQ: 1.5,
      noiseDurMs: 2.0,
      noiseAmp: 1.0,
    });

    addCloseFoleyRoom(L, R, sampleRate, 0.12);
    return finalizeStereo(L, R, sampleRate, 0.65, 18);
  }

  // key === 'len': dong quy lat sam vao buong dan: "XOACH-CACH" kho sac, tat nhanh (190 ms)
  const len = Math.max(64, Math.round(0.190 * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);

  // Lao nhanh ve truoc ("xoach")
  addFrictionSlide(L, R, sampleRate, rng, {
    startMs: 0, durMs: 30, f0: 2300, f1: 5800, q: 1.4, grainHz: 210, amp: 0.56, pan: 0.10, crescendo: 0.85,
  });
  // Gat vien dan vao buong
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 14.5,
    amp: 0.44,
    pan: 0.08,
    modes: [{ f: 2950, tauMs: 5.2, w: 0.85 }, { f: 4320, tauMs: 4.0, w: 0.8 }],
    modeRatio: 0.22,
    noiseHz: 4400,
    noiseQ: 1.5,
    noiseDurMs: 2.0,
    noiseAmp: 1.0,
  });
  // Dap thu nhat: dau khoa nong vao duoi nong
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 29.0,
    amp: 0.96,
    pan: 0.12,
    modes: [
      { f: 2040, tauMs: 7.5, w: 0.85 },
      { f: 2980, tauMs: 6.2, w: 1.0 },
      { f: 4180, tauMs: 4.8, w: 0.8 },
      { f: 5340, tauMs: 3.6, w: 0.55 },
    ],
    modeRatio: 0.24,
    noiseHz: 3650,
    noiseQ: 1.2,
    noiseDurMs: 3.2,
    noiseAmp: 1.0,
    bodyF0: 350,
    bodyF1: 190,
    bodyTauMs: 12.0,
    bodyAmp: 0.52,
  });
  // "CACH" - chot xoay khoa nong dong sam (42 ms + nay 46 ms)
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 42.0,
    amp: 1.12,
    pan: 0.14,
    modes: [
      { f: 1890, tauMs: 8.0, w: 0.8 },
      { f: 2740, tauMs: 6.8, w: 1.0 },
      { f: 3820, tauMs: 5.4, w: 0.85 },
      { f: 4980, tauMs: 4.0, w: 0.6 },
    ],
    modeRatio: 0.24,
    noiseHz: 4050,
    noiseQ: 1.25,
    noiseDurMs: 3.0,
    noiseAmp: 1.0,
    bodyF0: 310,
    bodyF1: 170,
    bodyTauMs: 13.0,
    bodyAmp: 0.48,
  });
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 46.2,
    amp: 0.46,
    pan: 0.16,
    modes: [{ f: 2480, tauMs: 6.0, w: 0.8 }, { f: 3680, tauMs: 4.6, w: 0.75 }],
    modeRatio: 0.22,
    noiseHz: 4750,
    noiseQ: 1.6,
    noiseDurMs: 1.8,
    noiseAmp: 1.0,
  });

  addCloseFoleyRoom(L, R, sampleRate, 0.13);
  for (let i = 0; i < len; i++) {
    L[i] = softClip(L[i], 1.38, 0.04);
    R[i] = softClip(R[i], 1.38, 0.04);
  }
  return finalizeStereo(L, R, sampleRate, 0.84, 24);
}

// ============================================================================
// 4. TONG HOP TIENG NO DRONE KIEU NO THAT (crack + song ap + lua chay + manh vo)
// ============================================================================

function synthExplosion(sr) {
  const sampleRate = sanitizeSr(sr);
  const durSec = 0.72;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(707, 13, 999));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const crackHp = createBiquad('highpass', sampleRate, 900, 0.7071);
  const roarHp = createBiquad('highpass', sampleRate, 55, 0.7071);
  const roarLpL = createBiquad('lowpass', sampleRate, 2600, 0.7071);
  const roarLpR = createBiquad('lowpass', sampleRate, 2450, 0.7071);

  let phase = 0;
  const atkSamp = Math.max(1, Math.round(0.0012 * sampleRate));

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    if ((i & 7) === 0) {
      const fc = 240 + 2400 * Math.exp(-t / 0.11);
      setBiquad(roarLpL, fc, 0.7071);
      setBiquad(roarLpR, fc * 0.96, 0.7071);
    }

    const atk = i < atkSamp ? (i + 1) / atkSamp : 1;

    // 1. Tia no dau (0..28 ms)
    const crackEnv = atk * Math.exp(-t / 0.011);
    const crack = stepBiquad(crackHp, randGauss(rng) * srNorm) * crackEnv * 0.85;

    // 2. Song ap suat tram (135 -> 30 Hz)
    const f = 30 + 105 * Math.exp(-t / 0.032);
    phase += (TWO_PI * f) / sampleRate;
    const subEnv = atk * Math.exp(-t / 0.085);
    const sub = softClip(Math.sin(phase) * subEnv, 1.9, 0.14) * 0.72;

    // 3. Lua ren va manh vo (0..650 ms, toi dan, hai tai khac nhau)
    const roarEnv = atk * (0.65 * Math.exp(-t / 0.085) + 0.35 * Math.exp(-t / 0.21));
    const nM = randGauss(rng) * srNorm;
    const nL = (nM * 0.45 + randGauss(rng) * srNorm * 0.89) * roarEnv;
    const nR = (nM * 0.45 + randGauss(rng) * srNorm * 0.89) * roarEnv;
    const rL = softClip(stepBiquad(roarLpL, stepBiquad(roarHp, nL)) * 1.9, 1.4, 0.05) * 0.78;
    const rR = softClip(stepBiquad(roarLpR, stepBiquad(roarHp, nR)) * 1.9, 1.4, 0.05) * 0.78;

    L[i] += crack + sub + rL;
    R[i] += crack + sub + rR;
  }

  // Vai manh vo vang nhe (khong ngan chuong)
  for (let d = 0; d < 5; d++) {
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 32 + d * 42 + rng() * 24,
      amp: 0.24 * Math.pow(0.76, d),
      pan: (rng() - 0.5) * 1.3,
      modes: [{ f: 1850 + d * 320, tauMs: 5.5, w: 0.8 }, { f: 3150 + d * 280, tauMs: 4.0, w: 0.7 }],
      modeRatio: 0.22,
      noiseHz: 2600 + d * 350,
      noiseQ: 1.2,
      noiseDurMs: 2.8,
      noiseAmp: 1.0,
    });
  }

  return finalizeStereo(L, R, sampleRate, 0.90, 75);
}

// ============================================================================
// 4B. TONG HOP TIENG RONG CO KHI & KHUC THANG TRAN (du dai 300-2500 Hz cho loa dien thoai)
// ============================================================================

function synthDragonRoar(sr) {
  // Tieng gam tram kim loai 1.6 giay + nen rung khi rong xuat hien (waveStart dragon:true)
  const sampleRate = sanitizeSr(sr);
  const durSec = 1.60;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(810, 1, 301));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const f1L = createBiquad('bandpass', sampleRate, 460, 2.2);
  const f1R = createBiquad('bandpass', sampleRate, 480, 2.2);
  const f2L = createBiquad('bandpass', sampleRate, 1180, 2.5);
  const f2R = createBiquad('bandpass', sampleRate, 1230, 2.5);
  const f3L = createBiquad('bandpass', sampleRate, 1980, 2.8);
  const f3R = createBiquad('bandpass', sampleRate, 2050, 2.8);
  const brHp = createBiquad('highpass', sampleRate, 340, 0.7071);
  const brLp = createBiquad('lowpass', sampleRate, 2350, 0.7071);

  let phSub = 0, ph1 = 0, ph2 = 0, phGrowl = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const u = t / durSec;

    if ((i & 15) === 0) {
      const sweep = Math.sin(Math.min(1, u * 1.35) * Math.PI);
      setBiquad(f1L, 380 + sweep * 260, 2.1);
      setBiquad(f1R, 398 + sweep * 265, 2.1);
      setBiquad(f2L, 860 + sweep * 560, 2.4);
      setBiquad(f2R, 905 + sweep * 570, 2.4);
      setBiquad(f3L, 1480 + sweep * 780, 2.6);
      setBiquad(f3R, 1540 + sweep * 790, 2.6);
    }

    const atk = Math.min(1, t / 0.14);
    const rel = u > 0.62 ? Math.exp(-(u - 0.62) / 0.24) : 1;
    const env = atk * rel;

    // Nen rung tram + rung thanh quan kim loai (18..26 Hz)
    const subHz = 56 - 14 * u;
    phSub += (TWO_PI * subHz) / sampleRate;
    phGrowl += (TWO_PI * (22 + 5 * Math.sin(t * 4.5))) / sampleRate;
    const am = 0.62 + 0.38 * Math.sin(phGrowl);
    const sub = softClip(Math.sin(phSub) * 0.85 + Math.sin(phSub * 2) * 0.55 + Math.sin(phSub * 3) * 0.35, 1.8, 0.12) * 0.42 * env;

    // Nguon giong kim loai co hoa am day 300-2500 Hz
    const pitch = u < 0.22 ? 84 + (u / 0.22) * 44 : 128 - ((u - 0.22) / 0.78) * 64;
    ph1 += (TWO_PI * pitch) / sampleRate;
    ph2 += (TWO_PI * pitch * 1.016) / sampleRate;
    const saw1 = 2 * ((ph1 / TWO_PI) % 1) - 1;
    const saw2 = 2 * ((ph2 / TWO_PI) % 1) - 1;
    const voice = softClip((saw1 + saw2) * 0.75 * am, 2.4, 0.15);

    const nM = randGauss(rng) * srNorm;
    const breath = stepBiquad(brLp, stepBiquad(brHp, nM)) * 0.75 * am;
    const excL = voice + breath + randGauss(rng) * srNorm * 0.12;
    const excR = voice + breath + randGauss(rng) * srNorm * 0.12;

    const formL = stepBiquad(f1L, excL) * 1.55 + stepBiquad(f2L, excL) * 1.35 + stepBiquad(f3L, excL) * 0.85;
    const formR = stepBiquad(f1R, excR) * 1.55 + stepBiquad(f2R, excR) * 1.35 + stepBiquad(f3R, excR) * 0.85;

    L[i] += sub + softClip(formL * env, 1.5, 0.06) * 0.82;
    R[i] += sub + softClip(formR * env, 1.5, 0.06) * 0.82;
  }

  // Cu khop giap nang va dap khi rong ha canh gam
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 42, amp: 0.46, pan: 0,
    modes: [{ f: 420, tauMs: 8.0, w: 1.0 }, { f: 980, tauMs: 6.5, w: 0.8 }, { f: 1860, tauMs: 5.0, w: 0.6 }],
    modeRatio: 0.26, noiseHz: 1150, noiseQ: 1.0, noiseDurMs: 3.6, noiseAmp: 1.0,
    bodyF0: 190, bodyF1: 68, bodyTauMs: 22, bodyAmp: 0.72,
  });

  return finalizeStereo(L, R, sampleRate, 0.78, 120);
}

/**
 * Tieng keu cua hai trum co canh. Dai bang: hai tieng rit cao tut dan, gat nhu kim loai.
 * Su tu: tieng gam rong, len roi xuong, co hong rung. Nang luong nam 400 den 3500 Hz cho loa dien thoai.
 */
function synthTrumKeu(kieu, sr) {
  const sampleRate = sanitizeSr(sr), chim = kieu === 'daibang', durSec = chim ? 1.15 : 1.55, len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len), R = new Float32Array(len), rng = mulberry32(makeSeed(chim ? 820 : 830, 1, 301)), srNorm = Math.sqrt(sampleRate / 44100);
  const loc = (chim ? [[1750, 3.2, 1.3], [2700, 3.6, 1.2], [3700, 3.2, 0.5]] : [[480, 2.1, 1.5], [1050, 2.3, 1.5], [2150, 2.4, 0.9]]).map(([f, q, w]) => ({ f, q, w, l: createBiquad('bandpass', sampleRate, f, q), r: createBiquad('bandpass', sampleRate, f * 1.035, q) }));
  let p1 = 0, p2 = 0, pg = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate, u = t / durSec;
    let cao, vo, rung;
    if (chim) { // hai tieng: ngan roi dai
      const hai = t > 0.3, v = hai ? (t - 0.3) / 0.85 : t / 0.26;
      cao = (hai ? 1180 - 520 * v : 1020 - 180 * v) * (1 + 0.02 * Math.sin(t * 95));
      vo = v > 1 ? 0 : Math.min(1, v * (hai ? 16 : 9)) * (1 - v) ** (hai ? 0.9 : 0.6);
      rung = 0.72 + 0.28 * Math.sin((pg += (TWO_PI * 43) / sampleRate));
    } else {
      cao = u < 0.28 ? 88 + (u / 0.28) * 78 : 166 - ((u - 0.28) / 0.72) * 92;
      vo = Math.min(1, t / 0.09) * (u > 0.5 ? Math.exp(-(u - 0.5) / 0.2) : 1);
      rung = 0.55 + 0.45 * Math.sin((pg += (TWO_PI * (31 - 9 * u)) / sampleRate));
    }
    if ((i & 15) === 0) { const mo = chim ? 1 - 0.16 * u : 0.8 + 0.5 * Math.sin(Math.min(1, u * 1.5) * Math.PI); for (const b of loc) { setBiquad(b.l, b.f * mo, b.q); setBiquad(b.r, b.f * mo * 1.035, b.q); } }
    p1 = (p1 + cao / sampleRate) % 1;
    p2 = (p2 + (cao * (chim ? 1.507 : 1.013)) / sampleRate) % 1;
    const day = softClip(((2 * p1 - 1) + (2 * p2 - 1) * (chim ? 0.6 : 1)) * 0.8 * rung, 2.6, 0.12), hoi = randGauss(rng) * srNorm * (chim ? 0.3 : 0.55) * rung;
    let l = 0, r = 0;
    for (const b of loc) { l += stepBiquad(b.l, day + hoi) * b.w; r += stepBiquad(b.r, day + hoi) * b.w; }
    L[i] = softClip(l * vo, 1.5, 0.06) * 0.85;
    R[i] = softClip(r * vo, 1.5, 0.06) * 0.85;
  }
  return finalizeStereo(L, R, sampleRate, 0.78, chim ? 300 : 110);
}

function synthDragonCharge(sr) {
  // Hit hoi + lo phan luc gong nang luong len trong 2.0 giay (dragonCharge)
  const sampleRate = sanitizeSr(sr);
  const durSec = 2.00;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(820, 2, 302));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const sucL = createBiquad('bandpass', sampleRate, 360, 1.6);
  const sucR = createBiquad('bandpass', sampleRate, 385, 1.6);
  const hissHp = createBiquad('highpass', sampleRate, 1200, 0.7071);
  const hissLp = createBiquad('lowpass', sampleRate, 3400, 0.7071);

  let phA = 0, phB = 0, phC = 0, phMod = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const u = t / durSec;
    const rise = u * u;

    if ((i & 15) === 0) {
      const fSuc = 320 + 1850 * Math.pow(u, 1.45);
      setBiquad(sucL, fSuc, 1.55);
      setBiquad(sucR, fSuc * 1.05, 1.55);
    }

    const fadeEnd = u > 0.94 ? (1 - u) / 0.06 : 1;
    const env = Math.min(1, t / 0.12) * (0.24 + 0.76 * Math.pow(u, 1.25)) * fadeEnd;

    // Tua-bin / lo phan luc tang toc 190 -> 980 Hz + hoa am 380 -> 1960 Hz (ro tren loa dien thoai)
    const fCore = 190 + 790 * Math.pow(u, 1.55);
    phA += (TWO_PI * fCore) / sampleRate;
    phB += (TWO_PI * fCore * 1.5) / sampleRate;
    phC += (TWO_PI * fCore * 2.01) / sampleRate;
    phMod += (TWO_PI * (12 + 20 * u)) / sampleRate;
    const pulse = 0.76 + 0.24 * Math.sin(phMod);

    const turbine = softClip(
      (Math.sin(phA) * 0.65 + Math.sin(phB) * 0.42 + Math.sin(phC) * 0.35 + Math.sin(phA * 0.5) * 0.45) * pulse,
      1.65, 0.08
    ) * 0.58 * env;

    // Tieng hit khi nguoc vao hong (320 -> 2150 Hz)
    const nM = randGauss(rng) * srNorm;
    const nL = nM * 0.55 + randGauss(rng) * srNorm * 0.83;
    const nR = nM * 0.55 + randGauss(rng) * srNorm * 0.83;
    const inL = stepBiquad(sucL, nL) * 1.65 * (0.35 + 0.65 * rise);
    const inR = stepBiquad(sucR, nR) * 1.65 * (0.35 + 0.65 * rise);
    const hiss = stepBiquad(hissLp, stepBiquad(hissHp, nM)) * 0.36 * rise;

    L[i] += turbine + (inL + hiss) * env * 0.68;
    R[i] += turbine + (inR + hiss) * env * 0.68;
  }

  // Khop ham mo chuan bi phun o dau va gan dinh
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 110, amp: 0.32, pan: 0,
    modes: [{ f: 920, tauMs: 6.0, w: 0.9 }, { f: 1940, tauMs: 4.8, w: 0.8 }],
    modeRatio: 0.24, noiseHz: 1850, noiseQ: 1.4, noiseDurMs: 2.4, noiseAmp: 1.0,
  });
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 1680, amp: 0.55, pan: 0,
    modes: [{ f: 680, tauMs: 7.0, w: 0.9 }, { f: 1620, tauMs: 5.5, w: 1.0 }, { f: 2420, tauMs: 4.0, w: 0.7 }],
    modeRatio: 0.26, noiseHz: 2100, noiseQ: 1.3, noiseDurMs: 3.0, noiseAmp: 1.0,
    bodyF0: 260, bodyF1: 110, bodyTauMs: 14, bodyAmp: 0.55,
  });

  return finalizeStereo(L, R, sampleRate, 0.74, 80);
}

function synthDragonBreath(sr) {
  // Phun lua plasma ao 0.82 giay (dragonBreath)
  const sampleRate = sanitizeSr(sr);
  const durSec = 0.82;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(830, 3, 303));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const fireMidL = createBiquad('bandpass', sampleRate, 720, 0.9);
  const fireMidR = createBiquad('bandpass', sampleRate, 760, 0.9);
  const fireHiL = createBiquad('bandpass', sampleRate, 1750, 1.1);
  const fireHiR = createBiquad('bandpass', sampleRate, 1840, 1.1);
  const ignHp = createBiquad('highpass', sampleRate, 900, 0.7071);

  let phIgn = 0, phScream = 0, phFlut = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const u = t / durSec;

    if ((i & 15) === 0) {
      const midF = 440 + 620 * Math.exp(-t / 0.28);
      const hiF = 1150 + 1350 * Math.exp(-t / 0.24);
      setBiquad(fireMidL, midF, 0.85);
      setBiquad(fireMidR, midF * 1.06, 0.85);
      setBiquad(fireHiL, hiF, 1.05);
      setBiquad(fireHiR, hiF * 1.05, 1.05);
    }

    const atk = Math.min(1, t / 0.014);
    const tail = u > 0.58 ? Math.exp(-(u - 0.58) / 0.22) : 1;
    const env = atk * tail;

    // 1. Bat lua dau ("BUNG!")
    const fIgn = 52 + 145 * Math.exp(-t / 0.025);
    phIgn += (TWO_PI * fIgn) / sampleRate;
    const ign = softClip(Math.sin(phIgn) * Math.exp(-t / 0.065), 1.8, 0.14) * 0.62;
    const snap = stepBiquad(ignHp, randGauss(rng) * srNorm) * Math.exp(-t / 0.018) * 0.52;

    // 2. Luong lua ao ao co song lua rung (24..34 Hz) & crackle
    phFlut += (TWO_PI * (26 + 9 * Math.sin(t * 17))) / sampleRate;
    const flut = 0.74 + 0.26 * Math.sin(phFlut);
    const nM = randGauss(rng) * srNorm;
    const nL = nM * 0.42 + randGauss(rng) * srNorm * 0.91;
    const nR = nM * 0.42 + randGauss(rng) * srNorm * 0.91;

    const midL = stepBiquad(fireMidL, nL) * 2.1;
    const midR = stepBiquad(fireMidR, nR) * 2.1;
    const hiL = stepBiquad(fireHiL, nL) * 1.55;
    const hiR = stepBiquad(fireHiR, nR) * 1.55;

    // 3. Tieng rit plasma nen (520 -> 280 Hz)
    phScream += (TWO_PI * (280 + 260 * Math.exp(-t / 0.24))) / sampleRate;
    const scream = Math.sin(phScream) * 0.20 * env;

    L[i] += ign + snap + softClip((midL + hiL) * flut * env, 1.55, 0.06) * 0.85 + scream;
    R[i] += ign + snap + softClip((midR + hiR) * flut * env, 1.55, 0.06) * 0.85 + scream;
  }

  return finalizeStereo(L, R, sampleRate, 0.80, 75);
}

function synthDragonStagger(sr) {
  // Gam dau + kim loai rit + tia dien chap (dragonStagger, 1.00 giay)
  const sampleRate = sanitizeSr(sr);
  const durSec = 1.00;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(840, 4, 304));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const formL = createBiquad('bandpass', sampleRate, 920, 2.6);
  const formR = createBiquad('bandpass', sampleRate, 980, 2.6);
  const scrL = createBiquad('bandpass', sampleRate, 1950, 4.5);
  const scrR = createBiquad('bandpass', sampleRate, 2040, 4.5);

  let phV = 0, phV2 = 0, phScr = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const u = t / durSec;

    if ((i & 15) === 0) {
      setBiquad(formL, 420 + 680 * Math.exp(-t / 0.34), 2.5);
      setBiquad(formR, 445 + 710 * Math.exp(-t / 0.34), 2.5);
      setBiquad(scrL, 1180 + 1120 * Math.sin(u * Math.PI * 0.85), 4.2);
      setBiquad(scrR, 1240 + 1160 * Math.sin(u * Math.PI * 0.85), 4.2);
    }

    const atk = Math.min(1, t / 0.025);
    const env = atk * Math.exp(-t / 0.42);

    // Giong gam dau tut doc (380 -> 115 Hz) kem rung hoang
    const vib = 1 + 0.07 * Math.sin(t * 48);
    const fV = (115 + 265 * Math.exp(-t / 0.28)) * vib;
    phV += (TWO_PI * fV) / sampleRate;
    phV2 += (TWO_PI * fV * 1.49) / sampleRate;
    const saw = 2 * ((phV / TWO_PI) % 1) - 1;
    const cry = softClip((saw * 0.8 + Math.sin(phV2) * 0.55), 2.3, 0.14);

    // Kim loai rit cao trong dai 1200-2300 Hz
    phScr += (TWO_PI * (1450 + 650 * Math.exp(-t / 0.22) - 480 * u)) / sampleRate;
    const nM = randGauss(rng) * srNorm;
    const metalScrL = stepBiquad(scrL, Math.sin(phScr) * 0.6 + nM * 0.55) * 1.4;
    const metalScrR = stepBiquad(scrR, Math.sin(phScr * 1.02) * 0.6 + nM * 0.55) * 1.4;

    const vL = stepBiquad(formL, cry + nM * 0.3) * 1.7;
    const vR = stepBiquad(formR, cry + nM * 0.3) * 1.7;

    L[i] += softClip((vL + metalScrL * 0.72) * env, 1.5, 0.05) * 0.86;
    R[i] += softClip((vR + metalScrR * 0.72) * env, 1.5, 0.05) * 0.86;
  }

  // Ma sat thep xoan + 4 tia dien chap tach tach
  addFrictionSlide(L, R, sampleRate, rng, {
    startMs: 30, durMs: 320, f0: 2350, f1: 1120, q: 3.2, grainHz: 220, amp: 0.34, pan: 0.08,
  });
  for (const tMs of [75, 210, 390, 580]) {
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: tMs, amp: 0.42, pan: (rng() - 0.5) * 0.9,
      modes: [{ f: 1650, tauMs: 4.5, w: 0.9 }, { f: 2450, tauMs: 3.5, w: 0.8 }],
      modeRatio: 0.25, noiseHz: 2250, noiseQ: 1.6, noiseDurMs: 2.2, noiseAmp: 1.0,
    });
  }

  return finalizeStereo(L, R, sampleRate, 0.76, 85);
}

function synthDragonPart(sr) {
  // Gay thep canh + no khop + tua-bin tat dan (dragonPart, 0.95 giay)
  const sampleRate = sanitizeSr(sr);
  const durSec = 0.95;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(850, 5, 305));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const blastHp = createBiquad('highpass', sampleRate, 220, 0.7071);
  const blastLpL = createBiquad('lowpass', sampleRate, 2500, 0.7071);
  const blastLpR = createBiquad('lowpass', sampleRate, 2380, 0.7071);

  let phSub = 0, phGroan = 0, phTurb = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    if ((i & 15) === 0) {
      const fc = 360 + 2100 * Math.exp(-t / 0.16);
      setBiquad(blastLpL, fc, 0.7071);
      setBiquad(blastLpR, fc * 0.95, 0.7071);
    }

    const atk = Math.min(1, t / 0.002);

    // 1. Tieng gam thep bi be gay (560 -> 210 Hz, ro o trung)
    phGroan += (TWO_PI * (210 + 360 * Math.exp(-t / 0.14))) / sampleRate;
    const groan = softClip(Math.sin(phGroan) + Math.sin(phGroan * 2.14) * 0.65, 2.2, 0.12) * Math.exp(-t / 0.19) * 0.45;

    // 2. Cu no khop canh (song ap + hoa khi 300-2400 Hz)
    phSub += (TWO_PI * (36 + 128 * Math.exp(-t / 0.035))) / sampleRate;
    const sub = softClip(Math.sin(phSub) * Math.exp(-t / 0.11), 1.9, 0.12) * 0.68;

    const nM = randGauss(rng) * srNorm;
    const rEnv = atk * (0.68 * Math.exp(-t / 0.11) + 0.32 * Math.exp(-t / 0.28));
    const bL = stepBiquad(blastLpL, stepBiquad(blastHp, (nM * 0.48 + randGauss(rng) * srNorm * 0.87) * rEnv)) * 1.55;
    const bR = stepBiquad(blastLpR, stepBiquad(blastHp, (nM * 0.48 + randGauss(rng) * srNorm * 0.87) * rEnv)) * 1.55;

    // 3. Dong co phan luc canh chet may tut doc (1180 -> 240 Hz)
    const tT = Math.max(0, t - 0.06);
    phTurb += (TWO_PI * (240 + 940 * Math.exp(-tT / 0.26))) / sampleRate;
    const turbEnv = t > 0.06 ? Math.min(1, tT / 0.04) * Math.exp(-tT / 0.32) : 0;
    const turb = (Math.sin(phTurb) * 0.55 + Math.sin(phTurb * 1.5) * 0.32) * turbEnv * 0.32;

    L[i] += groan + sub + bL * 0.72 + turb;
    R[i] += groan + sub + bR * 0.72 + turb;
  }

  // Cu rac thep gay ngay t=0 + manh giap roi
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 2, amp: 1.0, pan: 0,
    modes: [{ f: 540, tauMs: 8.2, w: 0.9 }, { f: 1280, tauMs: 6.8, w: 1.0 }, { f: 2240, tauMs: 5.2, w: 0.85 }],
    modeRatio: 0.28, noiseHz: 1850, noiseQ: 1.0, noiseDurMs: 3.6, noiseAmp: 1.0,
    bodyF0: 310, bodyF1: 120, bodyTauMs: 18, bodyAmp: 0.75,
  });
  for (let d = 0; d < 5; d++) {
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 95 + d * 78 + rng() * 30,
      amp: 0.34 * Math.pow(0.80, d),
      pan: (rng() - 0.5) * 1.2,
      modes: [{ f: 920 + d * 240, tauMs: 6.5, w: 0.9 }, { f: 1960 + d * 190, tauMs: 5.0, w: 0.8 }],
      modeRatio: 0.25, noiseHz: 1900 + d * 220, noiseQ: 1.25, noiseDurMs: 2.8, noiseAmp: 1.0,
    });
  }

  return finalizeStereo(L, R, sampleRate, 0.80, 90);
}

function synthDragonPhase(sr) {
  // Gam gian du chuyen giai doan 2/3 (dragonPhase, 1.35 giay)
  const sampleRate = sanitizeSr(sr);
  const durSec = 1.35;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(860, 6, 306));
  const srNorm = Math.sqrt(sampleRate / 44100);

  const f1L = createBiquad('bandpass', sampleRate, 620, 2.2);
  const f1R = createBiquad('bandpass', sampleRate, 650, 2.2);
  const f2L = createBiquad('bandpass', sampleRate, 1520, 2.4);
  const f2R = createBiquad('bandpass', sampleRate, 1580, 2.4);

  let ph1 = 0, ph2 = 0, phSub = 0, phSurge = 0, phMod = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const u = t / durSec;

    if ((i & 15) === 0) {
      const pk = Math.sin(Math.min(1, u * 1.25) * Math.PI);
      setBiquad(f1L, 480 + pk * 540, 2.1);
      setBiquad(f1R, 505 + pk * 555, 2.1);
      setBiquad(f2L, 1120 + pk * 1150, 2.3);
      setBiquad(f2R, 1170 + pk * 1180, 2.3);
    }

    const atk = Math.min(1, t / 0.06);
    const rel = u > 0.56 ? Math.exp(-(u - 0.56) / 0.25) : 1;
    const env = atk * rel;

    // Giong gam sac va du hon gam mo man (120 -> 215 -> 88 Hz)
    const f0 = u < 0.28 ? 120 + (u / 0.28) * 95 : 215 - ((u - 0.28) / 0.72) * 127;
    ph1 += (TWO_PI * f0) / sampleRate;
    ph2 += (TWO_PI * f0 * 1.022) / sampleRate;
    phSub += (TWO_PI * (f0 * 0.5)) / sampleRate;
    phMod += (TWO_PI * (28 + 8 * u)) / sampleRate;
    const am = 0.58 + 0.42 * Math.sin(phMod);

    const saw = (2 * ((ph1 / TWO_PI) % 1) - 1) + (2 * ((ph2 / TWO_PI) % 1) - 1);
    const growl = softClip(saw * 0.85 * am, 2.6, 0.16);
    const nM = randGauss(rng) * srNorm;

    const rL = stepBiquad(f1L, growl + nM * 0.42) * 1.5 + stepBiquad(f2L, growl + nM * 0.52) * 1.3;
    const rR = stepBiquad(f1R, growl + nM * 0.42) * 1.5 + stepBiquad(f2R, growl + nM * 0.52) * 1.3;

    // Loi qua tai tang cong suat (320 -> 1320 Hz trong 0.45s dau)
    const surgeEnv = Math.exp(-t / 0.34);
    phSurge += (TWO_PI * (320 + 980 * Math.min(1, t / 0.45))) / sampleRate;
    const surge = Math.sin(phSurge) * 0.24 * surgeEnv;
    const sub = softClip(Math.sin(phSub), 1.7, 0.1) * 0.35 * env;

    L[i] += sub + surge + softClip(rL * env, 1.55, 0.06) * 0.85;
    R[i] += sub + surge + softClip(rR * env, 1.55, 0.06) * 0.85;
  }

  return finalizeStereo(L, R, sampleRate, 0.78, 100);
}

function synthDragonDown(sr) {
  // Chuoi no lon 2.4 giay khi ha rong (droneDown droneType:'dragon')
  const sampleRate = sanitizeSr(sr);
  const durSec = 2.40;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(870, 7, 307));
  const srNorm = Math.sqrt(sampleRate / 44100);

  // 1. Loi qua tai rit len + tieng gam hap hoi (0..0.95s)
  let phWhine = 0, phDie = 0;
  const dieLen = Math.min(len, Math.round(1.05 * sampleRate));
  const dieBp = createBiquad('bandpass', sampleRate, 680, 1.8);
  for (let i = 0; i < dieLen; i++) {
    const t = i / sampleRate;
    const u = t / 1.05;
    phWhine += (TWO_PI * (380 + 1480 * u * u)) / sampleRate;
    phDie += (TWO_PI * (210 - 135 * u)) / sampleRate;
    const wEnv = Math.sin(u * Math.PI) * 0.30;
    const saw = 2 * ((phDie / TWO_PI) % 1) - 1;
    const v = stepBiquad(dieBp, softClip(saw * 1.4, 2.2, 0.12)) * (1 - u) * 0.42;
    const sum = Math.sin(phWhine) * wEnv + v;
    L[i] += sum;
    R[i] += sum;
  }

  // 2. Ham them mot vu no cuc bo vao bo dem stereo (co du trung-cao 350-2400 Hz)
  const addBlast = (startSec, dur, amp, pan, pitchMul) => {
    const i0 = Math.max(0, Math.round(startSec * sampleRate));
    const nDur = Math.min(len - i0, Math.round(dur * sampleRate));
    if (nDur <= 16) return;

    const p = clamp(pan, -0.8, 0.8);
    const gL = Math.cos((p + 1) * Math.PI * 0.25);
    const gR = Math.sin((p + 1) * Math.PI * 0.25);

    const hp = createBiquad('highpass', sampleRate, 110, 0.7071);
    const lpL = createBiquad('lowpass', sampleRate, 2600, 0.7071);
    const lpR = createBiquad('lowpass', sampleRate, 2450, 0.7071);
    const midBp = createBiquad('bandpass', sampleRate, 920 * pitchMul, 0.9);
    let ph = 0;

    for (let k = 0; k < nDur; k++) {
      const t = k / sampleRate;
      if ((k & 15) === 0) {
        const fc = (280 + 2300 * Math.exp(-t / (dur * 0.26))) * pitchMul;
        setBiquad(lpL, fc, 0.7071);
        setBiquad(lpR, fc * 0.95, 0.7071);
      }
      const atk = Math.min(1, t / 0.002);
      ph += (TWO_PI * ((32 + 120 * Math.exp(-t / 0.04)) * pitchMul)) / sampleRate;
      const sub = softClip(Math.sin(ph) * atk * Math.exp(-t / (dur * 0.22)), 1.9, 0.14) * 0.78;

      const envN = atk * (0.65 * Math.exp(-t / (dur * 0.18)) + 0.35 * Math.exp(-t / (dur * 0.45)));
      const nM = randGauss(rng) * srNorm;
      const nL = (nM * 0.45 + randGauss(rng) * srNorm * 0.89) * envN;
      const nR = (nM * 0.45 + randGauss(rng) * srNorm * 0.89) * envN;

      const rL = softClip(stepBiquad(lpL, stepBiquad(hp, nL)) * 1.75, 1.45, 0.05);
      const rR = softClip(stepBiquad(lpR, stepBiquad(hp, nR)) * 1.75, 1.45, 0.05);
      const punch = stepBiquad(midBp, nM * Math.exp(-t / 0.045)) * 1.25;

      L[i0 + k] += (sub + rL * 0.82 + punch) * amp * gL;
      R[i0 + k] += (sub + rR * 0.82 + punch) * amp * gR;
    }
  };

  // 4 vu no day chuyen doc canh/than -> cu no tong khong lo o 1.42s keo dai toi 2.40s
  addBlast(0.24, 0.55, 0.62, -0.45, 1.08);
  addBlast(0.56, 0.60, 0.72,  0.48, 0.98);
  addBlast(0.88, 0.65, 0.80, -0.25, 0.92);
  addBlast(1.16, 0.65, 0.84,  0.22, 0.88);
  addBlast(1.42, 0.98, 1.18,  0.00, 0.76);

  // Manh vo kim loai vang sau cu no cuoi
  for (let d = 0; d < 7; d++) {
    addImpactCluster(L, R, sampleRate, rng, {
      timeMs: 1480 + d * 105 + rng() * 40,
      amp: 0.32 * Math.pow(0.84, d),
      pan: (rng() - 0.5) * 1.4,
      modes: [{ f: 1120 + d * 210, tauMs: 6.2, w: 0.9 }, { f: 2150 + d * 170, tauMs: 4.8, w: 0.8 }],
      modeRatio: 0.25, noiseHz: 2050 + d * 180, noiseQ: 1.2, noiseDurMs: 2.8, noiseAmp: 1.0,
    });
  }

  return finalizeStereo(L, R, sampleRate, 0.82, 160);
}

function synthVictory(sr) {
  // Khuc thang tran ngan hao hung 1.90 giay (gameOver won:true, khong dung tieng thua)
  const sampleRate = sanitizeSr(sr);
  const durSec = 1.90;
  const len = Math.max(512, Math.round(durSec * sampleRate));
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const rng = mulberry32(makeSeed(880, 8, 308));
  const srNorm = Math.sqrt(sampleRate / 44100);

  // Them 1 not ken dong-synth am ap (du hoa am 300-2500 Hz, nghe sang tren loa dien thoai)
  const addBrassNote = (startSec, dur, freq, amp, pan = 0) => {
    const i0 = Math.max(0, Math.round(startSec * sampleRate));
    const nDur = Math.min(len - i0, Math.round(dur * sampleRate));
    if (nDur <= 8) return;

    const p = clamp(pan, -0.7, 0.7);
    const gL = Math.cos((p + 1) * Math.PI * 0.25);
    const gR = Math.sin((p + 1) * Math.PI * 0.25);

    const lp = createBiquad('lowpass', sampleRate, Math.min(2600, freq * 3.8), 0.9);
    let ph1 = 0, ph2 = 0, ph3 = 0;

    for (let k = 0; k < nDur; k++) {
      const t = k / sampleRate;
      const u = t / dur;
      const atk = Math.min(1, t / 0.018);
      const rel = u > 0.65 ? Math.pow(Math.max(0, 1 - (u - 0.65) / 0.35), 1.6) : 1;
      const env = atk * rel * (0.82 + 0.18 * Math.exp(-t / 0.16));

      const vib = t > 0.22 ? 1 + 0.004 * Math.sin(t * 34) : 1;
      ph1 += (TWO_PI * freq * vib) / sampleRate;
      ph2 += (TWO_PI * freq * 1.004 * vib) / sampleRate;
      ph3 += (TWO_PI * freq * 2.0 * vib) / sampleRate;

      const s1 = 2 * ((ph1 / TWO_PI) % 1) - 1;
      const s2 = 2 * ((ph2 / TWO_PI) % 1) - 1;
      const raw = (s1 * 0.45 + s2 * 0.45 + Math.sin(ph1) * 0.55 + Math.sin(ph3) * 0.32);
      const y = stepBiquad(lp, raw) * env * amp;
      L[i0 + k] += y * gL;
      R[i0 + k] += y * gR;
    }
  };

  // Nhip mo dau di len (C5 -> E5 -> G5)
  addBrassNote(0.00, 0.22, 523.25, 0.42, -0.18);
  addBrassNote(0.11, 0.22, 659.25, 0.46,  0.16);
  addBrassNote(0.22, 0.24, 783.99, 0.52, -0.10);

  // Hop am thang tran ruc ro (C4 + G4 + C5 + E5 + G5 + C6)
  addBrassNote(0.35, 1.48, 261.63, 0.36,  0.00);
  addBrassNote(0.35, 1.48, 392.00, 0.42, -0.22);
  addBrassNote(0.35, 1.48, 523.25, 0.48,  0.22);
  addBrassNote(0.35, 1.45, 659.25, 0.46, -0.14);
  addBrassNote(0.35, 1.45, 783.99, 0.44,  0.14);
  addBrassNote(0.35, 1.38, 1046.50, 0.36, 0.00);

  // Nhip trong don + tia chum choe sang nhe luc vao hop am
  addImpactCluster(L, R, sampleRate, rng, {
    timeMs: 350, amp: 0.38, pan: 0,
    modes: [{ f: 1480, tauMs: 7.0, w: 0.7 }, { f: 2450, tauMs: 5.5, w: 0.8 }],
    modeRatio: 0.22, noiseHz: 2400, noiseQ: 1.0, noiseDurMs: 3.4, noiseAmp: 1.0,
    bodyF0: 195, bodyF1: 88, bodyTauMs: 22, bodyAmp: 0.70,
  });

  // Anh sang lap lanh nhe (1600..3600 Hz)
  const spBp = createBiquad('bandpass', sampleRate, 2300, 1.3);
  const spStart = Math.round(0.35 * sampleRate);
  for (let i = spStart; i < len; i++) {
    const t = (i - spStart) / sampleRate;
    const e = Math.min(1, t / 0.03) * Math.exp(-t / 0.42) * 0.14;
    const y = stepBiquad(spBp, randGauss(rng) * srNorm) * e;
    L[i] += y;
    R[i] += y * 0.92;
  }

  return finalizeStereo(L, R, sampleRate, 0.72, 180);
}

// Tao duong cong WaveShaper (mem o dinh, tuyen tinh o muc nho)
function makeSoftClipCurve(drive = 1.18, knee = 0.75) {
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    const ax = Math.abs(x);
    if (ax <= knee) {
      curve[i] = x;
    } else {
      const s = x < 0 ? -1 : 1;
      const excess = (ax - knee) / (1 - knee);
      curve[i] = s * (knee + (1 - knee) * (Math.tanh(drive * excess) / norm));
    }
  }
  return curve;
}

// ============================================================================
// 5. DIEU PHOI WEBAUDIO, MO KHOA iOS/ANDROID & SU KIEN GAME
// ============================================================================

// Song am duoc tinh san bang JS thuan ngay luc con o man hinh cho (khong can AudioContext),
// nen lan cham dau tien khong bi khung. Tan so lay mau co dinh, trinh duyet tu doi khi phat.
const song = new Map();
const VIEC = [
  ['shot0', () => synthShot(0, SYNTH_SR)],
  ['cam', () => synthCue('cam', SYNTH_SR)],
  ...[1, 2, 3, 4].map((i) => ['shot' + i, () => synthShot(i, SYNTH_SR)]),
  ...CUE_NAMES.filter((n) => n !== 'cam').map((n) => [n, () => synthCue(n, SYNTH_SR)]),
  ...[0, 1, 2, 3].map((i) => ['set' + i, () => synthSet(i, SYNTH_SR)]),
  ...[0, 1].map((i) => ['lua' + i, () => synthLua(i, SYNTH_SR)]),
  ...['canh', 'ong'].map((k) => ['vay-' + k, () => synthCanh(k, SYNTH_SR)]),
  ['no', () => synthExplosion(SYNTH_SR)],
  ['dragonRoar', () => synthDragonRoar(SYNTH_SR)],
  ['dragonCharge', () => synthDragonCharge(SYNTH_SR)],
  ['dragonBreath', () => synthDragonBreath(SYNTH_SR)],
  ['dragonStagger', () => synthDragonStagger(SYNTH_SR)],
  ['dragonPart', () => synthDragonPart(SYNTH_SR)],
  ['dragonPhase', () => synthDragonPhase(SYNTH_SR)],
  ['dragonDown', () => synthDragonDown(SYNTH_SR)],
  ...['daibang', 'sutu'].map((k) => ['keu-' + k, () => synthTrumKeu(k, SYNTH_SR)]),
  ['victory', () => synthVictory(SYNTH_SR)],
];

export const TEN_TIENG = VIEC.map((v) => v[0]);
export const tinhTieng = (ten) => VIEC.find((v) => v[0] === ten)[1]();

// Tinh 30 am mat 1,6 giay tren laptop, dien thoai lau gap may lan: giao cho luong rieng (tinh-tieng.js) de khong khung hinh.
const HAN_THO = 12000; // im lang lau hon chung nay thi coi nhu luong rieng hong
let tho = null;

/** Mo luong rieng. Trinh duyet khong cho hoac luong hong giua chung thi goi hong() de tinh kieu cu */
function goiTho(hong) {
  if (typeof Worker === 'undefined') return false;
  try {
    const w = new Worker(new URL('./tinh-tieng.js', import.meta.url), { type: 'module' });
    let hen = 0;
    const nghi = () => { clearTimeout(hen); w.terminate(); if (tho === w) tho = null; };
    const bo = () => { if (tho !== w) return; nghi(); hong(); };
    const canh = () => { clearTimeout(hen); hen = setTimeout(bo, HAN_THO); };
    w.onmessage = ({ data }) => {
      if (data.xong) { nghi(); return; }
      if (!song.has(data.ten)) song.set(data.ten, { L: data.L, R: data.R });
      canh();
    };
    w.onerror = (e) => { e.preventDefault?.(); bo(); };
    tho = w;
    canh();
    return true;
  } catch { return false; }
}

/** Song cua mot am. Luong rieng chua tinh toi thi tra ve null: xin tinh truoc va bo qua lan keu nay, con hon dung hinh de cho */
function laySong(ten) {
  if (!song.has(ten)) {
    if (tho) { tho.postMessage(ten); return null; }
    song.set(ten, tinhTieng(ten));
  }
  return song.get(ten);
}

let activeAudio = null;

/** Phat am thanh giao dien (chon chien binh, canh mo dau, cut-in ban 3), luon theo nut tat tieng. */
export function playIntroCue(cue) {
  if (!activeAudio) return;
  activeAudio.unlock();
  activeAudio.handleEvent({ type: 'introCue', cue }, 0);
}

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let masterComp = null;
  let masterLimiter = null;
  let gunBusIn = null;
  let gunShaper = null;
  let gunGain = null;
  let noiseBuffer = null;
  let explosionBuffer = null;
  let isMuted = false;

  const shotBuffers = new Array(SHOT_VARIANTS).fill(null);
  const cueBuffers = Object.create(null);
  const dragonBuffers = Object.create(null);
  const activeShotGains = [];
  let lastShotIdx = -1;
  let pregenScheduled = false;
  let unlockListenersBound = false;
  let visListenerBound = false;

  function setAudioSessionPlayback() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {
      // Khong ho tro hoac bi chan
    }
  }

  function toAudioBuffer(c, stereo) {
    if (!stereo) return null;
    const buf = c.createBuffer(2, stereo.L.length, SYNTH_SR);
    buf.getChannelData(0).set(stereo.L);
    buf.getChannelData(1).set(stereo.R);
    return buf;
  }

  function ensureShotBuffer(idx) {
    if (!ctx) return null;
    if (!shotBuffers[idx]) shotBuffers[idx] = toAudioBuffer(ctx, laySong('shot' + idx));
    return shotBuffers[idx];
  }

  function ensureCueBuffer(name) {
    if (!ctx) return null;
    if (!cueBuffers[name]) cueBuffers[name] = toAudioBuffer(ctx, laySong(name));
    return cueBuffers[name];
  }

  function ensureExplosionBuffer() {
    if (!ctx) return null;
    if (!explosionBuffer) explosionBuffer = toAudioBuffer(ctx, laySong('no'));
    return explosionBuffer;
  }

  function ensureDragonBuffer(name) {
    if (!ctx) return null;
    if (!dragonBuffers[name]) dragonBuffers[name] = toAudioBuffer(ctx, laySong(name));
    return dragonBuffers[name];
  }

  /** Rai viec tinh song ra nhieu nhip nho; khi da co ctx thi doi luon thanh AudioBuffer */
  function scheduleRemainingBuffers() {
    if (pregenScheduled || typeof window === 'undefined') return;
    pregenScheduled = true;
    let i = 0;
    const buoc = () => {
      if (i >= VIEC.length) return;
      laySong(VIEC[i++][0]);
      setTimeout(buoc, 30);
    };
    if (!goiTho(buoc)) setTimeout(buoc, 700);
  }

  function removeUnlockListeners() {
    if (!unlockListenersBound || typeof document === 'undefined') return;
    unlockListenersBound = false;
    for (const evt of ['touchend', 'pointerup', 'click', 'keydown']) {
      document.removeEventListener(evt, onFirstGesture, true);
    }
  }

  function addUnlockListeners() {
    if (unlockListenersBound || typeof document === 'undefined') return;
    unlockListenersBound = true;
    for (const evt of ['touchend', 'pointerup', 'click', 'keydown']) {
      document.addEventListener(evt, onFirstGesture, { capture: true, passive: true });
    }
  }

  function onFirstGesture() {
    unlock();
  }

  function syncUnlockState() {
    if (ctx && ctx.state === 'running') {
      removeUnlockListeners();
    } else {
      addUnlockListeners();
    }
  }

  function ensureContext() {
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    setAudioSessionPlayback();
    ctx = new AudioCtx();

    // Master bus: attack 18 ms de KHONG bop mat cu no dau 0..15 ms, sau do limiter mem chong vo
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 1.05;

    masterComp = ctx.createDynamicsCompressor();
    masterComp.threshold.value = -5;
    masterComp.knee.value = 10;
    masterComp.ratio.value = 4;
    masterComp.attack.value = 0.018;
    masterComp.release.value = 0.12;

    masterLimiter = ctx.createWaveShaper();
    masterLimiter.curve = makeSoftClipCurve(1.35, 0.82);
    masterLimiter.oversample = 'none';

    masterGain.connect(masterComp);
    masterComp.connect(masterLimiter);
    masterLimiter.connect(ctx.destination);

    // Bus sung rieng: day manh vao WaveShaper cho gan, day, roi di thang ra bo chan dinh cuoi.
    // KHONG cho qua DynamicsCompressor: do thuc te no bop mat cu no 0..2 ms, tieng sung con nho hon tieng lap bang dan.
    gunBusIn = ctx.createGain();
    gunBusIn.gain.value = 1.9;

    gunShaper = ctx.createWaveShaper();
    gunShaper.curve = makeSoftClipCurve(2.2, 0.35);
    gunShaper.oversample = 'none';

    gunGain = ctx.createGain();
    gunGain.gain.value = isMuted ? 0 : GUN_LEVEL;

    gunBusIn.connect(gunShaper);
    gunShaper.connect(gunGain);
    gunGain.connect(masterLimiter);

    // Buffer nhieu trang 1 giay dung chung cho cac hieu ung phu
    const nLen = Math.floor(ctx.sampleRate);
    noiseBuffer = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = noiseBuffer.getChannelData(0);
    const rngN = mulberry32(55123);
    for (let i = 0; i < nLen; i++) nData[i] = rngN() * 2 - 1;

    // Theo doi trang thai iOS 'interrupted' va quay lai trang
    if (typeof ctx.addEventListener === 'function') {
      ctx.addEventListener('statechange', () => {
        if (!ctx) return;
        if (ctx.state === 'running') {
          removeUnlockListeners();
        } else if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          addUnlockListeners();
        }
      });
    }

    if (!visListenerBound && typeof document !== 'undefined') {
      visListenerBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
          setAudioSessionPlayback();
          ctx.resume().then(syncUnlockState, () => addUnlockListeners());
          addUnlockListeners();
        }
      });
    }

    return ctx;
  }

  function unlock() {
    setAudioSessionPlayback();
    const c = ensureContext();
    if (!c) return;

    if (c.state === 'suspended' || c.state === 'interrupted') {
      c.resume().then(syncUnlockState, () => {});
    }

    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch (_) {
      // Bo qua neu context chua san sang
    }

    syncUnlockState();
  }

  // Tu dong gan lang nghe cham dau tien ngay khi tao audio (van an toan khi khong co document)
  addUnlockListeners();

  function setMuted(next) {
    isMuted = Boolean(next);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 1.05, now, 0.015);
      gunGain.gain.cancelScheduledValues(now);
      gunGain.gain.setTargetAtTime(isMuted ? 0 : GUN_LEVEL, now, 0.015);
    }
  }

  function makeOut(pan, dest = masterGain) {
    const p = clamp(Number.isFinite(pan) ? pan : 0, -1, 1);
    if (ctx.createStereoPanner && Math.abs(p) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = p;
      panner.connect(dest);
      return panner;
    }
    return dest;
  }

  function playBuffer(buf, dest, { rate = 1, gain = 1, delay = 0, filterHz = 0, filterType = 'lowpass', filterGainDb = 0 } = {}) {
    if (!ctx || !buf) return null;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(clamp(rate, 0.5, 2.0), t0);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);

    if (filterHz > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(clamp(filterHz, 40, ctx.sampleRate * 0.44), t0);
      if (filterType === 'peaking' || filterType === 'highshelf' || filterType === 'lowshelf') {
        flt.gain.setValueAtTime(filterGainDb, t0);
      }
      src.connect(flt);
      flt.connect(g);
    } else {
      src.connect(g);
    }

    g.connect(dest);
    src.start(t0);
    return { src, gain: g, t0 };
  }

  // Moi khau mot giong: cao do, am luong, va tieng tram them duoi cung
  const QUAI_NOTE = { doi: 260, ong: 230, rongcon: 180, bocanh: 120 };
  const GIONG = { truong: [1, 1, 0], hoacai: [0.74, 1, 0.5], may: [1.22, 0.72, 0], phao: [0.56, 1, 0.8] };
  /** Chuong cua hai canh tay: set la tieng phong dien lep bep kem am day, lua la tieng phut lua phu len roi thut. Khong dung am huyt kieu laser */
  /** Tia set, cau lua: chon ngau nhien mot ban da tinh san, khong lap lai ban vua phat */
  const BAN_CHUONG = { set: 4, lua: 2 }, TO_CHUONG = { set: 0.7, lua: 0.36 };
  let chuongTruoc = -1;
  function playChuong(sung) {
    let co = Array.from({ length: BAN_CHUONG[sung] }, (_, k) => k); if (tho) { const xong = co.filter((k) => song.has(sung + k)); if (xong.length) co = xong; }
    let k = Math.floor(Math.random() * co.length); if (co[k] === chuongTruoc) k = (k + 1) % co.length; const i = chuongTruoc = co[k];
    return playBuffer(ensureCueBuffer(sung + i), gunBusIn, { rate: 0.95 + Math.random() * 0.1, gain: TO_CHUONG[sung] * (0.94 + Math.random() * 0.12) });
  }

  /** Ban lien thanh chong qua 3 phat thi giam nhe duoi cu de khong u hay vo */
  function xepPhat(phat) {
    const now = ctx.currentTime;
    while (activeShotGains.length > 0 && now - activeShotGains[0].t0 > 0.55) activeShotGains.shift();
    if (activeShotGains.length >= 3) {
      const oldest = activeShotGains.shift();
      try {
        oldest.gain.gain.setTargetAtTime(oldest.gain.gain.value * 0.45, now, 0.025);
      } catch (_) {}
    }
    const voice = phat();
    if (voice) activeShotGains.push(voice);
  }

  function playShot(sung = 'truong') {
    if (sung in BAN_CHUONG) return xepPhat(() => playChuong(sung));
    const [cao, to, tram] = GIONG[sung] ?? GIONG.truong;
    // Chon bien the da tinh san, tranh lap lai lien tiep
    const ready = [];
    for (let i = 0; i < SHOT_VARIANTS; i++) {
      if (song.has('shot' + i)) ready.push(i);
    }
    if (ready.length === 0) ready.push(0);

    let chosen = ready[Math.floor(Math.random() * ready.length)];
    if (ready.length > 1 && chosen === lastShotIdx) {
      chosen = ready[(ready.indexOf(chosen) + 1 + Math.floor(Math.random() * (ready.length - 1))) % ready.length];
    }
    lastShotIdx = chosen;

    // Lech cao do +-6%, bo loc +-6%, am luong +-0.8 dB
    const rate = (0.94 + Math.random() * 0.12) * cao;
    const fltCenter = 2200 * (0.94 + Math.random() * 0.12);
    const fltDb = (Math.random() - 0.5) * 1.4;
    const gain = dbToLin((Math.random() * 2 - 1) * 0.8) * to;
    if (tram) playTone(masterGain, 'sine', 120, 38, 0.26, tram * 0.5, 0, 0);

    xepPhat(() => playBuffer(ensureShotBuffer(chosen), gunBusIn, {
      rate,
      gain,
      filterHz: fltCenter,
      filterType: 'peaking',
      filterGainDb: fltDb,
    }));
  }

  function playTone(out, type, f0, f1, dur, gainPeak, delay = 0, lowpassHz = 2600) {
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + dur;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(32, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(32, f1), t1);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.006, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t1);

    if (lowpassHz > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lowpassHz, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(out);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  function playNoise(out, f0, f1, q, dur, gainPeak, delay = 0) {
    if (!noiseBuffer) return;
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + dur;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(f1, t1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(flt);
    flt.connect(g);
    g.connect(out);
    src.start(t0, Math.random() * Math.max(0, 0.94 - dur), dur + 0.02);
  }

  // Tieng canh cua con quai gan nhat: hai vong lap chay san, chi doi to nho, trai phai va cao do
  const NHIP_CANH = { dragon: 0.46, daibang: 0.6, sutu: 0.52, camap: 0.74, bocap: 0.88, doi: 1.3, rongcon: 0.78, bocanh: 0.62, ong: 1 };
  let canh = null, canhLuc = 0;
  /** loai: ma quai hoac null (im). xa: met. pan: -1 trai, 1 phai. roi: met/giay, am la dang lao toi */
  function vayCanh(loai, xa = 0, pan = 0, roi = 0) {
    if (!ctx || ctx.state !== 'running' || (!canh && !loai)) return;
    const now = ctx.currentTime;
    if (canh && now - canhLuc < 0.045) return;
    canhLuc = now;
    if (!canh) {
      if (!ensureCueBuffer('vay-canh') || !ensureCueBuffer('vay-ong')) return;
      const lech = ctx.createStereoPanner?.() ?? null, ra = lech ?? masterGain;
      if (lech) lech.connect(masterGain);
      const nguon = (ten) => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = ensureCueBuffer(ten); src.loop = true; g.gain.value = 0; src.connect(g); g.connect(ra); src.start(now, Math.random()); return { src, g: g.gain }; };
      canh = { lech, canh: nguon('vay-canh'), ong: nguon('vay-ong') };
    }
    const to = loai ? Math.max(0, 1 - Math.max(0, xa - 1) / 6.5) ** 2 : 0, la = loai === 'ong' ? 'ong' : 'canh';
    canh.canh.g.setTargetAtTime(la === 'canh' ? to * 0.75 : 0, now, 0.05);
    canh.ong.g.setTargetAtTime(la === 'ong' ? to * 0.34 : 0, now, 0.05);
    if (!loai) return;
    canh[la].src.playbackRate.setTargetAtTime((NHIP_CANH[loai] ?? 1) * (1 - clamp(roi / 45, -0.2, 0.2)), now, 0.06);
    if (canh.lech) canh.lech.pan.setTargetAtTime(clamp(pan, -1, 1), now, 0.04);
  }

  // Tieng tia laze (nap / ban / dut) va luong lua phun cua trum
  const TIA_PITCH = { bocapchua: 1.1, daibang: 1.16, droxme: 1.04, sutu: 0.96, dragon: 0.86 };
  let tiaVoice = null;

  /** Tieng keu rieng cua tung trum. Drox me va bo cap chua dung tieng gam co san, doi do cao cho ra may moc va ra con trung */
  const KEU = { droxme: ['dragonCharge', 0.72], bocapchua: ['keu-sutu', 1.5] };
  function keuTrum(type, out, { rate = 1, ...them }) {
    const [ten, cao] = KEU[type] ?? ['keu-' + type, 1];
    playBuffer(ensureDragonBuffer(ten), out, { rate: rate * cao, ...them });
  }

  function stopTiaVoice(fadeSec = 0.025) {
    if (!tiaVoice || !ctx) return;
    const v = tiaVoice;
    tiaVoice = null;
    const now = ctx.currentTime;
    const tStop = now + Math.max(0.01, fadeSec);
    for (let i = 0; i < v.gains.length; i++) {
      const g = v.gains[i];
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, tStop);
      } catch (_) {}
    }
    for (let i = 0; i < v.nodes.length; i++) {
      try {
        v.nodes[i].stop(tStop + 0.015);
      } catch (_) {}
    }
  }

  function playTiaNap(out, giay, droneType) {
    stopTiaVoice(0.02);
    const dur = clamp(Number.isFinite(giay) && giay > 0.1 ? giay : 1.5, 0.2, 6);
    const pitch = TIA_PITCH[droneType] ?? 1.0;
    const maxF = ctx.sampleRate * 0.44;
    const t0 = ctx.currentTime;
    const t1 = t0 + dur;

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, t0);
    envGain.gain.linearRampToValueAtTime(0.06, t0 + Math.min(0.05, dur * 0.15));
    envGain.gain.exponentialRampToValueAtTime(1.0, Math.max(t0 + 0.08, t1 - 0.04));
    envGain.gain.exponentialRampToValueAtTime(0.0001, t1);
    envGain.connect(out);

    const tremGain = ctx.createGain();
    tremGain.gain.setValueAtTime(0.84, t0);
    tremGain.connect(envGain);

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5, t0);
    lfo.frequency.exponentialRampToValueAtTime(24, t1);
    lfoDepth.gain.setValueAtTime(0.16, t0);
    lfo.connect(lfoDepth);
    lfoDepth.connect(tremGain.gain);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(clamp(540 * pitch, 60, maxF), t0);
    lp.frequency.exponentialRampToValueAtTime(clamp(3600 * pitch, 120, maxF), t1);
    lp.connect(tremGain);

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(clamp(170 * pitch, 40, maxF), t0);
    osc1.frequency.exponentialRampToValueAtTime(clamp(1280 * pitch, 80, maxF), t1);
    g1.gain.setValueAtTime(0.14, t0);
    osc1.connect(g1);
    g1.connect(lp);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(clamp(340 * pitch, 40, maxF), t0);
    osc2.frequency.exponentialRampToValueAtTime(clamp(2160 * pitch, 80, maxF), t1);
    g2.gain.setValueAtTime(0.11, t0);
    osc2.connect(g2);
    g2.connect(tremGain);

    const nodes = [osc1, osc2, lfo];
    if (noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      nSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(clamp(440, 60, maxF), t0);
      bp.frequency.exponentialRampToValueAtTime(clamp(2750, 120, maxF), t1);
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.20, t0);
      nSrc.connect(bp);
      bp.connect(gn);
      gn.connect(envGain);
      nSrc.start(t0, Math.random() * 0.5);
      nSrc.stop(t1 + 0.02);
      nodes.push(nSrc);
    }

    osc1.start(t0);
    osc2.start(t0);
    lfo.start(t0);
    osc1.stop(t1 + 0.02);
    osc2.stop(t1 + 0.02);
    lfo.stop(t1 + 0.02);

    const voice = { nodes, gains: [envGain] };
    tiaVoice = voice;
    osc1.onended = () => {
      if (tiaVoice === voice) tiaVoice = null;
    };
  }

  function playTiaBan(out, giay, droneType) {
    stopTiaVoice(0.015);
    const dur = clamp(Number.isFinite(giay) && giay > 0.1 ? giay : 1.6, 0.2, 6);
    const pitch = TIA_PITCH[droneType] ?? 1.0;
    const maxF = ctx.sampleRate * 0.44;
    const t0 = ctx.currentTime;
    const tMid = t0 + dur * 0.5;
    const t1 = t0 + dur;

    // Tieng no mo dau
    playBuffer(ensureExplosionBuffer(), out, { rate: 0.80, gain: 0.58 });
    playTone(out, 'sine', 162, 36, 0.26, 0.50, 0, 0);
    playNoise(out, 3200, 880, 1.1, 0.14, 0.34, 0);

    // Tieng tia ren day, tram va rung, to nhat o giua (tMid), dung duoc giua chung
    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, t0);
    envGain.gain.linearRampToValueAtTime(0.56, t0 + Math.min(0.04, dur * 0.12));
    envGain.gain.linearRampToValueAtTime(1.0, tMid);
    envGain.gain.linearRampToValueAtTime(0.52, Math.max(tMid + 0.02, t1 - 0.07));
    envGain.gain.exponentialRampToValueAtTime(0.0001, t1);
    envGain.connect(out);

    const tremGain = ctx.createGain();
    tremGain.gain.setValueAtTime(0.80, t0);
    tremGain.connect(envGain);

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28, t0);
    lfo.frequency.linearRampToValueAtTime(36, tMid);
    lfo.frequency.linearRampToValueAtTime(24, t1);
    lfoDepth.gain.setValueAtTime(0.22, t0);
    lfo.connect(lfoDepth);
    lfoDepth.connect(tremGain.gain);

    const beamLp = ctx.createBiquadFilter();
    beamLp.type = 'lowpass';
    beamLp.Q.value = 1.4;
    beamLp.frequency.setValueAtTime(clamp(1150 * pitch, 120, maxF), t0);
    beamLp.frequency.exponentialRampToValueAtTime(clamp(2600 * pitch, 240, maxF), tMid);
    beamLp.frequency.exponentialRampToValueAtTime(clamp(1050 * pitch, 120, maxF), t1);
    beamLp.connect(tremGain);

    const oscSub = ctx.createOscillator();
    const gSub = ctx.createGain();
    oscSub.type = 'sawtooth';
    oscSub.frequency.setValueAtTime(clamp(72 * pitch, 36, maxF), t0);
    oscSub.frequency.linearRampToValueAtTime(clamp(82 * pitch, 40, maxF), tMid);
    oscSub.frequency.linearRampToValueAtTime(clamp(68 * pitch, 36, maxF), t1);
    gSub.gain.setValueAtTime(0.28, t0);
    oscSub.connect(gSub);
    gSub.connect(beamLp);

    const oscMid = ctx.createOscillator();
    const gMid = ctx.createGain();
    oscMid.type = 'sawtooth';
    oscMid.frequency.setValueAtTime(clamp(146 * pitch, 60, maxF), t0);
    oscMid.frequency.linearRampToValueAtTime(clamp(166 * pitch, 70, maxF), tMid);
    oscMid.frequency.linearRampToValueAtTime(clamp(138 * pitch, 60, maxF), t1);
    gMid.gain.setValueAtTime(0.22, t0);
    oscMid.connect(gMid);
    gMid.connect(beamLp);

    const oscHi = ctx.createOscillator();
    const gHi = ctx.createGain();
    oscHi.type = 'triangle';
    oscHi.frequency.setValueAtTime(clamp(290 * pitch, 120, maxF), t0);
    oscHi.frequency.linearRampToValueAtTime(clamp(334 * pitch, 140, maxF), tMid);
    oscHi.frequency.linearRampToValueAtTime(clamp(274 * pitch, 120, maxF), t1);
    gHi.gain.setValueAtTime(0.14, t0);
    oscHi.connect(gHi);
    gHi.connect(beamLp);

    const nodes = [oscSub, oscMid, oscHi, lfo];
    if (noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      nSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.0;
      bp.frequency.setValueAtTime(clamp(880, 120, maxF), t0);
      bp.frequency.exponentialRampToValueAtTime(clamp(2400, 240, maxF), tMid);
      bp.frequency.exponentialRampToValueAtTime(clamp(780, 120, maxF), t1);
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.40, t0);
      nSrc.connect(bp);
      bp.connect(gn);
      gn.connect(tremGain);
      nSrc.start(t0, Math.random() * 0.5);
      nSrc.stop(t1 + 0.02);
      nodes.push(nSrc);
    }

    oscSub.start(t0);
    oscMid.start(t0);
    oscHi.start(t0);
    lfo.start(t0);
    oscSub.stop(t1 + 0.02);
    oscMid.stop(t1 + 0.02);
    oscHi.stop(t1 + 0.02);
    lfo.stop(t1 + 0.02);

    const voice = { nodes, gains: [envGain] };
    tiaVoice = voice;
    oscSub.onended = () => {
      if (tiaVoice === voice) tiaVoice = null;
    };
  }

  function playTiaTat(out) {
    stopTiaVoice(0.025);
    playNoise(out, 2800, 420, 1.3, 0.22, 0.34, 0);
    playTone(out, 'sawtooth', 420, 72, 0.16, 0.12, 0, 1400);
    playTone(out, 'sine', 960, 210, 0.14, 0.07, 0.01, 0);
  }

  function playLuaPhun(out, giay) {
    const dur = clamp(Number.isFinite(giay) && giay > 0.1 ? giay : 1.1, 0.2, 5);
    const maxF = ctx.sampleRate * 0.44;
    const t0 = ctx.currentTime;
    const t1 = t0 + dur;

    // Tieng phut lua ban dau + nen gam tram
    playBuffer(ensureCueBuffer('lua0'), out, { rate: 0.80, gain: 0.48 });
    playTone(out, 'sine', 132, 48, Math.min(0.45, dur * 0.45), 0.32, 0, 0);
    playTone(out, 'sawtooth', 108, 56, dur, 0.15, 0, 360);
    playNoise(out, 2500, 1150, 1.1, Math.min(0.85, dur * 0.82), 0.16, 0.03);

    if (noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      nSrc.loop = true;

      const tRise = t0 + Math.min(0.14, dur * 0.2);
      const tHold = t0 + Math.max(dur * 0.25, dur - Math.min(0.22, dur * 0.25));

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.85;
      bp.frequency.setValueAtTime(clamp(380, 80, maxF), t0);
      bp.frequency.exponentialRampToValueAtTime(clamp(1320, 120, maxF), tRise);
      bp.frequency.exponentialRampToValueAtTime(clamp(880, 120, maxF), tHold);
      bp.frequency.exponentialRampToValueAtTime(clamp(300, 80, maxF), t1);

      const flutter = ctx.createOscillator();
      const flutterDepth = ctx.createGain();
      flutter.type = 'sine';
      flutter.frequency.setValueAtTime(11, t0);
      flutterDepth.gain.setValueAtTime(180, t0);
      flutter.connect(flutterDepth);
      flutterDepth.connect(bp.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.56, t0 + Math.min(0.06, dur * 0.15));
      g.gain.linearRampToValueAtTime(0.50, tHold);
      g.gain.exponentialRampToValueAtTime(0.0001, t1);

      nSrc.connect(bp);
      bp.connect(g);
      g.connect(out);
      nSrc.start(t0, Math.random() * 0.5);
      flutter.start(t0);
      nSrc.stop(t1 + 0.02);
      flutter.stop(t1 + 0.02);
    }
  }

  function handleEvent(ev, pan = 0) {
    if (isMuted || !ev || !ev.type) return;
    if (!ctx) return;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      if (ev.type === 'introCue') {
        ctx.resume().then(() => {
          syncUnlockState();
          if (!isMuted && ctx && ctx.state === 'running') handleEvent(ev, pan);
        }, () => {});
        return;
      }
      ctx.resume().then(syncUnlockState, () => {});
      return;
    }

    const out = makeOut(pan);

    switch (ev.type) {
      case 'shot': {
        playShot(ev.sung);
        break;
      }

      case 'no': {
        playBuffer(ensureExplosionBuffer(), out, { rate: 0.66, gain: 1 });
        break;
      }

      case 'introCue': {
        if (ev.cue === 'select') {
          playNoise(masterGain, 3400, 2200, 1.8, 0.025, 0.22);
          playTone(masterGain, 'triangle', 420, 640, 0.16, 0.14, 0, 2400);
          playTone(masterGain, 'sine', 840, 1260, 0.18, 0.08, 0.02, 0);
        } else if (ev.cue === 'alarm') {
          for (const d of [0, 0.30]) {
            playTone(masterGain, 'sawtooth', 720, 540, 0.22, 0.14, d, 1650);
            playTone(masterGain, 'triangle', 360, 270, 0.22, 0.09, d, 1100);
          }
        } else if (ev.cue === 'clash') {
          playNoise(masterGain, 420, 3600, 1.2, 0.34, 0.32);
          playTone(masterGain, 'sawtooth', 180, 680, 0.32, 0.10, 0, 1800);
          playTone(masterGain, 'sine', 150, 44, 0.24, 0.42, 0.34, 0);
          playTone(masterGain, 'triangle', 880, 440, 0.22, 0.12, 0.34, 2400);
          playNoise(masterGain, 2800, 900, 1.1, 0.14, 0.28, 0.34);
        } else if (ev.cue === 'visor') {
          playBuffer(ensureCueBuffer('cam'), masterGain, { rate: 0.76, gain: 0.72 });
          playTone(masterGain, 'sine', 130, 52, 0.12, 0.28, 0, 0);
          playTone(masterGain, 'sine', 1500, 2900, 0.22, 0.085, 0.18, 0);
          playTone(masterGain, 'sine', 2900, 1200, 0.20, 0.07, 0.40, 0);
          playNoise(masterGain, 3200, 4800, 2.0, 0.34, 0.08, 0.18);
        } else if (ev.cue === 'moSung') {
          playNoise(masterGain, 700, 3000, 1.2, 0.16, 0.16);
          playTone(masterGain, 'triangle', 300, 520, 0.14, 0.08, 0.03, 2200);
        } else if (ev.cue === 'luotSung') {
          playNoise(masterGain, 2600, 1700, 2.2, 0.03, 0.2);
          playTone(masterGain, 'square', 190, 130, 0.04, 0.05, 0, 1400);
        } else if (ev.cue === 'boSung') {
          playNoise(masterGain, 2400, 500, 1.1, 0.13, 0.12);
        } else if (ev.cue === 'cutin') {
          playNoise(masterGain, 520, 4200, 1.3, 0.24, 0.26);
          playTone(masterGain, 'triangle', 587.33, 587.33, 0.42, 0.09, 0.12, 3000);
          playTone(masterGain, 'triangle', 880, 880, 0.42, 0.07, 0.14, 3000);
          playTone(masterGain, 'sine', 1174.66, 1174.66, 0.40, 0.05, 0.16, 0);
        }
        break;
      }

      case 'doiSung': {
        playBuffer(ensureCueBuffer('sac'), masterGain, { rate: 1.12, gain: 0.8 });
        break;
      }

      case 'portalMo': {
        // Cong xe khong gian: tram keo sau + tieng xe gio loe sang
        playTone(out, 'sawtooth', 170, 58, 0.48, 0.16, 0, 920);
        playTone(out, 'triangle', 320, 620, 0.28, 0.08, 0.04, 2200);
        playNoise(out, 380, 2400, 1.3, 0.42, 0.26, 0);
        break;
      }

      case 'quaiPhun': {
        if (ev.giaiDoan === 'bao') {
          playNoise(out, 900, 2400, 1.4, 0.34, 0.16, 0);
          playTone(out, 'triangle', 310, 680, 0.30, 0.08, 0, 1900);
        } else {
          playTone(out, 'sawtooth', 440, 150, 0.20, 0.14, 0, 1900);
          playNoise(out, 1600, 480, 1.0, 0.16, 0.24, 0);
        }
        break;
      }

      case 'quaiVut': {
        // Tieng gio vut qua mat quet noi trai-phai bang StereoPannerNode
        if (!noiseBuffer) break;
        const t0 = ctx.currentTime, dur = 0.38;
        const dir = (ev.vx ?? 1) >= 0 ? 1 : -1;
        const pStart = clamp(pan - 0.55 * dir, -1, 1), pEnd = clamp(pan + 0.55 * dir, -1, 1);
        const dest = ctx.createStereoPanner ? ctx.createStereoPanner() : masterGain;
        if (ctx.createStereoPanner) {
          dest.pan.setValueAtTime(pStart, t0);
          dest.pan.linearRampToValueAtTime(pEnd, t0 + dur);
          dest.connect(masterGain);
        }
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
        const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = 1.1;
        flt.frequency.setValueAtTime(340, t0);
        flt.frequency.exponentialRampToValueAtTime(1950, t0 + dur * 0.45);
        flt.frequency.exponentialRampToValueAtTime(280, t0 + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.38, t0 + dur * 0.42);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt); flt.connect(g); g.connect(dest);
        src.start(t0, Math.random() * 0.4, dur + 0.02);
        break;
      }

      case 'quaiCan': {
        // Quai lay da: rit len bao truoc, roi tieng canh xe gio dung luc bo nhao (sau 0,4 giay)
        playTone(out, 'triangle', 520, 1150, 0.3, 0.16, 0, 3000);
        playTone(out, 'sawtooth', 260, 540, 0.28, 0.06, 0.02, 1800);
        playNoise(out, 600, 2100, 0.9, 0.5, 0.42, 0.4);
        break;
      }

      case 'empty': {
        const buf = ensureCueBuffer('empty');
        playBuffer(buf, masterGain, { rate: 0.96 + Math.random() * 0.08, gain: 0.72 });
        break;
      }

      case 'gunCue': {
        if (CUE_NAMES.includes(ev.cue)) {
          const buf = ensureCueBuffer(ev.cue);
          const gainMap = { thao: 0.68, rutra: 0.76, cam: 1.0, sac: 0.78, len: 0.90 };
          playBuffer(buf, masterGain, {
            rate: 0.97 + Math.random() * 0.06,
            gain: gainMap[ev.cue] ?? 0.80,
          });
        }
        break;
      }

      case 'droneHit': {
        // Dan cham vo thep kho gon, NHO hon han phat sung
        playNoise(out, 2800, 1400, 1.6, 0.032, 0.34);
        playTone(out, 'triangle', 460, 190, 0.035, 0.14, 0, 2200);
        break;
      }

      case 'droneDown': {
        if (ev.droneType === 'dragon') {
          playBuffer(ensureDragonBuffer('dragonDown'), masterGain, { gain: 0.69 });
          break;
        }
        if (ev.droneType in QUAI_NOTE) {
          // Chay xet xoay roi (~0,31 giay) roi moi no bup kem not combo (day manh hon neu an Cau Lua / Dai Bac)
          const nang = ev.sung === 'lua' || ev.sung === 'phao';
          const cao = QUAI_NOTE[ev.droneType] * (0.94 + Math.random() * 0.12), not = COMBO_NOTES[Math.min(COMBO_NOTES.length, Math.max(1, ev.combo || 1)) - 1];
          playNoise(out, 2600, 680, 1.4, 0.28, nang ? 0.28 : 0.2, 0);
          playTone(out, 'sawtooth', cao * 1.9, cao * 0.55, 0.26, 0.10, 0, 1600);
          playTone(out, 'sine', cao * (nang ? 1.8 : 2.1), cao * 0.55, nang ? 0.18 : 0.13, nang ? 0.42 : 0.30, 0.31, 0);
          playNoise(out, nang ? 1900 : 1500, 360, 1, nang ? 0.16 : 0.11, nang ? 0.46 : 0.34, 0.31);
          playTone(out, 'triangle', not, not, 0.12, 0.075, 0.34, 3200);
          break;
        }
        const midBoss = ev.droneType === 'camap' || ev.droneType === 'bocap';
        const boss = ev.droneType === 'boss' || ev.droneType === 'daibang' || ev.droneType === 'sutu';
        if (boss || midBoss) playBuffer(ensureDragonBuffer('dragonStagger'), out, { rate: midBoss ? 1.1 : 0.9, gain: midBoss ? 0.24 : 0.32, delay: 0.12 });
        const tank = ev.droneType === 'tank';
        const expBuf = ensureExplosionBuffer();
        const baseRate = boss ? 0.74 : midBoss ? 0.8 : tank ? 0.86 : 0.96 + Math.random() * 0.14;
        const baseGain = boss || midBoss ? 1.0 : tank ? 1.0 : 0.95;
        playBuffer(expBuf, out, { rate: baseRate, gain: baseGain });

        if (boss || midBoss) {
          playBuffer(expBuf, out, { rate: 0.82, gain: 0.56, delay: 0.17 });
          if (boss) playBuffer(expBuf, out, { rate: 0.68, gain: 0.66, delay: 0.36 });
        }

        // Tieng diem thuong giu lai nhung nho, gon
        const note = COMBO_NOTES[Math.min(COMBO_NOTES.length, Math.max(1, ev.combo || 1)) - 1];
        playTone(out, 'triangle', note, note, 0.13, 0.075, 0.06, 3200);
        playTone(out, 'sine', note * 2, note * 2, 0.15, 0.045, 0.10, 0);
        break;
      }

      case 'trumDen':
        keuTrum(ev.droneType, masterGain, { gain: 0.5, delay: 0.35 });
        break;
      case 'trumGong':
        playBuffer(ensureDragonBuffer('dragonCharge'), out, { rate: ev.don === 0 ? 1 : 1.28, gain: 0.5 });
        if (ev.don === 0) keuTrum(ev.droneType, out, { rate: 1.08, gain: 0.45 });
        break;
      case 'trumPhun':
        if (ev.droneType === 'sutu') playBuffer(ensureDragonBuffer('keu-sutu'), out, { rate: 1.18, gain: 0.55 });
        playBuffer(ensureDragonBuffer('dragonBreath'), out, { rate: ev.droneType === 'sutu' ? 1.15 : 1.6, gain: 0.45 });
        break;
      case 'trumCan':
        playBuffer(ensureExplosionBuffer(), out, { rate: 1.35, gain: 0.34 });
        break;
      case 'trumChoang':
        playBuffer(ensureDragonBuffer('dragonStagger'), out, { rate: 1.15, gain: 0.6 });
        break;
      case 'trumGian':
        keuTrum(ev.droneType, masterGain, { rate: 0.9, gain: 0.46 });
        break;
      case 'tiaNap':
        playTiaNap(out, ev.giay, ev.droneType);
        break;
      case 'tiaBan':
        playTiaBan(out, ev.giay, ev.droneType);
        break;
      case 'tiaTat':
        playTiaTat(out);
        break;
      case 'luaPhun':
        playLuaPhun(out, ev.giay);
        break;
      case 'toDen':
        playTone(masterGain, 'sawtooth', ev.droneType === 'camap' ? 140 : 190, 95, 0.38, 0.18, 0, 820);
        playNoise(masterGain, 520, 1400, 1.2, 0.34, 0.22, 0.05);
        break;
      case 'toGong':
        playBuffer(ensureDragonBuffer('dragonCharge'), out, { rate: ev.droneType === 'camap' ? 1.2 : 1.45, gain: 0.42 });
        break;
      case 'toBan':
        playTone(out, 'sawtooth', 620, 140, 0.16, 0.14, 0, 2100);
        playNoise(out, 1500, 480, 1.1, 0.11, 0.24, 0);
        break;
      case 'toCan':
        playBuffer(ensureExplosionBuffer(), out, { rate: 1.4, gain: 0.32 });
        break;
      case 'toChoang':
        playBuffer(ensureDragonBuffer('dragonStagger'), out, { rate: 1.28, gain: 0.5 });
        break;

      case 'dragonCharge': {
        playBuffer(ensureDragonBuffer('dragonCharge'), out, { gain: 0.64 });
        break;
      }

      case 'dragonBreath': {
        playBuffer(ensureDragonBuffer('dragonBreath'), out, { gain: 0.67 });
        break;
      }

      case 'dragonStagger': {
        playBuffer(ensureDragonBuffer('dragonStagger'), out, { gain: 0.66 });
        break;
      }

      case 'dragonPart': {
        playBuffer(ensureDragonBuffer('dragonPart'), out, { gain: 0.67 });
        break;
      }

      case 'dragonPhase': {
        playBuffer(ensureDragonBuffer('dragonPhase'), masterGain, { gain: 0.67 });
        break;
      }

      case 'droneCharge': {
        // Canh bao drone sap ban (nhe, ro, khong gat)
        playTone(out, 'triangle', 220, 680, 0.38, 0.09, 0, 1600);
        playTone(out, 'sine', 440, 1360, 0.38, 0.06, 0, 0);
        break;
      }

      case 'droneFire': {
        // Phat ban cua drone (phan biet ro voi sung cua nguoi choi)
        playTone(out, 'sawtooth', 720, 150, 0.18, 0.13, 0, 2200);
        playNoise(out, 1400, 520, 1.1, 0.10, 0.24);
        break;
      }

      case 'boltDown': {
        // Ban ha dan dich giua khong trung
        playNoise(out, 3600, 1500, 1.8, 0.085, 0.32);
        playTone(out, 'sine', 1320, 460, 0.09, 0.10, 0, 0);
        break;
      }

      case 'playerHit': {
        // Trung don: cu nen tram + hai nhip canh bao ngan
        playTone(masterGain, 'sine', 125, 36, 0.28, 0.58, 0, 0);
        playNoise(masterGain, 520, 160, 0.7, 0.18, 0.45);
        playTone(masterGain, 'triangle', 580, 580, 0.06, 0.06, 0.09, 1400);
        playTone(masterGain, 'triangle', 580, 580, 0.06, 0.06, 0.20, 1400);
        break;
      }

      case 'waveStart': {
        if (ev.dragon) {
          playBuffer(ensureDragonBuffer('dragonRoar'), masterGain, { gain: 0.67 });
        } else if (ev.boss) {
          for (const d of [0, 0.40, 0.80]) {
            playTone(masterGain, 'sawtooth', 96, 88, 0.34, 0.19, d, 620);
            playTone(masterGain, 'triangle', 360, 310, 0.20, 0.06, d, 1200);
          }
        } else {
          playTone(masterGain, 'triangle', 220, 330, 0.24, 0.10, 0, 1500);
          playTone(masterGain, 'triangle', 587.33, 587.33, 0.12, 0.11, 0.18, 2800);
          playTone(masterGain, 'triangle', 880, 880, 0.18, 0.11, 0.30, 2800);
        }
        break;
      }

      case 'waveClear': {
        [440, 587.33, 880].forEach((f, i) => {
          playTone(masterGain, 'triangle', f, f, 0.22, 0.11, i * 0.09, 2800);
          playTone(masterGain, 'sine', f * 2, f * 2, 0.18, 0.04, i * 0.09, 0);
        });
        break;
      }

      case 'gameOver': {
        if (ev.won) {
          playBuffer(ensureDragonBuffer('victory'), masterGain, { gain: 0.82 });
        } else {
          playTone(masterGain, 'sawtooth', 260, 52, 0.95, 0.16, 0, 950);
          playTone(masterGain, 'sine', 150, 34, 1.05, 0.38, 0.04, 0);
          playNoise(masterGain, 540, 120, 0.65, 0.80, 0.26, 0.04);
        }
        break;
      }

      default:
        break;
    }
  }

  scheduleRemainingBuffers();

  const api = {
    unlock,
    handleEvent,
    vayCanh,
    setMuted,
    get muted() {
      return isMuted;
    },
    set muted(v) {
      setMuted(v);
    },
  };
  activeAudio = api;
  return api;
}
