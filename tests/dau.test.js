// Hai nguoi ban nhau: luat, dong bo qua mang gia, va phep ngam theo khung nguoi
import test from 'node:test'; import assert from 'node:assert/strict';
import { createDau, CAN_THANG, GIAP } from '../js/core/dau.js'; import { createNham, xoay, CO } from '../js/core/nham-nguoi.js'; import { CO_AO, doAo, giong } from '../js/core/nhan-ao.js'; import { SUNG } from '../js/core/game.js';
const TOI = { x: 0, y: 0, z: -1 }, LECH = { x: 0.5, y: 0, z: -0.866 }, dt = 1 / 60;
const nhamGia = (thay = () => true) => ({ trung: (h, noi = 0) => thay() && Math.abs(h.x) < 0.12 + noi * 0.24, xa: () => 3, diem: (o = {}) => (thay() ? Object.assign(o, { x: 0, y: 0, z: -3 }) : false) });
/** ngam*: ham (giay) -> huong ban, hoac null la khong ban */
function dau({ ngamA = () => TOI, ngamB = () => LECH, sungA = 'may', sungB = 'may', tre = 0.03, giay = 120, thayA, thayB, chan = () => false, dungKhi } = {}) {
  let t = 0; const oA = [], oB = [], goi = (o) => (m) => { if (chan(t)) return false; o.push({ luc: t + tre, s: JSON.stringify(m) }); return true; };
  const a = createDau({ gui: goi(oB), chu: true, nham: nhamGia(thayA) }), b = createDau({ gui: goi(oA), chu: false, nham: nhamGia(thayB) }), ev = { a: [], b: [] }; let hA = 0, hB = 0;
  a.start(); const nhan = (o, may) => { while (o.length && o[0].luc <= t) { const m = JSON.parse(o.shift().s); if (m.t === 'batDau') { may.start(); may.doiSung(sungB); } else assert.ok(may.nhan(m), 'tin la ' + m.t); } }; a.doiSung(sungA);
  for (; t < giay; t += dt) {
    nhan(oA, a); nhan(oB, b); a.step(dt); b.step(dt); hA -= dt; hB -= dt; const dA = ngamA(t), dB = ngamB(t);
    if (dA && hA <= 0) { a.fire(dA); hA = SUNG[a.state.sung].nhip; } if (dB && hB <= 0 && b.state.phase === 'playing') { b.fire(dB); hB = SUNG[b.state.sung].nhip; }
    ev.a.push(...a.drainEvents().map((e) => ({ ...e, luc: t }))); ev.b.push(...b.drainEvents().map((e) => ({ ...e, luc: t }))); if (dungKhi?.(a, b, t) || (a.state.phase === 'over' && b.state.phase === 'over')) break;
  }
  return { a, b, ev, t, dem: (ds, ten) => ds.filter((e) => e.type === ten).length };
}
test('ban trung deu thi thang 3 hiep, hai may cung ti so', () => {
  const k = dau(); assert.equal(k.a.state.phase, 'over'); assert.equal(k.b.state.phase, 'over'); assert.equal(k.a.state.won, true); assert.equal(k.b.state.won, false);
  assert.deepEqual([...k.a.state.diem], [CAN_THANG, 0]); assert.deepEqual([...k.b.state.diem], [0, CAN_THANG]); assert.equal(k.dem(k.ev.a, 'hiep'), CAN_THANG); assert.equal(k.dem(k.ev.b, 'hiep'), CAN_THANG);
  assert.equal(k.ev.a.filter((e) => e.type === 'haGuc' && e.toi).length, 3); assert.equal(k.ev.b.filter((e) => e.type === 'haGuc' && !e.toi).length, 3); assert.equal(k.dem(k.ev.a, 'gameOver'), 1); assert.equal(k.dem(k.ev.b, 'gameOver'), 1);
  assert.ok(k.dem(k.ev.b, 'playerHit') > 30); assert.equal(k.dem(k.ev.a, 'playerHit'), 0); assert.equal(k.a.state.hits, k.a.state.shots); assert.equal(k.b.state.hits, 0);
});
test('may vao phong cung thang duoc', () => { const k = dau({ ngamA: () => LECH, ngamB: () => TOI }); assert.equal(k.a.state.won, false); assert.equal(k.b.state.won, true); assert.deepEqual([...k.b.state.diem], [3, 0]); });
test('doi chung: khong ngam trung hoac may anh khong thay nguoi thi khong ai mat giap', () => {
  for (const o of [{ ngamA: () => LECH }, { thayA: () => false, thayB: () => false, ngamB: () => TOI }]) { const k = dau({ ...o, giay: 20 }); assert.equal(k.a.state.phase, 'playing'); assert.equal(k.a.state.hp, GIAP); assert.equal(k.b.state.hp, GIAP); assert.ok(k.a.state.shots > 50); }
});
test('khau nao cung ha trong 8 den 13 giay khi trung lien tuc, khong khau nao lech qua 40%', () => {
  const lau = []; for (const sung of Object.keys(SUNG)) { const k = dau({ sungA: sung, sungB: sung, dungKhi: (a) => a.state.diem[0] === 1 }), dau1 = k.ev.a.find((e) => e.type === 'danh').luc, ha = k.ev.a.find((e) => e.type === 'haGuc').luc - dau1; assert.ok(ha > 8 && ha < 13, `${sung} ${ha.toFixed(2)}`); lau.push(ha); }
  assert.ok(Math.max(...lau) / Math.min(...lau) < 1.4, lau.map((v) => v.toFixed(1)).join(' '));
});
test('luc dem va luc nghi khong ai mat giap, vao hiep moi day giap va dan', () => {
  const k = dau({ ngamB: () => TOI }); for (const ds of [k.ev.a, k.ev.b]) { let buoc = 'cho'; for (const e of ds) { if (e.type === 'hiep') buoc = 'cho'; if (e.type === 'danh') buoc = 'danh'; if (e.type === 'haGuc') buoc = 'nghi'; if (['shot', 'trungDich'].includes(e.type)) assert.equal(buoc, 'danh'); } }
  const g = dau({ dungKhi: (a, b) => a.state.hiep === 2 && b.state.hiep === 2 }); assert.equal(g.a.state.hp + g.b.state.hp, 2 * GIAP); assert.equal(g.a.state.ammo, 50); assert.equal(g.a.state.buoc, 'cho');
});
test('mat mang giua chung, noi lai va gui lai so thi hai may khop', () => {
  let tin = null; const a = createDau({ gui: (m) => { tin = m; return true; }, chu: true, nham: nhamGia() }), b = createDau({ gui: () => true, chu: false, nham: nhamGia() }); a.start(); b.start(); for (let i = 0; i < 200; i++) { a.step(dt); if (i % 6 === 0) a.fire(TOI); }
  assert.notEqual(a.state.doiThu.hp, b.state.hp); a.guiLai(); b.nhan(JSON.parse(JSON.stringify(tin))); assert.equal(a.state.doiThu.hp, b.state.hp); assert.equal(b.state.buoc, a.state.buoc);
});
test('tin la hoac so vien bay ba khong lam hong tran', () => {
  const a = createDau({ gui: () => true, chu: true, nham: nhamGia() }); a.start(); for (let i = 0; i < 90; i++) a.step(dt); a.nhan({ t: 'b', g: 'bom', v: 99, h: 1 }); assert.equal(a.state.hp, GIAP);
  a.nhan({ t: 'b', g: 'hoacai', v: 9999, h: 1 }); assert.equal(a.state.hp, GIAP - 21); a.nhan({ t: 'b', g: 'may', v: -5, h: 1 }); a.nhan({ t: 'b', g: 'may', v: 1, h: 7 }); assert.equal(a.state.hp, GIAP - 21);
});

// ---- Ngam theo khung nguoi ----
const TAN = Math.tan(32.5 * Math.PI / 180), Q0 = { x: 0, y: 0, z: 0, w: 1 }, quay = (g) => ({ x: 0, y: Math.sin(g / 2), z: 0, w: Math.cos(g / 2) }), huong = (gx) => ({ x: Math.sin(gx), y: 0, z: -Math.cos(gx) });
const HE = TAN * 2 * 720 / 1280, giua = [0.8, 130, 80, 60, 160];
test('nguoi giua anh thi tam trung, lech ra ngoai thi truot, qua cu thi het tinh', () => {
  let t = 1000; const n = createNham({ gio: () => t }); assert.equal(n.trung(TOI), false); n.nhan([giua], Q0, HE, t); assert.ok(n.trung(TOI)); assert.equal(n.trung(huong(0.3)), false); t += 300; assert.ok(n.trung(TOI)); t += 300; assert.equal(n.trung(TOI), false); assert.equal(n.diem({}), false);
});
test('xoay may sau khi chup: khung dung yen ngoai phong, khong chay theo man hinh', () => {
  let t = 0; const n = createNham({ gio: () => t }); n.nhan([giua], Q0, HE, t); t = 60; const q = quay(0.4); assert.equal(n.trung(xoay(q, TOI)), false); assert.ok(n.trung(TOI)); const d = n.dich(q, TAN, 390, 844); assert.ok(d.thay && d.x > 195 + 100, `x ${d.x}`); const d0 = n.dich(Q0, TAN, 390, 844); assert.ok(Math.abs(d0.x - 195) < 1 && Math.abs(d0.y - 422) < 2);
});
test('khung tren man hinh khop voi cho nguoi hien trong hinh camera cat vua man', () => {
  const n = createNham({ gio: () => 0 }), W = 390, H = 844, VW = 720, VH = 1280, k = Math.max(W / VW, H / VH), he = VW * k / (H / 2) * TAN; n.nhan([[0.9, 40, 60, 80, 200]], Q0, he, 0); const d = n.dich(Q0, TAN, W, H);
  const px = W / 2 + ((80 / CO) * VW - VW / 2) * k, py = H / 2 + ((160 / CO) * VW - VW / 2) * k; assert.ok(Math.abs(d.x - px) < 0.5 && Math.abs(d.y - py) < 0.5, `${d.x},${d.y} / ${px},${py}`); assert.ok(Math.abs(d.cao - 200 / CO * VW * k) < 0.5);
});
test('diem thap thi bo, nguoi dang bam thi giu; hai nguoi thi lay nguoi gan tam', () => {
  let t = 0; const n = createNham({ gio: () => t }); n.nhan([[0.3, 130, 80, 60, 160]], Q0, HE, t); assert.equal(n.thay, false); n.nhan([giua], Q0, HE, t); t = 440; n.nhan([[0.3, 132, 80, 60, 160]], Q0, HE, t); t = 800; assert.ok(n.thay);
  const m = createNham({ gio: () => 0 }); m.nhan([[0.9, 5, 60, 70, 200], giua], Q0, HE, 0); assert.ok(m.trung(TOI)); m.nhan([[0.9, 150, 150, 8, 14]], Q0, HE, 0); assert.ok(m.dich(Q0, TAN, 390, 844).cao > 100);
});
test('nguoi chay ngang: ngam vao cho dang dung van trung nho du doan', () => {
  let t = 0; const n = createNham({ gio: () => t }), v = 0.5; for (let i = 0; i < 12; i++) { t = i * 100; n.nhan([[0.9, 130 + v * t / 1000 / HE * CO, 80, 60, 160]], Q0, HE, t); }
  t += 150; const that = v * t / 1000, h = { x: that, y: 0, z: -1 }, l = Math.hypot(that, 1); const d = n.dich(Q0, TAN, 390, 844); assert.ok(n.trung({ x: h.x / l, y: 0, z: h.z / l })); assert.ok(Math.abs((d.x - 195) / 422 * TAN - that) < 0.05, 'du doan lech');
});

test('may soi cham (0,9 giay mot luot) van giu duoc khung, nguoi di khoi thi khung van tat', () => {
  let luc = 0; const Q0 = { x: 0, y: 0, z: 0, w: 1 }, nguoi = [[0.9, 120, 60, 80, 200]], truoc = { x: 0, y: 0, z: -1 };
  const chay = (chuKy) => { // hinh chup luc t, ket qua ve luc t + chuKy, dem so lan ngam thay nguoi
    luc = 0; const n = createNham({ gio: () => luc }); let thay = 0, tong = 0;
    for (let vong = 0; vong < 5; vong++) { const chup = luc; luc += chuKy; n.nhan(nguoi, Q0, 1, chup, chuKy); for (let k = 0; k < 9; k++) { tong++; if (n.trung(truoc)) thay++; luc += chuKy / 10; } luc -= chuKy * 0.9; }
    return { n, phan: thay / tong };
  };
  assert.equal(chay(100).phan, 1); const cham = chay(900); assert.equal(cham.phan, 1);
  // Doi chung: khong bao cho bo ngam biet may cham thi khung het han truoc khi kip dung
  luc = 0; const cu = createNham({ gio: () => luc }); luc = 900; cu.nhan(nguoi, Q0, 1, 0, 100); assert.equal(cu.trung(truoc), false);
  // Hai luot lien khong thay ai: tat ngay, khong doi het han dai
  const c = luc; cham.n.nhan(nguoi, Q0, 1, c, 900); luc = c + 900; assert.equal(cham.n.trung(truoc), true);
  cham.n.nhan([], Q0, 1, luc, 900); assert.equal(cham.n.trung(truoc), true); cham.n.nhan([], Q0, 1, luc, 900); assert.equal(cham.n.trung(truoc), false);
});

// ---- Nho dung ban choi, nguoi ngoai khong bi tinh ----
/** Anh gia: nen xam, mot o ao, mot o quan. mau: [r, g, b] */
function anhAo(ao, quan, sang = 1) {
  const C = CO_AO, px = new Uint8ClampedArray(C * C * 4); let hat = 7; const nhieu = () => ((hat = (hat * 16807) % 2147483647) / 2147483647 - 0.5) * 22;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const trong = i > C * 0.38 && i < C * 0.62 && j > C * 0.1 && j < C * 0.95, m = !trong ? [150, 146, 138] : j < C * 0.24 ? [196, 150, 122] : j < C * 0.54 ? ao : quan; for (let k = 0; k < 3; k++) px[(j * C + i) * 4 + k] = m[k] * sang + nhieu(); }
  return doAo(px, C, [0.36, 0.08, 0.28, 0.88]);
}
const BE = anhAo([44, 150, 84], [46, 56, 84]), BO = anhAo([228, 226, 220], [66, 92, 138]), ANH = anhAo([232, 186, 44], [40, 40, 46]);
const o = (ao, x = 130) => [0.9, x, 40, 60, 220, ao];
const hocXong = (n, dat, ao = BE) => { let t = dat.t; for (let i = 0; i < 15 && n.khoa < 1; i++) { dat.t = t = t + 120; n.nhan([o(ao)], Q0, HE, t, 120); } return n.khoa; };
test('bang mau ao quan: cung nguoi toi sang van giong, khac ao thi khac', () => {
  for (const s of [0.75, 1.2]) assert.ok(giong(BE, anhAo([44, 150, 84], [46, 56, 84], s)) > 0.8, `sang ${s}: ${giong(BE, anhAo([44, 150, 84], [46, 56, 84], s))}`);
  for (const [a, b] of [[BE, BO], [BE, ANH], [BO, ANH]]) assert.ok(giong(a, b) < 0.6, `${giong(a, b)}`);
});
test('so tai: hoc xong ban choi thi ban vao nguoi khac khong trung', () => {
  const dat = { t: 0 }, n = createNham({ gio: () => dat.t }); assert.equal(n.khoa, 0); assert.equal(hocXong(n, dat), 1); assert.ok(n.trung(TOI));
  dat.t += 2000; n.nhan([o(BO)], Q0, HE, dat.t, 120); assert.equal(n.trung(TOI), false, 'bo dung giua tam van khong tinh'); const d = n.dich(Q0, TAN, 851, 393); assert.equal(d.thay, false); assert.equal(d.la, true);
  dat.t += 120; n.nhan([o(BE)], Q0, HE, dat.t, 120); assert.ok(n.trung(TOI), 'ban choi quay lai thi trung ngay');
  // Ca hai cung trong hinh, tam dang o tren nguoi bo: van bam ban choi
  dat.t += 120; n.nhan([o(BO), o(BE, 230)], Q0, HE, dat.t, 120); dat.t += 120; n.nhan([o(BO), o(BE, 230)], Q0, HE, dat.t, 120); assert.equal(n.trung(TOI), false); assert.ok(n.dich(Q0, TAN, 851, 393).thay);
  // Doi chung: chua hoc ai thi nguoi nao cung tinh, dung loi Huy bao
  const cu = createNham({ gio: () => dat.t }); cu.nhan([[0.9, 130, 40, 60, 220]], Q0, HE, dat.t, 120); assert.ok(cu.trung(TOI));
});
test('dang hoc ma nguoi khac chen vao thi hoc lai tu dau; may khong do duoc mau thi khong bat cho', () => {
  const dat = { t: 0 }, n = createNham({ gio: () => dat.t }); for (const a of [BO, BO, BO, BO, BE]) { dat.t += 120; n.nhan([o(a)], Q0, HE, dat.t, 120); } assert.ok(n.khoa < 0.4, `${n.khoa}`); assert.equal(hocXong(n, dat), 1);
  dat.t += 2000; n.nhan([o(BO)], Q0, HE, dat.t, 120); assert.equal(n.trung(TOI), false); n.reset(); assert.equal(n.khoa, 0);
  const m = createNham({ gio: () => dat.t }); for (let i = 0; i < 3; i++) m.nhan([[0.9, 130, 40, 60, 220]], Q0, HE, dat.t += 120, 120); assert.equal(m.khoa, 1);
});
test('hiep 1 cho ca hai may nho xong moi danh, mot may mai khong nho duoc thi qua han van danh', () => {
  const chay = (khoaA, khoaB) => { let t = 0; const oA = [], oB = [], nh = (k) => ({ ...nhamGia(), khoa: () => (t >= k ? 1 : 0.5), hoc() {} }), a = createDau({ gui: (m) => oB.push(m), chu: true, nham: nh(khoaA) }), b = createDau({ gui: (m) => oA.push(m), chu: false, nham: nh(khoaB) });
    a.start(); for (; t < 60 && a.state.buoc !== 'danh'; t += dt) { for (const m of oB.splice(0)) if (m.t === 'batDau') b.start(); else b.nhan(m); for (const m of oA.splice(0)) a.nhan(m); a.step(dt); b.step(dt); } return t; };
  assert.ok(Math.abs(chay(0, 0) - 1.2) < 0.2); assert.ok(chay(4, 0) > 4.9 && chay(4, 0) < 5.6); assert.ok(chay(0, 6) > 6.9 && chay(0, 6) < 8.4, `${chay(0, 6)}`); assert.ok(chay(0, 999) > 25 && chay(0, 999) < 28);
});
