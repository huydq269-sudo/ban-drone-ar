/**
 * Dieu khien phong hai nguoi: tao/vao phong, san sang, dem nguoc, tam dung, roi phong, noi lai.
 * main.js dua vao cac viec cua no; o day khong dung den hinh hay cam bien.
 */
import { createGame } from './core/game.js';
import { createHostGame, createGuestGame } from './core/doi.js';
import { createDau } from './core/dau.js';
import { moPhong, maDung } from './net/phong.js';
import { createDoiUI } from './ui-doi.js';

const LOI = {
  khongThay: ['Không thấy phòng', 'Số phòng sai hoặc phòng đã đóng. Xem lại 4 số trên máy bạn kia.'],
  day: ['Phòng đã đủ người', 'Phòng này đang có hai người chơi rồi.'],
  khongNoiDuoc: ['Hai máy chưa nối được', 'Kiểm tra mạng của cả hai máy rồi thử lại. Vẫn không được thì cho hai máy vào chung một wifi.'],
  mangLoi: ['Không có mạng', 'Kiểm tra wifi hoặc 4G rồi thử lại.'],
  khongCamera: ['Chưa mở được camera', 'Chế độ So tài cần camera để nhận ra bạn kia. Cho phép dùng camera rồi thử lại.'],
  khongNhan: ['Chưa tải được bộ nhận người', 'Kiểm tra mạng rồi thử lại. Nếu vẫn vậy thì điện thoại này chưa chạy được chế độ So tài.'],
  banCu: ['Máy kia đang giữ bản cũ', 'Tải lại trang trên máy bạn kia rồi vào phòng lại.'],
};

const CHO_CAMERA = 9000; // khong bam cho phep thi van noi, luc do trong vao duong vong

export function createDoiMay({ docKyLuc, dau, coCamera, moThietBi, xinCamera = async () => false, vaoTran, doiGame, dungLai, choiTiep, veNha, baoTin, manHinh, dotDau = 1 }) {
  const ui = createDoiUI(); let phong = null, chu = false, tran = null, toiSan = false, xongSan = false, banSan = false, lanSan = 0, trongTran = false, hen = 0, henKieu = 0, ketCuoi = null, lanMo = 0, kieu = 'chung'; // kieu: 'chung' cung ban quai, 'dau' ban nhau
  // toiSan: da bam SAN SANG, may con dang mo camera va tai bo nhan nguoi. xongSan: may nay xong that, luc do moi duoc dem nguoc
  const link = (ma) => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.pathname = u.pathname.replace(/index\.html$/, ''); u.searchParams.set('phong', ma); return u.href; };
  const gui = (m, nhanh) => phong?.gui(m, nhanh) ?? false;

  function don() { lanMo++; clearTimeout(hen); clearTimeout(henKieu); dau.hud.dongKetQua(); const p = phong; phong = null; tran = null; toiSan = xongSan = banSan = trongTran = false; ketCuoi = null; if (p) { p.onTrangThai = p.onNhan = null; p.dong(); } ui.hud(null); ui.ketQua(false); }
  function moNen() { manHinh('phong'); document.body.classList.add('mode-menu'); }
  function loi(lyDo, thuLai) { const [tua, chuVan] = LOI[lyDo] ?? LOI.khongNoiDuoc; don(); veNha(); moNen(); ui.hien('loi', { tua, chu: chuVan, thuLai }); }

  /** Chu phong noi truoc kieu choi, may vao phong lam theo */
  function taoTran(k) {
    clearTimeout(henKieu); kieu = k; const g = k === 'dau' ? createDau({ gui, chu, nham: dau.nham }) : chu ? createHostGame(createGame(), gui) : createGuestGame(gui);
    if (k === 'chung') g.state.best = docKyLuc(); else dau.chuanBi(); // tai san trong luc hai ban con dang dung vao cho
    tran = g; toiSan = xongSan = false; ui.hien('sanSang', { chu, dau: k === 'dau', vong: phong?.duong === 'vong' });
  }

  /** Xin camera truoc khi noi: chua duoc phep thi trinh duyet giau dia chi that cua may, hai may lech wifi khong tim ra nhau */
  async function mo(laChu, ma, k = 'chung') {
    don(); chu = laChu; kieu = k; moNen(); ui.hien(laChu ? 'dangTao' : 'dangNoi', { ma }); const lan = lanMo, xin = xinCamera().catch(() => false);
    if (!laChu) { await Promise.race([xin, new Promise((r) => setTimeout(r, CHO_CAMERA))]); if (lan !== lanMo) return; }
    const p = phong = moPhong({ chu: laChu, ma, moiGioi: window.__moiGioi });
    p.onNhan = nhan;
    p.onTrangThai = (ten, lyDo) => {
      if (phong !== p) return;
      if (ten === 'cho') ui.hien('tao', { ma: p.ma, link: link(p.ma), dau: kieu === 'dau' });
      else if (ten === 'noi') {
        if (trongTran) { baoTin('Đã nối lại.'); if (chu) { tran.guiLai?.(); if (tran.state.phase === 'paused') gui({ t: 'dung' }); else if (tran.state.phase === 'over' && ketCuoi) gui({ t: 'sk', ds: [ketCuoi] }); } return; }
        if (laChu) { gui({ t: 'kieu', k: kieu }); taoTran(kieu); }
        else { tran = null; clearTimeout(henKieu); henKieu = setTimeout(() => { if (phong === p && !tran) taoTran('chung'); }, 2500); } // may chu ban cu khong noi kieu
      } else if (ten === 'mat') { if (trongTran) baoTin('Mạng chập chờn, đang nối lại...', 20000); else { clearTimeout(hen); toiSan = xongSan = banSan = false; ui.hien('dangNoi', { ma: p.ma }); } }
      else if (ten === 'het') {
        if (trongTran && chu && !tran.state.dau && tran.state.phase !== 'over') { tran.boBan(); trongTran = false; phong = null; ui.hud(null); baoTin('Bạn kia đã rời phòng. Bạn chơi tiếp một mình.', 5000); if (tran.state.phase === 'paused') manHinh('paused'); return; }
        if (trongTran && tran.state.phase === 'over') { phong = null; return; } // con xem bang diem
        if (lyDo === 'banRoi' || trongTran) { don(); veNha(); moNen(); ui.hien('loi', { tua: 'Bạn kia đã rời phòng', chu: 'Rủ bạn vào lại, hoặc chơi một mình.', thuLai: 'chon' }); }
        else loi(lyDo, laChu ? nutTao() : 'nhap');
      }
    };
  }

  function nhan(m) {
    if (m.t === 'kieu' && !chu) { if (!trongTran && (m.k === 'dau' || m.k === 'chung')) taoTran(m.k); }
    else if (m.t === 'san') { if (kieu === 'dau' && m.k !== 'dau') return loi('banCu', 'chon'); banSan = true; thuVao(); }
    else if (m.t === 'dem' && !chu) demNguoc();
    else if (m.t === 'batDau' && !chu) { clearTimeout(hen); vao(m); }
    else if (m.t === 'xin' && chu) choiLai();
    else if (m.t === 'dung') { if (trongTran && tran.state.phase === 'playing') { dungLai(true); baoTin('Bạn kia vừa tạm dừng.'); } }
    else if (m.t === 'tiep') { if (trongTran && tran.state.phase === 'paused' && !choiTiep(true)) gui({ t: 'dung' }); }
    else tran?.nhan(m);
  }
  function thuVao() { if (!chu || !xongSan || !banSan || !phong) return; xongSan = banSan = false; gui({ t: 'dem' }); demNguoc(); }
  function demNguoc() {
    manHinh('phong'); trongTran = false; ui.hud(null); let so = 3; clearTimeout(hen); doiGame(tran); dungLai(false);
    const nhip = () => { if (!phong) return; if (so > 0) { ui.hien('dem', { so: so--, dau: kieu === 'dau' }); hen = setTimeout(nhip, 900); } else if (chu) vao({ wave: dotDau }); };
    nhip();
  }
  function vao(o) { trongTran = true; ketCuoi = null; ui.an(); ui.ketQua(true); vaoTran({ wave: o.wave }); }
  function choiLai() { if (!phong || !tran) return false; if (chu) { gui({ t: 'dem' }); demNguoc(); } else { gui({ t: 'xin' }); baoTin('Đang rủ bạn kia chơi lại...'); } return true; }

  ui.on('chon', () => { don(); moNen(); ui.hien('chon'); });
  const nutTao = () => (kieu === 'dau' ? 'taoDau' : 'tao');
  ui.on('tao', () => mo(true)); ui.on('taoDau', () => mo(true, undefined, 'dau')); ui.on('nhap', () => { don(); moNen(); ui.hien('nhap'); });
  ui.on('vao', (ma) => { if (maDung(ma)) mo(false, ma); });
  ui.on('huy', () => { don(); moNen(); ui.hien('chon'); }); ui.on('veNha', () => { don(); ui.an(); veNha(); });
  ui.on('sanSang', async () => { // cu cham nay cung la luc xin quyen camera, cam bien, mo tieng
    if (toiSan) return; const p = phong, lan = ++lanSan, conDo = () => phong === p && p && toiSan && lan === lanSan; toiSan = true; ui.an(); await moThietBi(); if (!conDo()) return;
    if (kieu === 'dau') {
      const lui = chu ? 'taoDau' : 'nhap'; if (!coCamera()) return loi('khongCamera', lui);
      if (!dau.mat.san) { moNen(); ui.hien('taiNhan'); try { await dau.mat.tai(ui.tienDo); } catch { if (phong === p) loi('khongNhan', lui); return; } if (!conDo()) return; }
    }
    moNen(); ui.hien('choBan'); xongSan = true; gui({ t: 'san', k: kieu }); thuVao();
  });

  return {
    /** Dang trong tran hai nguoi */
    get dang() { return Boolean(phong && tran); }, get trongTran() { return trongTran; }, get phia() { return chu ? 1 : -1; }, get phong() { return phong; },
    moBangLink(ma) { if (maDung(ma)) mo(false, ma); }, choiLai, roi() { don(); ui.an(); },
    dung() { if (trongTran) gui({ t: 'dung' }); }, tiep() { if (trongTran) gui({ t: 'tiep' }); },
    hud(state) { ui.hud(trongTran && state.phase !== 'menu' && state.phase !== 'over' ? state : null, phong && !phong.noi); },
    ghiKet(ev) { if (chu && trongTran) ketCuoi = { ...ev }; },
  };
}
