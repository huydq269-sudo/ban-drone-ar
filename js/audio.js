/**
 * Pure WebAudio procedural tactical synthesizer (zero external files).
 * Contract: createAudio() -> { unlock(), handleEvent(ev, pan), setMuted(bool), muted }
 */
export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let isMuted = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 0.72;

    // Gentle master limiter so overlapping bursts never clip or sound harsh
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Pre-generate 1.5s reusable white/pink-tinted noise buffer once
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.92 * b0 + white * 0.28;
      b1 = 0.65 * b1 + white * 0.55;
      data[i] = Math.max(-1, Math.min(1, (white * 0.45 + b0 * 0.35 + b1 * 0.2)));
    }

    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    // iOS Safari silent tick inside user gesture to guarantee unlock
    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch (_) {
      // Ignore if AudioContext is not ready yet
    }
  }

  function setMuted(next) {
    isMuted = Boolean(next);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.72, now, 0.015);
    }
  }

  function makeOut(pan) {
    const p = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
    if (ctx.createStereoPanner && Math.abs(p) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = p;
      panner.connect(masterGain);
      return panner;
    }
    return masterGain;
  }

  function playTone(out, type, f0, f1, dur, gainPeak, delay = 0, filterFreq = 0) {
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + dur;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t1);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, dur * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0001, t1);

    if (filterFreq > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(out);
    osc.start(t0);
    osc.stop(t1 + 0.015);
  }

  function playNoise(out, dur, gainPeak, filterType, freq0, freq1, q = 1, delay = 0) {
    if (!noiseBuffer) return;
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + dur;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const offset = Math.random() * Math.max(0.05, noiseBuffer.duration - dur - 0.05);

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, freq0), t0);
    if (freq1 !== freq0) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t1);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.008, dur * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t1);

    src.connect(flt);
    flt.connect(g);
    g.connect(out);
    src.start(t0, offset, dur + 0.02);
  }

  function handleEvent(ev, pan = 0) {
    if (isMuted || !ev || !ev.type) return;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      return;
    }

    const out = makeOut(pan);

    switch (ev.type) {
      case 'shot': {
        // Punchy warm tactical pulse carbine: tight sub thump + crisp crack + subtle chirp
        playTone(out, 'triangle', 195, 54, 0.085, 0.42);
        playNoise(out, 0.075, 0.34, 'bandpass', 1550, 520, 1.1);
        playTone(out, 'sine', 880, 310, 0.045, 0.1, 0, 2200);
        break;
      }

      case 'empty': {
        // Dry mechanical trigger click
        playNoise(out, 0.028, 0.22, 'highpass', 2100, 1800, 1.4);
        playTone(out, 'triangle', 390, 210, 0.032, 0.14);
        break;
      }

      case 'reloadStart': {
        // Mag latch click + downward slide whirr
        playNoise(out, 0.035, 0.22, 'bandpass', 1900, 1100, 2.2, 0);
        playTone(out, 'triangle', 480, 220, 0.07, 0.12, 0.03);
        playNoise(out, 0.14, 0.14, 'bandpass', 950, 420, 1.8, 0.05);
        break;
      }

      case 'reloadEnd': {
        // Solid mag seat + crisp bolt clack + soft ready chirp
        playTone(out, 'triangle', 170, 95, 0.065, 0.26, 0);
        playNoise(out, 0.045, 0.24, 'bandpass', 1400, 2200, 2.0, 0.07);
        playTone(out, 'sine', 540, 810, 0.09, 0.12, 0.11);
        break;
      }

      case 'droneHit': {
        // Crisp metallic impact + subtle tactile hit-confirm tick
        playTone(out, 'triangle', 1120, 620, 0.05, 0.2, 0, 2600);
        playNoise(out, 0.042, 0.18, 'bandpass', 2400, 1200, 2.2);
        break;
      }

      case 'droneDown': {
        const isBoss = ev.droneType === 'boss';
        const isTank = ev.droneType === 'tank';
        const dur = isBoss ? 0.85 : isTank ? 0.56 : 0.4;
        const boomGain = isBoss ? 0.62 : isTank ? 0.5 : 0.42;

        // Low sub impact + warm filtered noise explosion
        playTone(out, 'sine', isBoss ? 120 : 145, 28, dur, boomGain);
        playNoise(out, dur * 0.9, boomGain * 0.85, 'lowpass', 1350, 140, 0.8);
        // Metallic debris shimmer
        playNoise(out, dur * 0.55, 0.18, 'bandpass', 2600, 900, 1.6, 0.04);

        // Rewarding harmonic confirm scaled mildly by combo
        const comboStep = Math.min(8, Math.max(0, (ev.combo || 1) - 1));
        const baseFreq = 460 * Math.pow(1.06, comboStep);
        playTone(out, 'triangle', baseFreq, baseFreq * 1.25, 0.11, 0.13, 0.02, 2400);

        if (isBoss) {
          // Secondary shockwave rumble
          playTone(out, 'sine', 92, 24, 0.72, 0.5, 0.22);
          playNoise(out, 0.62, 0.38, 'lowpass', 820, 110, 0.9, 0.2);
        }
        break;
      }

      case 'droneCharge': {
        // Rising stereo-panned threat whine
        playTone(out, 'sawtooth', 310, 760, 0.28, 0.14, 0, 1500);
        playTone(out, 'sine', 620, 1140, 0.24, 0.08, 0.03);
        break;
      }

      case 'droneFire': {
        // Distinct alien plasma release
        playTone(out, 'sawtooth', 760, 185, 0.15, 0.22, 0, 1800);
        playNoise(out, 0.08, 0.14, 'bandpass', 1800, 650, 1.5);
        break;
      }

      case 'boltDown': {
        // Crisp plasma intercept shatter
        playTone(out, 'sine', 1180, 1920, 0.085, 0.18);
        playNoise(out, 0.09, 0.2, 'highpass', 1700, 3200, 1.2);
        break;
      }

      case 'playerHit': {
        // Low visceral shield impact thump (centered, non-harsh)
        playTone(masterGain, 'sine', 148, 36, 0.24, 0.55);
        playNoise(masterGain, 0.18, 0.28, 'lowpass', 720, 160, 1.0);
        playTone(masterGain, 'triangle', 220, 90, 0.16, 0.18, 0.02, 900);
        break;
      }

      case 'waveStart': {
        if (ev.boss) {
          // Ominous low tactical boss horn
          playTone(masterGain, 'sawtooth', 146.8, 142, 0.52, 0.22, 0, 520);
          playTone(masterGain, 'sawtooth', 220, 214, 0.52, 0.16, 0.04, 640);
          playTone(masterGain, 'sine', 73.4, 65.4, 0.65, 0.32, 0.12);
        } else {
          // Clean two-tone tactical start pulse
          playTone(masterGain, 'triangle', 392, 392, 0.13, 0.16, 0, 1600);
          playTone(masterGain, 'triangle', 523.25, 523.25, 0.22, 0.18, 0.14, 1800);
        }
        break;
      }

      case 'waveClear': {
        // Uplifting 3-note major tactical cadence
        playTone(masterGain, 'triangle', 523.25, 523.25, 0.16, 0.16, 0, 2200);
        playTone(masterGain, 'triangle', 659.25, 659.25, 0.16, 0.16, 0.11, 2400);
        playTone(masterGain, 'triangle', 783.99, 783.99, 0.3, 0.19, 0.22, 2600);
        break;
      }

      case 'gameOver': {
        // Solemn descending tactical triad
        playTone(masterGain, 'triangle', 392, 370, 0.24, 0.2, 0, 1200);
        playTone(masterGain, 'triangle', 311.13, 293.66, 0.26, 0.2, 0.2, 1000);
        playTone(masterGain, 'triangle', 261.63, 196, 0.55, 0.24, 0.42, 850);
        playTone(masterGain, 'sine', 98, 65.4, 0.6, 0.26, 0.42);
        break;
      }

      default:
        break;
    }
  }

  return {
    unlock,
    handleEvent,
    setMuted,
    get muted() {
      return isMuted;
    },
    set muted(v) {
      setMuted(v);
    },
  };
}
