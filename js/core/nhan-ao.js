/**
 * Nho ban choi bang mau ao quan, de nguoi khac di ngang khong bi tinh la doi thu. Chi giu bang mau trong may, khong giu hinh.
 * doAo(px, canh, hop) -> { tren, duoi, cat }: bang mau phan ao va phan quan. giong(a, b) -> 0..1
 *   px: diem anh RGBA cua anh vuong canh x canh; hop: [x, y, rong, cao] theo ti le 0..1 cua anh
 */
export const CO_AO = 96;
const SAC = 12, XAM = 3, SO = SAC * 2 + XAM;
const TREN = [0.17, 0.43], DUOI = [0.58, 0.94], NGANG = 0.2, BOT_NEN = 0.6; // phan ao, phan quan theo chieu cao khung; nua be ngang lay mau; bot mau cua nen ngay hai ben nguoi
const muot = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Cong mot diem anh vao bang: mau ro thi chia theo sac va sang toi, con lai chia theo do xam. Chia mem cho hai o ke nhau de den doi nhe khong nhay o */
function cong(bang, r, g, b, nang) {
  const to = Math.max(r, g, b), c = to - Math.min(r, g, b), mau = to ? muot(c / to, 0.13, 0.3) * muot(to, 28, 70) : 0;
  if (mau > 0) {
    const s = ((to === r ? (g - b) / c + 6 : to === g ? (b - r) / c + 2 : (r - g) / c + 4) % 6) * SAC / 6, i = Math.floor(s) % SAC, u = s - Math.floor(s), sang = muot(to, 90, 190);
    for (const [o, k] of [[i, 1 - u], [(i + 1) % SAC, u]]) { bang[o * 2] += nang * mau * k * (1 - sang); bang[o * 2 + 1] += nang * mau * k * sang; }
  }
  if (mau < 1) { const v = Math.min(XAM - 1.001, to / 255 * (XAM - 1)), i = Math.floor(v), u = v - i; bang[SAC * 2 + i] += nang * (1 - mau) * (1 - u); bang[SAC * 2 + i + 1] += nang * (1 - mau) * u; }
}
/** Bang mau cua mot o chu nhat (ti le 0..1), tong bang 1. null neu o nam ngoai anh */
function oMau(px, canh, x0, x1, y0, y1) {
  const bang = new Array(SO).fill(0); let tong = 0;
  for (let j = Math.max(0, Math.round(y0 * canh)); j < Math.min(canh, Math.ceil(y1 * canh)); j++) for (let i = Math.max(0, Math.round(x0 * canh)); i < Math.min(canh, Math.ceil(x1 * canh)); i++) {
    const o = (j * canh + i) * 4; cong(bang, px[o], px[o + 1], px[o + 2], 1); tong++;
  }
  return tong ? bang.map((v) => v / tong) : null;
}
function phan(px, canh, x, y, w, h, [a, b]) {
  const giua = x + w / 2, o = (x0, x1) => oMau(px, canh, x0, x1, y + h * a, y + h * b), than = o(giua - w * NGANG, giua + w * NGANG); if (!than) return null;
  const ben = [o(x - w * 0.35, x - w * 0.05), o(x + w * 1.05, x + w * 1.35)].filter(Boolean); let tong = 0;
  for (let i = 0; i < SO; i++) { let nen = 0; for (const k of ben) nen += k[i] / ben.length; than[i] -= BOT_NEN * Math.min(than[i], nen); tong += than[i]; }
  return than.map((v) => Math.round(v / tong * 1e4) / 1e4);
}
export function doAo(px, canh, [x, y, w, h]) {
  return { tren: phan(px, canh, x, y, w, h, TREN), duoi: phan(px, canh, x, y, w, h, DUOI), cat: y + h > 0.97 }; // cat: dung gan qua, chan nam ngoai anh
}
const trung = (a, b) => { let s = 0; for (let i = 0; i < SO; i++) s += Math.sqrt(a[i] * b[i]); return s; };
export function giong(a, b) {
  if (!a?.tren || !b?.tren) return 0; const t = trung(a.tren, b.tren); if (!a.duoi || !b.duoi) return t;
  const k = a.cat || b.cat ? 0.08 : 0.2; return t * (1 - k) + trung(a.duoi, b.duoi) * k;
}
/** Trung binh cong don: goi lan thu n (tu 1) voi mau moi */
export function tron(cu, moi, n) {
  if (!cu) return { ...moi }; const gop = (a, b) => (a && b ? a.map((v, i) => v + (b[i] - v) / n) : a ?? b);
  return { tren: gop(cu.tren, moi.tren), duoi: gop(cu.duoi, moi.duoi), cat: cu.cat || moi.cat };
}
