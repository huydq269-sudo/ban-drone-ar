/**
 * Hai nguoi chung mot tran. May tao phong (chu) giu luat choi that; may vao phong (khach) ve lai tran do va gui phat ban sang.
 * Ca hai deu tra ve dung bo ham cua createGame() nen main.js, view.js, ui.js, audio.js dung nhu choi mot minh.
 * Khach tu tinh trung theo hinh dang thay roi bao cho chu: mang cham van "thay trung la trung".
 *
 * Tin giua hai may: k = khung hinh tran (kenh nhanh, mat cung duoc) · sk = su kien · ban = phat ban cua khach · tt = dan cua khach
 */
import { CHO_DUNG, HOI_SINH, KHO_SUNG, SUNG_DAU, SUNG, coSung, hoiNang, lanSang, laTo, laTrum, nhinNguoi, tinhPhat } from './game.js';

const NHIP = 0.05;   // chu gui 20 khung moi giay
const LUI = 0.1;     // khach ve lui 0,1 giay de luon co hai khung ma noi muot
const LOAI = ['scout', 'gunner', 'tank', 'boss', 'dragon', 'doi', 'ong', 'rongcon', 'bocanh', 'daibang', 'sutu', 'camap', 'bocap', 'droxme', 'bocapchua'];
const RIENG = new Set(['empty', 'reloadStart', 'reloadEnd', 'doiSung']);
const DOI_TEN = { shot: 'banShot', playerHit: 'banHit', guc: 'banGuc', dungDay: 'banDungDay' };
const g3 = (v) => Math.round(v * 1000) / 1000;
const tron = (a, b, u) => a + (b - a) * u;

/** Doi su kien chung thanh su kien theo mat nguoi xem (toi: 0 chu, 1 khach) */
function theoMat(ev, toi) {
  if (ev.ai === undefined || ev.ai === toi) return ev;
  return DOI_TEN[ev.type] ? { ...ev, type: DOI_TEN[ev.type] } : { ...ev, ban: true };
}
const soLieu = (n) => ({ kills: n.kills, shots: n.shots, hits: n.hits });

export function createHostGame(game, gui) {
  const { state } = game;
  let dongHo = 0, gom = 0, hang = [];

  function chia() {
    const xa = [];
    for (let ev of game.drainEvents()) {
      if (ev.type === 'gameOver' && state.ban) ev = { ...ev, doi: [soLieu(state), soLieu(state.ban)] };
      hang.push(theoMat(ev, 0)); if (!RIENG.has(ev.type)) xa.push(ev);
    }
    if (xa.length && state.ban) gui({ t: 'sk', ds: xa });
  }
  const nguoi = (n) => [Math.ceil(n.hp), g3(n.guc), n.combo, n.kills, n.shots, n.hits, n.ammo, n.reloading ? 1 : 0, KHO_SUNG.indexOf(n.sung)];
  function guiKhung() {
    gui({
      t: 'k', s: g3(dongHo), w: state.wave, b: g3(state.waveBreak), d: state.score, h: g3(state.time), n: [nguoi(state), nguoi(state.ban)],
      r: state.drones.map((d) => {
        const m = [d.id, LOAI.indexOf(d.type), g3(d.x), g3(d.y), g3(d.z), d.hp, d.maxHp, g3(d.charging), g3(d.flash), d.radius];
        if (d.type === 'dragon') m.push(g3(d.facing), d.phase, g3(d.stagger), g3(d.wings.L), g3(d.wings.R), g3(d.nghieng), d.don);
        if (laTrum(d.type)) m.push(d.phase, g3(d.stagger), d.don, g3(d.nghieng));
        if (laTo(d.type)) m.push(g3(d.stagger), g3(d.nghieng)); return m;
      }),
      v: state.bolts.map((b) => [b.id, g3(b.x), g3(b.y), g3(b.z), g3(b.vx), g3(b.vy), g3(b.vz), g3(b.di), b.nham, b.kind === 'fire' ? 1 : 0, b.radius]),
    }, true);
  }

  return {
    state, chu: true,
    start(o) { hang = []; gom = 0; game.start({ ...o, haiNguoi: true }); gui({ t: 'batDau', wave: state.wave, s: g3(dongHo) }); },
    pause: game.pause, resume: game.resume, setAiming: game.setAiming, reload: game.reload, doiSung: game.doiSung, fire: game.fire,
    step(dt) {
      const choi = state.phase === 'playing'; game.step(dt); if (!choi || !state.ban) return;
      dongHo += dt; gom += dt; if (gom >= NHIP) { gom %= NHIP; guiKhung(); }
    },
    drainEvents() { chia(); const h = hang; hang = []; return h; },
    nhan(m) {
      if (m.t === 'ban') { if (state.ban) { state.ban.ammo = m.a; if (coSung(m.g)) state.ban.sung = m.g; } if (Array.isArray(m.v)) game.fireBan({ sung: m.g, vien: m.v.map(([id, part, x, y, z]) => ({ id, part, x, y, z })) }); return true; }
      if (m.t === 'tt') { if (state.ban) { state.ban.ammo = m.a; state.ban.reloading = Boolean(m.r); if (coSung(m.g)) state.ban.sung = m.g; } return true; }
      return false;
    },
    boBan: game.boBan,
  };
}

export function createGuestGame(gui, { best = 0 } = {}) {
  const banMoi = () => ({ hp: 100, maxHp: 100, guc: 0, combo: 0, kills: 0, shots: 0, hits: 0, ammo: SUNG[SUNG_DAU].bang, reloading: false, aiming: false, sung: SUNG_DAU });
  const state = { phase: 'menu', hp: 100, maxHp: 100, ammo: SUNG[SUNG_DAU].bang, magSize: SUNG[SUNG_DAU].bang, reloading: false, reloadT: 0, aiming: false, wave: 0, waveBreak: 0,
    score: 0, combo: 0, kills: 0, shots: 0, hits: 0, best, time: 0, drones: [], bolts: [], pickups: [], won: false, ban: banMoi(), guc: 0, sung: SUNG_DAU };
  const coDrone = new Map(), coDan = new Map(), daMat = new Set();
  let hang = [], dem = [], phat = null, nap = 0, xong = false, tuoi = 0, lan = 0, nghiBan = 0;
  const baoDan = () => gui({ t: 'tt', a: state.ammo, r: state.reloading ? 1 : 0, g: state.sung });

  function start({ wave = 1, sung = null } = {}) {
    if (coSung(sung)) state.sung = sung; const bang = SUNG[state.sung].bang; Object.assign(state, { phase: 'playing', hp: 100, ammo: bang, magSize: bang, reloading: false, reloadT: 0, aiming: false, wave, waveBreak: 0, score: 0, combo: 0, kills: 0, shots: 0, hits: 0, time: 0, won: false, guc: 0, ban: banMoi() });
    state.drones.length = state.bolts.length = 0; coDrone.clear(); coDan.clear(); daMat.clear(); hang = []; dem = []; phat = null; nap = 0; xong = false; baoDan();
  }
  function reload() {
    if (xong || state.phase !== 'playing' || state.guc || state.reloading || state.ammo === state.magSize) return;
    state.reloading = true; state.reloadT = nap = 0; hang.push({ type: 'reloadStart' }); baoDan();
  }
  function doiSung(ten) {
    if (xong || state.phase !== 'playing' || state.guc || !coSung(ten) || ten === state.sung) return false;
    state.sung = ten; state.ammo = state.magSize = SUNG[ten].bang; state.reloading = false; state.reloadT = nap = 0; hang.push({ type: 'doiSung', sung: ten }); baoDan(); return true;
  }
  function fire(dir) {
    if (xong || state.phase !== 'playing' || state.guc) return;
    if (state.ammo === 0) { hang.push({ type: 'empty' }); reload(); return; }
    if (state.reloading) return;
    const vien = tinhPhat(state, dir, lan++), [{ x, y, z }] = vien, shot = { type: 'shot', hit: vien.some((v) => v.id !== null), x, y, z }; state.ammo--; nghiBan = 0;
    const giat = lanSang(state, state.sung, state.drones.find((d) => d.id === vien[0].id) ?? state.bolts.find((b) => b.id === vien[0].id)); if (giat.length) shot.lan = giat.map((o) => [o.x, o.y, o.z]);
    if (state.sung !== 'truong') shot.sung = state.sung; if (vien.length > 1) shot.vien = vien.slice(1).map((v) => [v.x, v.y, v.z]);
    hang.push(shot); if (SUNG[state.sung].no) hang.push({ type: 'no', x, y, z, ...(state.sung === 'phao' ? {} : { sung: state.sung }) });
    gui({ t: 'ban', g: state.sung, v: vien.map((v) => [v.id, v.part, g3(v.x), g3(v.y), g3(v.z)]), a: state.ammo });
    if (state.ammo === 0) reload();
  }

  function nhan(m) {
    if (m.t === 'k') {
      if (state.phase === 'menu' || (dem.length && m.s <= dem[dem.length - 1].s)) return true; // khung cu toi tre thi bo
      dem.push(m); if (dem.length > 12) dem.shift(); tuoi = 0; nhanDan(m); return true;
    }
    if (m.t !== 'sk') return false;
    for (const ev of m.ds) {
      if (ev.type === 'boltDown') { ev.x -= CHO_DUNG.x * ev.di; ev.y -= CHO_DUNG.y * ev.di; ev.z -= CHO_DUNG.z * ev.di; daMat.add(ev.id); boDan(ev.id); }
      else if (ev.type === 'droneHit') { const d = coDrone.get(ev.id); if (d) d.loe = 1; }
      else if (ev.type === 'droneDown') { daMat.add(ev.id); const i = state.drones.findIndex((d) => d.id === ev.id); if (i >= 0) state.drones.splice(i, 1); if (ev.droneType === 'dragon') { xong = true; state.drones.length = state.bolts.length = 0; coDan.clear(); } }
      else if (ev.type === 'waveStart') state.wave = ev.wave;
      else if (ev.type === 'guc' && ev.ai === 1) { state.guc = HOI_SINH; state.aiming = state.reloading = false; state.reloadT = 0; state.ammo = state.magSize; baoDan(); }
      else if (ev.type === 'gameOver') {
        const [chu, toi] = ev.doi; Object.assign(state, toi); Object.assign(state.ban, chu); state.score = ev.score; state.won = ev.won; state.phase = 'over'; state.aiming = false;
        ev.newBest = ev.score > state.best; ev.best = state.best = Math.max(state.best, ev.score);
      }
      if ((ev.type === 'shot' || ev.type === 'no') && ev.ai === 1) continue; // phat ban cua chinh minh da hien ngay luc bop co
      hang.push(theoMat(ev, 1));
    }
    return true;
  }

  // Dan dich: ve sat hien tai (khong lui 0,1 giay) de luc trung nguoi khop voi luc mat mau
  function nhanDan(m) {
    const con = new Set();
    for (const [id, hx, hy, hz, vx, vy, vz, di, nham, lua, radius] of m.v) {
      if (daMat.has(id)) continue; con.add(id);
      const x = hx - CHO_DUNG.x * di, y = hy - CHO_DUNG.y * di, z = hz - CHO_DUNG.z * di, tx = nham ? 0 : -CHO_DUNG.x, ty = nham ? 0 : -CHO_DUNG.y, tz = nham ? 0 : -CHO_DUNG.z;
      const kx = (nham ? CHO_DUNG.x : 0) - hx, ky = (nham ? CHO_DUNG.y : 0) - hy, kz = (nham ? CHO_DUNG.z : 0) - hz, ti = Math.hypot(vx, vy, vz) / Math.max(0.05, Math.hypot(kx, ky, kz));
      let b = coDan.get(id); if (!b) { b = { id, x, y, z, vx: 0, vy: 0, vz: 0, radius, dead: false, nham: 1 - nham, lx: 0, ly: 0, lz: 0 }; if (lua) b.kind = 'fire'; coDan.set(id, b); state.bolts.push(b); }
      b.vx = (tx - x) * ti; b.vy = (ty - y) * ti; b.vz = (tz - z) * ti; b.lx = x - b.x; b.ly = y - b.y; b.lz = z - b.z;
    }
    for (const id of coDan.keys()) if (!con.has(id)) boDan(id);
  }
  function boDan(id) { const b = coDan.get(id); if (!b) return; b.dead = true; coDan.delete(id); const i = state.bolts.indexOf(b); if (i >= 0) state.bolts.splice(i, 1); }

  function veKhung(dt) {
    const cuoi = dem[dem.length - 1], dich = cuoi.s - LUI; phat = phat === null ? dich : phat + dt; const lech = dich - phat; phat += Math.abs(lech) > 0.4 ? lech : lech * Math.min(1, dt * 2);
    while (dem.length > 2 && dem[1].s <= phat) dem.shift();
    const a = dem[0], b = dem[1] ?? a, u = b === a ? 1 : Math.max(0, Math.min(1.5, (phat - a.s) / (b.s - a.s))), co = Math.max(0.001, b.s - a.s), truoc = new Map(a.r.map((d) => [d[0], d]));
    state.drones.length = 0;
    for (const n of b.r) {
      const id = n[0]; if (daMat.has(id)) continue; const c = truoc.get(id) ?? n;
      let d = coDrone.get(id); if (!d) { d = { id, type: LOAI[n[1]], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: n[9], hp: n[5], maxHp: n[6], charging: 0, flash: 0, dead: false, loe: 0 }; if (d.type === 'dragon') Object.assign(d, { facing: 0, nghieng: 0, phase: 1, stagger: 0, don: 0, wings: { L: 1, R: 1 } }); if (laTrum(d.type)) Object.assign(d, { facing: 0, cui: 0, nghieng: 0, phase: 1, stagger: 0, don: 0 }); if (laTo(d.type)) Object.assign(d, { facing: 0, cui: 0, nghieng: 0, stagger: 0 }); coDrone.set(id, d); }
      d.x = tron(c[2], n[2], u); d.y = tron(c[3], n[3], u); d.z = tron(c[4], n[4], u); d.vx = (n[2] - c[2]) / co; d.vy = (n[3] - c[3]) / co; d.vz = (n[4] - c[4]) / co;
      d.hp = n[5]; d.charging = n[7] && c[7] <= n[7] ? tron(c[7], n[7], Math.min(1, u)) : n[7]; d.loe = Math.max(0, d.loe - dt * 5); d.flash = Math.max(d.loe, n[8]);
      if (d.type === 'dragon') { nhinNguoi(d); /* tinh lai tu cho dung: noi hai goc quanh 180 do thi rong quay nguoc */ d.nghieng = tron(c[15], n[15], u); d.phase = n[11]; d.stagger = n[12]; d.wings.L = n[13]; d.wings.R = n[14]; d.don = n[16]; }
      if (laTrum(d.type)) { nhinNguoi(d); d.phase = n[10]; d.stagger = n[11]; d.don = n[12]; d.nghieng = tron(c[13], n[13], u); }
      if (laTo(d.type)) { nhinNguoi(d); d.stagger = n[10]; d.nghieng = tron(c[11], n[11], u); }
      state.drones.push(d);
    }
    const doc = (n, o) => { o.hp = n[0]; o.guc = n[1]; o.combo = n[2]; o.kills = n[3]; o.shots = n[4]; o.hits = n[5]; };
    doc(cuoi.n[0], state.ban); state.ban.ammo = cuoi.n[0][6]; state.ban.reloading = Boolean(cuoi.n[0][7]); state.ban.sung = KHO_SUNG[cuoi.n[0][8]] ?? 'truong'; doc(cuoi.n[1], state);
    state.wave = cuoi.w; state.waveBreak = Math.max(0, cuoi.b - tuoi); state.score = cuoi.d; state.time = cuoi.h + tuoi;
  }

  function step(dt) {
    if (!(dt > 0) || state.phase !== 'playing') return;
    tuoi += dt;
    if (state.reloading) { nap += dt; const can = SUNG[state.sung].nap; state.reloadT = Math.min(1, nap / can); if (nap >= can) { state.ammo = state.magSize; state.reloading = false; state.reloadT = 0; hang.push({ type: 'reloadEnd' }); baoDan(); } }
    const cu = state.ammo; nghiBan = hoiNang(state, dt, nghiBan); if (state.ammo !== cu && state.ammo === state.magSize) baoDan();
    for (const b of state.bolts) { const k = Math.min(1, dt * 12), sx = b.lx * k, sy = b.ly * k, sz = b.lz * k; b.x += b.vx * dt + sx; b.y += b.vy * dt + sy; b.z += b.vz * dt + sz; b.lx -= sx; b.ly -= sy; b.lz -= sz; }
    if (dem.length && !xong) veKhung(dt);
  }

  return {
    state, chu: false, start, reload, doiSung, fire, step, nhan,
    pause() { if (state.phase === 'playing') { state.phase = 'paused'; state.aiming = false; } }, resume() { if (state.phase === 'paused') { state.phase = 'playing'; phat = null; } },
    setAiming(v) { state.aiming = state.phase === 'playing' && !state.guc && Boolean(v); }, drainEvents() { const h = hang; hang = []; return h; }, boBan() {},
  };
}
