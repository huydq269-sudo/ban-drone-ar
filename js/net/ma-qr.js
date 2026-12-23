/** Ma QR nho gon cho duong link vao phong: kieu byte, muc sua loi L, phien ban 1 den 5 (toi da 106 ky tu). maQR(chu) -> mang hai chieu true/false */
const SUC = [0, 19, 34, 55, 80, 108], SUA = [0, 7, 10, 15, 20, 26];
const MU = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { MU[i] = MU[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const nhan = (a, b) => (a && b ? MU[LOG[a] + LOG[b]] : 0);

function maSua(du, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const m = new Array(g.length + 1).fill(0); g.forEach((c, k) => { m[k] ^= c; m[k + 1] ^= nhan(c, MU[i]); }); g = m; }
  const r = new Array(n).fill(0); for (const b of du) { const f = b ^ r.shift(); r.push(0); for (let k = 0; k < n; k++) r[k] ^= nhan(g[k + 1], f); } return r;
}
const MAT_NA = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];

export function maQR(chu, matNa = null) {
  const by = new TextEncoder().encode(chu); let v = 1; while (v <= 5 && by.length + 2 > SUC[v]) v++; if (v > 5) throw new Error('Link qua dai cho ma QR');
  const bit = []; const them = (gt, n) => { for (let i = n - 1; i >= 0; i--) bit.push(gt >> i & 1); };
  them(4, 4); them(by.length, 8); by.forEach((b) => them(b, 8)); them(0, Math.min(4, SUC[v] * 8 - bit.length)); while (bit.length % 8) bit.push(0);
  const du = []; for (let i = 0; i < bit.length; i += 8) du.push(parseInt(bit.slice(i, i + 8).join(''), 2)); for (let i = 0; du.length < SUC[v]; i++) du.push(i % 2 ? 17 : 236);
  const dong = [...du, ...maSua(du, SUA[v])].flatMap((b) => Array.from({ length: 8 }, (_, i) => b >> (7 - i) & 1));
  const n = 17 + 4 * v, o = Array.from({ length: n }, () => new Array(n).fill(null)), dat = (x, y, gt) => { if (x >= 0 && y >= 0 && x < n && y < n) o[y][x] = Boolean(gt); };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const k = Math.max(Math.abs(x), Math.abs(y)); dat(cx + x, cy + y, k !== 2 && k !== 4); }
  if (v > 1) { const c = n - 7; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) dat(c + x, c + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
  for (let i = 8; i < n - 8; i++) { dat(i, 6, i % 2 === 0); dat(6, i, i % 2 === 0); }
  const dinhDang = (o2, m) => { let d = (1 << 3 | m) << 10, r = d; for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << (i - 10); const f = (d | r) ^ 0x5412, b = (i) => Boolean(f >> i & 1);
    for (let i = 0; i <= 5; i++) o2[i][8] = b(i); o2[7][8] = b(6); o2[8][8] = b(7); o2[8][7] = b(8); for (let i = 9; i < 15; i++) o2[8][14 - i] = b(i);
    for (let i = 0; i < 8; i++) o2[8][n - 1 - i] = b(i); for (let i = 8; i < 15; i++) o2[n - 15 + i][8] = b(i); o2[n - 8][8] = true; };
  dinhDang(o, 0); const giu = o.map((h) => h.map((c) => c !== null)); let k = 0;
  for (let phai = n - 1; phai >= 1; phai -= 2) { if (phai === 6) phai = 5; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = phai - j, len = (phai + 1 & 2) === 0, y = len ? n - 1 - i : i; if (!giu[y][x]) o[y][x] = Boolean(dong[k++]); } }
  const phat = (q) => { let s = 0, den = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (q[y][x]) den++; if (x < n - 1 && y < n - 1 && q[y][x] === q[y][x + 1] && q[y][x] === q[y + 1][x] && q[y][x] === q[y + 1][x + 1]) s += 3; }
    for (const lay of [(a, b) => q[a][b], (a, b) => q[b][a]]) for (let a = 0; a < n; a++) { let dai = 0, truoc = null, chuoi = ''; for (let b = 0; b < n; b++) { const c = lay(a, b); chuoi += c ? 1 : 0; if (c === truoc) { dai++; if (dai === 5) s += 3; else if (dai > 5) s++; } else { truoc = c; dai = 1; } } for (let b = 0; b + 11 <= n; b++) { const c = chuoi.slice(b, b + 11); if (c === '10111010000' || c === '00001011101') s += 40; } }
    return s + Math.floor(Math.abs(den * 20 - n * n * 10) / (n * n)) * 10; };
  let tot = null, diem = Infinity;
  for (let m = 0; m < 8; m++) { if (matNa !== null && m !== matNa) continue; const q = o.map((h, y) => h.map((c, x) => (giu[y][x] ? c : c !== MAT_NA[m](x, y)))); dinhDang(q, m); const p = phat(q); if (p < diem) { diem = p; tot = q; } }
  return tot;
}

/** Ve ma QR vao canvas, co vien trang quanh de may anh bat duoc */
export function veQR(canvas, chu, coO = 8) {
  const q = maQR(chu), n = q.length + 8; canvas.width = canvas.height = n * coO; const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#04121c';
  q.forEach((h, y) => h.forEach((c, x) => { if (c) g.fillRect((x + 4) * coO, (y + 4) * coO, coO, coO); }));
}
