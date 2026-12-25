/**
 * Tran vien va nam ngang. Android: xin toan man hinh ngay trong cu cham roi khoa ngang, thanh dia chi va thanh gio bien mat.
 * iPhone: khong trinh duyet nao cho trang web lam hai viec nay. Tran vien thi them game ra man hinh chinh (nut #nhac-iphone o man bat dau mo bang chi cach lam),
 * nam ngang thi nguoi choi tu xoay may (main.js nhac khi `doc()` con dung).
 */
import { moHuongDan } from './ui-iphone.js';

export function createManHinh({ cua = window } = {}) {
  const tl = cua.document, may = cua.navigator, goc = tl.documentElement;
  const xin = goc.requestFullscreen ?? goc.webkitRequestFullscreen;
  const la = (q) => cua.matchMedia?.(q)?.matches === true;
  const cham = la('(pointer: coarse)');
  const sanTran = may.standalone === true || la('(display-mode: fullscreen)');
  const dung = Boolean(xin) && !sanTran && cham;
  const dangTran = () => Boolean(tl.fullscreenElement ?? tl.webkitFullscreenElement);
  let can = false, onDinh = false, dangXin = false, lan = 0;

  /** Chi khoa duoc khi dang toan man hinh. Khoa 'landscape' thi xoay ben nao cung duoc; ra khoi toan man hinh la tu het khoa. */
  async function khoaNgang() { try { await cua.screen?.orientation?.lock?.('landscape'); } catch { /* May khong cho khoa: choi theo chieu dang cam. */ } }

  async function thu() {
    if (!can || dangXin || lan >= 3 || dangTran()) return;
    dangXin = true;
    lan++;
    try { await xin.call(goc, { navigationUI: 'hide' }); lan = 0; await khoaNgang(); } catch { /* Trinh duyet trong Zalo, Facebook co the khong cho: cu choi binh thuong. */ }
    dangXin = false;
  }

  /** Goi ngay trong cu cham mo man. iPad con phai hoi quyen cam bien trong chinh cu cham do nen de cu cham sau. */
  function vao() {
    if (!dung) return;
    can = true;
    onDinh = false;
    lan = 0;
    if (dangTran()) khoaNgang();
    else if (/Android/i.test(may.userAgent)) thu();
  }

  /** Da hoi xong quyen camera. Tu day ma mat toan man hinh la nguoi choi tu vuot ra, dung keo ho vao lai. */
  function xong() { onDinh = true; }

  function doi() { if (!dangTran() && onDinh) can = false; }
  tl.addEventListener('fullscreenchange', doi);
  tl.addEventListener('webkitfullscreenchange', doi);
  // Bang hoi quyen camera co the day game ra khoi toan man hinh: cu cham sau xin lai
  tl.addEventListener('pointerup', () => { if (onDinh) thu(); }, true);
  // Khong de Chrome tu bat bang "cai ung dung" de len nut BAN
  cua.addEventListener('beforeinstallprompt', (e) => e.preventDefault());

  const nhac = tl.getElementById('nhac-iphone');
  if (nhac) { nhac.hidden = !(/iPhone|iPod/.test(may.userAgent) && !xin && !sanTran); nhac.onclick = () => moHuongDan(cua); }
  /** Dien thoai con dang dung doc? */
  const doc = () => cham && cua.innerHeight > cua.innerWidth;
  return { vao, xong, doc };
}
