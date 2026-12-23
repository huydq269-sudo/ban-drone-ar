/**
 * Dieu khien phong hai nguoi: tao/vao phong, san sang, dem nguoc, tam dung, roi phong, noi lai.
 * main.js dua vao cac viec cua no; o day khong dung den hinh hay cam bien.
 */
import { createGame } from './core/game.js';
import { createHostGame, createGuestGame } from './core/doi.js';
import { moPhong, maDung } from './net/phong.js';
import { createDoiUI } from './ui-doi.js';

const LOI = {
  khongThay: ['Không thấy phòng', 'Số phòng sai hoặc phòng đã đóng. Xem lại 4 số trên máy bạn kia.'],
  day: ['Phòng đã đủ người', 'Phòng này đang có hai người chơi rồi.'],
  khongNoiDuoc: ['Hai máy chưa nối được', 'Cho cả hai máy vào chung một wifi rồi thử lại. Dùng 4G thường hay bị chặn.'],
  mangLoi: ['Không có mạng', 'Kiểm tra wifi hoặc 4G rồi thử lại.'],
};

export function createDoiMay({ docKyLuc, moThietBi, vaoTran, doiGame, dungLai, choiTiep, veNha, baoTin, manHinh, dotDau = 1 }) {
  const ui = createDoiUI(); let phong = null, chu = false, tran = null, toiSan = false, banSan = false, trongTran = false, hen = 0, maCuoi = '', ketCuoi = null;
  const link = (ma) => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.pathname = u.pathname.replace(/index\.html$/, ''); u.searchParams.set('phong', ma); return u.href; };
  const gui = (m, nhanh) => phong?.gui(m, nhanh) ?? false;

  function don() { clearTimeout(hen); const p = phong; phong = null; tran = null; toiSan = banSan = trongTran = false; ketCuoi = null; if (p) { p.onTrangThai = p.onNhan = null; p.dong(); } ui.hud(null); ui.ketQua(false); }
  function moNen() { manHinh('phong'); document.body.classList.add('mode-menu'); }
  function loi(lyDo, thuLai) { const [tua, chuVan] = LOI[lyDo] ?? LOI.khongNoiDuoc; don(); veNha(); moNen(); ui.hien('loi', { tua, chu: chuVan, thuLai }); }

  function mo(laChu, ma) {
    don(); chu = laChu; maCuoi = ma ?? ''; moNen(); ui.hien(laChu ? 'dangTao' : 'dangNoi', { ma });
    const p = phong = moPhong({ chu: laChu, ma, moiGioi: window.__moiGioi });
    p.onNhan = nhan;
    p.onTrangThai = (ten, lyDo) => {
      if (phong !== p) return;
      if (ten === 'cho') ui.hien('tao', { ma: p.ma, link: link(p.ma) });
      else if (ten === 'noi') {
        if (trongTran) { baoTin('Đã nối lại.'); if (chu) { if (tran.state.phase === 'paused') gui({ t: 'dung' }); else if (tran.state.phase === 'over' && ketCuoi) gui({ t: 'sk', ds: [ketCuoi] }); } return; }
        const g = laChu ? createHostGame(createGame(), gui) : createGuestGame(gui); g.state.best = docKyLuc(); tran = g; ui.hien('sanSang', { chu: laChu }); if (toiSan) { toiSan = false; }
      } else if (ten === 'mat') { if (trongTran) baoTin('Mạng chập chờn, đang nối lại...', 20000); else { clearTimeout(hen); toiSan = banSan = false; ui.hien('dangNoi', { ma: p.ma }); } }
      else if (ten === 'het') {
        if (trongTran && chu && tran.state.phase !== 'over') { tran.boBan(); trongTran = false; phong = null; ui.hud(null); baoTin('Bạn kia đã rời phòng. Bạn chơi tiếp một mình.', 5000); if (tran.state.phase === 'paused') manHinh('paused'); return; }
        if (trongTran && tran.state.phase === 'over') { phong = null; return; } // con xem bang diem
        if (lyDo === 'banRoi' || trongTran) { don(); veNha(); moNen(); ui.hien('loi', { tua: 'Bạn kia đã rời phòng', chu: 'Rủ bạn vào lại, hoặc chơi một mình.', thuLai: 'chon' }); }
        else loi(lyDo, laChu ? 'tao' : 'nhap');
      }
    };
  }

  function nhan(m) {
    if (m.t === 'san') { banSan = true; thuVao(); }
    else if (m.t === 'dem' && !chu) demNguoc();
    else if (m.t === 'batDau' && !chu) { clearTimeout(hen); vao(m); }
    else if (m.t === 'xin' && chu) choiLai();
    else if (m.t === 'dung') { if (trongTran && tran.state.phase === 'playing') { dungLai(true); baoTin('Bạn kia vừa tạm dừng.'); } }
    else if (m.t === 'tiep') { if (trongTran && tran.state.phase === 'paused' && !choiTiep(true)) gui({ t: 'dung' }); }
    else tran?.nhan(m);
  }
  function thuVao() { if (!chu || !toiSan || !banSan || !phong) return; gui({ t: 'dem' }); demNguoc(); }
  function demNguoc() {
    manHinh('phong'); trongTran = false; ui.hud(null); let so = 3; clearTimeout(hen); doiGame(tran); dungLai(false);
    const nhip = () => { if (!phong) return; if (so > 0) { ui.hien('dem', { so: so-- }); hen = setTimeout(nhip, 900); } else if (chu) vao({ wave: dotDau }); };
    nhip();
  }
  function vao(o) { trongTran = true; ketCuoi = null; ui.an(); ui.ketQua(true); vaoTran({ wave: o.wave }); }
  function choiLai() { if (!phong || !tran) return false; if (chu) { gui({ t: 'dem' }); demNguoc(); } else { gui({ t: 'xin' }); baoTin('Đang rủ bạn kia chơi lại...'); } return true; }

  ui.on('chon', () => { don(); moNen(); ui.hien('chon'); });
  ui.on('tao', () => mo(true)); ui.on('nhap', () => { don(); moNen(); ui.hien('nhap'); });
  ui.on('vao', (ma) => { if (maDung(ma)) mo(false, ma); });
  ui.on('huy', () => { don(); moNen(); ui.hien('chon'); }); ui.on('veNha', () => { don(); ui.an(); veNha(); });
  ui.on('sanSang', async () => { // cu cham nay cung la luc xin quyen camera, cam bien, mo tieng
    if (toiSan) return; const p = phong; toiSan = true; ui.an(); await moThietBi(); if (phong !== p || !p) return;
    moNen(); ui.hien('choBan'); gui({ t: 'san' }); thuVao();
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
