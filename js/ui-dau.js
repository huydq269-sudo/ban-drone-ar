/** Bang so che do hai nguoi ban nhau. createDauHUD() -> { khung(state, dich, dt), suKien(ev), ketQua(tin, viec), dongKetQua(), an() } */
import { CAN_THANG } from './core/dau.js';

export function createDauHUD() {
  const hudGoc = document.getElementById('screen-hud'), uiGoc = document.getElementById('ui');
  const tao = (the, lop, cha, chu) => { const e = document.createElement(the); e.className = lop; if (chu) e.textContent = chu; cha?.append(e); return e; };
  const goc = tao('div', 'dau-lop'); goc.hidden = true; hudGoc?.append(goc);

  const bang = tao('div', 'dau-bang', goc), ben = (lop, ten) => { const b = tao('div', 'dau-ben ' + lop, bang), t = tao('span', '', b, ten), c = tao('div', 'dau-cham', b); for (let i = 0; i < CAN_THANG; i++) tao('i', '', c); return { b, t, cham: [...c.children] }; };
  const minh = ben('la-minh', 'BẠN'), so = tao('strong', 'dau-so', bang, '0 : 0'), ban = ben('la-ban', 'BẠN KIA');

  const khungNguoi = tao('div', 'dau-khung', goc), gocK = ['tl', 'tr', 'bl', 'br'].map((k) => tao('i', 'dau-goc ' + k, khungNguoi));
  const the = tao('div', 'dau-the', khungNguoi), theThanh = tao('div', 'slim-bar', the), theMau = tao('div', 'slim-bar-fill', theThanh);
  const chuLon = tao('div', 'dau-chu', goc), chuTo = tao('strong', '', chuLon), chuNho = tao('span', '', chuLon), nhac = tao('div', 'dau-nhac', goc, 'Chưa thấy bạn kia, chĩa máy vào bạn ấy');
  khungNguoi.style.opacity = '0'; nhac.hidden = true;

  const man = tao('section', 'screen screen-modal dau-ket', uiGoc); man.hidden = true; man.setAttribute('aria-label', 'Kết quả trận đấu');
  const bangKet = tao('div', 'modal-panel', man), ketTua = tao('h2', 'modal-title', bangKet), ketLoi = tao('p', 'modal-text', bangKet), ketSo = tao('div', 'dau-ket-so', bangKet), ketTrung = tao('p', 'modal-text', bangKet), cum = tao('div', 'modal-actions', bangKet);
  const nutLai = tao('button', 'btn-primary', cum, 'CHƠI LẠI'), nutNha = tao('button', 'btn-ghost', cum, 'MÀN HÌNH CHÍNH'); nutLai.type = nutNha.type = 'button'; nutLai.dataset.dau = 'lai'; nutNha.dataset.dau = 'nha';
  let viecKet = null; nutLai.addEventListener('click', () => viecKet?.lai()); nutNha.addEventListener('click', () => viecKet?.nha());

  let bat = false, mo = 0, x = 0, y = 0, rong = 0, cao = 0, coCho = false, lau = 0, hen = 0, nho = {}; // mo: do ro khung nguoi, tat dan khi mat dau
  const ghi = (khoa, v, lam) => { if (nho[khoa] !== v) { nho[khoa] = v; lam(v); } };
  function hienChu(to, nhoChu = '', giay = 0, loai = '') { clearTimeout(hen); chuTo.textContent = to; chuNho.textContent = nhoChu; chuNho.hidden = !nhoChu; chuLon.className = 'dau-chu is-hien ' + loai; if (giay) hen = setTimeout(tatChu, giay * 1000); }
  function tatChu() { clearTimeout(hen); chuLon.className = 'dau-chu'; }
  function moLop() { bat = true; nho = {}; goc.hidden = false; document.body.classList.add('mode-dau'); }

  function khung(state, dich, dt) {
    if (!bat) moLop();
    ghi('so', state.diem.join(' : '), (v) => { so.textContent = v; });
    ghi('cham', state.diem.join(), () => { minh.cham.forEach((c, i) => c.classList.toggle('is-on', i < state.diem[0])); ban.cham.forEach((c, i) => c.classList.toggle('is-on', i < state.diem[1])); });
    // Khung bam theo nguoi: chi doi transform, bon goc nam yen trong khung cua no
    const thay = dich.thay && state.doiThu.hp > 0 && state.buoc !== 'het'; mo = Math.max(0, Math.min(1, mo + (thay ? dt / 0.08 : -dt / 0.3)));
    if (thay) { const k = coCho ? 1 - Math.exp(-dt * 22) : 1; x += (dich.x - x) * k; y += (dich.y - y) * k; rong += (dich.rong - rong) * k; cao += (dich.cao - cao) * k; coCho = true; } else if (mo === 0) coCho = false;
    ghi('mo', mo.toFixed(2), (v) => { khungNguoi.style.opacity = v; });
    if (mo > 0) {
      const r = Math.max(44, rong) / 2, c = Math.max(60, cao) / 2; khungNguoi.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      gocK.forEach((g, i) => { g.style.transform = `translate3d(${(i % 2 ? r - 18 : -r).toFixed(1)}px, ${(i > 1 ? c - 18 : -c).toFixed(1)}px, 0)`; });
      const tren = Math.max(-c - 20, (window.innerHeight < 540 ? 64 : 122) - y); the.style.transform = `translate3d(-50%, ${tren.toFixed(1)}px, 0)`; // nguoi dung sat may thi thanh giap van nam trong man hinh, duoi bang diem
    }
    ghi('trung', Boolean(dich.trung), (v) => khungNguoi.classList.toggle('is-trung', v));
    ghi('mau', Math.round(state.doiThu.hp), (v) => { theMau.style.transform = `scaleX(${Math.max(0, v) / state.doiThu.maxHp})`; });
    if (state.buoc === 'cho' && state.hiep === 1) { // dau tran: nho ao quan ban kia de nguoi khac di ngang khong bi tinh
      const xong = state.khoa >= 1; ghi('khoa', xong ? 'xong' : Math.round(state.khoa * 10) * 10, (v) => { if (v === 'xong') { hienChu('ĐÃ NHỚ BẠN KIA', 'Chờ bạn ấy nhớ bạn'); } else hienChu('NHÌN BẠN KIA', v > 0 ? `Đang nhớ áo quần ${v}%` : 'Giữ tâm vào người bạn ấy'); });
    }
    if (state.buoc === 'cho' && state.hiep > 1) ghi('dem', Math.ceil(state.con), (v) => { if (v > 0) hienChu(`HIỆP ${state.hiep}`, String(v), 0, 'is-dem'); });
    lau = state.buoc === 'danh' && !dich.thay ? lau + dt : 0; ghi('nhac', state.buoc === 'danh' && dich.la && !dich.thay ? 'Người này không chơi, tìm bạn kia' : lau > 2.5 ? 'Chưa thấy bạn kia, chĩa máy vào bạn ấy' : '', (v) => { nhac.hidden = !v; if (v) nhac.textContent = v; });
  }
  function suKien(ev) {
    if (ev.type === 'hiep') { nho.dem = nho.khoa = undefined; if (ev.so > 1) hienChu(`HIỆP ${ev.so}`); }
    else if (ev.type === 'danh') hienChu('BẮN!', '', 0.7, 'is-ban');
    else if (ev.type === 'haGuc') hienChu(ev.toi ? 'HẠ GỤC!' : 'BẠN BỊ HẠ', ev.toi ? 'Bạn được 1 điểm' : 'Bạn kia được 1 điểm', 2.6, ev.toi ? 'is-thang' : 'is-thua');
  }
  function ketQua({ thang, diem, chinhXac }, viec) {
    viecKet = viec; tatChu(); ketTua.textContent = thang ? 'THẮNG RỒI!' : 'BẠN KIA THẮNG'; ketLoi.textContent = thang ? 'Bạn bắn giỏi quá' : 'Suýt nữa thôi, đấu lại nhé'; man.classList.toggle('is-thang', thang);
    ketSo.textContent = diem.join(' : '); ketTrung.textContent = `Bắn trúng ${Math.round(chinhXac * 100)}%`; man.hidden = false; man.classList.add('is-active');
  }
  function dongKetQua() { man.hidden = true; man.classList.remove('is-active'); viecKet = null; }
  function an() { if (bat) { bat = false; goc.hidden = true; document.body.classList.remove('mode-dau'); } tatChu(); mo = lau = 0; coCho = false; nhac.hidden = true; khungNguoi.style.opacity = '0'; dongKetQua(); }
  return { khung, suKien, ketQua, dongKetQua, an };
}
