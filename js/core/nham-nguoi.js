/**
 * Doi khung nguoi may anh thay thanh vung trung, bam theo huong xoay cua may.
 * Khung luu theo tang (tan) cua may anh luc chup va goc xoay luc do, nen xoay may giua hai lan soi van dung cho.
 * createNham({ gio }) -> { nhan(ds, q, he, luc), trung(huong, noi), dich(q, tanDoc, w, h), xa(), diem(out), thay, reset() }
 *   ds: [[diem, x, y, rong, cao, ao], ...] theo anh vuong canh CO; ao: bang mau ao quan (nhan-ao.js), khong co thi ai cung nhan; he: be ngang anh vuong tinh theo tan
 * Nhan mat: hoc() bat dau hoc nguoi dang o giua tam, khoa 0..1 la da hoc duoc bao nhieu. Hoc xong thi chi nguoi mac do giong moi duoc tinh.
 */
import { giong, tron } from './nhan-ao.js';

export const CO = 320;
const GIU = 450, GIU_DAI = 2600; // mat dau bao lau (ms) thi thoi tinh trung; may soi cham thi giu lau hon
const MOI = 0.4, CU = 0.25; // diem tin cay: nguoi moi thay / nguoi dang bam
const CAO_NHO = 0.07;     // nho hon muc nay (so voi anh) thi bo: hinh in tren tuong, qua xa
const NGUOI = 1.35;       // chieu cao uoc chung cua tre con, chi de dat hieu ung xa gan
const VAO = 0.8, GIU_AO = 0.68; // do giong ao quan: moi vao khung / dang bam san
const HOC_LAN = 3, HOC_GIAY = 1100, HOC_LECH = 0.74, NHO_AO = 5; // hoc toi thieu may lan soi, may ms; lech qua thi hoc lai tu dau; nho toi da may bang mau
const kep = (v, a, b) => Math.min(b, Math.max(a, v));

/** Xoay vecto v theo quaternion q; nguoc = true thi xoay nguoc lai */
export function xoay(q, v, nguoc = false, ra = {}) {
  const s = nguoc ? -1 : 1, x = q.x * s, y = q.y * s, z = q.z * s, w = q.w;
  const a = 2 * (y * v.z - z * v.y), b = 2 * (z * v.x - x * v.z), c = 2 * (x * v.y - y * v.x);
  ra.x = v.x + w * a + (y * c - z * b); ra.y = v.y + w * b + (z * a - x * c); ra.z = v.z + w * c + (x * b - y * a); return ra;
}

export function createNham({ gio = () => performance.now() } = {}) {
  let hop = null, giu = GIU, truot = 0; const t = {}, d = {}, ra = { thay: false, la: false, x: 0, y: 0, rong: 0, cao: 0, trung: false };
  let ban = [], ngoai = [], day = null, khongMau = 0, doiAo = 0, lucLa = -1e9; // ban: bang mau cua ban choi, ngoai: cua nguoi da biet la dung ngoai, day: dang hoc do
  const nhat = (ds, ao) => { let m = 0; for (const a of ds) m = Math.max(m, giong(a, ao)); return m; };
  function hoc() { ban = []; ngoai = []; day = null; khongMau = doiAo = 0; lucLa = -1e9; }
  /** Nguoi o giua tam lien tuc hon mot giay, ao quan khong doi: do la ban choi */
  function hocAo(chon, luc) {
    if (!chon.ao) { khongMau++; return; }
    if (Math.abs(chon.x) > chon.nx * 1.15 || Math.abs(chon.y) > chon.ny * 1.15) { day = null; return; }
    if (day && (!chon.quen || giong(day.ao, chon.ao) < HOC_LECH)) day = null;
    day ??= { ao: null, n: 0, luc }; day.ao = tron(day.ao, chon.ao, ++day.n); day.moi = luc;
    if (day.n >= HOC_LAN && luc - day.luc >= HOC_GIAY) { ban = [day.ao]; day = null; }
  }
  /** Dang bam chac thi nho them dang khac cua ban choi (quay lung, doi cho sang), va nho nguoi dung canh la nguoi ngoai */
  function hocThem(chon, khac) {
    if (chon.quen && chon.giong < 0.86) { if (++doiAo >= 3) { doiAo = 0; ban.push(chon.ao); if (ban.length > NHO_AO) ban.splice(1, 1); } } else doiAo = 0;
    for (const k of khac) if (k.diem >= MOI && k.giong < chon.giong - 0.04 && Math.abs(k.x - chon.x) > (k.nx + chon.nx) * 0.8 && nhat(ngoai, k.ao) < 0.88) { ngoai.push(k.ao); if (ngoai.length > NHO_AO) ngoai.shift(); }
  }
  // Soi hai lan lien khong thay ai va da qua 0,45 giay la mat dau han
  const thay = () => Boolean(hop) && gio() - hop.luc < (truot >= 2 ? GIU : giu);
  const troi = () => Math.min(0.25, Math.max(0, gio() - hop.luc) / 1000); // du doan cho nguoi dang chay ngang

  /** chuKy: ms giua hai lan soi cua may nay */
  function nhan(ds, q, he, luc, chuKy = 100) {
    giu = kep(chuKy * 2.5 + 150, GIU, GIU_DAI); let chon = null, gan = Infinity; const cu = hop && luc - hop.luc < giu * 1.5 ? hop : null;
    let cx = 0, cy = 0, coCu = false; const khac = [], daHoc = ban.length > 0;
    if (cu) { xoay(q, xoay(cu.q, { x: cu.x, y: cu.y, z: -1 }), true, t); if (t.z < 0) { cx = t.x / -t.z; cy = t.y / -t.z; coCu = true; } }
    for (const [diem, x, y, w, h, ao] of ds) {
      if (h < CAO_NHO * CO || w <= 0) continue;
      const u = { x: ((x + w / 2) / CO - 0.5) * he, y: (0.5 - (y + h / 2) / CO) * he, nx: w / CO * he / 2, ny: h / CO * he / 2 };
      const quen = coCu && Math.abs(u.x - cx) < u.nx + cu.nx && Math.abs(u.y - cy) < u.ny + cu.ny;
      if (diem < (quen ? CU : MOI)) continue; u.quen = quen; u.ao = ao; u.diem = diem;
      if (daHoc && ao) {
        u.giong = nhat(ban, ao); khac.push(u);
        if (u.giong < (quen ? GIU_AO : VAO) || nhat(ngoai, ao) > u.giong + 0.02) { if (Math.abs(u.x) < u.nx && Math.abs(u.y) < u.ny) lucLa = luc; continue; }
      }
      const k = Math.hypot(Math.max(0, Math.abs(u.x) - u.nx), Math.max(0, Math.abs(u.y) - u.ny)) - Math.min(u.nx, 0.2) * 0.01; // gan tam nhat; bang nhau thi lay nguoi to hon
      const hon = daHoc && ao ? 1 - u.giong - (quen ? 0.05 : 0) : k; // da biet ban choi thi lay nguoi giong nhat
      if (hon < gan) { gan = hon; chon = u; }
    }
    if (!daHoc) { if (chon) hocAo(chon, luc); else day = null; }
    if (!chon) { truot++; return; } truot = 0; if (daHoc && chon.ao) hocThem(chon, khac.filter((k) => k !== chon));
    const moi = { x: chon.x, y: chon.y, nx: chon.nx, ny: chon.ny, vx: 0, vy: 0, q: { x: q.x, y: q.y, z: q.z, w: q.w }, luc };
    if (chon.quen) {
      const dt = Math.max(0.03, (luc - cu.luc) / 1000); moi.nx = cu.nx + (chon.nx - cu.nx) * 0.6; moi.ny = cu.ny + (chon.ny - cu.ny) * 0.6;
      moi.vx = kep(cu.vx * 0.5 + (chon.x - cx) / dt * 0.5, -1.2, 1.2); moi.vy = kep(cu.vy * 0.5 + (chon.y - cy) / dt * 0.5, -0.6, 0.6);
    }
    hop = moi;
  }
  /** huong: vecto don vi trong khong gian tran. noi: noi rong them, theo be ngang nguoi */
  function trung(huong, noi = 0) {
    if (!thay()) return false; xoay(hop.q, huong, true, d); if (d.z >= -0.05) return false;
    const s = troi(), le = hop.nx * 2 * (0.06 + noi);
    return Math.abs(d.x / -d.z - hop.x - hop.vx * s) <= hop.nx + le && Math.abs(d.y / -d.z - hop.y - hop.vy * s) <= hop.ny + le;
  }
  const xa = () => (hop ? kep(NGUOI / (hop.ny * 2), 1.4, 9) : 4);
  /** Cho dung cua ban kia, met. false neu chua thay bao gio */
  function diem(out = {}) {
    if (!thay()) return false; const s = troi(); xoay(hop.q, { x: hop.x + hop.vx * s, y: hop.y + hop.vy * s, z: -1 }, false, out);
    const k = xa() / Math.hypot(out.x, out.y, out.z); out.x *= k; out.y *= k; out.z *= k; return out;
  }
  /** Khung tren man hinh, diem anh. tanDoc: tan nua goc nhin doc cua hinh camera */
  function dich(q, tanDoc, w, h) {
    ra.thay = thay(); ra.trung = false; ra.la = gio() - lucLa < giu; if (!ra.thay) return ra;
    const s = troi(); xoay(q, xoay(hop.q, { x: hop.x + hop.vx * s, y: hop.y + hop.vy * s, z: -1 }), true, t);
    if (t.z >= -0.05) { ra.thay = false; return ra; }
    const k = h / 2 / tanDoc; ra.x = w / 2 + t.x / -t.z * k; ra.y = h / 2 - t.y / -t.z * k; ra.rong = hop.nx * 2 * k; ra.cao = hop.ny * 2 * k; return ra;
  }
  /** May khong do duoc mau thi coi nhu da hoc xong, ai cung nhan nhu truoc */
  const khoa = () => (ban.length || khongMau >= HOC_LAN ? 1 : day ? Math.min(0.99, Math.min(day.n / HOC_LAN, (day.moi - day.luc) / HOC_GIAY)) : 0);
  return { nhan, trung, dich, xa, diem, hoc, get khoa() { return khoa(); }, get thay() { return thay(); }, reset() { hop = null; truot = 0; hoc(); } };
}
