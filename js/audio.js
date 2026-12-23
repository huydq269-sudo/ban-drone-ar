/**
 * Am thanh tong hop bang WebAudio, khong co file nao.
 * createAudio() -> { unlock(), handleEvent(ev, pan), setMuted(bool), muted }
 */
export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let isMuted = false;

  // Not thuong khi ha lien tiep, cao dan theo chuoi
  const COMBO_NOTES = [440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 1.05;

    // Chan dinh de ban lien tuc khong be tieng
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 20;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.14;

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Tieng xi trang 1 giay, tao mot lan roi dung lai
    const len = Math.floor(ctx.sampleRate);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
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
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 1.05, now, 0.015);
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

  function playTone(out, type, f0, f1, dur, gainPeak, delay = 0, lowpassHz = 2600) {
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + dur;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t1);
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

  // Tieng xi loc dai: f0 -> f1, q cang cao cang ra tieng kim loai
  function playNoise(out, f0, f1, q, dur, gainPeak, delay = 0) {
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
    g.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(flt);
    flt.connect(g);
    g.connect(out);
    src.start(t0, Math.random() * Math.max(0, 0.95 - dur), dur + 0.02);
  }

  // Tung nhip thay pin, khop voi canh dong trong view/gun-model.js
  const CUES = {
    thao(o) { playNoise(o, 3200, 2600, 2, 0.05, 0.9); playTone(o, 'sine', 420, 120, 0.22, 0.16); },
    rutra(o) { playNoise(o, 1500, 1200, 1.5, 0.09, 0.8); playTone(o, 'square', 210, 95, 0.07, 0.26, 0, 1800); playNoise(o, 700, 380, 0.7, 0.28, 0.45, 0.04); },
    cam(o) { playTone(o, 'sine', 170, 42, 0.24, 0.95); playNoise(o, 1100, 700, 0.9, 0.10, 1.0); playTone(o, 'square', 520, 260, 0.05, 0.30, 0, 2400); },
    sac(o) { playTone(o, 'sawtooth', 180, 1250, 0.22, 0.24, 0, 3200); playTone(o, 'sine', 360, 2400, 0.22, 0.26, 0, 0); },
    len(o) { playNoise(o, 2700, 2500, 3, 0.05, 0.9); playNoise(o, 1700, 1500, 3, 0.05, 0.9, 0.035); playTone(o, 'sine', 1318, 1310, 0.24, 0.2, 0.06, 0); },
  };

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
        // Phat plasma: danh gon, co than tram
        playTone(out, 'sawtooth', 1500, 190, 0.13, 0.28, 0, 5200);
        playTone(out, 'sine', 260, 58, 0.12, 0.55, 0, 0);
        playNoise(out, 2600, 1100, 0.8, 0.07, 0.50);
        break;
      }

      case 'empty': {
        playNoise(out, 2400, 2100, 4, 0.035, 0.5);
        playTone(out, 'square', 170, 120, 0.05, 0.10, 0.02, 900);
        break;
      }

      case 'gunCue': {
        CUES[ev.cue]?.(out);
        break;
      }

      case 'droneHit': {
        // Dan cham vo thep
        playNoise(out, 3400, 2200, 5, 0.07, 0.55);
        playTone(out, 'triangle', 1180, 640, 0.09, 0.16, 0, 4200);
        break;
      }

      case 'droneDown': {
        const boss = ev.droneType === 'boss';
        const k = boss ? 1.7 : ev.droneType === 'tank' ? 1.3 : 1;
        playTone(out, 'sine', 150, 34, 0.36 * k, 0.75, 0, 0);
        playNoise(out, 900, 160, 0.6, 0.34 * k, 0.8);
        playNoise(out, 3800, 1500, 3, 0.20, 0.22, 0.05); // manh giap vang
        const note = COMBO_NOTES[Math.min(COMBO_NOTES.length, Math.max(1, ev.combo || 1)) - 1];
        playTone(out, 'triangle', note, note, 0.16, 0.13, 0.05, 3600);
        playTone(out, 'sine', note * 2, note * 2, 0.20, 0.09, 0.10, 0);
        if (boss) {
          for (const d of [0.16, 0.33, 0.50]) {
            playTone(out, 'sine', 120, 30, 0.5, 0.6, d, 0);
            playNoise(out, 700, 120, 0.5, 0.45, 0.6, d);
          }
          playTone(masterGain, 'sawtooth', 110, 440, 0.7, 0.12, 0.6, 1800);
          playTone(masterGain, 'triangle', 880, 880, 0.6, 0.14, 1.1, 3200);
        }
        break;
      }

      case 'droneCharge': {
        // Canh bao sap ban: rit len dan
        playTone(out, 'sawtooth', 190, 760, 0.42, 0.10, 0, 1700);
        playTone(out, 'sine', 380, 1520, 0.42, 0.10, 0, 0);
        break;
      }

      case 'droneFire': {
        playTone(out, 'sawtooth', 780, 140, 0.20, 0.17, 0, 2600);
        playNoise(out, 1300, 500, 1, 0.12, 0.35);
        break;
      }

      case 'boltDown': {
        playNoise(out, 4200, 1800, 2, 0.12, 0.45);
        playTone(out, 'sine', 1760, 520, 0.12, 0.16, 0, 0);
        break;
      }

      case 'playerHit': {
        // Trung giap: tieng nen tram va hai nhip bao dong ngan
        playTone(masterGain, 'sine', 130, 38, 0.32, 0.85, 0, 0);
        playNoise(masterGain, 500, 180, 0.7, 0.2, 0.7);
        playTone(masterGain, 'square', 620, 620, 0.07, 0.07, 0.10, 1600);
        playTone(masterGain, 'square', 620, 620, 0.07, 0.07, 0.22, 1600);
        break;
      }

      case 'waveStart': {
        if (ev.boss) {
          for (const d of [0, 0.42, 0.84]) {
            playTone(masterGain, 'sawtooth', 98, 92, 0.36, 0.26, d, 700);
            playTone(masterGain, 'square', 392, 330, 0.24, 0.07, d, 1400);
          }
        } else {
          playTone(masterGain, 'sawtooth', 110, 330, 0.34, 0.11, 0, 1500);
          playTone(masterGain, 'triangle', 660, 660, 0.12, 0.16, 0.22, 3200);
          playTone(masterGain, 'triangle', 880, 880, 0.20, 0.16, 0.34, 3200);
        }
        break;
      }

      case 'waveClear': {
        [440, 587.33, 880].forEach((f, i) => {
          playTone(masterGain, 'triangle', f, f, 0.26, 0.16, i * 0.09, 3200);
          playTone(masterGain, 'sine', f * 2, f * 2, 0.22, 0.05, i * 0.09, 0);
        });
        break;
      }

      case 'gameOver': {
        playTone(masterGain, 'sawtooth', 330, 55, 1.1, 0.2, 0, 1100);
        playTone(masterGain, 'sine', 165, 36, 1.2, 0.5, 0.05, 0);
        playNoise(masterGain, 600, 120, 0.6, 0.9, 0.35, 0.05);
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
