/**
 * Bang chon sung: sung hien to giua man hinh, vuot ngang de xem khau khac, cham vao sung de lay,
 * vuot doc hoac cham ra ngoai thi bo qua. createKhoSung({ chon(ten), rung(ms) }) -> { chuanBi, mo(ten), dong(ngay), phim(ma), khung(dt), dangMo }
 */
import { KHO_SUNG, SUNG } from './core/game.js';
import { playIntroCue } from './audio.js';

const MAU = { truong: '90, 240, 255', hoacai: '255, 154, 60', may: '104, 255, 142', phao: '200, 146, 255', set: '150, 255, 90', lua: '255, 112, 58' };
const kep = (v, a, b) => Math.min(b, Math.max(a, v));
/** Khau i dang lech bao nhieu o so voi giua man hinh, kho sung xep thanh vong tron */
export const lech = (i, p, n = KHO_SUNG.length) => (((i - p) % n) + n * 1.5) % n - n / 2;
/** Tha tay thi dung o khau nao: vt la toc do vuot, o moi giay */
export const chot = (p, vt) => Math.round(p + kep(vt * 0.16, -0.9, 0.9));
/** Ba thanh so, tinh tu so that trong SUNG, 0..1. Lay can bac hai cho khau yeu van thay vach, thu tu hon kem giu nguyen */
const lonNhat = (f) => Math.max(...KHO_SUNG.map((k) => f(SUNG[k])));
const suc = (s) => s.sat * s.tia, toc = (s) => 1 / s.nhip;
export const thanh = (ten) => [suc(SUNG[ten]) / lonNhat(suc), toc(SUNG[ten]) / lonNhat(toc), SUNG[ten].bang / lonNhat((s) => s.bang)].map(Math.sqrt);

export function createKhoSung({ chon, rung = () => {} }) {
  const goc = document.createElement('section');
  goc.className = 'kho'; goc.hidden = true; goc.setAttribute('aria-label', 'Chọn súng');
  goc.innerHTML = `<div class="kho-nen"></div>
    <div class="kho-khung">
      <div class="kho-san"><i class="kho-anh"></i><i class="kho-be"></i>${KHO_SUNG.map((k) => `<button type="button" class="kho-sung" data-sung="${k}" aria-label="${SUNG[k].ten}"><img alt="" decoding="async" draggable="false"></button>`).join('')}<b class="kho-mui la-trai"></b><b class="kho-mui la-phai"></b></div>
      <div class="kho-chu">
        <strong class="kho-ten"></strong><span class="kho-ta"></span>
        <div class="kho-so">${['SỨC MẠNH', 'TỐC ĐỘ', 'BĂNG ĐẠN'].map((t) => `<div><span>${t}</span><i><b></b></i></div>`).join('')}</div>
        <span class="kho-moi"></span>
      </div>
      <p class="kho-nhac">Vuốt ngang để xem, vuốt xuống để bỏ qua</p>
    </div>`;
  document.getElementById('btn-reload').before(goc);
  const $ = (s) => goc.querySelector(s), khung = $('.kho-khung'), san = $('.kho-san'), tatCa = [...goc.querySelectorAll('.kho-sung')], nhanDan = goc.querySelectorAll('.kho-so span')[2], vach = [...goc.querySelectorAll('.kho-so b')], chu = $('.kho-chu');
  let mo = false, p = 0, dich = 0, vt = 0, giua = -1, cam = '', ds = KHO_SUNG, nut = tatCa, N = ds.length, keo = null, xuong = 0, hen = 0, buocX = 240;

  function hienChu(i) {
    if (i === giua) return; const dau = giua < 0; giua = i; const k = ds[i], s = SUNG[k];
    goc.style.setProperty('--mau', MAU[k]); $('.kho-ten').textContent = s.ten; $('.kho-ta').textContent = s.ta; nhanDan.textContent = s.hoi ? 'NĂNG LƯỢNG' : 'BĂNG ĐẠN';
    $('.kho-moi').textContent = k === cam ? 'ĐANG CẦM' : 'CHẠM ĐỂ LẤY'; goc.classList.toggle('la-dang-cam', k === cam);
    thanh(k).forEach((v, j) => { vach[j].style.transform = `scaleX(${Math.max(0.1, v).toFixed(3)})`; });
    nut.forEach((n, j) => n.classList.toggle('la-giua', j === i));
    if (!dau) { chu.classList.remove('is-doi'); void chu.offsetWidth; chu.classList.add('is-doi'); playIntroCue('luotSung'); rung(8); }
  }
  function xep() {
    for (let i = 0; i < N; i++) {
      const d = lech(i, p), a = Math.abs(d), t = Math.min(1, a);
      nut[i].style.transform = `translate(-50%, -50%) translateX(${(d * buocX).toFixed(1)}px) scale(${(1 - 0.44 * t).toFixed(3)})`;
      nut[i].style.opacity = (a <= 1 ? 1 - 0.5 * a : Math.max(0, 0.5 - (a - 1))).toFixed(3); nut[i].style.zIndex = a < 0.5 ? 3 : 2;
    }
    khung.style.transform = xuong ? `translateY(${xuong.toFixed(1)}px)` : ''; khung.style.opacity = xuong ? kep(1 - Math.abs(xuong) / 260, 0.15, 1).toFixed(2) : '';
  }
  const doCo = () => { buocX = kep(san.clientWidth * 0.57, 150, 330); };

  function het() { goc.hidden = true; goc.classList.remove('is-dong', 'is-lay', 'is-mo'); document.body.classList.remove('dang-chon-sung'); tatCa.forEach((n) => n.classList.remove('la-lay')); }
  function dong(ngay = false) {
    if (!mo && !(ngay && !goc.hidden)) return; const tuMo = mo; mo = false; keo = null; clearTimeout(hen);
    if (ngay) return het();
    if (tuMo) playIntroCue('boSung'); goc.classList.add('is-dong'); hen = setTimeout(het, 170);
  }
  function lay(i) {
    if (!mo) return; const k = ds[i]; if (k === cam) return dong();
    mo = false; keo = null; clearTimeout(hen); nut[i].classList.add('la-lay'); goc.classList.add('is-lay'); hen = setTimeout(het, 260); chon(k);
  }
  /** kho: cac khau duoc hien, theo thu tu (canh tay cua be dang choi roi toi bon khau sung) */
  function moRa(ten, kho = KHO_SUNG) {
    clearTimeout(hen); het(); ds = kho; N = ds.length; nut = ds.map((k) => tatCa.find((n) => n.dataset.sung === k)); tatCa.forEach((n) => { n.hidden = !nut.includes(n); });
    cam = ten; giua = -1; p = dich = Math.max(0, ds.indexOf(ten)); vt = xuong = 0; keo = null; mo = true;
    document.body.classList.add('dang-chon-sung'); goc.hidden = false; doCo(); hienChu(p); xep(); void goc.offsetWidth; goc.classList.add('is-mo'); playIntroCue('moSung');
  }

  goc.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); if (!mo || keo) return;
    keo = { id: e.pointerId, x: e.clientX, y: e.clientY, p, luc: e.timeStamp, px: e.clientX, pl: e.timeStamp, huong: '', trung: e.target }; vt = 0; dich = p;
    try { goc.setPointerCapture(e.pointerId); } catch { /* bai thu tu tao cu cham */ }
  });
  goc.addEventListener('pointermove', (e) => {
    e.stopPropagation(); if (!keo || e.pointerId !== keo.id) return; const dx = e.clientX - keo.x, dy = e.clientY - keo.y;
    if (!keo.huong && Math.hypot(dx, dy) > 10) keo.huong = Math.abs(dx) >= Math.abs(dy) ? 'ngang' : 'doc';
    if (keo.huong === 'ngang') { p = dich = keo.p - dx / buocX; const dt = Math.max(1, e.timeStamp - keo.pl); vt = vt * 0.5 - ((e.clientX - keo.px) / buocX) * (1000 / dt) * 0.5; keo.px = e.clientX; keo.pl = e.timeStamp; }
    else if (keo.huong === 'doc') xuong = dy;
  });
  const tha = (e) => {
    e.stopPropagation(); if (!keo || e.pointerId !== keo.id) return; const k = keo; keo = null;
    if (k.huong === 'doc') { if (Math.abs(xuong) > 56) dong(); return; }
    if (k.huong === 'ngang') { dich = chot(p, e.timeStamp - k.pl > 90 ? 0 : vt); vt = 0; return; }
    if (e.type !== 'pointerup') { dich = Math.round(p); return; }
    const n = k.trung.closest('.kho-sung');
    if (n && +n.style.opacity > 0.3) lay(nut.indexOf(n)); else if (k.trung.closest('.kho-chu')) lay(giua); else if (k.trung.closest('.kho-mui')) dich = Math.round(p) + (k.trung.classList.contains('la-phai') ? 1 : -1); else dong();
  };
  goc.addEventListener('pointerup', tha); goc.addEventListener('pointercancel', tha);
  goc.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail === 0 && e.pointerType !== 'touch') { const n = e.target.closest('.kho-sung'); if (n) lay(nut.indexOf(n)); } });
  window.addEventListener('resize', () => { if (mo) { doCo(); xep(); } });

  return {
    /** Nap san anh luc vao tran, khoi cho khi bam nut */
    chuanBi() { tatCa.forEach((n) => { const a = n.firstElementChild; if (!a.src) { a.src = `./assets/kho-${n.dataset.sung}.webp`; a.decode?.().catch(() => {}); } }); },
    mo: moRa, dong,
    phim(ma) {
      if (!mo) return false;
      if (ma === 'ArrowLeft') dich = Math.round(dich) - 1; else if (ma === 'ArrowRight' || ma === 'KeyQ') dich = Math.round(dich) + 1; else if (ma === 'Enter') lay(giua); else if (ma === 'Escape') dong(); else return false; return true;
    },
    khung(dt) {
      if (!mo) return;
      if (!keo) { const k = 1 - Math.exp(-13 * dt); p += (dich - p) * k; if (Math.abs(dich - p) < 0.002) p = dich; xuong *= 1 - k; if (Math.abs(xuong) < 0.5) xuong = 0; }
      hienChu(((Math.round(p) % N) + N) % N); xep();
    },
    get dangMo() { return mo; },
  };
}
