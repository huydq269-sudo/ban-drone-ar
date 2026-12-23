/**
 * Tactical HUD & Screen Controller.
 * Contract: createUI() -> { on(name, cb), showScreen(name, data), update(state, aimInfo), handleEvent(ev) }
 * Zero unnecessary DOM writes in update(): every field is diffed against cached state.
 */
export function createUI() {
  const listeners = new Map();

  function on(name, cb) {
    if (typeof cb !== 'function') return () => {};
    let set = listeners.get(name);
    if (!set) {
      set = new Set();
      listeners.set(name, set);
    }
    set.add(cb);
    return () => set.delete(cb);
  }

  function emit(name, arg) {
    const set = listeners.get(name);
    if (!set || set.size === 0) return false;
    for (const cb of set) {
      cb(arg);
    }
    return true;
  }

  // Screen elements
  const screens = {
    menu: document.getElementById('screen-menu'),
    loading: document.getElementById('screen-loading'),
    hud: document.getElementById('screen-hud'),
    paused: document.getElementById('screen-paused'),
    over: document.getElementById('screen-over'),
    error: document.getElementById('screen-error'),
  };

  // Menu elements
  const menuBestWrap = document.getElementById('menu-best');
  const menuBestVal = document.getElementById('menu-best-val');
  const btnStart = document.getElementById('btn-start');

  // Loading elements
  const loadingTitle = document.getElementById('loading-title');
  const loadingMsg = document.getElementById('loading-msg');

  // HUD elements
  const hudWave = document.getElementById('hud-wave');
  const hudHpPlate = document.getElementById('hud-hp-plate');
  const hudHp = document.getElementById('hud-hp');
  const hudHpFill = document.getElementById('hud-hp-fill');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const waveBanner = document.getElementById('wave-banner');
  const waveBannerTitle = document.getElementById('wave-banner-title');
  const waveBannerSub = document.getElementById('wave-banner-sub');
  const waveBreakPill = document.getElementById('wave-break-pill');

  const reticle = document.getElementById('reticle');
  const retReloadArc = document.getElementById('ret-reload-arc');
  const hitMarker = document.getElementById('hit-marker');
  const damageFlash = document.getElementById('damage-flash');
  const damageDir = document.getElementById('damage-dir');
  const threatRing = document.getElementById('threat-ring');

  const ammoBlock = document.getElementById('ammo-block');
  const hudAmmo = document.getElementById('hud-ammo');
  const hudMag = document.getElementById('hud-mag');
  const hudAmmoFill = document.getElementById('hud-ammo-fill');
  const hudAmmoStatus = document.getElementById('hud-ammo-status');

  const btnPause = document.getElementById('btn-pause');
  const btnFire = document.getElementById('btn-fire');
  const btnAim = document.getElementById('btn-aim');
  const btnReload = document.getElementById('btn-reload');
  const muteBtns = Array.from(document.querySelectorAll('.js-mute-btn'));

  // Paused elements
  const pauseWave = document.getElementById('pause-wave');
  const pauseScore = document.getElementById('pause-score');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseHome = document.getElementById('btn-pause-home');

  // Game Over elements
  const overNewBest = document.getElementById('over-new-best');
  const overScore = document.getElementById('over-score');
  const overBest = document.getElementById('over-best');
  const overWave = document.getElementById('over-wave');
  const overKills = document.getElementById('over-kills');
  const overAcc = document.getElementById('over-acc');
  const btnOverRestart = document.getElementById('btn-over-restart');
  const btnOverHome = document.getElementById('btn-over-home');

  // Error elements
  const errorTitle = document.getElementById('error-title');
  const errorMsg = document.getElementById('error-msg');
  const btnErrorContinue = document.getElementById('btn-error-continue');
  const btnErrorRetry = document.getElementById('btn-error-retry');
  const btnErrorHome = document.getElementById('btn-error-home');

  // Pre-create pooled off-screen threat arrow DOM nodes (8 slots, zero per-frame DOM creation)
  const THREAT_POOL_SIZE = 8;
  const threatSlots = [];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < THREAT_POOL_SIZE; i++) {
    const el = document.createElement('div');
    el.className = 'threat-arrow';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const poly = document.createElementNS(SVG_NS, 'polygon');
    poly.setAttribute('points', '12,2 21,19 12,14.5 3,19');
    poly.setAttribute('fill', 'currentColor');
    poly.setAttribute('stroke', '#090C10');
    poly.setAttribute('stroke-width', '1.8');
    svg.appendChild(poly);
    el.appendChild(svg);
    if (threatRing) threatRing.appendChild(el);
    threatSlots.push({
      el,
      active: false,
      urgent: false,
      x: -999,
      y: -999,
      deg: -999,
    });
  }

  // UI internal state
  let currentScreen = 'menu';
  let muted = false;
  let firePointerId = null;
  let aimPointerId = null;

  let hitTimer = 0;
  let damageTimer = 0;
  let bannerTimer = 0;
  let emptyShakeTimer = 0;
  let lastUrgentAngle = null;
  let lastUrgentStamp = 0;
  let viewW = window.innerWidth || 360;
  let viewH = window.innerHeight || 640;

  window.addEventListener('resize', () => {
    viewW = window.innerWidth || 360;
    viewH = window.innerHeight || 640;
  });

  // Cached DOM diff values so update() never thrashes the DOM
  const RELOAD_CIRC = 163.36;
  const cache = {
    hp: -1,
    maxHp: -1,
    hpPct: -1,
    lowHp: false,
    ammo: -1,
    magSize: -1,
    lowAmmo: false,
    reloading: false,
    reloadStep: -1,
    ammoBarStep: -1,
    ammoStatus: '',
    wave: -1,
    waveBreakSec: -1,
    score: -1,
    combo: -1,
    best: -1,
    aiming: false,
    onTarget: false,
    shots: 0,
    hits: 0,
  };

  // Multi-touch pointer hold binding (left thumb AIM + right thumb FIRE simultaneously)
  function bindHoldButton(btn, downEvent, upEvent, getPid, setPid) {
    if (!btn) return;

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (getPid() !== null) return;
      const pid = typeof e.pointerId === 'number' ? e.pointerId : 0;
      setPid(pid);
      btn.classList.add('is-active');
      try {
        btn.setPointerCapture(pid);
      } catch (_) {
        // Synthetic events in tests may not support setPointerCapture
      }
      emit(downEvent);
    });

    const release = (e) => {
      const activeId = getPid();
      if (activeId === null) return;
      const pid = typeof e.pointerId === 'number' ? e.pointerId : activeId;
      if (e.type !== 'lostpointercapture' && pid !== activeId) return;
      e.stopPropagation();
      setPid(null);
      btn.classList.remove('is-active');
      emit(upEvent);
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  bindHoldButton(btnFire, 'fireDown', 'fireUp', () => firePointerId, (v) => { firePointerId = v; });
  bindHoldButton(btnAim, 'aimDown', 'aimUp', () => aimPointerId, (v) => { aimPointerId = v; });

  function releaseHeldInputs() {
    if (firePointerId !== null) {
      firePointerId = null;
      if (btnFire) btnFire.classList.remove('is-active');
      emit('fireUp');
    }
    if (aimPointerId !== null) {
      aimPointerId = null;
      if (btnAim) btnAim.classList.remove('is-active');
      emit('aimUp');
    }
  }

  window.addEventListener('blur', releaseHeldInputs);

  // Stop pointerdown propagation on HUD tap buttons so they never trigger drag-look
  function bindTapButton(btn, eventName, stopPointerDown = true) {
    if (!btn) return;
    if (stopPointerDown) {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
    }
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit(eventName);
    });
  }

  // Note: btnStart stays a direct click handler so iOS DeviceOrientationEvent.requestPermission()
  // runs synchronously inside the user's Start tap gesture!
  bindTapButton(btnStart, 'start', false);
  bindTapButton(btnPause, 'pause', true);
  bindTapButton(btnReload, 'reload', true);
  bindTapButton(btnResume, 'resume', false);
  bindTapButton(btnPauseRestart, 'restart', false);
  bindTapButton(btnPauseHome, 'home', false);
  bindTapButton(btnOverRestart, 'restart', false);
  bindTapButton(btnOverHome, 'home', false);
  bindTapButton(btnErrorRetry, 'start', false);
  bindTapButton(btnErrorHome, 'home', false);

  if (btnErrorContinue) {
    btnErrorContinue.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!emit('resume')) {
        emit('start');
      }
    });
  }

  function syncMuteUI() {
    for (let i = 0; i < muteBtns.length; i++) {
      muteBtns[i].setAttribute('aria-pressed', muted ? 'true' : 'false');
    }
  }

  for (let i = 0; i < muteBtns.length; i++) {
    const b = muteBtns[i];
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      muted = !muted;
      syncMuteUI();
      emit('mute', muted);
    });
  }

  function formatAccuracy(val) {
    if (typeof val === 'string') {
      return val.includes('%') ? val : `${val}%`;
    }
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      if (cache.shots > 0) {
        return `${Math.round((cache.hits / cache.shots) * 100)}%`;
      }
      return '0%';
    }
    if (val > 1) {
      return `${Math.round(val)}%`;
    }
    if (val === 1 && cache.shots > 1 && cache.hits < cache.shots) {
      return '1%';
    }
    return `${Math.round(Math.max(0, val) * 100)}%`;
  }

  function showScreen(name, data) {
    if (name !== 'hud') {
      releaseHeldInputs();
    }
    currentScreen = name;

    for (const key in screens) {
      const el = screens[key];
      if (!el) continue;
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle('is-active', active);
    }

    if (name === 'menu') {
      const best = data && typeof data.best === 'number' ? data.best : cache.best;
      if (best > 0 && menuBestWrap && menuBestVal) {
        menuBestWrap.hidden = false;
        menuBestVal.textContent = String(best);
      }
    } else if (name === 'loading') {
      if (loadingTitle) loadingTitle.textContent = (data && data.title) || 'Đang chuẩn bị';
      if (loadingMsg) loadingMsg.textContent = (data && data.message) || 'Đang khởi động camera và cảm biến...';
    } else if (name === 'paused') {
      if (pauseWave) pauseWave.textContent = String(cache.wave > 0 ? cache.wave : 1);
      if (pauseScore) pauseScore.textContent = String(cache.score >= 0 ? cache.score : 0);
    } else if (name === 'over' && data) {
      if (overScore) overScore.textContent = String(Math.round(data.score || 0));
      if (overBest) overBest.textContent = String(Math.round(data.best || 0));
      if (overWave) overWave.textContent = String(data.wave || 1);
      if (overKills) overKills.textContent = String(data.kills || 0);
      if (overAcc) overAcc.textContent = formatAccuracy(data.accuracy);
      if (overNewBest) overNewBest.hidden = !data.newBest;
      if (typeof data.best === 'number' && data.best > cache.best) {
        cache.best = data.best;
      }
    } else if (name === 'error') {
      const info = data || {};
      if (errorTitle) errorTitle.textContent = info.title || 'Thông báo';
      if (errorMsg) errorMsg.textContent = info.message || 'Đã xảy ra sự cố khi khởi động thiết bị.';
      const canCont = Boolean(info.canContinue);
      if (btnErrorContinue) btnErrorContinue.hidden = !canCont;
      if (btnErrorRetry) btnErrorRetry.hidden = canCont;
    }
  }

  function showWaveBanner(title, sub, isBoss, durationMs) {
    if (!waveBanner || !waveBannerTitle) return;
    waveBannerTitle.textContent = title;
    if (waveBannerSub) {
      if (sub) {
        waveBannerSub.textContent = sub;
        waveBannerSub.hidden = false;
      } else {
        waveBannerSub.hidden = true;
      }
    }
    waveBanner.classList.toggle('is-boss', Boolean(isBoss));
    waveBanner.hidden = false;
    // Restart entry animation cleanly
    waveBanner.style.animation = 'none';
    void waveBanner.offsetWidth;
    waveBanner.style.animation = '';

    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      waveBanner.hidden = true;
    }, durationMs);
  }

  function triggerHitMarker(isKill) {
    if (!hitMarker) return;
    hitMarker.classList.remove('is-hit', 'is-kill');
    void hitMarker.offsetWidth;
    hitMarker.classList.add(isKill ? 'is-kill' : 'is-hit');
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => {
      hitMarker.classList.remove('is-hit', 'is-kill');
    }, isKill ? 210 : 130);
  }

  function triggerDamageFlash(ev) {
    if (damageFlash) {
      damageFlash.classList.add('is-on');
    }
    if (damageDir) {
      let angleRad = null;
      if (typeof ev.angle === 'number' && Number.isFinite(ev.angle)) {
        angleRad = ev.angle;
      } else if (lastUrgentAngle !== null && performance.now() - lastUrgentStamp < 1200) {
        angleRad = lastUrgentAngle;
      } else if (typeof ev.x === 'number' && typeof ev.z === 'number') {
        angleRad = Math.atan2(ev.x, -ev.z);
      }

      if (angleRad !== null) {
        const deg = Math.round((angleRad * 180) / Math.PI);
        damageDir.style.transform = `rotate(${deg}deg)`;
        damageDir.classList.add('is-on');
      }
    }

    clearTimeout(damageTimer);
    damageTimer = setTimeout(() => {
      if (damageFlash) damageFlash.classList.remove('is-on');
      if (damageDir) damageDir.classList.remove('is-on');
    }, 280);
  }

  function updateThreats(threats) {
    const count = threats ? Math.min(threats.length, THREAT_POOL_SIZE) : 0;
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    const rx = Math.max(90, viewW * 0.41);
    const ry = Math.max(90, viewH * 0.36);

    for (let i = 0; i < THREAT_POOL_SIZE; i++) {
      const slot = threatSlots[i];
      if (i < count) {
        const t = threats[i];
        const angle = typeof t.angle === 'number' ? t.angle : 0;
        const urgent = Boolean(t.urgent);

        if (urgent) {
          lastUrgentAngle = angle;
          lastUrgentStamp = performance.now();
        }

        // angle = 0 is UP, clockwise in screen space
        const dx = Math.sin(angle);
        const dy = -Math.cos(angle);
        const px = Math.round(cx + dx * rx);
        const py = Math.round(cy + dy * ry);
        const deg = Math.round((angle * 180) / Math.PI);

        if (!slot.active) {
          slot.active = true;
          slot.el.classList.add('is-active');
        }
        if (slot.urgent !== urgent) {
          slot.urgent = urgent;
          slot.el.classList.toggle('is-urgent', urgent);
        }
        if (slot.x !== px || slot.y !== py || slot.deg !== deg) {
          slot.x = px;
          slot.y = py;
          slot.deg = deg;
          slot.el.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${deg}deg)`;
        }
      } else if (slot.active) {
        slot.active = false;
        slot.urgent = false;
        slot.el.classList.remove('is-active', 'is-urgent');
      }
    }
  }

  function update(state, aimInfo) {
    if (!state) return;

    cache.shots = state.shots || 0;
    cache.hits = state.hits || 0;

    // Best score sync on menu
    const best = Math.round(state.best || 0);
    if (best !== cache.best) {
      cache.best = best;
      if (menuBestWrap && menuBestVal) {
        menuBestWrap.hidden = best <= 0;
        menuBestVal.textContent = String(best);
      }
    }

    if (currentScreen !== 'hud') {
      return;
    }

    // Wave
    const wave = state.wave || 1;
    if (wave !== cache.wave) {
      cache.wave = wave;
      if (hudWave) hudWave.textContent = String(wave);
    }

    // Wave break countdown
    const breakSec = state.waveBreak > 0.05 ? Math.ceil(state.waveBreak) : 0;
    if (breakSec !== cache.waveBreakSec) {
      cache.waveBreakSec = breakSec;
      if (waveBreakPill) {
        waveBreakPill.hidden = breakSec <= 0;
        if (breakSec > 0) {
          waveBreakPill.textContent = `Đợt tiếp theo sau ${breakSec}s`;
        }
      }
    }

    // HP & bar
    const maxHp = state.maxHp || 100;
    const hp = Math.max(0, Math.ceil(state.hp || 0));
    const hpPct = Math.round((Math.max(0, Math.min(maxHp, state.hp || 0)) / maxHp) * 100);
    const lowHp = hpPct <= 30;
    if (hp !== cache.hp) {
      cache.hp = hp;
      if (hudHp) hudHp.textContent = String(hp);
    }
    if (hpPct !== cache.hpPct) {
      cache.hpPct = hpPct;
      if (hudHpFill) hudHpFill.style.transform = `scaleX(${hpPct / 100})`;
    }
    if (lowHp !== cache.lowHp) {
      cache.lowHp = lowHp;
      if (hudHpPlate) hudHpPlate.classList.toggle('is-low', lowHp);
    }

    // Score & Combo
    const score = Math.round(state.score || 0);
    if (score !== cache.score) {
      cache.score = score;
      if (hudScore) hudScore.textContent = String(score);
    }

    const combo = state.combo || 0;
    if (combo !== cache.combo) {
      cache.combo = combo;
      if (hudCombo) {
        hudCombo.hidden = combo < 2;
        if (combo >= 2) {
          hudCombo.textContent = `x${combo}`;
        }
      }
    }

    // Ammo & Reload
    const magSize = state.magSize || 20;
    const ammo = Math.max(0, state.ammo || 0);
    const reloading = Boolean(state.reloading);
    const lowAmmo = !reloading && ammo <= Math.max(4, Math.floor(magSize * 0.25));

    if (ammo !== cache.ammo) {
      cache.ammo = ammo;
      if (hudAmmo) hudAmmo.textContent = String(ammo);
    }
    if (magSize !== cache.magSize) {
      cache.magSize = magSize;
      if (hudMag) hudMag.textContent = String(magSize);
    }
    if (lowAmmo !== cache.lowAmmo) {
      cache.lowAmmo = lowAmmo;
      if (ammoBlock) ammoBlock.classList.toggle('is-low', lowAmmo);
      if (btnReload) btnReload.classList.toggle('is-needed', lowAmmo);
    }

    const reloadT = Math.max(0, Math.min(1, state.reloadT || 0));
    const reloadStep = reloading ? Math.round(reloadT * 100) : 0;
    const ammoBarStep = reloading ? reloadStep : Math.round((ammo / magSize) * 100);

    if (reloading !== cache.reloading) {
      cache.reloading = reloading;
      if (reticle) reticle.classList.toggle('is-reloading', reloading);
      if (ammoBlock) ammoBlock.classList.toggle('is-reloading', reloading);
    }

    const wantStatus = reloading ? 'Đang nạp đạn...' : ammo === 0 ? 'Hết đạn' : 'Sẵn sàng';
    if (wantStatus !== cache.ammoStatus) {
      cache.ammoStatus = wantStatus;
      if (hudAmmoStatus) hudAmmoStatus.textContent = wantStatus;
    }

    if (reloadStep !== cache.reloadStep) {
      cache.reloadStep = reloadStep;
      if (retReloadArc) {
        const offset = RELOAD_CIRC * (1 - reloadStep / 100);
        retReloadArc.style.strokeDashoffset = offset.toFixed(1);
      }
    }

    if (ammoBarStep !== cache.ammoBarStep) {
      cache.ammoBarStep = ammoBarStep;
      if (hudAmmoFill) {
        hudAmmoFill.style.transform = `scaleX(${ammoBarStep / 100})`;
      }
    }

    // Reticle aiming & target lock
    const aiming = Boolean(state.aiming);
    if (aiming !== cache.aiming) {
      cache.aiming = aiming;
      if (reticle) reticle.classList.toggle('is-aiming', aiming);
    }

    const onTarget = Boolean(aimInfo && aimInfo.onTarget);
    if (onTarget !== cache.onTarget) {
      cache.onTarget = onTarget;
      if (reticle) reticle.classList.toggle('is-target', onTarget);
    }

    // Off-screen threat arrows
    updateThreats(aimInfo ? aimInfo.threats : null);
  }

  function handleEvent(ev) {
    if (!ev || !ev.type) return;

    switch (ev.type) {
      case 'droneHit':
      case 'boltDown': {
        triggerHitMarker(false);
        break;
      }

      case 'droneDown': {
        triggerHitMarker(true);
        if (hudCombo && ev.combo && ev.combo >= 2) {
          hudCombo.classList.remove('is-pop');
          void hudCombo.offsetWidth;
          hudCombo.classList.add('is-pop');
        }
        break;
      }

      case 'playerHit': {
        triggerDamageFlash(ev);
        break;
      }

      case 'waveStart': {
        const w = ev.wave || 1;
        if (ev.boss) {
          showWaveBanner(`ĐỢT ${w}: TRÙM`, 'Drone chỉ huy đang tiến vào khu vực', true, 2600);
        } else {
          showWaveBanner(`ĐỢT ${w}`, '', false, 1800);
        }
        break;
      }

      case 'waveClear': {
        const w = ev.wave || 1;
        showWaveBanner(`HOÀN THÀNH ĐỢT ${w}`, 'Đã hồi phục một phần giáp', false, 1800);
        break;
      }

      case 'empty': {
        if (ammoBlock) {
          ammoBlock.classList.remove('is-empty');
          void ammoBlock.offsetWidth;
          ammoBlock.classList.add('is-empty');
          clearTimeout(emptyShakeTimer);
          emptyShakeTimer = setTimeout(() => ammoBlock.classList.remove('is-empty'), 260);
        }
        break;
      }

      default:
        break;
    }
  }

  return {
    on,
    showScreen,
    update,
    handleEvent,
  };
}
