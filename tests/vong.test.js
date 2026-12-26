import test from 'node:test';
import assert from 'node:assert/strict';
import { catMqtt, goiMqtt, moVong, moiVong } from '../js/net/vong.js';

const nghi = (ms) => new Promise((r) => setTimeout(r, ms));
/** Tram gia: rot = ti le mat tin, tre = ngau nhien nen tin toi lon xon */
function tramGia({ rot = 0, tre = 20, dut = [] } = {}) {
  const nghe = new Map(), may = []; let dem = 0;
  const noi = (dia, kenh, { onSan, onTin, onDong }) => {
    const k = dia + kenh; if (dut.includes(dia)) { setTimeout(onDong, 5); return { nghen: 0, gui: () => false, dong() {} }; }
    nghe.set(k, onTin); setTimeout(onSan, 10); const m = { nghen: 0, onDong, gui(den, b) { dem++; if (Math.random() >= rot) setTimeout(() => nghe.get(dia + den)?.(b.slice()), 2 + Math.random() * tre); return true; }, dong() { nghe.delete(k); } }; may.push(m); return m;
  };
  return { noi, nghe, may, get dem() { return dem; } };
}
function haiMay(tram, { moiKhach, tramDs = ['t1', 't2'], duocMo } = {}) {
  const moi = moiVong(), kq = { chu: [], khach: [], mo: [], dong: [] };
  const tao = (chu, m) => moVong({ chu, moi: m, noi: tram.noi, tram: tramDs, duocMo, onMo: () => kq.mo.push(chu ? 'chu' : 'khach'), onTin: (t) => kq[chu ? 'chu' : 'khach'].push(t), onDong: () => kq.dong.push(chu ? 'chu' : 'khach') });
  const a = tao(true, moi), b = tao(false, moiKhach ?? moi); return { a, b, kq, dong() { a.dong(); b.dong(); } };
}
async function cho(dk, han = 9000) { const t = Date.now(); while (!dk()) { if (Date.now() - t > han) return false; await nghi(20); } return true; }

test('mqtt: goi dai va goi bi cat manh van ghep dung', () => {
  const than = Uint8Array.from({ length: 700 }, (_, i) => i % 251), a = goiMqtt(0x30, than), b = goiMqtt(0xd0, []), het = new Uint8Array(a.length + b.length); het.set(a); het.set(b, a.length);
  for (const cat of [1, 2, 3, 130, 701, het.length - 1]) {
    const ra = []; let du = catMqtt(het.subarray(0, cat), (l, t) => ra.push([l, t.length])); const noi = new Uint8Array(du.length + het.length - cat); noi.set(du); noi.set(het.subarray(cat), du.length);
    du = catMqtt(noi, (l, t) => ra.push([l, t.length])); assert.deepEqual(ra, [[3, 700], [13, 0]]); assert.equal(du.length, 0);
  }
});

test('duong vong: mang rot 25% tin van giao du va dung thu tu, tin nhanh thi khong gui lai', async () => {
  const tram = tramGia({ rot: 0.25, tre: 60 }), m = haiMay(tram); assert.ok(await cho(() => m.kq.mo.length === 2)); assert.equal(m.a.mo && m.b.mo, true);
  for (let i = 0; i < 40; i++) { m.a.gui({ i }); m.b.gui({ i: 100 - i }); m.a.gui({ nhanh: i }, true); await nghi(8); }
  assert.ok(await cho(() => m.kq.khach.filter((t) => 'i' in t).length >= 40 && m.kq.chu.length >= 40)); await nghi(300); m.dong();
  assert.deepEqual(m.kq.khach.filter((t) => 'i' in t).map((t) => t.i), Array.from({ length: 40 }, (_, i) => i)); assert.deepEqual(m.kq.chu.map((t) => t.i), Array.from({ length: 40 }, (_, i) => 100 - i));
  const n = m.kq.khach.filter((t) => 'nhanh' in t).length; assert.ok(n > 15 && n < 40, `tin nhanh ${n}/40`);
});

test('duong vong: mot tram chet thi dung tram con lai, sai chia khoa thi khong vao duoc', async () => {
  const m = haiMay(tramGia({ dut: ['t1'] })); assert.ok(await cho(() => m.kq.mo.length === 2)); m.dong();
  const la = haiMay(tramGia(), { moiKhach: moiVong() }); await nghi(1200); assert.deepEqual(la.kq.mo, []); la.dong();
  const tram = tramGia(), moi = moiVong(), kq = []; const chu = moVong({ chu: true, moi, noi: tram.noi, tram: ['t1'], onMo: () => kq.push('mo'), onTin() {}, onDong() {} }), gia = moVong({ chu: false, moi: { c: moi.c, k: moiVong().k }, noi: tram.noi, tram: ['t1'], onMo: () => kq.push('mo'), onTin() {}, onDong() {} });
  await nghi(1200); assert.deepEqual(kq, [], 'dung kenh nhung sai chia khoa'); chu.dong(); gia.dong();
});

test('duong vong: vua noi thang xong thi thoi; tram dut giua tran thi bao dong', async () => {
  const thoi = haiMay(tramGia(), { duocMo: () => false }); await nghi(900); assert.deepEqual(thoi.kq.mo, []); thoi.dong();
  const tram = tramGia(), m = haiMay(tram, { tramDs: ['t1'] }); assert.ok(await cho(() => m.kq.mo.length === 2)); for (const x of tram.may) x.onDong(); assert.deepEqual(m.kq.dong.sort(), ['chu', 'khach']); assert.equal(m.a.mo || m.b.mo || m.a.gui({ x: 1 }), false);
});

test('duong vong: duong nghen 2 giay thi khong don tin nhanh cu, thong lai la hinh theo kip ngay', async () => {
  // Duong gia: tin toi may khach di mot hang, tac 2 giay roi chay lai voi suc 28 tin moi giay (nhu lan do 26/12/2026)
  const nghe = new Map(); let hang = [], tac = false, ranh = 0;
  const noi = (dia, kenh, { onSan, onTin }) => { nghe.set(kenh, onTin); setTimeout(onSan, 5); return { nghen: 0, gui(den, b) { if (den.endsWith('/b')) hang.push([den, b]); else setTimeout(() => nghe.get(den)?.(b.slice()), 90); return true; }, dong() {} }; };
  const bom = setInterval(() => { if (tac) return; ranh = Math.min(6, ranh + 0.28); while (hang.length && ranh >= 1) { ranh--; const [den, b] = hang.shift(); setTimeout(() => nghe.get(den)?.(b.slice()), 90); } }, 10);
  const moi = moiVong(), toi = []; let mo = 0; const tao = (chu) => moVong({ chu, moi, noi, tram: ['t'], onMo: () => mo++, onTin: (t) => { if (!chu && t.luc) toi.push([performance.now(), performance.now() - t.luc]); }, onDong() {} }), a = tao(true), b = tao(false);
  let daGui = 0, gui = 0;
  try {
    assert.ok(await cho(() => mo === 2)); gui = setInterval(() => { daGui += a.gui({ luc: performance.now() }, true); }, 50); await nghi(1500); assert.ok(daGui > 12 && toi.length >= daGui - 6, `binh thuong thi khong bo tin nao: ${toi.length}/${daGui}`);
    tac = true; await nghi(2000); const het = hang.length; tac = false; const luc = performance.now(); await nghi(2600);
    const kip = toi.find(([t, tre]) => t > luc && tre < 450), lau = kip ? Math.round(kip[0] - luc) : Infinity; assert.ok(het > 8 && het < 27 && lau < 1700, `tin cu dang xep hang: ${het}, theo kip sau ${lau} ms`);
  } finally { clearInterval(gui); clearInterval(bom); a.dong(); b.dong(); }
});
