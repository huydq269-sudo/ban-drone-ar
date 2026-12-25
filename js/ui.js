import { BAN_CUOI, QUAI_TO, SUNG, TRUM, VONG, laTrum } from './core/game.js';
import { playIntroCue } from './audio.js';

const HERO_KEY = 'ban_drone_hero';
const HERO_IMG = {
  xanh: './assets/anh-hung-xanh.webp',
  do: './assets/anh-hung-do.webp',
};

/**
 * Bang so va cac man hinh.
 * Contract: createUI() -> { on(name, cb), showScreen(name, data), update(state, aimInfo), handleEvent(ev) }
 * Zero unnecessary DOM writes in update(): every value is diffed against cached state.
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

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let prefersReducedMotion = Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = e.matches;
    });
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
  const heroBtnXanh = document.getElementById('hero-pick-xanh');
  const heroBtnDo = document.getElementById('hero-pick-do');
  const heroTagXanh = heroBtnXanh ? heroBtnXanh.querySelector('.hero-tag-state') : null;
  const heroTagDo = heroBtnDo ? heroBtnDo.querySelector('.hero-tag-state') : null;
  const hudHeroBadge = document.getElementById('hud-hero-badge');
  const hudHeroImg = document.getElementById('hud-hero-img');
  const introOverlay = document.getElementById('intro-overlay');
  const bossCutin = document.getElementById('boss-cutin');

  // Loading elements
  const loadingTitle = document.getElementById('loading-title');
  const loadingMsg = document.getElementById('loading-msg');

  // HUD elements
  const hudWave = document.getElementById('hud-wave');
  const hudHpPlate = document.getElementById('hud-hp-plate');
  const hudHp = document.getElementById('hud-hp');
  const hudHpFill = document.getElementById('hud-hp-fill');
  const hudScorePlate = document.getElementById('hud-score-plate');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const waveBanner = document.getElementById('wave-banner');
  const waveBannerTitle = document.getElementById('wave-banner-title');
  const waveBannerSub = document.getElementById('wave-banner-sub');
  const waveBreakPill = document.getElementById('wave-break-pill');

  const reticle = document.getElementById('reticle');
  const hitMarker = document.getElementById('hit-marker');
  const damageFlash = document.getElementById('damage-flash');
  const damageDir = document.getElementById('damage-dir');
  const threatRing = document.getElementById('threat-ring');

  const ammoBlock = document.getElementById('ammo-block');
  const hudAmmo = document.getElementById('hud-ammo');
  const hudMag = document.getElementById('hud-mag');
  const ammoBullets = document.getElementById('ammo-bullets');

  const btnPause = document.getElementById('btn-pause');
  const btnFire = document.getElementById('btn-fire');
  const btnAim = document.getElementById('btn-aim');
  const btnReload = document.getElementById('btn-reload');
  const btnSwap = document.getElementById('btn-swap');
  const muteBtns = Array.from(document.querySelectorAll('.js-mute-btn'));

  // Paused elements
  const pauseWave = document.getElementById('pause-wave');
  const pauseScore = document.getElementById('pause-score');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseHome = document.getElementById('btn-pause-home');

  // Game Over elements
  const overTitle = document.getElementById('over-title');
  const overWin = document.getElementById('over-win');
  const bossBar = document.getElementById('boss-bar');
  const bossTen = document.getElementById('boss-ten');
  const bossHp = document.getElementById('boss-hp');
  const bossFill = document.getElementById('boss-fill');
  const bossWarn = document.getElementById('boss-warn');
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

  // Pre-create pooled off-screen threat arrows (8 slots)
  const THREAT_POOL_SIZE = 8;
  const threatSlots = [];
  const mergedThreats = [];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < THREAT_POOL_SIZE; i++) {
    const el = document.createElement('div');
    el.className = 'threat-arrow';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 28 36');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M14 3 L25 33 L14 26 L3 33 Z');
    svg.appendChild(path);
    const label = document.createElement('span');
    el.append(svg, label);
    if (threatRing) threatRing.appendChild(el);
    threatSlots.push({
      el,
      svg,
      label,
      dist: -1,
      active: false,
      urgent: false,
      cuoi: false,
      x: -999,
      y: -999,
      deg: -999,
    });
    mergedThreats.push({ angle: 0, urgent: false, cuoi: false, dist: 0, sinSum: 0, cosSum: 0 });
  }

  // Vien dan trong cot dan, tao theo suc chua bang dan
  const pips = [];
  function buildPips(count) {
    if (!ammoBullets || pips.length === count) return;
    ammoBullets.textContent = '';
    pips.length = 0;
    for (let i = 0; i < count; i++) {
      const pip = document.createElement('i');
      ammoBullets.appendChild(pip);
      pips.push(pip);
    }
  }
  const formatScore = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // UI internal state
  let currentScreen = 'menu';
  let muted = false;
  let firePointerId = null;

  const skipIntroByUrl = typeof location !== 'undefined'
    && new URLSearchParams(location.search).get('debug') === '1';
  let selectedHero = 'xanh';
  try {
    const savedHero = localStorage.getItem(HERO_KEY);
    if (savedHero === 'do' || savedHero === 'xanh') selectedHero = savedHero;
  } catch (_) {
    // Storage may be disabled in private mode
  }
  let introActive = false;
  let introTimers = [];
  let bossCutinPlayed = false;
  let pendingBossCutin = false;
  let banCho = null; // loi bao vao ban den trong luc canh mo dau con che man hinh
  let bossCutinTimer = 0;

  function applyHeroUI(hero) {
    const isDo = hero === 'do';
    if (heroBtnXanh) {
      heroBtnXanh.classList.toggle('is-selected', !isDo);
      heroBtnXanh.setAttribute('aria-pressed', String(!isDo));
    }
    if (heroBtnDo) {
      heroBtnDo.classList.toggle('is-selected', isDo);
      heroBtnDo.setAttribute('aria-pressed', String(isDo));
    }
    if (heroTagXanh) heroTagXanh.textContent = isDo ? 'CHẠM ĐỂ CHỌN' : 'ĐÃ CHỌN';
    if (heroTagDo) heroTagDo.textContent = isDo ? 'ĐÃ CHỌN' : 'CHẠM ĐỂ CHỌN';
    if (hudHeroBadge) {
      hudHeroBadge.classList.toggle('is-xanh', !isDo);
      hudHeroBadge.classList.toggle('is-do', isDo);
    }
    if (hudHeroImg) hudHeroImg.src = isDo ? HERO_IMG.do : HERO_IMG.xanh;
  }

  function selectHero(hero) {
    const next = hero === 'do' ? 'do' : 'xanh';
    selectedHero = next;
    try {
      localStorage.setItem(HERO_KEY, next);
    } catch (_) {
      // Storage may be disabled
    }
    applyHeroUI(next);
    playIntroCue('select');
  }

  applyHeroUI(selectedHero);
  if (heroBtnXanh) {
    heroBtnXanh.addEventListener('click', (e) => {
      e.stopPropagation();
      selectHero('xanh');
    });
  }
  if (heroBtnDo) {
    heroBtnDo.addEventListener('click', (e) => {
      e.stopPropagation();
      selectHero('do');
    });
  }

  function clearIntroTimers() {
    for (let i = 0; i < introTimers.length; i++) clearTimeout(introTimers[i]);
    introTimers.length = 0;
  }

  function stopBossCutin() {
    clearTimeout(bossCutinTimer);
    bossCutinTimer = 0;
    if (bossCutin) {
      bossCutin.classList.remove('is-active');
      bossCutin.hidden = true;
    }
  }

  function triggerBossCutin() {
    if (bossCutinPlayed) return;
    if (introActive) {
      pendingBossCutin = true;
      return;
    }
    bossCutinPlayed = true;
    pendingBossCutin = false;
    if (!bossCutin) return;
    bossCutin.hidden = false;
    bossCutin.classList.remove('is-active');
    void bossCutin.offsetWidth;
    bossCutin.classList.add('is-active');
    playIntroCue('cutin');
    clearTimeout(bossCutinTimer);
    bossCutinTimer = setTimeout(stopBossCutin, 1360);
  }

  function stopIntro() {
    const wasActive = introActive;
    introActive = false;
    clearIntroTimers();
    if (introOverlay) {
      introOverlay.hidden = true;
      introOverlay.classList.remove('is-p1', 'is-p2', 'is-p3', 'is-out');
    }
    const ban = banCho;
    banCho = null;
    if (wasActive && currentScreen === 'hud') {
      if (ban) handleEvent(ban);
      if (pendingBossCutin) triggerBossCutin();
    }
  }

  function startIntro() {
    if (skipIntroByUrl || !introOverlay) return;
    stopIntro();
    introActive = true;
    introOverlay.hidden = false;
    introOverlay.classList.remove('is-p2', 'is-p3', 'is-out');
    introOverlay.classList.add('is-p1');
    playIntroCue('alarm');
    introTimers.push(setTimeout(() => {
      if (!introActive) return;
      introOverlay.classList.remove('is-p1');
      introOverlay.classList.add('is-p2');
      playIntroCue('clash');
    }, 800));
    introTimers.push(setTimeout(() => {
      if (!introActive) return;
      introOverlay.classList.remove('is-p2');
      introOverlay.classList.add('is-p3');
      playIntroCue('visor');
    }, 1800));
    introTimers.push(setTimeout(() => {
      if (!introActive) return;
      introOverlay.classList.add('is-out');
    }, 2500));
    introTimers.push(setTimeout(() => {
      if (!introActive) return;
      stopIntro();
    }, 2820));
  }

  if (introOverlay) {
    introOverlay.addEventListener('pointerdown', (e) => {
      if (!introActive) return;
      e.preventDefault();
      e.stopPropagation();
      stopIntro();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (!introActive) return;
    e.preventDefault();
    stopIntro();
  });

  let hitTimer = 0;
  let damageTimer = 0;
  let lastDamageFlashMs = -9999;
  let bannerTimer = 0;
  let emptyShakeTimer = 0;
  let scorePopTimer = 0;
  let lastUrgentAngle = null;
  let lastUrgentStamp = 0;
  let viewW = window.innerWidth || 360;
  let viewH = window.innerHeight || 640;

  window.addEventListener('resize', () => {
    viewW = window.innerWidth || 360;
    viewH = window.innerHeight || 640;
  });

  // Gia tri da ghi len man hinh, chi ghi lai khi doi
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
    hideControls: false,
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
        // Synthetic pointer events in tests may not support setPointerCapture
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

  // NGAM va NAP nhan ngay luc cham, vi khi ngon khac dang giu BAN thi dien thoai khong gui su kien click
  function bindPressButton(btn, action) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      action();
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.detail === 0 && e.pointerType !== 'touch') action(); // bam bang ban phim
    });
  }
  bindPressButton(btnAim, () => emit(cache.aiming ? 'aimUp' : 'aimDown'));
  bindPressButton(btnReload, () => emit('reload'));
  bindPressButton(btnSwap, () => emit('swap'));

  function releaseHeldInputs() {
    if (firePointerId !== null) {
      firePointerId = null;
      if (btnFire) btnFire.classList.remove('is-active');
      emit('fireUp');
    }
  }

  window.addEventListener('blur', releaseHeldInputs);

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

  // Keep btnStart a direct click handler for iOS DeviceOrientationEvent.requestPermission()
  bindTapButton(btnStart, 'start', false);
  bindTapButton(btnPause, 'pause', true);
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
    const prevScreen = currentScreen;
    if (name !== 'hud') {
      releaseHeldInputs();
      stopIntro();
      stopBossCutin();
    }
    if (name === 'menu' || name === 'loading' || name === 'over') {
      bossCutinPlayed = false;
      pendingBossCutin = false;
    }
    currentScreen = name;
    // Man bat dau co nen chon chien binh rieng; luc dang tai thi giu nguyen nen cu
    if (name !== 'loading') document.body.classList.toggle('mode-menu', name === 'menu' || name === 'error');

    for (const key in screens) {
      const el = screens[key];
      if (!el) continue;
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle('is-active', active);
    }

    if (name === 'hud' && prevScreen !== 'paused' && prevScreen !== 'hud' && !(data && data.moDau === false)) {
      startIntro();
    }

    if (name === 'menu') {
      const best = data && typeof data.best === 'number' ? data.best : cache.best;
      if (best > 0 && menuBestWrap && menuBestVal) {
        menuBestWrap.hidden = false;
        menuBestVal.textContent = formatScore(best);
      }
    } else if (name === 'loading') {
      if (loadingTitle) loadingTitle.textContent = (data && data.title) || 'Đang chuẩn bị';
      if (loadingMsg) loadingMsg.textContent = (data && data.message) || 'Đang mở camera và cảm biến xoay...';
    } else if (name === 'paused') {
      if (pauseWave) pauseWave.textContent = `${cache.wave > 0 ? cache.wave : 1}/${BAN_CUOI}`;
      if (pauseScore) pauseScore.textContent = formatScore(cache.score >= 0 ? cache.score : 0);
    } else if (name === 'over' && data) {
      if (overScore) overScore.textContent = formatScore(Math.round(data.score || 0));
      if (overBest) overBest.textContent = formatScore(Math.round(data.best || 0));
      if (overWave) overWave.textContent = `${data.wave || 1}/${BAN_CUOI}`;
      if (overKills) overKills.textContent = String(data.kills || 0);
      if (overAcc) overAcc.textContent = formatAccuracy(data.accuracy);
      if (overNewBest) overNewBest.hidden = !data.newBest;
      if (overTitle) overTitle.textContent = data.won ? 'CHIẾN THẮNG!' : 'KẾT THÚC';
      if (overWin) overWin.hidden = !data.won;
      screens.over.classList.toggle('is-won', Boolean(data.won));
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

  /** Loi nhac khi danh trum. Moi trum mot kieu lao va mot kieu ban */
  const DON_TRUM = { daibang: ['SẮP BỔ NHÀO', 'SẮP BẮN LOẠT ĐẠN'], sutu: ['SẮP VỒ', 'SẮP PHUN LỬA'], droxme: ['SẮP LAO', 'SẮP BẮN LOẠT ĐẠN'], bocapchua: ['SẮP KẸP', 'SẮP BẮN KIM LỬA'] };
  const nhacTia = (d) => (d.charging < 1 ? 'SẮP QUÉT TIA LAZE! BẮN LÕI NGAY' : 'BẮN LÕI ĐỂ CẮT TIA!');
  function nhacTrum(d, state) {
    if (d.stagger > 0) return 'TRÙM CHOÁNG! BẮN MẠNH VÀO LÕI';
    if (d.charging > 0) return d.don === 2 ? nhacTia(d) : `${DON_TRUM[d.type][d.don]}! BẮN LÕI ĐỂ CHẶN`;
    return state.time < bossIntro ? (d.type === 'droxme' ? 'BẮN VÀO MẮT ĐỎ Ở GIỮA' : 'BẮN LÕI SÁNG GIỮA NGỰC') : '';
  }

  /** Thanh mau trum: chi cham vao trang khi so doi */
  let bossIntro = 0, bossShown = '', bossHpShown = -1, bossWarnShown = '';
  function updateBoss(state) {
    let d = null;
    for (const x of state.drones || []) if (x.type === 'dragon' || laTrum(x.type)) { d = x; break; }
    if (d?.type !== 'dragon' && (state.wave || 1) < BAN_CUOI) bossCutinPlayed = false;
    if ((d?.type ?? '') !== bossShown) {
      bossShown = d?.type ?? '';
      bossIntro = (state.time || 0) + 4;
      if (bossBar) { bossBar.hidden = !d; bossBar.classList.toggle('is-trum', Boolean(d) && laTrum(d.type)); }
      if (bossTen && d) bossTen.textContent = TRUM[d.type]?.ten ?? 'LONG THẦN CƠ KHÍ';
      document.body.classList.toggle('has-boss', Boolean(d));
      if (bossShown === 'dragon') triggerBossCutin();
    }
    if (!d) { bossHpShown = -1; return; }
    if (d.hp !== bossHpShown) {
      bossHpShown = d.hp;
      if (bossHp) bossHp.textContent = `${Math.ceil(d.hp)} / ${d.maxHp}`;
      if (bossFill) bossFill.style.transform = `scaleX(${d.hp / d.maxHp})`;
    }
    const warn = laTrum(d.type) ? nhacTrum(d, state) : d.charging > 0 ? d.don === 2 ? nhacTia(d) : 'SẮP PHUN LỬA! BẮN LÕI ĐỂ CHẶN' : d.stagger > 0 ? 'RỒNG CHOÁNG! BẮN MẠNH VÀO LÕI' : d.z > -4 ? 'RỒNG BAY VÒNG QUANH! XOAY NGƯỜI BẮN THEO' : state.time < bossIntro ? 'TRÙM CUỐI! BẮN LÕI SÁNG GIỮA NGỰC' : '';
    if (warn !== bossWarnShown) {
      bossWarnShown = warn;
      if (bossWarn) {
        bossWarn.textContent = warn;
        bossWarn.hidden = !warn;
        bossWarn.classList.toggle('is-stun', !(d.charging > 0));
      }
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
    if (!prefersReducedMotion) {
      waveBanner.style.animation = 'none';
      void waveBanner.offsetWidth;
      waveBanner.style.animation = '';
    }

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
    }, isKill ? 220 : 140);
  }

  function triggerDamageFlash(ev) {
    const now = performance.now();
    // Rate-limit full-screen flash so it never flashes more than 3 times per second
    const canFlashScreen = now - lastDamageFlashMs >= 360;
    if (damageFlash && canFlashScreen) {
      lastDamageFlashMs = now;
      damageFlash.classList.toggle('is-nhe', ev.damage <= 5); // quai con can thi chi hung do nhe
      damageFlash.classList.add('is-on');
    }

    if (damageDir) {
      let angleRad = null;
      if (typeof ev.angle === 'number' && Number.isFinite(ev.angle)) {
        angleRad = ev.angle;
      } else if (lastUrgentAngle !== null && now - lastUrgentStamp < 1200) {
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
    }, prefersReducedMotion ? 160 : 280);
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /**
   * Cluster overlapping threats in the same direction and gently fan close arrows apart,
   * then place them cleanly along the screen perimeter (zero heap allocations).
   */
  function updateThreats(threats) {
    let mCount = 0;
    const MERGE_RAD = 0.24;

    if (threats && threats.length > 0) {
      for (let i = 0; i < threats.length; i++) {
        const t = threats[i];
        const angle = typeof t.angle === 'number' ? t.angle : 0;
        const urgent = Boolean(t.urgent);

        if (urgent) {
          lastUrgentAngle = angle;
          lastUrgentStamp = performance.now();
        }

        // Merge with an existing arrow if almost the same direction
        let merged = false;
        for (let j = 0; j < mCount; j++) {
          const m = mergedThreats[j];
          if (Math.abs(angleDiff(angle, m.angle)) < MERGE_RAD) {
            m.sinSum += Math.sin(angle);
            m.cosSum += Math.cos(angle);
            m.angle = Math.atan2(m.sinSum, m.cosSum);
            m.urgent = m.urgent || urgent;
            m.dist = Math.min(m.dist, t.dist || 0);
            merged = true;
            break;
          }
        }

        if (!merged && mCount < THREAT_POOL_SIZE) {
          const m = mergedThreats[mCount++];
          m.angle = angle;
          m.urgent = urgent;
          m.cuoi = Boolean(t.cuoi);
          m.dist = t.dist || 0;
          m.sinSum = Math.sin(angle);
          m.cosSum = Math.cos(angle);
        }
      }
    }

    // Separate nearby arrows so they never overlap visually
    const MIN_GAP = 0.34;
    for (let pass = 0; pass < 2 && mCount > 1; pass++) {
      for (let i = 0; i < mCount; i++) {
        for (let j = i + 1; j < mCount; j++) {
          const diff = angleDiff(mergedThreats[j].angle, mergedThreats[i].angle);
          const absD = Math.abs(diff);
          if (absD < MIN_GAP) {
            const push = (MIN_GAP - absD) * 0.52;
            const sign = diff >= 0 ? 1 : -1;
            mergedThreats[i].angle -= sign * push;
            mergedThreats[j].angle += sign * push;
          }
        }
      }
    }

    // Project arrows close to screen edges while keeping clear of top & bottom HUD bars
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    const tall = viewW < viewH;
    const padX = 30;
    const padTop = tall ? 96 : 60;
    const padBot = 44;
    const maxRight = Math.max(40, cx - padX);
    const maxLeft = Math.max(40, cx - padX);
    const maxUp = Math.max(40, cy - padTop);
    const maxDown = Math.max(40, viewH - cy - padBot);

    for (let i = 0; i < THREAT_POOL_SIZE; i++) {
      const slot = threatSlots[i];
      if (i < mCount) {
        const m = mergedThreats[i];
        const dx = Math.sin(m.angle);
        const dy = -Math.cos(m.angle);

        // Intersect ray from screen center with the padded edge box
        const tx = dx > 0.001 ? maxRight / dx : dx < -0.001 ? maxLeft / -dx : 1e6;
        const ty = dy > 0.001 ? maxDown / dy : dy < -0.001 ? maxUp / -dy : 1e6;
        const dist = Math.min(tx, ty);

        const px = Math.round(cx + dx * dist);
        let py = Math.round(cy + dy * dist);
        // Tranh cum nut goc duoi phai va bang so goc tren trai
        const nho = !tall && viewH <= 540; // man ngang dien thoai: cum nut da thu nho trong style.css
        if (px > viewW - (tall ? 262 : nho ? 210 : 250)) py = Math.min(py, viewH - (tall ? 282 : nho ? 200 : 236));
        if (px < 200) py = Math.max(py, tall ? 168 : 136);
        const deg = Math.round((m.angle * 180) / Math.PI);

        if (!slot.active) {
          slot.active = true;
          slot.el.classList.add('is-active');
        }
        if (slot.urgent !== m.urgent) {
          slot.urgent = m.urgent;
          slot.el.classList.toggle('is-urgent', m.urgent);
        }
        if (slot.cuoi !== m.cuoi) {
          slot.cuoi = m.cuoi;
          slot.el.classList.toggle('is-cuoi', m.cuoi);
        }
        if (slot.x !== px || slot.y !== py || slot.deg !== deg) {
          slot.x = px;
          slot.y = py;
          slot.deg = deg;
          slot.el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
          slot.svg.style.transform = `rotate(${deg}deg)`;
        }
        const meters = Math.round(m.dist);
        if (slot.dist !== meters) {
          slot.dist = meters;
          slot.label.textContent = meters > 0 ? `${meters}m` : '';
        }
      } else if (slot.active) {
        slot.active = false;
        slot.urgent = slot.cuoi = false;
        slot.el.classList.remove('is-active', 'is-urgent', 'is-cuoi');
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
        menuBestVal.textContent = formatScore(best);
      }
    }

    if (currentScreen !== 'hud') {
      return;
    }

    // Wave
    const wave = state.wave || 1;
    if (wave !== cache.wave) {
      cache.wave = wave;
      if (hudWave) hudWave.textContent = `${wave}/${BAN_CUOI}`;
    }

    updateBoss(state);

    // Wave break countdown
    const breakSec = state.waveBreak > 0.05 ? Math.ceil(state.waveBreak) : 0;
    if (breakSec !== cache.waveBreakSec) {
      cache.waveBreakSec = breakSec;
      if (waveBreakPill) {
        waveBreakPill.hidden = breakSec <= 0;
        if (breakSec > 0) {
          waveBreakPill.textContent = `Vòng mới sau ${breakSec}s`;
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

    // Score (bounces when increasing) & Combo
    const score = Math.round(state.score || 0);
    if (score !== cache.score) {
      const increased = cache.score >= 0 && score > cache.score;
      cache.score = score;
      if (hudScore) hudScore.textContent = formatScore(score);
      if (increased && hudScorePlate && !prefersReducedMotion) {
        hudScorePlate.classList.remove('is-pop');
        void hudScorePlate.offsetWidth;
        hudScorePlate.classList.add('is-pop');
        clearTimeout(scorePopTimer);
        scorePopTimer = setTimeout(() => hudScorePlate.classList.remove('is-pop'), 240);
      }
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

    // Luc thay pin: so dan ve 0 khi pin cu roi ra, roi day len tung vien khi khoang loi sang lai (khop voi gun-model.js)
    const reloadT = Math.max(0, Math.min(1, state.reloadT || 0));
    const chuong = Boolean(SUNG[state.sung]?.hoi); // canh tay: nang luong day len deu, khong co pin roi ra lap vao
    const shown = !reloading || (reloadT < 0.18 && !chuong) ? ammo : Math.round(magSize * (chuong ? reloadT : Math.max(0, Math.min(1, (reloadT - 0.67) / 0.19))));
    if (state.sung !== cache.sung) {
      cache.sung = state.sung;
      if (ammoBlock) {
        ammoBlock.dataset.sung = state.sung || '';
        const ten = ammoBlock.querySelector('.ammo-title');
        if (ten) ten.textContent = { set: 'SÉT', lua: 'LỬA' }[state.sung] ?? 'ĐẠN';
      }
    }

    const lowAmmo = shown <= Math.max(1, Math.ceil(magSize * 0.25) - 1);
    if (magSize !== cache.magSize) {
      cache.magSize = magSize;
      if (hudMag) hudMag.textContent = String(magSize);
      buildPips(Math.min(20, magSize)); // bang dan to thi moi vach la vai vien
      cache.ammo = -1;
    }
    if (shown !== cache.ammo) {
      cache.ammo = shown;
      if (hudAmmo) hudAmmo.textContent = String(shown);
      for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('spent', i < pips.length - Math.ceil(shown / magSize * pips.length));
    }
    if (lowAmmo !== cache.lowAmmo) {
      cache.lowAmmo = lowAmmo;
      if (ammoBlock) ammoBlock.classList.toggle('is-low', lowAmmo);
      if (btnReload) btnReload.classList.toggle('is-needed', lowAmmo);
    }

    const reloadStep = reloading ? Math.round(reloadT * 100) : 0;
    if (reloading !== cache.reloading) {
      cache.reloading = reloading;
      if (btnReload) btnReload.classList.toggle('is-reloading', reloading);
    }
    if (reloadStep !== cache.reloadStep) {
      cache.reloadStep = reloadStep;
      if (btnReload) btnReload.style.setProperty('--p', String(reloadStep / 100));
    }
    // Nut va tam ngam mo di de thay tron khau sung
    const hideControls = reloading && reloadT < 0.86;
    if (hideControls !== cache.hideControls) {
      cache.hideControls = hideControls;
      if (screens.hud) screens.hud.classList.toggle('is-swapping', hideControls);
    }

    // Reticle aiming & target lock
    const aiming = Boolean(state.aiming);
    if (aiming !== cache.aiming) {
      cache.aiming = aiming;
      if (reticle) reticle.classList.toggle('is-aiming', aiming);
      if (btnAim) {
        btnAim.classList.toggle('is-on', aiming);
        btnAim.setAttribute('aria-pressed', String(aiming));
      }
    }

    const onTarget = Boolean(aimInfo && aimInfo.onTarget);
    if (onTarget !== cache.onTarget) {
      cache.onTarget = onTarget;
      if (reticle) reticle.classList.toggle('is-target', onTarget);
    }

    // Off-screen edge threat arrows
    updateThreats(aimInfo ? aimInfo.threats : null);
  }

  function handleEvent(ev) {
    if (!ev || !ev.type) return;

    switch (ev.type) {
      case 'gunCue': {
        // Luc pin moi dap vao sung: man hinh nay nhe mot cai
        if (ev.cue === 'cam' && !prefersReducedMotion) {
          document.body.classList.remove('is-slam');
          void document.body.offsetWidth;
          document.body.classList.add('is-slam');
        }
        break;
      }

      case 'droneHit':
      case 'boltDown': {
        triggerHitMarker(false);
        break;
      }

      case 'droneDown': {
        triggerHitMarker(true);
        if (hudCombo && ev.combo && ev.combo >= 2 && !prefersReducedMotion) {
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
        if (introActive && !ev.dragon) { banCho = ev; break; }
        if (ev.dragon) {
          // Ten va loi nhac nam o thanh mau, khong che canh rong sa xuong
          if (waveBanner) waveBanner.hidden = true;
          triggerBossCutin();
        } else if (ev.boss) {
          showWaveBanner(`VÒNG ${w}: TRÙM XUẤT HIỆN`, 'Bắn vào lõi đỏ', true, 2400);
        } else {
          showWaveBanner(`VÒNG ${w}: ${VONG[w]?.ten ?? ''}`, VONG[w]?.ta ?? '', false, 2600);
        }
        break;
      }

      case 'trumDen': {
        const t = TRUM[ev.droneType];
        if (t) showWaveBanner(t.ten, `Trùm vòng ${t.vong} xuất hiện!`, true, 2200);
        break;
      }

      case 'toDen': {
        const t = QUAI_TO[ev.droneType];
        if (t) showWaveBanner(t.ten, ev.droneType === 'camap' ? 'Bắn lõi ngực khi lấy đà!' : 'Coi chừng 3 viên từ kim đuôi!', true, 2000);
        break;
      }

      case 'waveClear': {
        const w = ev.wave || 1;
        showWaveBanner(`XONG VÒNG ${w}`, w === BAN_CUOI - 1 ? 'Rồng đỏ sắp tới!' : 'Đã hồi thêm giáp', false, 1600);
        break;
      }

      case 'doiSung': {
        if (document.body.classList.contains('dang-chon-sung')) break; // bang chon sung vua hien ten roi
        showWaveBanner(SUNG[ev.sung].ten, SUNG[ev.sung].ta, false, 1100);
        break;
      }

      case 'empty': {
        if (ammoBlock && !prefersReducedMotion) {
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
    /** Be dang chon o man chinh: 'xanh' hoac 'do'. main.js lay canh tay rieng theo do */
    get hero() { return selectedHero; },
    /** Canh mo dau dang che man hinh, main.js giu tran lai cho xong */
    get dangMoDau() { return introActive; },
  };
}
