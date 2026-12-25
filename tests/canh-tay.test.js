// Canh tay cua hai be: tia set giat lan, cau lua no to, nang luong tu day lai. Kiem ca luat mot may, hai may va so tai
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, KHO_SUNG, QUAI, SUNG, TAY_BE } from '../js/core/game.js'; import { createGuestGame, createHostGame } from '../js/core/doi.js'; import { createDau } from '../js/core/dau.js';
const TOI = { x: 0, y: 0, z: -1 }, SAU = { x: 0, y: 0, z: 1 }; let so = 7000;
const con = (type, x, y, z, hp = QUAI[type].hp) => ({ id: ++so, type, x, y, z, vx: 0, vy: 0, vz: 0, radius: QUAI[type].radius, hp, maxHp: hp, charging: 0, flash: 0, dead: false });
const dan = (x, y, z) => ({ id: ++so, x, y, z, vx: 0, vy: 0, vz: 1, radius: 0.18, dead: false });
function moi(sung, ds = [], bolts = []) { const g = createGame({ rng: () => 0.5 }); g.start({ sung }); g.state.drones.splice(0, 99, ...ds); g.state.bolts.push(...bolts); g.drainEvents(); return g; }
/** Tran that, quai cua chinh game nen buoc thoi gian chay duoc */
function song(sung) { const g = createGame({ rng: () => 0.5 }); g.start({ sung }); g.drainEvents(); return g; }
const loc = (ds, ten) => ds.filter((e) => e.type === ten);

test('bon khau cu giu nguyen so thu tu trong tin mang, canh tay nam cuoi', () => { assert.deepEqual([...KHO_SUNG], ['truong', 'hoacai', 'may', 'phao', 'set', 'lua']); assert.deepEqual({ ...TAY_BE }, { xanh: 'set', do: 'lua' }); });
test('vao tran cam dung khau duoc giao, ten la thi giu khau dang co', () => {
  const g = createGame(); g.start({ sung: 'lua' }); assert.equal(g.state.sung, 'lua'); assert.equal(g.state.ammo, SUNG.lua.bang); assert.equal(g.state.magSize, SUNG.lua.bang);
  g.start({ sung: 'constructor' }); assert.equal(g.state.sung, 'lua'); g.start(); assert.equal(g.state.sung, 'lua');
});
test('tia set giat sang dung ba con gan nhat, con thu tu va con xa khong sao', () => {
  const chinh = con('bocanh', 0, 0, -6), gan1 = con('bocanh', 1, 0, -6), gan2 = con('bocanh', -1.6, 0, -6), ba = con('bocanh', 2.2, 0, -6), tu = con('bocanh', -2.6, 0, -6), xa = con('bocanh', 5, 0, -6), ds = [chinh, gan1, gan2, ba, tu, xa], g = moi('set', ds);
  g.fire(TOI); const [shot] = loc(g.drainEvents(), 'shot'); assert.equal(shot.sung, 'set'); assert.deepEqual(shot.lan, [[1, 0, -6], [-1.6, 0, -6], [2.2, 0, -6]]);
  assert.deepEqual(ds.map((e) => e.maxHp - e.hp), [1, 1, 1, 1, 0, 0]); assert.equal(g.state.shots, 1); assert.equal(g.state.hits, 1);
});
test('doi chung: ban truot thi khong giat lan, sung truong khong giat lan', () => {
  const a = con('bocanh', 1.5, 0, -6), g = moi('set', [a, con('bocanh', 2.5, 0, -6)]); g.fire(TOI); const [s] = loc(g.drainEvents(), 'shot'); assert.equal(s.hit, false); assert.equal(s.lan, undefined); assert.equal(a.hp, a.maxHp);
  const b = con('bocanh', 1, 0, -6), h = moi('truong', [con('bocanh', 0, 0, -6), b]); h.fire(TOI); assert.equal(loc(h.drainEvents(), 'shot')[0].lan, undefined); assert.equal(b.hp, b.maxHp);
});
test('tia set giat duoc dan dich o gan, khong bao gio giat sang rong', () => {
  const g = moi('set', [con('bocanh', 0, 0, -6), { ...con('bocanh', 6, 0, -6, 300), radius: 5, type: 'dragon', facing: 0, nghieng: 0, phase: 1, stagger: 0, wings: { L: 1, R: 1 } }], [dan(0.8, 0.5, -6)]); g.fire(TOI);
  assert.equal(g.state.bolts.length, 0); assert.equal(g.state.drones.find((d) => d.type === 'dragon').hp, 300);
});
test('cau lua no trong 2,4 met, dai bac van 2 met', () => {
  for (const [sung, trung] of [['lua', 1], ['phao', 0]]) { const canh = con('bocanh', 2.7, 0, -6), xa = con('bocanh', 3.6, 0, -6), g = moi(sung, [con('bocanh', 0, 0, -6), canh, xa]); g.fire(TOI); const [no] = loc(g.drainEvents(), 'no'); assert.equal(no.tam, sung === 'lua' ? 2.4 : 2); assert.equal(no.sung, sung === 'lua' ? 'lua' : undefined); assert.equal(canh.hp < canh.maxHp ? 1 : 0, trung, sung); assert.equal(xa.hp, xa.maxHp); }
});
test('ngung ban thi nang luong tu day lai, dang ban thi khong; sung thuong khong tu day', () => {
  for (const sung of ['set', 'lua', 'may']) {
    const { bang, hoi, nhip } = SUNG[sung], g = song(sung); for (let i = 0; i < 4; i++) { g.fire(SAU); if (i < 3) g.step(Math.min(0.3, nhip)); } assert.equal(g.state.ammo, bang - 4, sung + ' dang ban lien tuc');
    g.step(0.4); assert.equal(g.state.ammo, bang - 4, sung + ' chua nghi du'); for (let i = 0; i < 60; i++) { g.state.hp = 100; g.step(0.05); assert.ok(g.state.ammo <= bang); } assert.equal(g.state.ammo, hoi ? bang : bang - 4, sung);
    assert.equal(loc(g.drainEvents(), 'reloadStart').length, 0);
  }
});
test('can sach nang luong thi nap mot hoi roi day', () => {
  const g = song('lua'); for (let i = 0; i < SUNG.lua.bang; i++) g.fire(SAU); assert.equal(g.state.ammo, 0); assert.equal(g.state.reloading, true); g.step(SUNG.lua.nap - 0.1); assert.equal(g.state.ammo, 0); g.step(0.2); assert.equal(g.state.ammo, SUNG.lua.bang);
});
test('hai may: khach thay tia giat ngay, chu tru mau dung con do, chu biet khach cam canh tay nao', () => {
  const g = createGame({ rng: () => 0.5 }), sangKhach = [], sangChu = [], chu = createHostGame(g, (m) => sangKhach.push(JSON.parse(JSON.stringify(m)))), khach = createGuestGame((m) => sangChu.push(JSON.parse(JSON.stringify(m)))); let lau = 0;
  const dat = () => [[a, 0], [b, 1.2]].forEach(([d, x]) => Object.assign(d, { x, y: 0, z: -6 })); // giu hai con dung yen o ca hai may
  const dua = () => { dat(); for (const m of sangKhach.splice(0)) { if (m.t === 'k') m.r.forEach((d) => { d[2] = d[0] === a.id ? 0 : d[0] === b.id ? 1.2 : 20; d[3] = 0; d[4] = -6; }); /* quai moi ra thi de that xa */ if (m.t !== 'batDau') khach.nhan(m); } for (const m of sangChu.splice(0)) chu.nhan(m); };
  chu.start({ wave: 1, sung: 'lua' }); khach.start({ wave: 1, sung: 'set' }); g.state.drones.length = 2; const [a, b] = g.state.drones; a.hp = a.maxHp = b.hp = b.maxHp = 50;
  const chay = (s) => { for (let i = 0; i < s * 60; i++) { g.state.hp = 100; g.state.ban.hp = 100; g.state.ban.guc = 0; chu.step(1 / 60); chu.drainEvents(); dua(); khach.step(1 / 60); lau++; } };
  chay(0.8); assert.equal(chu.state.ban.sung, 'set'); assert.equal(khach.state.ban.sung, 'lua'); const truoc = b.hp; khach.drainEvents(); khach.fire(TOI); const [s] = loc(khach.drainEvents(), 'shot'); assert.equal(s.sung, 'set'); assert.equal(s.lan.length, 1); assert.ok(Math.abs(s.lan[0][0] - 1.2) < 0.2);
  dua(); assert.equal(b.hp, truoc - 1); assert.equal(chu.state.ban.hits, 1); chay(1.2); assert.equal(khach.state.ammo, SUNG.set.bang); assert.equal(chu.state.ban.ammo, SUNG.set.bang); assert.ok(lau > 0);
});
test('so tai: canh tay dung duoc, cau lua sat nguoi van mat giap it, tia set truot thi khong mat', () => {
  for (const [sung, trung, gan, mat] of [['lua', false, true, 7], ['lua', true, true, 22], ['set', true, true, 4], ['set', false, true, 0]]) {
    const nham = { trung: (d, noi) => (noi ? gan : trung), xa: () => 3, diem: () => false }, a = createDau({ gui: () => true, chu: true, nham }); a.start({ sung }); assert.equal(a.state.sung, sung); for (let i = 0; i < 90; i++) a.step(1 / 60);
    a.fire(TOI); assert.equal(a.state.doiThu.maxHp - a.state.doiThu.hp, mat, `${sung} ${trung}`); for (let i = 0; i < 120; i++) a.step(1 / 60); assert.equal(a.state.ammo, SUNG[sung].bang);
  }
});
