/**
 * Hai nguoi ban nhau. May tao phong (chu) giu mau va diem that; may kia gui phat ban cua minh sang.
 * Tra ve dung bo ham cua createGame() nen main.js, view.js, ui.js dung nhu cac che do khac. state.dau = true de phan biet.
 * nham: { trung(huong, noi), xa(), diem(out), hoc(), khoa() } cho biet may anh dang thay ban kia o dau. hoc/khoa: dau hiep 1 hai may nho ao quan cua nhau, khoa() toi 1 la nho xong.
 *
 * Tin: dt = mau, diem, hiep, buoc (chu gui) · b = mot phat ban (hai chieu) · kh = may khach da nho xong ban choi
 */
import { SUNG, SUNG_DAU, coSung, hoiNang, tinhPhat } from './game.js';

/** Sat thuong moi vien khi ban nguoi. Trung lien tuc, ke ca thay dan, thi khau nao cung ha trong khoang 9 den 12 giay */
export const SAT_DAU = Object.freeze({ truong: 5, hoacai: 3, may: 3, phao: 30, set: 4, lua: 22 });
const SAT_GAN = { phao: 10, lua: 7 };    // no sat ben nguoi
export const CAN_THANG = 3;
export const GIAP = 300;
const CHO_DAU = 1.2, CHO = 3, NGHI = 3.2, BAY = 12, HAN_KHOA = 25; // HAN_KHOA: qua lau ma mot may chua nho duoc thi van cho danh
const BUOC = ['cho', 'danh', 'nghi', 'het'];
const g3 = (v) => Math.round(v * 1000) / 1000;

export function createDau({ gui, chu, nham }) {
  const toi = chu ? 0 : 1, kia = 1 - toi, bang = SUNG[SUNG_DAU].bang;
  const state = { dau: true, phase: 'menu', hp: GIAP, maxHp: GIAP, ammo: bang, magSize: bang, reloading: false, reloadT: 0, aiming: false, wave: 1, waveBreak: 0, score: 0, combo: 0, kills: 0, shots: 0, hits: 0, best: 0, time: 0,
    drones: [], bolts: [], pickups: [], won: false, ban: null, guc: 0, sung: SUNG_DAU, hiep: 0, buoc: 'cho', con: CHO_DAU, diem: [0, 0], doiThu: { hp: GIAP, maxHp: GIAP }, khoa: 1 };
  let hang = [], nap = 0, lan = 0, idDan = 1, that = null, lanBan = 0, nghiBan = 0, kiaKhoa = false, baoKhoa = 0, choKhoa = 0;

  function dayDan() { state.ammo = state.magSize = SUNG[state.sung].bang; state.reloading = false; state.reloadT = nap = 0; }
  function start({ sung = null } = {}) {
    if (coSung(sung)) state.sung = sung;
    Object.assign(state, { phase: 'playing', hp: GIAP, aiming: false, shots: 0, hits: 0, kills: 0, time: 0, won: false, hiep: 0, buoc: 'cho', con: CHO_DAU, diem: [0, 0] });
    state.doiThu.hp = GIAP; state.bolts.length = 0; hang = []; dayDan(); nham.hoc?.(); state.khoa = nham.khoa?.() ?? 1; kiaKhoa = !nham.khoa; baoKhoa = choKhoa = 0;
    if (chu) { gui({ t: 'batDau', wave: 1 }); that = { m: [GIAP, GIAP], d: [0, 0], h: 1, b: 0, c: CHO_DAU }; phat(); }
  }

  // ---- Phan cua chu phong: giu so that ----
  function phat(guc = -1) { const tin = { t: 'dt', m: [...that.m], d: [...that.d], h: that.h, b: that.b, c: g3(that.c), g: guc }; gui(tin); nhanSo(tin); }
  function trungDon(bi, sat) {
    if (!that || that.b !== 1 || !(sat > 0)) return; that.m[bi] = Math.max(0, that.m[bi] - sat);
    if (that.m[bi] > 0) return phat(); that.d[1 - bi]++; that.b = 2; that.c = NGHI; phat(bi);
  }
  function sangBuoc() {
    if (that.b === 0) { that.b = 1; that.c = 0; }
    else if (Math.max(...that.d) >= CAN_THANG) that.b = 3;
    else { that.h++; that.b = 0; that.c = CHO; that.m = [GIAP, GIAP]; }
    phat();
  }

  // ---- Ca hai may doc cung mot tin so ----
  function nhanSo(m) {
    const buoc = BUOC[m.b], doi = m.h !== state.hiep || buoc !== state.buoc, mat = state.hp - m.m[toi], cungHiep = m.h === state.hiep;
    if (cungHiep && mat > 0) hang.push({ type: 'playerHit', damage: mat, ...(nham.diem({}) || { x: 0, y: 0, z: -1 }) });
    state.hp = m.m[toi]; state.doiThu.hp = m.m[kia]; state.diem = [m.d[toi], m.d[kia]]; state.score = m.d[toi]; state.hiep = m.h; state.buoc = buoc; state.con = m.c; if (!doi) return;
    if (buoc === 'cho') { dayDan(); state.bolts.length = 0; hang.push({ type: 'hiep', so: m.h }); }
    else if (buoc === 'danh') hang.push({ type: 'danh' });
    else if (buoc === 'nghi') { state.kills = m.d[toi]; hang.push({ type: 'haGuc', toi: m.g === kia, ...(nham.diem({}) || {}) }); }
    else { state.phase = 'over'; state.aiming = false; state.won = m.d[toi] > m.d[kia]; hang.push({ type: 'gameOver', dau: true, won: state.won, diem: [...state.diem], score: 0, best: 0 }); }
  }
  function nhan(m) {
    if (m.t === 'dt') { if (!chu && state.phase !== 'menu' && Array.isArray(m.m) && Array.isArray(m.d) && BUOC[m.b]) nhanSo(m); return true; }
    if (m.t === 'kh') { if (chu) kiaKhoa = true; return true; }
    if (m.t !== 'b') return false; if (!coSung(m.g) || state.phase === 'menu') return true;
    dichBan(Boolean(m.v || m.n));
    if (chu && m.h === that?.h) trungDon(0, satCua(m.g, Math.min(SUNG[m.g].tia, Math.max(0, m.v | 0)), Boolean(m.n)));
    return true;
  }
  const satCua = (sung, vien, gan) => vien * SAT_DAU[sung] + (!vien && gan ? SAT_GAN[sung] ?? 0 : 0);

  /** Ban kia vua ban: ve dan bay tu cho ban ay ve phia minh. Trung thi bay thang, truot thi sat ben canh */
  function dichBan(trung) {
    const p = nham.diem({}); if (!p) return; hang.push({ type: 'dichBan', ...p }); if (state.bolts.length > 10) return;
    const le = trung ? 0.12 : 0.9, goc = ++lanBan * 2.4, tx = Math.cos(goc) * le, ty = -0.12 + Math.sin(goc) * le * 0.6, l = Math.hypot(p.x - tx, p.y - ty, p.z), v = 15;
    state.bolts.push({ id: idDan++, x: p.x, y: p.y, z: p.z, vx: (tx - p.x) / l * v, vy: (ty - p.y) / l * v, vz: -p.z / l * v, radius: 0.05, dead: false, het: Math.max(0.05, (l - 0.8) / v) });
  }

  function reload() {
    if (state.phase !== 'playing' || state.reloading || state.ammo === state.magSize) return; state.reloading = true; state.reloadT = nap = 0; hang.push({ type: 'reloadStart' });
  }
  function doiSung(ten) {
    if (state.phase !== 'playing' || !coSung(ten) || ten === state.sung) return false; state.sung = ten; dayDan(); hang.push({ type: 'doiSung', sung: ten }); return true;
  }
  function fire(dir) {
    if (state.phase !== 'playing' || state.buoc !== 'danh') return;
    if (state.ammo === 0) { hang.push({ type: 'empty' }); return reload(); }
    if (state.reloading) return;
    const sung = SUNG[state.sung], xa = nham.xa(); let trung = 0;
    const vien = tinhPhat(state, dir, lan++).map(({ x, y, z }) => { const l = Math.hypot(x, y, z), t = nham.trung({ x: x / l, y: y / l, z: z / l }, 0), r = (t ? xa : Math.min(l, BAY)) / l; if (t) trung++; return { x: x * r, y: y * r, z: z * r, t }; });
    const dau = vien.find((v) => v.t) ?? vien[0], gan = Boolean(sung.no) && !trung && nham.trung(dir, 0.35), { x, y, z } = dau, sat = satCua(state.sung, trung, gan);
    state.ammo--; nghiBan = 0; state.shots++; if (sat) state.hits++;
    const ev = { type: 'shot', hit: trung > 0, x, y, z }; if (state.sung !== 'truong') ev.sung = state.sung; if (vien.length > 1) ev.vien = vien.filter((v) => v !== dau).map((v) => [v.x, v.y, v.z]);
    hang.push(ev); if (sung.no) hang.push({ type: 'no', x, y, z, tam: 0.8, ...(state.sung === 'phao' ? {} : { sung: state.sung }) }); if (sat) hang.push({ type: 'trungDich', x, y, z, sat });
    gui({ t: 'b', g: state.sung, v: trung, n: gan ? 1 : 0, h: state.hiep }); if (chu) trungDon(1, sat);
    if (state.ammo === 0) reload();
  }

  function step(dt) {
    if (!(dt > 0) || state.phase !== 'playing') return; state.time += dt;
    if (state.reloading) { nap += dt; const can = SUNG[state.sung].nap; state.reloadT = Math.min(1, nap / can); if (nap >= can) { dayDan(); hang.push({ type: 'reloadEnd' }); } }
    nghiBan = hoiNang(state, dt, nghiBan);
    for (const b of state.bolts) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if ((b.het -= dt) <= 0) b.dead = true; }
    if (state.bolts.some((b) => b.dead)) state.bolts.splice(0, state.bolts.length, ...state.bolts.filter((b) => !b.dead));
    state.khoa = nham.khoa?.() ?? 1;
    if (state.hiep === 1 && state.buoc === 'cho') { // hai may nho nhau xong moi dem vao hiep 1
      if (!chu && state.khoa >= 1 && (baoKhoa -= dt) <= 0) { gui({ t: 'kh' }); baoKhoa = 1; }
      if (chu && (state.khoa < 1 || !kiaKhoa) && (choKhoa += dt) < HAN_KHOA) { that.c = CHO_DAU; return; }
    }
    state.con = Math.max(0, state.con - dt); if (chu && that.b !== 1 && that.b !== 3 && (that.c -= dt) <= 0) sangBuoc();
  }

  return {
    state, chu, start, reload, doiSung, fire, step, nhan,
    pause() { if (state.phase === 'playing') { state.phase = 'paused'; state.aiming = false; } }, resume() { if (state.phase === 'paused') state.phase = 'playing'; },
    setAiming(v) { state.aiming = state.phase === 'playing' && Boolean(v); }, drainEvents() { const h = hang; hang = []; return h; }, boBan() {},
    coDich: (dir) => state.phase === 'playing' && state.buoc === 'danh' && nham.trung(dir, 0),
    /** Vua noi lai mang: chu gui lai so that */
    guiLai() { if (chu && that) phat(); },
  };
}
