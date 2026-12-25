// Che do hai may: hai may gia lap noi qua mang gia (co tre, rung, mat khung)
import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, laQuai, laTo, laTrum, SUNG } from '../js/core/game.js';
import { createHostGame, createGuestGame } from '../js/core/doi.js'; import { maQR } from '../js/net/ma-qr.js'; import { createHash } from 'node:crypto';
const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const huong = (d) => { const l = Math.hypot(d.x, d.y, d.z); return { x: d.x / l, y: d.y / l, z: d.z / l }; };
/** Chay tron mot tran giua hai may voi mang gia: tre (giay), rung, ti le mat khung */
function tran({ tre = 0.04, rung = 0.03, mat = 0.05, wave = 1, giay = 400, hat = 7, chuBan = true, khachBan = true, danhDan = true, sai = 0.01, sungChu = 'truong', sungKhach = 'truong' } = {}) {
  const r = rng(hat), r2 = rng(hat + 99); let t = 0; const dc = [], dk = []; let cC = 0, cK = 0, goiTin = 0, byte = 0;
  const duong = (den, la) => (m, nhanh) => { const s = JSON.stringify(m); goiTin++; byte += s.length; if (nhanh && r() < mat) return; let luc = t + tre + r() * rung; if (!nhanh) { if (la) { luc = Math.max(luc, cK); cK = luc; } else { luc = Math.max(luc, cC); cC = luc; } } den.push({ luc, s }); };
  const chu = createHostGame(createGame({ rng: rng(hat + 1) }), duong(dk, true)), khach = createGuestGame(duong(dc, false)); const kq = { evC: [], evK: [], lech: [], lechRong: [], lechTrum: [], danLech: [], loi: [] };
  const nhanCho = (ds, may) => { ds.sort((a, b) => a.luc - b.luc); while (ds.length && ds[0].luc <= t) { const m = JSON.parse(ds.shift().s); if (m.t === 'batDau') khach.start(m); else if (!may.nhan(m)) kq.loi.push('tin la ' + m.t); } };
  chu.start({ wave }); const dt = 1 / 60; let hoiC = 0, hoiK = 0.07; const lichSu = [];
  const ngam = (may) => { const s = may.state, d = danhDan && s.bolts.find((b) => Math.hypot(b.x, b.y, b.z) < 4) || s.drones.find((x) => x.type !== 'dragon' && !laTrum(x.type)) || s.drones[0]; if (!d) return null; const v = d.type === 'dragon' ? { x: d.x + Math.sin(d.facing), y: d.y + 0.15, z: d.z + Math.cos(d.facing) } : { ...d }; const l = Math.hypot(v.x, v.y, v.z); v.x += (r2() - 0.5) * sai * l; v.y += (r2() - 0.5) * sai * l; return huong(v); };
  const nghi = (may) => Math.max(0.3, SUNG[may.state.sung].nhip);
  for (; t < giay && chu.state.phase === 'playing'; t += dt) {
    nhanCho(dc, chu); nhanCho(dk, khach); hoiC -= dt; hoiK -= dt; if (chu.state.sung !== sungChu) chu.doiSung(sungChu); if (khach.state.sung !== sungKhach) khach.doiSung(sungKhach);
    if (chuBan && hoiC <= 0) { const d = ngam(chu); if (d) { chu.fire(d); hoiC = nghi(chu); } } if (khachBan && hoiK <= 0) { const d = ngam(khach); if (d) { khach.fire(d); hoiK = nghi(khach); } }
    chu.step(dt); khach.step(dt); lichSu.push({ t, m: new Map(chu.state.drones.map((d) => [d.id, [d.x, d.y, d.z]])) }); if (lichSu.length > 60) lichSu.shift();
    for (const d of khach.state.drones) { const v = chu.state.drones.find((x) => x.id === d.id); if (v) (d.type === 'dragon' ? kq.lechRong : laTrum(d.type) || laTo(d.type) ? kq.lechTrum : kq.lech).push(Math.hypot(v.x - d.x, v.y - d.y, v.z - d.z)); }
    for (const b of khach.state.bolts) { const v = chu.state.bolts.find((x) => x.id === b.id); if (v) kq.danLech.push(Math.hypot(v.x - 1.5 * v.di - b.x, v.y + 0.2 * v.di - b.y, v.z - b.z)); }
    kq.evC.push(...chu.drainEvents()); kq.evK.push(...khach.drainEvents());
  }
  for (let i = 0; i < 60; i++) { t += dt; nhanCho(dk, khach); kq.evK.push(...khach.drainEvents()); }
  const p = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : 0);
  return { ...kq, chu, khach, giay: t, kbs: byte / t / 1024, lech95: p(kq.lech, 0.95), rong95: p(kq.lechRong, 0.95), trum95: p(kq.lechTrum, 0.95), dan95: p(kq.danLech, 0.95), dem: (ds, ten) => ds.filter((e) => e.type === ten).length };
}
export { tran };
test('hai nguoi di het 5 vong, ha rong, hai may cung ket qua', () => {
  for (const hat of [7, 11, 30]) {
    const k = tran({ hat, giay: 900 }); assert.deepEqual(k.loi, []); assert.equal(k.chu.state.phase, 'over'); assert.equal(k.chu.state.won, true, `hat ${hat} thua o dot ${k.chu.state.wave}`); assert.equal(k.khach.state.won, true); assert.equal(k.khach.state.phase, 'over');
    assert.equal(k.khach.state.score, k.chu.state.score); assert.equal(k.khach.state.kills, k.chu.state.ban.kills); assert.ok(k.khach.state.kills > 20 && k.chu.state.kills > 20);
    assert.equal(k.dem(k.evK, 'gameOver'), 1); assert.equal(k.dem(k.evK, 'waveStart'), 5);
  }
});
test('hai nguoi thi quai ra gap doi, khong vuot suc ve cua may', () => {
  const dem = (hai) => { const g = createGame({ rng: rng(3) }); let ra = 0, dong = 0; g.start({ haiNguoi: hai }); for (let i = 0; i < 60 * 240 && g.state.wave === 1 && !g.state.drones.some((d) => laTrum(d.type)); i++) { g.state.hp = 100; if (g.state.ban) g.state.ban.hp = 100; g.step(1 / 60); ra += g.drainEvents().filter((e) => e.type === 'quaiLen').length; dong = Math.max(dong, g.state.drones.filter((d) => laQuai(d.type)).length); if (i % 30 === 0 && g.state.drones[0]) { g.state.ammo = 20; g.state.reloading = false; g.fire(huong(g.state.drones.at(-1))); } } return { ra, dong }; };
  const mot = dem(false), hai = dem(true); assert.equal(mot.ra, 20); assert.equal(hai.ra, 44); assert.ok(hai.dong >= 8 && hai.dong <= 10, `${hai.dong}`); assert.ok(mot.dong <= 5);
});
test('hinh hai may lech it, trung ben khach deu duoc tinh', () => {
  const k = tran({ hat: 5 }); assert.ok(k.lech95 < 1.5, `drone lech ${k.lech95}`); /* ve lui 0,1 s + mang 0,07 s, quai bo nhao 7 den 10 m/s; quai luon xa gan va doi hinh drone bay nhanh hon truoc: do 15 tran duoc 0,92 den 1,42 m; khach tu tinh trung nen khong lam mat phat ban */ assert.ok(k.rong95 > 0 && k.rong95 < 1.7, `rong lech ${k.rong95}`); /* luc vong qua dau rong bay 6 den 8 m/s, cung do tre nhu tren */ assert.ok(k.trum95 > 0 && k.trum95 < 1.9, `trum lech ${k.trum95}`); /* trum/quai to lao xong vong ve cho */ assert.ok(k.dan95 < 0.6, `dan lech ${k.dan95}`);
  const thay = k.evK.filter((e) => e.type === 'shot' && e.hit).length, tinh = k.chu.state.ban.hits; assert.ok(tinh / thay > 0.93, `${tinh}/${thay}`); assert.ok(k.kbs < 60, `${k.kbs} KB/s`);
});
test('doi chung: mang mat het khung thi phep do phai bao hong', () => { const k = tran({ hat: 5, mat: 1, giay: 30 }); assert.equal(k.khach.state.drones.length, 0); assert.equal(k.chu.state.ban.hits, 0); });
test('mot nguoi guc thi nguoi kia giu tran, 8 giay sau dung day', () => {
  let guc = 0, day = 0; for (const hat of [2, 4, 6, 9, 10, 13, 14, 17, 18, 21, 22, 25, 26, 29]) { const k = tran({ hat, wave: 2, chuBan: hat % 4 === 2, khachBan: hat % 4 !== 2, danhDan: false, sai: 0.3, giay: 150 }); guc += k.dem(k.evC, 'guc') + k.dem(k.evC, 'banGuc'); day += k.dem(k.evC, 'dungDay') + k.dem(k.evC, 'banDungDay'); assert.equal(k.dem(k.evC, 'guc'), k.dem(k.evK, 'banGuc')); assert.equal(k.dem(k.evC, 'banGuc'), k.dem(k.evK, 'guc')); }
  assert.ok(guc > 2 && day > 0, `guc ${guc} day ${day}`);
});
test('ca hai guc thi thua', () => { const k = tran({ hat: 3, wave: 2, chuBan: false, khachBan: false, giay: 200 }); assert.equal(k.chu.state.phase, 'over'); assert.equal(k.khach.state.won, false); });
test('dan chia deu hai nguoi', () => { const k = tran({ hat: 12, wave: 2, danhDan: false, sai: 0.3, giay: 150 }); const a = k.dem(k.evC, 'playerHit'), b = k.dem(k.evC, 'banHit'); assert.ok(a > 3 && b > 3 && Math.abs(a - b) <= Math.max(4, (a + b) * 0.35), `${a} va ${b}`); });
test('ban roi phong: chu choi tiep mot minh', () => {
  const g = createGame({ rng: rng(4) }), h = createHostGame(g, () => {}); h.start({ wave: 5 }); for (let i = 0; i < 600; i++) h.step(1 / 60); h.drainEvents(); h.boBan(); assert.equal(h.state.ban, null);
  for (let i = 0; i < 600 && h.state.phase === 'playing'; i++) { const d = h.state.drones[0]; if (d && i % 20 === 0) h.fire(huong(d)); h.step(1 / 60); } for (const e of h.drainEvents()) assert.equal(e.ai, undefined);
});
test('khach ban qua nhanh thi bi chan', () => { const g = createGame({ rng: rng(4) }), h = createHostGame(g, () => {}); h.start({ wave: 1 }); for (let i = 0; i < 200; i++) h.nhan({ t: 'ban', g: 'truong', v: [[null, null, 0, 0, -30]], a: 5 }); assert.ok(h.state.ban.shots > 0 && h.state.ban.shots <= 4); });

test('hai may moi nguoi mot khau: ket qua giong nhau, sung cua ban hien dung', () => {
  for (const [a, b] of [['hoacai', 'phao'], ['may', 'hoacai'], ['phao', 'may']]) {
    const k = tran({ hat: 21, sungChu: a, sungKhach: b, giay: 900 }), ten = `${a} + ${b}`;
    assert.deepEqual(k.loi, []); assert.equal(k.chu.state.won, true, ten + ' thua o ban ' + k.chu.state.wave); assert.equal(k.khach.state.score, k.chu.state.score, ten);
    assert.equal(k.chu.state.ban.sung, b); assert.equal(k.khach.state.ban.sung, a); assert.ok(k.chu.state.ban.hits > 10, `${ten}: khach trung ${k.chu.state.ban.hits}`);
    const banK = k.evK.filter((e) => e.type === 'shot').length; assert.ok(k.chu.state.ban.shots / banK > 0.95, `${ten}: chu nhan ${k.chu.state.ban.shots}/${banK} phat`);
    if (b === 'phao') { assert.equal(k.evK.filter((e) => e.type === 'no' && !e.ban).length, banK); assert.ok(k.dem(k.evC, 'no') > 5); }
    assert.ok(k.kbs < 60, `${ten} ${k.kbs} KB/s`);
  }
});
test('quai bay hien o ca hai may va deu can duoc hai nguoi', () => {
  const k = tran({ hat: 8, wave: 4, chuBan: false, khachBan: false, giay: 40 }); const thay = new Set(k.evK.filter((e) => e.type === 'quaiLen').map((e) => e.id));
  assert.ok(thay.size >= 8, String(thay.size)); // khong ai ban nen chi ra toi muc nhieu nhat cung luc cho hai nguoi (9)
  assert.ok(k.khach.state.drones.some((d) => laQuai(d.type)));
});
test('tin ban la hoac hong thi bo qua', () => {
  const g = createGame({ rng: rng(4) }), h = createHostGame(g, () => {}); h.start({ wave: 1 }); const v = [[null, null, 0, 0, -30]];
  h.nhan({ t: 'ban', g: 'constructor', v, a: 5 }); h.nhan({ t: 'ban', g: 'truong', a: 5 }); h.nhan({ t: 'ban', g: 'truong', v: [...v, ...v], a: 5 }); h.nhan({ t: 'ban', g: 'truong', v: [[null, null, NaN, 0, 0]], a: 5 }); assert.equal(h.state.ban.shots, 0);
  h.nhan({ t: 'ban', g: 'truong', v, a: 5 }); assert.equal(h.state.ban.shots, 1); assert.ok(SUNG[h.state.ban.sung]);
});

test('ma QR: dung mau da doi chieu voi thu vien qrcode, doi mot ky tu thi khac', () => {
  const bam = (chu) => createHash('sha256').update(maQR(chu, 3).map((h) => Array.from(h, Number).join('')).join('/')).digest('hex').slice(0, 16);
  assert.equal(bam('https://huydq269-sudo.github.io/ban-drone-ar/?phong=1234'), '27c5bbbab305c487'); assert.notEqual(bam('https://huydq269-sudo.github.io/ban-drone-ar/?phong=1235'), '27c5bbbab305c487');
});

test('host and guest start with matching machine guns', () => {
  const host = createHostGame(createGame(), () => {});
  const guest = createGuestGame(() => {});
  for (const player of [host, guest]) {
    player.start({wave: 1});
    for (const n of [player.state, player.state.ban]) {
      assert.equal(n.sung, 'may');
      assert.equal(n.ammo, 50);
    }
  }
});

test('quai to: hai may cung thay mot con, cung mau, cung diem', () => {
  const k = tran({ hat: 19, wave: 4, giay: 90, chuBan: true, khachBan: true });
  assert.deepEqual(k.loi, []);
  const toC = k.evC.filter(e => e.type === 'toDen');
  const toK = k.evK.filter(e => e.type === 'toDen');
  assert.ok(toC.length >= 2, `chu thay ${toC.length}`);
  assert.equal(toK.length, toC.length, `khach thay ${toK.length} != ${toC.length}`);
  assert.equal(toC[0].id, toK[0].id);
  assert.equal(k.khach.state.score, k.chu.state.score);
  // Kiem tra co it nhat 1 con con song hoac da bi ha o ca hai may voi cung mau khi dang choi
  const downC = k.evC.filter(e => e.type === 'droneDown' && laTo(e.droneType));
  const downK = k.evK.filter(e => e.type === 'droneDown' && laTo(e.droneType));
  assert.equal(downK.length, downC.length);
  for (const d of k.khach.state.drones) {
    if (!laTo(d.type)) continue;
    const h = k.chu.state.drones.find(x => x.id === d.id);
    if (h) assert.equal(d.hp, h.hp);
  }
});
