/**
 * Doi khung nguoi may anh thay thanh vung trung, bam theo huong xoay cua may.
 * Khung luu theo tang (tan) cua may anh luc chup va goc xoay luc do, nen xoay may giua hai lan soi van dung cho.
 * createNham({ gio }) -> { nhan(ds, q, he, luc), trung(huong, noi), dich(q, tanDoc, w, h), xa(), diem(out), thay, reset() }
 *   ds: [[diem, x, y, rong, cao], ...] theo anh vuong canh CO; he: be ngang anh vuong tinh theo tan
 */
export const CO = 320;
const GIU = 450, GIU_DAI = 2600; // mat dau bao lau (ms) thi thoi tinh trung; may soi cham thi giu lau hon
const MOI = 0.4, CU = 0.25; // diem tin cay: nguoi moi thay / nguoi dang bam
const CAO_NHO = 0.07;     // nho hon muc nay (so voi anh) thi bo: hinh in tren tuong, qua xa
const NGUOI = 1.35;       // chieu cao uoc chung cua tre con, chi de dat hieu ung xa gan
const kep = (v, a, b) => Math.min(b, Math.max(a, v));

/** Xoay vecto v theo quaternion q; nguoc = true thi xoay nguoc lai */
export function xoay(q, v, nguoc = false, ra = {}) {
  const s = nguoc ? -1 : 1, x = q.x * s, y = q.y * s, z = q.z * s, w = q.w;
  const a = 2 * (y * v.z - z * v.y), b = 2 * (z * v.x - x * v.z), c = 2 * (x * v.y - y * v.x);
  ra.x = v.x + w * a + (y * c - z * b); ra.y = v.y + w * b + (z * a - x * c); ra.z = v.z + w * c + (x * b - y * a); return ra;
}

export function createNham({ gio = () => performance.now() } = {}) {
  let hop = null, giu = GIU, truot = 0; const t = {}, d = {}, ra = { thay: false, x: 0, y: 0, rong: 0, cao: 0, trung: false };
  // Soi hai lan lien khong thay ai va da qua 0,45 giay la mat dau han
  const thay = () => Boolean(hop) && gio() - hop.luc < (truot >= 2 ? GIU : giu);
  const troi = () => Math.min(0.25, Math.max(0, gio() - hop.luc) / 1000); // du doan cho nguoi dang chay ngang

  /** chuKy: ms giua hai lan soi cua may nay */
  function nhan(ds, q, he, luc, chuKy = 100) {
    giu = kep(chuKy * 2.5 + 150, GIU, GIU_DAI); let chon = null, gan = Infinity; const cu = hop && luc - hop.luc < giu * 1.5 ? hop : null;
    let cx = 0, cy = 0, coCu = false;
    if (cu) { xoay(q, xoay(cu.q, { x: cu.x, y: cu.y, z: -1 }), true, t); if (t.z < 0) { cx = t.x / -t.z; cy = t.y / -t.z; coCu = true; } }
    for (const [diem, x, y, w, h] of ds) {
      if (h < CAO_NHO * CO || w <= 0) continue;
      const u = { x: ((x + w / 2) / CO - 0.5) * he, y: (0.5 - (y + h / 2) / CO) * he, nx: w / CO * he / 2, ny: h / CO * he / 2 };
      const quen = coCu && Math.abs(u.x - cx) < u.nx + cu.nx && Math.abs(u.y - cy) < u.ny + cu.ny;
      if (diem < (quen ? CU : MOI)) continue;
      const k = Math.hypot(Math.max(0, Math.abs(u.x) - u.nx), Math.max(0, Math.abs(u.y) - u.ny)) - Math.min(u.nx, 0.2) * 0.01; // gan tam nhat; bang nhau thi lay nguoi to hon
      if (k < gan) { gan = k; chon = u; chon.quen = quen; }
    }
    if (!chon) { truot++; return; } truot = 0;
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
    ra.thay = thay(); ra.trung = false; if (!ra.thay) return ra;
    const s = troi(); xoay(q, xoay(hop.q, { x: hop.x + hop.vx * s, y: hop.y + hop.vy * s, z: -1 }), true, t);
    if (t.z >= -0.05) { ra.thay = false; return ra; }
    const k = h / 2 / tanDoc; ra.x = w / 2 + t.x / -t.z * k; ra.y = h / 2 - t.y / -t.z * k; ra.rong = hop.nx * 2 * k; ra.cao = hop.ny * 2 * k; return ra;
  }
  return { nhan, trung, dich, xa, diem, get thay() { return thay(); }, reset() { hop = null; truot = 0; } };
}
