/** Noi may anh, bo nhan nguoi, bang so va hieu ung cho che do hai nguoi ban nhau. main.js chi goi vai ham o day. */
import { createNham, xoay } from './core/nham-nguoi.js';
import { createNhanNguoi } from './nhan-nguoi.js';
import { createDauHUD } from './ui-dau.js';

export function createDieuKhienDau({ view, audio, ui, video, rung }) {
  const khungNguoi = createNham(), mat = createNhanNguoi(khungNguoi), hud = createDauHUD(); let dang = false;
  const khien = { thay: false, x: 0, y: 0, rong: 0, cao: 0, xa: 4, hp: 1 };
  // Doi giua goc may luc nay (canh 3D, huong ban) va goc may luc chup hinh dang hien (khung nguoi)
  const a = {}, b = {}, qMay = view.camera.quaternion, sangHinh = (h) => xoay(mat.qHinh, xoay(qMay, h, true, a), false, b);
  const nham = {
    trung: (h, noi) => khungNguoi.trung(sangHinh(h), noi), xa: khungNguoi.xa,
    diem(ra = {}) { return khungNguoi.diem(a) && xoay(qMay, xoay(mat.qHinh, a, true, b), false, ra); },
    hoc: khungNguoi.hoc, khoa: () => khungNguoi.khoa,
    get thay() { return khungNguoi.thay; },
  };
  const phat = (ev, coHinh = true) => { if (coHinh) view.handleEvent(ev); audio.handleEvent(ev, 0); };
  return {
    nham, mat, hud, khungNguoi,
    /** Goi luc hai may vua noi xong: tai san bo nhan nguoi va hinh khien */
    chuanBi() { view.moDoiThu(); mat.tai().catch(() => {}); },
    /** Moi khung hinh, ke ca luc tam dung va het tran */
    khung(state, huong, dt) {
      if (!state.dau || state.phase === 'menu') { if (dang) { dang = false; view.datDich(null); hud.an(); mat.reset(); } return; }
      if (!dang) { dang = true; mat.reset(); view.moDoiThu(); }
      const w = window.innerWidth, h = window.innerHeight, tan = Math.tan(view.gocHinh() * Math.PI / 360);
      mat.ghiGoc(qMay); if (state.phase === 'playing') mat.quet(video, tan, w, h);
      const dich = khungNguoi.dich(mat.qHinh, tan, w, h); dich.trung = dich.thay && state.buoc === 'danh' && nham.trung(huong, 0); hud.khung(state, dich, dt);
      khien.thay = dich.thay && state.buoc !== 'het' && state.doiThu.hp > 0; khien.x = dich.x; khien.y = dich.y; khien.rong = dich.rong; khien.cao = dich.cao; khien.xa = khungNguoi.xa(); khien.hp = state.doiThu.hp / state.doiThu.maxHp; view.datDich(khien);
    },
    /** true: su kien rieng cua che do nay, main.js khong lam gi them */
    suKien(ev) {
      switch (ev.type) {
        case 'hiep': phat({ type: 'waveStart', wave: ev.so }); break;
        case 'danh': rung(40); break;
        case 'dichBan': view.handleEvent({ ...ev, type: 'khienBan' }); return true;
        case 'trungDich': { const t = { type: 'droneHit', id: -1, x: ev.x, y: ev.y, z: ev.z, dmg: ev.sat }; view.handleEvent({ ...t, type: 'khienTrung' }); phat(t, false); ui.handleEvent(t); rung(12); break; }
        case 'haGuc': {
          const co = Number.isFinite(ev.x); if (ev.toi) { if (co) view.handleEvent({ type: 'voKhien', x: ev.x, y: ev.y, z: ev.z }); const t = { type: 'droneDown', droneType: 'tank' }; audio.handleEvent(t, 0); ui.handleEvent(t); rung(60); } else { audio.handleEvent({ type: 'no', x: 0, y: 0, z: -2 }, 0); rung(220); }
          break;
        }
        default: return false;
      }
      hud.suKien(ev); return true;
    },
  };
}
