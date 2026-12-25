import { Vector3, Quaternion } from 'three';
import { createGame, hasTarget, laQuai, laTo, laTrum, SUNG, TAY_BE, khoCua } from './core/game.js';
import { createOrientation } from './core/orientation.js';
import { createCamera } from './core/camera.js';
import { createSangPhong } from './core/sang-phong.js';
import { createView } from './view/view.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { createDoiMay } from './doi-may.js';
import { createDieuKhienDau } from './dieu-khien-dau.js';
import { createKhoSung } from './ui-kho.js';
import { createManHinh } from './man-hinh.js';

const ui = createUI();
const manHinh = createManHinh();
const mot = createGame();
let game = mot;
let { state } = game;
const orientation = createOrientation();
const cameraFeed = createCamera(document.getElementById('cam'));
const sangPhong = createSangPhong(document.getElementById('cam'));
const BEST_KEY = 'ban-drone-ar.best';
const BEST_DOI = 'ban-drone-ar.best-doi';
const CHAM_KHI_CHON = 0.12; // tran chay cham con chung nay trong luc bang chon sung dang mo
const query = new URLSearchParams(location.search);
const dot = query.get('dot');
const startWave = /^[1-5]$/.test(dot) ? Number(dot) : 1;

function readBest(key) {
  try {
    const stored = Number(localStorage.getItem(key));
    return Number.isFinite(stored) && stored >= 0 ? Math.floor(stored) : 0;
  } catch { return 0; /* Storage can be disabled. */ }
}
state.best = readBest(BEST_KEY);

function boot() {
  let view;
  try {
    view = createView(document.getElementById('gl'));
  } catch {
    ui.showScreen('error', {
      title: 'Không thể mở đồ họa 3D',
      message: 'Thiết bị hoặc trình duyệt chưa hỗ trợ đồ họa của trò chơi.',
      canContinue: false,
    });
    return;
  }
  const audio = createAudio();
  const direction = new Vector3(0, 0, -1);
  const relative = new Vector3();
  const inverse = new Quaternion();
  const aimInfo = { onTarget: false, threats: [] };
  const CUE_VIBRATION = { rutra: 12, cam: 45, len: 18 };
  const threatPool = [];
  let firing = false;
  let fireCooldown = 0;
  let loading = false;
  let wakeLock = null;
  let wakePending = false;
  let cameraAvailable = false;
  let orientationNotice = false;
  let previousTime = 0;
  let toastTimeout = 0;
  let dragId = null;
  let dragX = 0, dragY = 0;

  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.className = 'toast';
  toast.style.display = 'none';
  document.body.append(toast);

  function notice(message, duration = 4200) {
    clearTimeout(toastTimeout);
    toast.textContent = message;
    toast.style.display = 'block';
    toastTimeout = setTimeout(() => { toast.style.display = 'none'; }, duration);
  }

  async function holdWakeLock() {
    if (!navigator.wakeLock || wakePending || wakeLock || document.hidden || state.phase !== 'playing') return;
    wakePending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (state.phase !== 'playing' || document.hidden) {
        await lock.release();
      } else {
        wakeLock = lock;
        lock.addEventListener('release', () => {
          if (wakeLock === lock) wakeLock = null;
        });
      }
    } catch { /* The device may decline a wake lock. */ }
    finally { wakePending = false; }
  }

  function releaseWakeLock() {
    const lock = wakeLock;
    wakeLock = null;
    if (lock) lock.release().catch(() => {});
  }

  function stopControls() {
    firing = false;
    game.setAiming(false);
    fireCooldown = 0;
    dragId = null;
  }

  function updateCamera(dt) {
    const q = orientation.update(dt);
    view.camera.quaternion.set(q.x, q.y, q.z, q.w);
    inverse.copy(view.camera.quaternion).invert();
    direction.set(0, 0, -1).applyQuaternion(view.camera.quaternion);
  }

  function doiGame(g) { game = g; state = g.state; }

  function eventPan(ev) {
    if (!Number.isFinite(ev.x)) return 0;
    relative.set(ev.x, ev.y, ev.z).applyQuaternion(inverse);
    const length = relative.length();
    return length ? Math.max(-1, Math.min(1, relative.x / length)) : 0;
  }

  /** Tieng vo canh cua con quai gan nhat: trai phai theo huong, to nho theo khoang cach, cao thap theo luc no lao toi hay bay xa */
  function tiengCanh() {
    let gan = null, xa = 8;
    if (state.phase === 'playing' && !state.dau) {
      for (const d of state.drones) {
        const rong = d.type === 'dragon' || (laTrum(d.type) && d.type !== 'droxme');
        if (d.dead || !(rong || laTo(d.type) || laQuai(d.type))) continue;
        const cach = Math.max(1, Math.hypot(d.x, d.y, d.z) - (rong ? 3 : laTo(d.type) ? 1.5 : 0)); // rong to, dap canh nghe tu xa hon
        if (cach < xa) { xa = cach; gan = d; }
      }
    }
    if (gan) audio.vayCanh(gan.type, xa, eventPan(gan), (gan.x * gan.vx + gan.y * gan.vy + gan.z * gan.vz) / xa);
    else audio.vayCanh(null);
  }

  function vibrate(ms) {
    try { navigator.vibrate?.(ms); } catch { /* Optional hardware. */ }
  }

  const dau = createDieuKhienDau({ view, audio, ui, video: document.getElementById('cam'), rung: vibrate });

  const kho = createKhoSung({ rung: vibrate, chon: ten => doiSung(ten) });
  // Vao tran voi canh tay cua be dang chon. Doi sung giua tran thi tran sau van giu khau do, doi be thi ve canh tay be moi
  let heroTran = null, sungGiu = null;

  // Tung nhip thay pin cua khau sung: keu, rung va nay man hinh dung luc
  view.onCue(cue => {
    if (state.phase !== 'playing') return;
    const ev = { type: 'gunCue', cue };
    audio.handleEvent(ev, 0);
    ui.handleEvent(ev);
    if (CUE_VIBRATION[cue]) vibrate(CUE_VIBRATION[cue]);
  });

  function deliverEvents() {
    for (const ev of game.drainEvents()) {
      if (state.dau && dau.suKien(ev)) continue;
      view.handleEvent(ev);
      if (ev.type === 'banShot') continue; // may cua dong doi da keu ngay ben canh
      const own = !ev.ban;
      if (own || ev.type === 'droneDown') audio.handleEvent(ev, eventPan(ev));
      if (!own) continue;
      if (ev.type === 'guc') { stopControls(); vibrate(200); }
      if (ev.type === 'playerHit') {
        ui.handleEvent({ ...ev, angle: Math.atan2(relative.x, -relative.z) });
        vibrate(55);
      } else {
        ui.handleEvent(ev);
      }
      if (ev.type === 'shot' && ev.hit) vibrate(12);
      if (ev.type === 'no') vibrate(45);
      if (ev.type === 'dragonBreath') vibrate(65);
      if (ev.type === 'tiaBan') vibrate(160);
      if (ev.type === 'tiaTat') vibrate(70);
      if (ev.type === 'dragonPart') vibrate(85);
      if (ev.type === 'dragonPhase' || ev.type === 'trumGian') vibrate(110);
      if (ev.type === 'trumDen' || ev.type === 'trumChoang') vibrate(70);
      if (ev.type === 'gameOver') {
        toast.style.display = 'none';
        stopControls();
        releaseWakeLock();
        if (state.dau) {
          ui.showScreen('phong');
          dau.hud.ketQua({ thang: ev.won, diem: ev.diem, chinhXac: state.shots ? state.hits / state.shots : 0 }, { lai: dauLai, nha: home });
          continue;
        }
        doi.ghiKet(ev);
        if (startWave === 1) {
          try { localStorage.setItem(doi.trongTran ? BEST_DOI : BEST_KEY, String(state.best)); } catch { /* Optional storage. */ }
        }
        ui.showScreen('over', {
          score: ev.score, best: ev.best, newBest: ev.newBest, wave: state.wave, won: ev.won,
          kills: state.ban ? `${state.kills} + ${state.ban.kills}` : state.kills, accuracy: state.shots ? state.hits / state.shots : 0,
        });
      }
    }
  }

  // Camera bận hoặc chưa được cho phép: sau 5 s hiện nút để vào trận trước, hình camera hiện sau.
  const skipButton = document.createElement('button');
  skipButton.type = 'button';
  skipButton.id = 'btn-skip-camera';
  skipButton.className = 'btn-primary';
  skipButton.textContent = 'VÀO CHƠI LUÔN';
  skipButton.style.display = 'none'; // .btn-primary đặt display nên thuộc tính hidden không ăn
  document.querySelector('#screen-loading .modal-panel')?.append(skipButton);

  function cameraOrSkip(camera) {
    return new Promise(resolve => {
      const timer = setTimeout(() => { skipButton.style.display = ''; }, 5000);
      const finish = value => {
        clearTimeout(timer);
        skipButton.style.display = 'none'; // .btn-primary đặt display nên thuộc tính hidden không ăn
        resolve(value);
      };
      skipButton.onclick = () => finish(false);
      Promise.resolve(camera).then(value => {
        cameraAvailable = value;
        finish(value);
      });
    });
  }

  /** Xin quyen camera, cam bien va mo tieng. Phai goi ngay trong cu cham. */
  async function openDevices() {
    stopControls();
    const permission = orientation.requestPermission();
    manHinh.vao();
    audio.unlock();
    ui.showScreen('loading', manHinh.doc() ? { message: 'Xoay ngang điện thoại nhé. Đang mở camera và cảm biến xoay...' } : undefined);
    const results = await Promise.all([permission, cameraOrSkip((cameraAvailable && cameraFeed.song) || cameraFeed.start()), view.ready]);
    cameraAvailable = results[1];
    manHinh.xong();
  }

  function enterMatch(options) {
    view.reset();
    view.setAllySide?.(doi.phia);
    if (ui.hero !== heroTran) { heroTran = ui.hero; sungGiu = TAY_BE[heroTran]; }
    game.start({ ...options, sung: sungGiu });
    orientation.beginMatch();
    orientationNotice = false;
    updateCamera(0);
    kho.dong(true);
    kho.chuanBi();
    ui.showScreen('hud', { moDau: !state.dau }); // hai nguoi ban nhau thi khong co rong, vao thang
    if (!cameraAvailable) notice('Không có camera. Trò chơi sẽ dùng nền tối.');
    else if (manHinh.doc()) setTimeout(() => { if (state.phase === 'playing' && manHinh.doc()) notice('Xoay ngang điện thoại để nhìn rộng hơn.'); }, 4600); // doi bang ten ban tat da, khong thi de len nhau
    deliverEvents();
    if (document.hidden) pause();
    else holdWakeLock();
  }

  async function startMatch() {
    if (loading) return;
    if (doi.dang && doi.choiLai()) return;
    loading = true;
    doi.roi();
    doiGame(mot);
    try {
      await openDevices();
      enterMatch({ wave: startWave });
    } finally {
      loading = false;
    }
  }

  function dauLai() {
    if (doi.choiLai()) return;
    home();
    notice('Bạn kia đã rời phòng.');
  }

  function pause(remote = false) {
    if (state.phase !== 'playing') return;
    game.pause();
    if (remote !== true) doi.dung();
    toast.style.display = 'none';
    stopControls();
    releaseWakeLock();
    ui.showScreen('paused');
  }

  function resume(remote = false) {
    if (state.phase !== 'paused' || document.hidden) return false;
    audio.unlock();
    if (remote !== true) { manHinh.vao(); manHinh.xong(); }
    game.resume();
    if (remote !== true) doi.tiep();
    ui.showScreen('hud');
    holdWakeLock();
    return true;
  }

  function home() {
    doi.roi();
    doiGame(mot);
    stopControls();
    releaseWakeLock();
    state.phase = 'menu';
    state.drones.length = state.bolts.length = state.pickups.length = 0;
    cameraFeed.stop();
    cameraAvailable = false;
    aimInfo.onTarget = false;
    aimInfo.threats.length = 0;
    view.camera.quaternion.identity();
    view.reset();
    ui.showScreen('menu');
  }

  function fireDown() {
    if (state.phase !== 'playing' || firing) return;
    kho.dong(); // dang chon sung ma bam BAN thi bo qua bang chon, ban luon
    firing = true;
    if (fireCooldown <= 0) {
      updateCamera(0);
      game.fire(direction);
      fireCooldown = SUNG[state.sung].nhip;
      deliverEvents();
    }
  }

  /** Bo trong la khau ke tiep trong kho cua be dang choi */
  function doiSung(ten) {
    const ds = khoCua(ui.hero);
    if (!game.doiSung(ten ?? ds[(ds.indexOf(state.sung) + 1) % ds.length])) return;
    sungGiu = state.sung;
    fireCooldown = 0.3; // rut sung ra roi moi ban duoc
    vibrate(20);
    deliverEvents();
  }

  function moKho() {
    if (state.phase !== 'playing' || state.guc) return;
    if (kho.dangMo) { kho.dong(); return; }
    stopControls();
    kho.mo(state.sung, khoCua(ui.hero));
  }

  function fireUp() { firing = false; }

  const doi = createDoiMay({
    dotDau: startWave,
    docKyLuc: () => readBest(BEST_DOI),
    moThietBi: openDevices,
    xinCamera: async () => { cameraAvailable = (cameraAvailable && cameraFeed.song) || await cameraFeed.start(); return cameraAvailable; },
    vaoTran: enterMatch,
    doiGame,
    dungLai: (remote) => { if (remote) pause(true); else { stopControls(); toast.style.display = 'none'; dau.hud.dongKetQua(); } },
    dau,
    coCamera: () => cameraAvailable,
    choiTiep: () => resume(true),
    veNha: home,
    baoTin: notice,
    manHinh: ui.showScreen,
  });
  ui.on('start', startMatch);
  ui.on('restart', startMatch);
  ui.on('pause', pause);
  ui.on('resume', resume);
  ui.on('home', home);
  ui.on('mute', value => audio.setMuted(value));
  ui.on('fireDown', fireDown);
  ui.on('fireUp', fireUp);
  ui.on('aimDown', () => game.setAiming(true));
  ui.on('aimUp', () => game.setAiming(false));
  ui.on('reload', () => { game.reload(); deliverEvents(); });
  ui.on('swap', moKho);

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', stopControls);
  window.addEventListener('keydown', event => {
    if (state.phase !== 'playing' || event.repeat) return;
    if (kho.phim(event.code)) { event.preventDefault(); return; }
    if (event.code === 'Space') { event.preventDefault(); fireDown(); }
    else if (event.code === 'KeyR') { game.reload(); deliverEvents(); }
    else if (event.code === 'KeyQ') doiSung();
    else if (/^Digit[1-5]$/.test(event.code)) doiSung(khoCua(ui.hero)[Number(event.code[5]) - 1]);
    else if (event.code === 'Escape') pause();
  });
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') { event.preventDefault(); fireUp(); }
  });
  window.addEventListener('contextmenu', event => {
    if (state.phase === 'playing') event.preventDefault();
  });
  window.addEventListener('pointerdown', event => {
    if (state.phase !== 'playing') return;
    if (event.button === 2) game.setAiming(true);
    if (event.pointerType !== 'mouse' && !event.target.closest?.('button, input, [role="button"]') && dragId === null) {
      dragId = event.pointerId;
      dragX = event.clientX;
      dragY = event.clientY;
    }
  });
  window.addEventListener('pointermove', event => {
    if (state.phase !== 'playing') return;
    if (event.pointerType === 'mouse' && !event.target.closest?.('button, input, [role="button"]')) {
      orientation.drag(event.movementX, event.movementY);
    } else if (event.pointerId === dragId) {
      orientation.drag(event.clientX - dragX, event.clientY - dragY);
      dragX = event.clientX;
      dragY = event.clientY;
    }
  });
  function endPointer(event) {
    if (event.pointerId === dragId) dragId = null;
    if (event.button === 2) game.setAiming(false);
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  function resize() { view.resize(window.innerWidth, window.innerHeight); }
  window.addEventListener('resize', resize);
  resize();

  function updateAim() {
    aimInfo.onTarget = state.dau ? game.coDich(direction) : state.phase === 'playing' && hasTarget(state, direction);
    let count = 0, quaiGan = 0;
    const vertical = Math.tan(view.camera.fov * Math.PI / 360);
    const horizontal = vertical * view.camera.aspect;
    for (const drone of state.drones) {
      if (drone.dead) continue;
      relative.set(drone.x, drone.y, drone.z).applyQuaternion(inverse);
      const depth = -relative.z;
      if (depth > 0 && Math.abs(relative.x) <= depth * horizontal && Math.abs(relative.y) <= depth * vertical) continue;
      if (laQuai(drone.type) && !drone.charging && state.drones.length > 2 && (Math.hypot(drone.x, drone.z) > 5 || ++quaiGan > 2)) continue; // ca bay chi bao hai con gan, do roi mat
      const threat = threatPool[count] ?? (threatPool[count] = { angle: 0, urgent: false, dist: 0, cuoi: false });
      // Tinh theo goc phai xoay chu khong theo cho tren anh: muc tieu sau lung thi mui ten chi sang ngang, khong chi len troi hay xuong dat
      threat.angle = Math.atan2(Math.atan2(relative.x, depth) / Math.atan(horizontal), Math.atan2(relative.y, Math.hypot(relative.x, depth)) / Math.atan(vertical));
      threat.cuoi = state.drones.length === 1;
      threat.urgent = drone.charging > 0;
      threat.dist = relative.length();
      aimInfo.threats[count++] = threat;
    }
    aimInfo.threats.length = count;
  }

  function frame(now) {
    const dt = previousTime ? Math.min(0.05, (now - previousTime) / 1000) : 0;
    previousTime = now;
    if (kho.dangMo && (state.phase !== 'playing' || state.guc)) kho.dong(true);
    kho.khung(dt);
    const nhipTran = kho.dangMo && !doi.dang ? dt * CHAM_KHI_CHON : dt; // choi mot minh thi tran cham lai trong luc chon sung
    if (state.phase === 'playing' && ui.dangMoDau && !(doi.dang && doi.phia === -1)) {
      updateCamera(dt); // canh mo dau con che man hinh: tran doi, khong ai mat giap oan. May khach van chay theo may chu
      updateAim();
    } else if (state.phase === 'playing') {
      updateCamera(dt);
      if (!orientationNotice && orientation.mode === 'manual') {
        orientationNotice = true;
        const help = matchMedia('(pointer: coarse)').matches
          ? 'Chưa dùng được cảm biến xoay, hãy kéo ngón tay trên màn hình để ngắm.'
          : 'Di chuột để ngắm, Space để bắn, R nạp đạn, Q đổi súng.';
        notice(cameraAvailable ? help : `Đang dùng nền tối. ${help}`, 6000);
      }
      fireCooldown -= dt;
      if (firing && fireCooldown <= 0 && !state.reloading) {
        const { nhip } = SUNG[state.sung];
        game.fire(direction);
        fireCooldown = Math.max(nhip - dt, fireCooldown + nhip);
      } else if (fireCooldown < 0) fireCooldown = 0;
      game.step(nhipTran);
      deliverEvents();
      updateAim();
    } else if (state.phase === 'over') {
      deliverEvents(); // may khach nhan tin het tran qua mang, ngoai game.step
    }
    tiengCanh();
    if (state.phase === 'playing' && !state.dau) view.datSang(sangPhong.khung(dt));
    dau.khung(state, direction, dt);
    ui.update(state, aimInfo);
    doi.hud(state);
    view.render(state, nhipTran);
    requestAnimationFrame(frame);
  }

  if (query.get('debug') === '1') {
    window.__game = { get game() { return game; }, view, ui, doi, dau, kho, look(yawRad, pitchRad) { orientation.look(yawRad, pitchRad); updateCamera(0); } };
  }
  ui.showScreen('menu');
  doi.moBangLink(query.get('phong'));
  requestAnimationFrame(frame);
}

boot();
