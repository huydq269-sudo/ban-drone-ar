import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createGame, diemRong, hasTarget, khoCua, laQuai, laTo, laTrum, QUAI, QUAI_TO, SAN, SUNG, TAY_BE, TO_CUA_RONG, TRUM } from '../js/core/game.js';

function seeded() {
  let s = 0x98765432;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function newGame() {
  const game = createGame({ rng: seeded() });
  game.start();
  game.doiSung('truong');
  game.drainEvents();
  return game;
}

function aim(target) {
  const length = Math.hypot(target.x, target.y, target.z);
  return { x: target.x / length, y: target.y / length, z: target.z / length };
}

function runBot(game, targetWave, toiDa = 180) {
  let elapsed = 0;
  let cooldown = 0;
  let maxChargers = 0;
  const history = [];
  while (game.state.phase === 'playing' && game.state.wave < targetWave && elapsed < toiDa) {
    if (cooldown <= 0 && !game.state.reloading && game.state.drones.length) {
      const target = game.state.drones.find(e => laQuai(e.type) && Math.hypot(e.x, e.z) < 5) ?? game.state.drones[0];
      game.fire(aim(target));
      cooldown = 0.15;
    }
    game.step(0.05);
    history.push(...game.drainEvents());
    cooldown -= 0.05;
    elapsed += 0.05;
    maxChargers = Math.max(maxChargers, game.state.drones.filter(drone => drone.charging > 0 && !laQuai(drone.type)).length);
  }
  return { history, elapsed, maxChargers };
}

test('ray hits only the nearest sphere and reports its impact', () => {
  const game = newGame();
  const [far, near, elsewhere] = game.state.drones;
  Object.assign(far, { x: 0, y: 0, z: -10 });
  Object.assign(near, { x: 0, y: 0, z: -5 });
  Object.assign(elsewhere, { x: 5, y: 0, z: -6 });
  const dir = { x: 0, y: 0, z: -1 };
  assert.equal(hasTarget(game.state, dir), true);
  game.fire(dir);
  assert.equal(far.hp, far.maxHp);
  assert.equal(near.hp, 0);
  const events = game.drainEvents();
  assert.equal(events.find(ev => ev.type === 'droneDown').id, near.id);
  const shot = events.find(ev => ev.type === 'shot');
  assert.equal(shot.hit, true);
  assert.ok(shot.z < -4 && shot.z > -5);
});

test('negative control: ray pointing away misses all drones', () => {
  const game = newGame();
  const dir = { x: 0, y: 0, z: 1 };
  assert.equal(hasTarget(game.state, dir), false);
  game.fire(dir);
  assert.equal(game.state.hits, 0);
  assert.equal(game.state.kills, 0);
  assert.deepEqual(game.drainEvents(), [{ type: 'shot', hit: false, x: 0, y: 0, z: 30 }]);
});

test('ammo, automatic reload and manual reload', () => {
  const game = newGame();
  const dir = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 20; i++) game.fire(dir);
  assert.equal(game.state.ammo, 0);
  assert.equal(game.state.reloading, true);
  game.fire(dir);
  assert.equal(game.state.shots, 20);
  assert.equal(game.drainEvents().filter(ev => ev.type === 'reloadStart').length, 1);
  game.step(0.5);
  assert.ok(game.state.reloadT > 0 && game.state.reloadT < 1);
  game.step(1);
  assert.equal(game.state.ammo, 20);
  assert.equal(game.state.reloading, false);
  assert.ok(game.drainEvents().some(ev => ev.type === 'reloadEnd'));
  game.fire(dir);
  game.reload();
  assert.equal(game.state.reloading, true);
  game.step(2);
  assert.equal(game.state.ammo, 20);
});

test('at most two drones charge at once, even with simultaneous cooldowns', () => {
  const game = createGame({ rng: () => 0.5, coQuai: false });
  game.start({ wave: 2 });
  let maxCharging = 0;
  let chargeEvents = 0;
  for (let i = 0; i < 1200 && game.state.phase === 'playing'; i++) {
    game.step(0.05);
    const charging = game.state.drones.filter(drone => drone.charging > 0 && !laQuai(drone.type)).length;
    maxCharging = Math.max(maxCharging, charging);
    assert.ok(charging <= 2);
    chargeEvents += game.drainEvents().filter(ev => ev.type === 'droneCharge').length;
  }
  assert.equal(maxCharging, 2);
  assert.ok(chargeEvents > 2);
});

test('a simple aiming bot clears waves 1 to 4 with their bosses and meets the dragon', () => {
  const game = newGame();
  const { history, maxChargers } = runBot(game, 5, 420);
  assert.equal(game.state.wave, 5);
  assert.equal(game.state.phase, 'playing');
  assert.deepEqual(history.filter(ev => ev.type === 'waveClear').map(ev => ev.wave), [1, 2, 3, 4]);
  assert.equal(history.filter(ev => ev.type === 'quaiLen').length, 20 + 0 + 24 + 26 + 2 * 3); // moi trum co canh goi them hai con khi noi gian
  assert.equal(game.state.kills, 76 + 3 + (5 + 6 + 6 + 5) + 3 + 3 + 4); // quai, drone vong 1, bon doi hinh vong 2, drone drox me goi, 3 quai to, 4 trum
  assert.deepEqual(history.filter(ev => ev.type === 'toDen').map(ev => ev.droneType), ['bocap', 'camap', 'camap']);
  assert.deepEqual(history.filter(ev => ev.type === 'trumDen').map(ev => ev.droneType), ['daibang', 'droxme', 'bocapchua', 'sutu']);
  assert.ok(game.state.drones.some(e => e.type === 'dragon'));
  assert.ok(maxChargers <= 2);
});

/** Cao hon tam mat bao nhieu do */
const gocCao = (d) => Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI;
const gocNgang = (d) => Math.abs(Math.atan2(d.x, -d.z)) * 180 / Math.PI;

test('nothing flies high enough to strain the neck, and slow players never lose a target behind them', () => {
  for (const wave of [1, 2, 3, 4]) for (let hat = 0; hat < 4; hat++) {
    const nguon = seeded();
    for (let i = 0; i < hat * 3; i++) nguon();
    const game = createGame({ rng: nguon });
    game.start({ wave });
    for (let i = 0; i < 1400; i++) { // 70 giay khong ban phat nao
      game.state.hp = 100;
      game.step(0.05);
      for (const d of game.state.drones) {
        if (!d.charging && Math.hypot(d.x, d.z) > 3.5) assert.ok(gocCao(d) < 14, `ban ${wave} ${d.type} cao ${gocCao(d)} do`);
        if (wave === 1 || !laQuai(d.type)) assert.ok(gocNgang(d) < 75, `ban ${wave} ${d.type} lech ${gocNgang(d)} do`);
      }
    }
    // Con lai mot con: tu dat ve truoc mat
    if (wave > 1) continue;
    for (let i = 0; i < 4000 && game.state.kills < 22; i++) { // 3 drone va 20 quai, chua lai con cuoi
      game.state.hp = 100;
      game.state.ammo = game.state.magSize;
      if (game.state.drones[0]) game.fire(aim(game.state.drones[0]));
      game.step(0.05);
    }
    for (let i = 0; i < 100 && !game.state.drones.length; i++) game.step(0.05); // con cuoi con dang cho tha
    const [cuoi] = game.state.drones;
    let xa = 0;
    for (let i = 0; i < 300; i++) { game.state.hp = 100; game.step(0.05); if (i > 100) xa = Math.max(xa, gocNgang(cuoi)); }
    assert.ok(game.state.drones.length === 1 && xa < 50, `con cuoi ${cuoi.type} lech ${xa} do`);
  }
});

function gapTrum(wave, hat = 0) {
  const nguon = seeded();
  for (let i = 0; i < hat; i++) nguon();
  const game = createGame({ rng: nguon });
  game.start({ wave });
  game.doiSung('truong');
  for (let i = 0; i < 4000 && !game.state.drones.some(e => laTrum(e.type)); i++) {
    game.state.hp = 100;
    game.state.ammo = game.state.magSize;
    if (game.state.drones[0]) game.fire(aim(game.state.drones[0]));
    game.step(0.05);
  }
  game.state.hp = 100;
  return { game, trum: game.state.drones.find(e => laTrum(e.type)), truoc: game.drainEvents() };
}

test('bosses arrive only after the wave is clean, fly smoothly near and far, and use all their attacks', () => {
  for (const [wave, loai] of [[1, 'daibang'], [2, 'droxme'], [3, 'bocapchua'], [4, 'sutu']]) {
    const { game, trum, truoc } = gapTrum(wave);
    assert.equal(trum?.type, loai);
    assert.equal(game.state.drones.length, 1);
    assert.ok(!truoc.some(ev => ev.type === 'waveClear'));
    const don = [], mat = [];
    let last = null, sau = 0, gan = 99, trai = 0, phai = 0, luonGan = 99, luonXa = 0;
    for (let i = 0; i < 1200; i++) {
      game.state.hp = 100;
      game.step(0.05);
      const xa = Math.hypot(trum.x, trum.z);
      assert.ok(trum.y > -1.1 && trum.y < 2.7, loai + ' cao ' + trum.y);
      if (i > 60) assert.ok(gocCao(trum) < 12, loai + ' bay cao ' + gocCao(trum) + ' do');
      assert.ok(xa > 1.9 && xa < 17.1, loai + ' xa ' + xa);
      if (last) assert.ok(Math.hypot(trum.x - last[0], trum.y - last[1], trum.z - last[2]) < 0.75, loai + ' nhay coc');
      last = [trum.x, trum.y, trum.z];
      if (i > 80 && !trum.charging) { luonGan = Math.min(luonGan, xa); luonXa = Math.max(luonXa, xa); }
      if (i > 200 && game.state.drones.length > 1) game.state.drones.length = 1;
      if (trum.z > 0.5) sau++;
      if (trum.charging && trum.don > 0) assert.ok(trum.z < -3, loai + ' ban tu sau lung');
      if (trum.x < -2) trai++; else if (trum.x > 2) phai++;
      gan = Math.min(gan, xa);
      for (const ev of game.drainEvents()) {
        if (ev.type === 'trumGong') don.push(ev.don);
        if (ev.type === 'tiaNap') don.push(2);
        if (ev.type === 'playerHit') mat.push(ev.damage);
      }
    }
    assert.ok(don.length >= 6, loai + ' don ' + don);
    assert.deepEqual([...new Set(don)].sort(), [...TRUM[loai].don].sort(), loai + ' don ' + don);
    for (let i = 1; i < don.length; i++) assert.notEqual(don[i], don[i - 1]);
    for (const [so, ten] of [[0, 'lao'], [1, 'phun'], [2, 'tia']]) if (TRUM[loai].don.includes(so)) assert.ok(mat.includes(TRUM[loai][ten]), `${loai} ${ten} mat mau ${mat}`);
    if (TRUM[loai].don.includes(0)) assert.ok(gan < 3, loai + ' lao toi ' + gan);
    assert.ok(luonGan < 7.6 && luonXa > 10, `${loai} luon tu ${luonGan} den ${luonXa}`);
    assert.ok(trai > 40 && phai > 40, loai + ' luon hai ben ' + trai + ' ' + phai);
    assert.equal(sau, 0, loai + ' vong sau lung ' + sau);
  }
});

test('bosses: core hurts most, breaking the charge stuns, half health enrages, death clears the wave', () => {
  for (const wave of [1, 2, 3, 4]) {
    const { game, trum } = gapTrum(wave), loai = trum.type;
    const loi = () => aim(diemRong(trum, 0, 0, 0.15, {}));
    const banToi = (huong) => { game.state.ammo = game.state.magSize; game.step(0.05); game.fire(huong()); return game.drainEvents(); };
    for (let i = 0; i < 60; i++) game.step(0.05);
    game.drainEvents();
    const trung = banToi(loi).find(ev => ev.type === 'droneHit');
    assert.equal(trung.part, 'core');
    assert.equal(trung.crit, true);
    assert.ok(hasTarget(game.state, loi()));
    const lech = aim({ x: trum.x, y: trum.y + 4, z: trum.z });
    assert.equal(hasTarget(game.state, lech), false); // doi chung: ban ra ngoai thi khong trung
    let gong = 0, choang = null;
    for (let i = 0; i < 400 && !choang; i++) {
      game.state.hp = 100;
      trum.hp = trum.maxHp;
      if (!trum.charging) { game.step(0.05); game.drainEvents(); continue; }
      gong++;
      choang = banToi(loi).find(ev => ev.type === 'trumChoang');
    }
    assert.ok(choang, loai + ' khong choang, gong ' + gong);
    assert.equal(trum.charging, 0);
    assert.ok(trum.stagger > 0.9);
    trum.hp = trum.maxHp / 2 + 1;
    const gian = [];
    for (let i = 0; i < 40 && trum.phase === 1; i++) gian.push(...banToi(loi));
    assert.equal(gian.filter(ev => ev.type === 'trumGian').length, 1);
    assert.equal(trum.phase, 2);
    const cuoi = [];
    for (let i = 0; i < 4000 && !cuoi.some(ev => ev.type === 'waveClear'); i++) {
      game.state.hp = 100;
      cuoi.push(...banToi(game.state.drones.includes(trum) ? loi : () => game.state.drones[0] ? aim(game.state.drones[0]) : { x: 0, y: 1, z: 0 }));
    }
    const ha = cuoi.find(ev => ev.type === 'droneDown' && ev.droneType === loai);
    assert.equal(ha.points >= TRUM[loai].points, true);
    assert.equal(cuoi.filter(ev => ev.type === 'waveClear').length, 1);
    assert.equal(cuoi.filter(ev => ev.type === 'trumDen').length, 0); // khong ra lan hai
  }
});

test('laser: always fires after the warning, sweeps both players once, and is cut by enough core damage', () => {
  for (const cat of [false, true]) {
    const { game, trum } = gapTrum(2);
    const loi = () => aim(diemRong(trum, 0, 0, 0.15, {}));
    const evs = [];
    let nap = 0;
    for (let i = 0; i < 1200 && !evs.some(e => e.type === 'tiaTat' || (e.type === 'tiaBan' && !trum.charging)); i++) {
      game.state.hp = 100;
      game.state.drones.length = 1;
      game.state.bolts.length = 0;
      game.step(0.05);
      evs.push(...game.drainEvents());
      if (trum.don === 2 && trum.charging) {
        nap++;
        if (cat && nap < 9) { trum.hp = trum.maxHp; game.state.ammo = game.state.magSize; game.fire(loi()); evs.push(...game.drainEvents()); }
      }
      if (evs.some(e => e.type === 'tiaBan') && !trum.charging) break;
    }
    assert.equal(evs.filter(e => e.type === 'tiaNap').length, 1);
    assert.equal(evs.filter(e => e.type === 'tiaBan').length, 1); // nap du mau tu som van thay tia ban ra
    assert.equal(evs.filter(e => e.type === 'tiaTat').length, cat ? 1 : 0);
    assert.equal(trum.stagger > 0, cat);
    assert.equal(evs.filter(e => e.type === 'playerHit' && e.damage === TRUM.droxme.tia).length, cat ? 0 : 1);
  }
  const hai = createGame({ rng: seeded() });
  hai.start({ wave: 2, haiNguoi: true });
  let trung = 0;
  for (let i = 0; i < 6000 && !trung; i++) {
    hai.state.hp = hai.state.ban.hp = 100;
    const d = hai.state.drones[0];
    if (d && !laTrum(d.type)) { hai.state.ammo = 20; hai.fire(aim(d)); }
    hai.step(0.05);
    trung = hai.drainEvents().filter(e => e.type === 'playerHit' && e.damage === TRUM.droxme.tia).length;
  }
  assert.equal(trung, 2);
});

test('drone wave: four formations, no monsters, each formation stays together while flying near and far', () => {
  const game = createGame({ rng: seeded() });
  game.start({ wave: 2 });
  const doi = [], xa = [];
  let rong = 0;
  for (let i = 0; i < 4000 && !game.state.drones.some(d => laTrum(d.type)); i++) {
    game.state.hp = 100;
    const d = game.state.drones[0];
    if (d && i % 40 === 0) { game.state.ammo = 20; game.fire(aim(d)); }
    game.step(0.05);
    for (const ev of game.drainEvents()) { if (ev.type === 'portalMo') doi.push(ev.doiHinh); assert.notEqual(ev.type, 'quaiLen'); }
    if (game.state.drones.length > 3) {
      const goc = game.state.drones.map(e => Math.atan2(e.x, -e.z));
      rong = Math.max(rong, Math.max(...goc) - Math.min(...goc));
      xa.push(Math.hypot(game.state.drones[0].x, game.state.drones[0].z));
    }
  }
  assert.deepEqual(doi, ['V', 'ran', 'vong', 'V']);
  assert.ok(Math.min(...xa) < 6 && Math.max(...xa) > 10, `${Math.min(...xa)} den ${Math.max(...xa)}`);
  assert.ok(rong < 1.7, `doi hinh rong ${rong}`);
  assert.ok(game.state.drones.some(d => d.type === 'droxme'));
});

test('winged monsters hover around the player, never touch the floor, and dive in to bite one at a time', () => {
  for (const [wave, loai] of [[3, ['bocanh', 'ong']], [4, ['doi', 'rongcon']]]) {
  const game = createGame({ rng: seeded() });
  game.start({ wave });
  let bites = 0, most = 0, nearest = 99, hovering = 0, sideways = 0, behind = 0, ganNhat = 99, xaNhat = 0;
  const seen = new Set(), before = new Map();
  for (let i = 0; i < 1200 && game.state.phase === 'playing'; i++) {
    game.state.hp = 100;
    if (i % 400 === 399) game.state.drones.splice(0); // don lop cu cho lop moi ra
    game.step(0.05);
    const flying = game.state.drones.filter(e => laQuai(e.type));
    most = Math.max(most, flying.length);
    assert.ok(flying.filter(e => e.charging > 0).length <= 1);
    for (const e of flying) {
      seen.add(e.type);
      const away = Math.hypot(e.x, e.z), last = before.get(e.id);
      assert.ok(e.y - e.radius > SAN + 0.1 && e.y < 3.5, e.type + ' cao ' + e.y);
      assert.ok(away > 1.1 && away < 12.9, e.type + ' xa ' + away);
      if (last) assert.ok(Math.hypot(e.x - last[0], e.y - last[1], e.z - last[2]) < 1.15, e.type + ' nhay coc'); // bay lien mach, khong nhay hinh; ong lach ngang nhanh nhat 20 m/s
      before.set(e.id, [e.x, e.y, e.z]);
      nearest = Math.min(nearest, away);
      if (e.z > 1.5) behind++; // vot qua vai roi vong sau lung
      if (away > 3.8 && away < 9.6 && !e.charging) { ganNhat = Math.min(ganNhat, away); xaNhat = Math.max(xaNhat, away); hovering++; sideways += Math.hypot(e.vx, e.vy); }
    }
    bites += game.drainEvents().filter(ev => ev.type === 'quaiCan').length;
  }
  assert.equal(most, 5);
  assert.deepEqual([...seen].sort(), loai);
  assert.ok(xaNhat - ganNhat > 3, `${loai} chi luon tu ${ganNhat} den ${xaNhat}`);
  assert.ok(nearest < 1.6 && bites > 5, nearest + ' va ' + bites);
  assert.ok(behind > 40, 'sau lung ' + behind);
  assert.ok(hovering > 1000 && sideways / hovering > 0.3, hovering + ' luon ' + sideways / hovering);
  }
});

test('a wave is not cleared while monsters are still to come, and none appear when switched off', () => {
  const game = newGame();
  game.state.drones.length = 0;
  game.fire({ x: 0, y: 1, z: 0 });
  game.step(0.05);
  assert.equal(game.state.waveBreak, 0);
  const off = createGame({ rng: seeded(), coQuai: false });
  off.start();
  off.step(5);
  assert.ok(!off.state.drones.some(e => laQuai(e.type)));
});

function placed(type, x, y, z, hp = QUAI[type].hp) {
  return { id: 5000 + Math.round(x * 100), type, x, y, z, vx: 0, vy: 0, vz: 0, radius: QUAI[type].radius, hp, maxHp: hp, charging: 0, flash: 0, dead: false };
}

test('gun store: swapping is instant, fills the magazine, and is refused when it should be', () => {
  const game = newGame();
  const away = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 20; i++) game.fire(away);
  assert.equal(game.state.reloading, true);
  for (const [name, gun] of Object.entries(SUNG)) {
    if (name === 'truong') continue;
    assert.equal(game.doiSung(name), true);
    assert.equal(game.state.reloading, false);
    assert.equal(game.state.ammo, gun.bang);
    assert.equal(game.state.magSize, gun.bang);
    game.fire(away);
    assert.equal(game.state.ammo, gun.bang - 1);
    game.reload();
    game.step(gun.nap - 0.06);
    assert.equal(game.state.reloading, true, name);
    game.step(0.1);
    assert.equal(game.state.ammo, gun.bang);
  }
  game.doiSung('phao');
  assert.equal(game.doiSung('phao'), false);
  assert.equal(game.doiSung('khong-co'), false);
  assert.equal(game.doiSung('constructor'), false);
  game.pause();
  assert.equal(game.doiSung('may'), false);
  assert.equal(game.state.sung, 'phao');
  game.resume();
  game.start();
  assert.equal(game.state.sung, 'phao');
  assert.equal(game.state.ammo, SUNG.phao.bang);
});

test('shotgun: one shot takes down a close group, the same group far away mostly survives', () => {
  const down = [3, 11].map(z => {
    const game = newGame();
    game.doiSung('hoacai');
    game.state.drones.splice(0, 99, ...[-0.2, 0, 0.2].map(x => placed('doi', x * z / 3, -0.2, -z)));
    if (z === 11) game.state.drones.forEach((e, i) => { e.x = (i - 1) * 2.5; });
    game.drainEvents();
    game.fire({ x: 0, y: 0, z: -1 });
    const events = game.drainEvents(), shots = events.filter(ev => ev.type === 'shot');
    assert.equal(shots.length, 1);
    assert.equal(shots[0].sung, 'hoacai');
    assert.equal(shots[0].vien.length, 6);
    assert.equal(game.state.shots, 1);
    return events.filter(ev => ev.type === 'droneDown').length;
  });
  assert.equal(down[0], 3);
  assert.ok(down[1] <= 1);
});

test('cannon: the blast reaches 2 metres around the impact and no further', () => {
  const game = newGame();
  game.doiSung('phao');
  game.state.drones.splice(0, 99, placed('bocanh', 0, 0, -6), placed('doi', 1.5, 0, -6), placed('ong', -1.8, 0, -6), placed('doi', 3, 0, -6));
  game.state.bolts.push({ id: 999, x: 0.5, y: 0.5, z: -5, vx: 0, vy: 0, vz: 1, radius: 0.18, dead: false });
  game.drainEvents();
  game.fire({ x: 0, y: 0, z: -1 });
  const events = game.drainEvents();
  assert.equal(events.filter(ev => ev.type === 'no').length, 1);
  assert.deepEqual(events.filter(ev => ev.type === 'droneDown').map(ev => ev.droneType).sort(), ['bocanh', 'doi', 'ong']);
  assert.equal(game.state.bolts.length, 0);
  assert.deepEqual(game.state.drones.map(e => e.x), [3]);
  game.fire({ x: 0, y: -0.6, z: -0.8 });
  const floor = game.drainEvents().find(ev => ev.type === 'no');
  assert.ok(Math.abs(floor.y - SAN) < 1e-9);
});

test('dragon wave keeps sending small monsters until the dragon falls', () => {
  const game = createGame({ rng: seeded() });
  game.start({ wave: 5 });
  let came = 0;
  for (let i = 0; i < 400; i++) {
    game.state.hp = 100;
    for (const e of game.state.drones) if (e.type !== 'dragon' && i % 40 === 0) game.fire(aim(e));
    game.step(0.05);
    came += game.drainEvents().filter(ev => ev.type === 'quaiLen').length;
    assert.ok(game.state.drones.filter(e => laQuai(e.type)).length <= 5);
  }
  assert.ok(came >= 8, String(came));
  const d = game.state.drones[0];
  assert.equal(d.type, 'dragon');
  d.hp = 1;
  game.state.drones.length = 1;
  game.state.bolts.length = 0;
  while (game.state.reloading) game.step(0.05);
  game.state.drones.length = 1;
  game.state.bolts.length = 0;
  game.fire(aim(point(d, 0, -0.8, 0)));
  game.step(3);
  assert.equal(game.state.won, true);
  assert.equal(game.state.drones.length, 0);
});

test('an idle player dies, game over happens once and HP never goes below zero', () => {
  const game = newGame();
  let gameOvers = 0;
  let damageEvents = 0;
  for (let i = 0; i < 2400; i++) {
    game.step(0.05);
    assert.ok(game.state.hp >= 0 && game.state.hp <= game.state.maxHp);
    for (const ev of game.drainEvents()) {
      if (ev.type === 'gameOver') gameOvers++;
      if (ev.type === 'playerHit') damageEvents++;
    }
  }
  assert.ok(damageEvents > 0);
  assert.equal(game.state.phase, 'over');
  assert.equal(game.state.hp, 0);
  assert.equal(gameOvers, 1);
  const time = game.state.time;
  game.step(10);
  assert.equal(game.state.time, time);
});

test('pause freezes gameplay and restart preserves the live state and best score', () => {
  const game = newGame();
  const live = game.state;
  game.state.best = 850;
  game.setAiming(true);
  game.pause();
  game.step(5);
  assert.equal(live.time, 0);
  assert.equal(live.aiming, false);
  game.resume();
  game.step(0.05);
  assert.ok(live.time > 0);
  game.start();
  assert.equal(game.state, live);
  assert.equal(live.best, 850);
  assert.equal(live.wave, 1);
});

test('a bolt in front of a drone can be shot down', () => {
  const game = newGame();
  const dir = { x: 0, y: 0, z: -1 };
  const drone = game.state.drones[0];
  Object.assign(drone, { x: 0, y: 0, z: -8 });
  game.state.bolts.push({ id: 999, x: 0, y: 0, z: -3, vx: 0, vy: 0, vz: 2, radius: 0.18, dead: false });
  game.fire(dir);
  assert.equal(game.state.bolts.length, 0);
  assert.equal(drone.hp, drone.maxHp);
  assert.ok(game.drainEvents().some(ev => ev.type === 'boltDown'));
});

function dragonGame(rng = seeded()) {
  const game = createGame({ rng, coQuai: false });
  game.start({ wave: 5 });
  game.doiSung('truong');
  return game;
}

function point(d, x, y, z) { // x, y, z theo hinh goc, rong da phong to
  x *= TO_CUA_RONG;
  y *= TO_CUA_RONG;
  z *= TO_CUA_RONG;
  const c = Math.cos(d.facing), s = Math.sin(d.facing), r = d.nghieng, p = d.cui;
  const X = x*Math.cos(r) - y*Math.sin(r), Y = x*Math.sin(r) + y*Math.cos(r);
  const cao = Y*Math.cos(p) - z*Math.sin(p), truoc = Y*Math.sin(p) + z*Math.cos(p);
  return { x: d.x + X*c + truoc*s, y: d.y + cao, z: d.z - X*s + truoc*c };
}

function simulate(game) {
  const { state } = game;
  const d = state.drones[0];
  let cooldown = 0, attempts = 0, onDragon = 0, weak = 0;
  while (!d.dead && state.phase === 'playing' && state.time < 90) {
    if (cooldown <= 1e-9 && !state.reloading) {
      const threat = state.bolts[0] || state.drones[1];
      let target = { x: 0, y: -1, z: 0 };
      if (++attempts % 10 < 7) {
        if (threat) target = threat;
        else {
          const n = onDragon % 4;
          target = n === 0 ? point(d, 0, 0.15, 1) : n === 2 ? point(d, 0, 2.35, 1.35)
            : point(d, 0, -0.95, 0.1);
        }
      }
      game.fire(aim(target));
      for (const ev of game.drainEvents()) {
        if (ev.type !== 'droneHit' || ev.id !== d.id) continue;
        onDragon++;
        if (ev.crit) weak++;
      }
      if (d.dead) break;
      cooldown = 0.14;
    }
    game.step(0.01);
    cooldown -= 0.01;
  }
  return { seconds: state.time, accuracy: state.hits / state.shots, weak: weak / onDragon, won: d.dead };
}

test('wave selection, restart and normal progression to the final wave', () => {
  const g = newGame();
  for (const wave of [0, 6, 1.5, '3']) {
    g.start({ wave });
    assert.equal(g.state.wave, 1);
  }
  g.start({ wave: 4 });
  runBot(g, 5);
  assert.equal(g.state.drones[0].type, 'dragon');
  g.start({ wave: 5 });
  assert.deepEqual(g.drainEvents(), [{ type: 'waveStart', wave: 5, boss: true, dragon: true }]);
  assert.deepEqual(g.state.drones.map(d => d.type), ['dragon', 'scout', 'scout']);
  const d = g.state.drones[0];
  assert.deepEqual([d.x, d.z], [0, -12.2]);
  g.step(1.7);
  assert.ok(Math.abs(d.x) < 0.01, 'dung yen trong luc sa xuong');
  g.step(2);
  assert.equal(d.facing, Math.atan2(-d.x, -d.z));
  assert.ok(d.x > 0.5);
});

test('dragon flies: wide weave, circles around at shoulder height both ways, breathes only from the front, sinks when stunned', () => {
  const g = dragonGame();
  const { state } = g, d = state.drones[0], deg = 180 / Math.PI;
  let left = 0, right = 0, low = 9, high = 0, near = 99, hover = 0, dinh = 0, turn = 0, last = 0, breaths = 0, loops = [], sau = null, xaSau = 0;
  const bank = [0, 0];
  for (let i = 0; i < 90 * 60; i++) {
    state.hp = 100;
    state.drones.length = 1;
    if (i === 2400) d.phase = 3;
    g.step(1 / 60);
    const yaw = Math.atan2(d.x, -d.z), lech = Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last));
    near = Math.min(near, Math.hypot(d.x, d.y, d.z)); low = Math.min(low, d.y); high = Math.max(high, d.cui); dinh = Math.max(dinh, gocCao(d));
    bank[0] = Math.min(bank[0], d.nghieng); bank[1] = Math.max(bank[1], d.nghieng);
    if (!breaths) { left = Math.min(left, yaw); right = Math.max(right, yaw); }
    if (i && Math.hypot(d.x, d.z) > 6) turn = Math.max(turn, Math.abs(lech) * 60);
    if (d.charging) assert.ok(d.z < -3 && Math.abs(yaw) * deg < 60, `lay da phun lua o goc ${yaw * deg}`);
    if (d.charging > 0.6) hover = Math.max(hover, Math.hypot(d.vx, d.vy, d.vz));
    if (d.z > 0) { sau ??= { luc: state.time, ben: Math.sign(lech) }; xaSau = Math.max(xaSau, d.z); }
    else if (sau) { loops.push({ ben: sau.ben, lau: state.time - sau.luc }); sau = null; }
    if (g.drainEvents().some(e => e.type === 'dragonBreath' || e.type === 'tiaBan')) breaths++;
    last = yaw;
  }
  assert.ok(right * deg > 40 && right * deg < 50, `luon toi ${right * deg} do`);
  assert.ok(low > -0.6 && near > 4.5, `thap ${low}, gan ${near}`);
  assert.ok(dinh < 16 && high * deg < 25, `bay cao ${dinh} do, cui ${high * deg} do`);
  assert.ok(loops.length >= 3 && loops.some(v => v.ben > 0) && loops.some(v => v.ben < 0), JSON.stringify(loops));
  assert.ok(loops.every(v => v.lau < 4.5) && xaSau > 5, `o sau lung ${JSON.stringify(loops)}, xa ${xaSau}`);
  assert.ok(breaths >= 6 && loops.length <= Math.ceil(breaths / 2), `${breaths} lan phun, ${loops.length} vong`);
  assert.ok(bank[0] < -0.3 && bank[1] > 0.3, `nghieng ${bank}`);
  assert.ok(turn * deg < 75, `quay ${turn * deg} do moi giay`);
  assert.ok(hover < 1.1, `luc lay da ${hover} m/s`);
  const y = d.y;
  d.stagger = 1;
  g.step(0.8);
  assert.ok(d.y < y - 0.4 || d.y < 1.6);
});

test('rotated zones use exact surfaces and highest multiplier, including a grazing core behind body', () => {
  const g = dragonGame();
  const [d, scout] = g.state.drones;
  g.step(3);
  assert.ok(Math.abs(d.nghieng) > 0.2, 'phai do luc rong dang nghieng');
  g.state.drones.length = 1;
  for (const [part, x, y, z, r, dmg] of [
    ['core', 0, 0.15, 1, 0.48, 3], ['head', 0, 2.35, 1.35, 0.62, 2],
    ['wingL', -2.5, 1.35, -0.2, 0.7, 2], ['wingR', 2.5, 1.35, -0.2, 0.7, 2],
    ['body', 0, -0.8, 0.1, 1.35, 1], ['legs', 0, -1.9, 0.1, 1, 1],
  ]) {
    const dir = aim(point(d, part === 'core' ? 0.47 : x, y, z));
    assert.ok(hasTarget(g.state, dir));
    const hp = d.hp;
    g.fire(dir);
    const events = g.drainEvents();
    const hit = events.find(e => e.type === 'droneHit');
    assert.equal(hit.part, part);
    assert.equal(hit.dmg, dmg);
    assert.equal(hit.crit, dmg >= 2);
    assert.equal(d.hp, hp - dmg);
    const center = point(d, x, part === 'body' ? -0.1 : y, z);
    assert.ok(Math.abs(Math.hypot(hit.x-center.x, hit.y-center.y, hit.z-center.z) - r * TO_CUA_RONG) < 1e-8);
    const shot = events.find(e => e.type === 'shot');
    for (const axis of ['x','y','z']) assert.equal(hit[axis], shot[axis]);
  }
  const hp = d.hp;
  const miss = aim(point(d, 1.6, 0, 0));
  assert.equal(hasTarget(g.state, miss), false);
  g.fire(miss);
  assert.equal(d.hp, hp);
  const dir = aim(d);
  Object.assign(scout, { x: dir.x*5, y: dir.y*5, z: dir.z*5 });
  g.state.drones.push(scout);
  g.fire(dir);
  assert.ok(scout.dead);
  assert.equal(d.hp, hp);
});

test('each wing breaks once, cancels charge, and drops to normal damage', () => {
  const g = dragonGame(() => 0);
  g.state.drones.length = 1;
  const d = g.state.drones[0];
  g.step(5);
  assert.ok(d.charging);
  for (const side of ['L','R']) {
    const dir = aim(point(d, side === 'L' ? -2.5 : 2.5, 1.35, -0.2));
    for (let i = 0; i < 8; i++) g.fire(dir);
    assert.equal(d.wings[side], 0);
    assert.equal(d.stagger, 1);
    assert.equal(d.charging, 0);
    const hp = d.hp;
    g.fire(dir);
    assert.equal(d.hp, hp - 1);
    const events = g.drainEvents();
    assert.deepEqual(events.filter(e => e.type === 'dragonPart').map(e => e.part), ['wing'+side]);
    assert.equal(events.at(-1).crit, false);
  }
  assert.equal(g.state.score, 1000);
});

test('8 weak damage does not stun, 9 in a single subsequent charge cancels breath', () => {
  const g = dragonGame(() => 0);
  g.state.drones.length = 1;
  const d = g.state.drones[0];
  g.step(5);
  const core = () => g.fire(aim(point(d, 0, 0.15, 1)));
  core(); core();
  g.fire(aim(point(d, 0, 2.35, 1.35)));
  g.fire(aim(point(d, 0, -0.9, 0)));
  assert.equal(d.stagger, 0);
  assert.ok(d.charging);
  g.step(2.7 + 0.45 + 9.1); // phun xong bay tron mot vong quanh nguoi choi (9 giay) roi moi lay da lan nua
  assert.ok(d.charging);
  assert.equal(g.drainEvents().filter(e => e.type === 'dragonBreath').length, 1);
  core(); core();
  assert.equal(d.stagger, 0);
  core();
  assert.equal(d.charging, 0);
  assert.equal(d.stagger, 1);
  g.step(0.8);
  assert.ok(Math.abs(d.stagger - 0.5) < 1e-8);
  g.step(0.81);
  assert.equal(d.stagger, 0);
  assert.equal(g.state.bolts.length, 0);
  assert.equal(g.drainEvents().filter(e => e.type === 'dragonStagger').length, 1);
});

for (const phase of [1, 2, 3]) {
  test('phase ' + phase + ' breath timing, mouth, speed, interception and damage', () => {
    const g = dragonGame(() => 0);
    const d = g.state.drones[0];
    if (phase > 1) {
      d.hp = Math.ceil(d.maxHp * (phase === 2 ? 0.66 : 0.33));
      g.fire(aim(point(d, 0, -0.8, 0)));
    }
    g.state.drones.length = 1;
    g.step(phase === 3 ? 3.49 : 4.99);
    assert.equal(d.charging, 0);
    g.step(0.01);
    assert.ok(d.charging);
    g.step(phase === 3 ? 2.19 : 2.69);
    assert.ok(d.charging > 0.99);
    assert.equal(g.state.bolts.length, 0);
    g.step(0.01);
    const events = g.drainEvents();
    assert.ok(events.some(e => e.type === 'dragonCharge'));
    assert.ok(!events.some(e => e.type === 'droneCharge'));
    const breath = events.find(e => e.type === 'dragonBreath');
    const mouth = point(d, -0.25, 2, 2);
    for (const axis of ['x','y','z']) assert.ok(Math.abs(breath[axis] - mouth[axis]) < 1e-9);
    for (let i = 1; i < phase + 2; i++) {
      g.step(0.21);
      assert.equal(g.state.bolts.length, i);
      g.step(0.01);
    }
    assert.equal(g.state.bolts.length, phase + 2);
    for (const b of g.state.bolts) {
      assert.equal(b.kind, 'fire');
      assert.equal(b.radius, 0.3);
      assert.ok(Math.abs(Math.hypot(b.vx,b.vy,b.vz) - 6.25 * 0.85) < 1e-8);
    }
    g.fire(aim(g.state.bolts[0]));
    assert.equal(g.state.bolts.length, phase + 1);
    g.step(2.1);
    assert.equal(g.state.hp, 100 - 6 * (phase + 1));
  });
}

test('phase thresholds, one heal, escorts and simultaneous charge cap', () => {
  const g = dragonGame(() => 0.5);
  const { state } = g;
  const d = state.drones[0];
  state.hp = 40;
  for (const phase of [2,3]) {
    if (phase === 3) state.drones.length = 1;
    d.hp = Math.ceil(d.maxHp * (phase === 2 ? 0.66 : 0.33)) + 2;
    const dir = aim(point(d, 0, -0.8, 0));
    g.fire(dir);
    assert.equal(d.phase, phase - 1);
    g.fire(dir);
    g.fire(dir);
    assert.equal(d.phase, phase);
    assert.equal(state.hp, 65);
    assert.equal(state.drones.length, phase === 2 ? 4 : 3);
    assert.deepEqual(g.drainEvents().filter(e => e.type === 'dragonPhase').map(e => e.phase), [phase]);
  }
  assert.deepEqual(state.drones.slice(1).map(e => e.type).sort(), ['gunner','scout']);
  let together = false;
  for (let i = 0; i < 400 && state.phase === 'playing'; i++) {
    g.step(0.05);
    const count = state.drones.filter(e => e.charging).length;
    assert.ok(count <= 2);
    if (d.charging && count === 2) together = true;
  }
  assert.ok(together);
});

test('dragon death clears threats, locks combat and wins exactly once after 2.6 seconds', () => {
  const g = dragonGame(() => 0);
  const { state } = g;
  const d = state.drones[0];
  g.step(7.8);
  assert.ok(state.bolts.length);
  d.hp = 1;
  g.fire(aim(point(d, 0, -1.9, 0.1)));
  assert.equal(state.score, 10000);
  assert.equal(state.drones.length + state.bolts.length, 0);
  const hp = state.hp;
  g.fire(aim(d));
  g.step(2.59);
  assert.equal(state.shots, 1);
  assert.equal(state.phase, 'playing');
  assert.equal(state.hp, hp);
  assert.equal(state.won, false);
  g.step(0.01);
  g.step(10);
  assert.equal(state.phase, 'over');
  assert.equal(state.won, true);
  assert.equal(state.wave, 5);
  const events = g.drainEvents();
  assert.equal(events.at(-2).droneType, 'dragon');
  assert.deepEqual(events.filter(e => e.type === 'gameOver'), [
    { type: 'gameOver', won: true, score: 10000, best: 10000, newBest: true },
  ]);
  g.start({ wave: 5 });
  assert.equal(state.won, false);
  g.step(90);
  assert.equal(g.drainEvents().at(-1).won, false);
});

test('70% accuracy and half weak hits defeat the dragon in 45–75 seconds', t => {
  const result = simulate(dragonGame());
  t.diagnostic(JSON.stringify(result));
  assert.ok(result.won);
  assert.ok(Math.abs(result.accuracy - 0.7) < 0.01);
  assert.ok(Math.abs(result.weak - 0.5) < 0.01);
  assert.ok(result.seconds >= 45 && result.seconds <= 75);
});

test('main routes start and restart, guards storage, pans and vibrates on dragon events', async () => {
  // Run the actual entry point with local stand-ins for browser and rendering APIs.
  const source = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8')
    .replace(/^import .*;$/gm, '');
  const noop = () => {};
  class Vector {
    set(x,y,z) { Object.assign(this, { x,y,z }); return this; }
    copy() { return this; }
    invert() { return this; }
    applyQuaternion() { return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  for (const [search, wave] of [['',1], ['?dot=1',1], ['?dot=2',2], ['?dot=3',3],
    ['?dot=5',5], ['?dot=6',1], ['?dot=10',1], ['?dot=2.5',1], ['?dot=3x',1], ['?dot=0',1]]) {
    const handlers = {}, writes = [], vibrations = [], pans = [];
    const game = newGame();
    let over, frame;
    const ui = {
      hero: 'do',
      on(name, fn) { handlers[name] = fn; },
      showScreen(name, data) { if (name === 'over') over = data; },
      handleEvent: noop, update: noop,
    };
    runInNewContext(source, {
      URLSearchParams, location: { search }, setTimeout, clearTimeout,
      window: { addEventListener: noop }, navigator: { vibrate: ms => vibrations.push(ms) },
      document: { getElementById: noop, querySelector: noop, addEventListener: noop,
        body: { append: noop }, createElement: () => ({ style: {}, setAttribute: noop }) },
      localStorage: { getItem: () => '20', setItem: (...args) => writes.push(args) },
      createGame: () => game, hasTarget, laQuai, laTo, laTrum, SUNG, TAY_BE, khoCua,
      createKhoSung: () => ({ dangMo: false, dong: noop, mo: noop, khung: noop, chuanBi: noop, phim: () => false }),
      createManHinh: () => ({ vao: noop, xong: noop, doc: () => false }),
      createDieuKhienDau: () => ({ khung: noop, suKien: () => false, hud: { dongKetQua: noop } }),
      createDoiMay: () => ({ dang: false, trongTran: false, phia: 1, phong: null, moBangLink: noop, choiLai: noop, roi: noop, dung: noop, tiep: noop, hud: noop, ghiKet: noop }), Vector3: Vector, Quaternion: Vector,
      createUI: () => ui, createCamera: () => ({ start: () => true }), createSangPhong: () => ({ khung: () => [1, 1, 1] }),
      createOrientation: () => ({ requestPermission: noop, beginMatch: noop, update: () => ({}) }),
      createAudio: () => ({ unlock: noop, handleEvent: (ev, pan) => { if (ev.x) pans.push(pan); }, vayCanh: noop }),
      createView: () => ({ camera: { quaternion: new Vector() }, resize: noop,
        onCue: noop, handleEvent: noop, render: noop, reset: noop, datSang: noop }),
      requestAnimationFrame: fn => { frame = fn; },
    });
    await handlers.start();
    assert.equal(game.state.wave, wave);
    assert.equal(game.state.sung, 'lua'); // be do vao tran voi cau lua
    game.state.sung = 'may';
    ui.hero = 'xanh';
    game.start({ wave: 2 });
    await handlers.restart();
    assert.equal(game.state.wave, wave);
    assert.equal(game.state.sung, 'set'); // doi be thi ve canh tay cua be moi
    game.drainEvents = () => [
      ...['dragonBreath','dragonPart','dragonPhase'].map(type => ({ type, x: 3, y: 0, z: -4 })),
      { type: 'gameOver', won: wave === 5 },
    ];
    frame(1);
    assert.equal(over.won, wave === 5);
    assert.equal(vibrations.length, 3);
    assert.deepEqual(pans, [0.6,0.6,0.6]);
    assert.deepEqual(writes, wave === 1 ? [['ban-drone-ar.best','20']] : []);
    // May khach trong tran hai nguoi: tin het tran toi qua mang khi phase da la 'over', man ket qua van phai hien.
    over = undefined;
    game.state.phase = 'over';
    game.drainEvents = () => [{ type: 'gameOver', won: true }];
    frame(2);
    assert.equal(over?.won, true);
  }
});

test('new match starts with machine gun and solo dragon has 300 hp', () => {
  const game = createGame();
  game.start({ wave: 5 });
  assert.equal(game.state.drones.find(d => d.type === 'dragon').maxHp, 300);
  assert.equal(game.state.sung, 'may');
  assert.equal(game.state.ammo, 50);
  game.doiSung('truong');
  game.start();
  assert.equal(game.state.sung, 'truong');
  assert.equal(game.state.ammo, 20);
});

test('portal wave spawns 2-4 monster groups at 6-7.5 m keeping totals and low flight', () => {
  for (const [wave, expectedTotal] of [[1, 20], [3, 24], [4, 26]]) {
    const game = createGame({ rng: seeded() });
    game.start({ wave });
    const portals = [], spawned = [];
    for (let i = 0; i < 2400; i++) {
      game.state.hp = 100;
      if (i % 18 === 0) {
        const q = game.state.drones.find(d => laQuai(d.type));
        if (q) game.fire(aim(q));
      }
      game.step(0.05);
      for (const ev of game.drainEvents()) {
        if (ev.type === 'portalMo') portals.push(ev);
        if (ev.type === 'quaiLen') spawned.push(ev);
      }
    }
    assert.ok(portals.length >= 3, `ban ${wave} it cong ${portals.length}`);
    assert.ok(portals.some(p => p.so >= 2 && p.so <= 4), `ban ${wave} khong co dot nhom`);
    for (const p of portals) {
      const dist = Math.hypot(p.x, p.z);
      assert.ok(dist >= 6 && dist <= 7.5, `cong xa ${dist}`);
      assert.ok(gocCao(p) < 14, `cong cao ${gocCao(p)} do`);
      assert.ok(p.doiHinh === 'V' || p.doiHinh === 'quat');
    }
    assert.equal(spawned.length, expectedTotal, `ban ${wave} tong quai ${spawned.length}`);
  }
});

test('species behaviors: bocanh biggest tank, close cruise, ong dart, rongcon ember, quaiVut, sung tag', () => {
  assert.ok(QUAI.bocanh.radius > QUAI.rongcon.radius && QUAI.rongcon.radius > QUAI.ong.radius && QUAI.ong.radius > QUAI.doi.radius);
  assert.ok(QUAI.doi.radius <= 0.28 && QUAI.bocanh.radius <= 0.48); // Huy che ban 0.33/0.54 to qua
  let game;
  let ongShot = 0, rongBao = 0, rongBan = 0, swoops = 0;
  const minDistByType = {};
  for (const wave of [3, 4]) {
  game = createGame({ rng: seeded() });
  game.start({ wave });
  game.doiSung('lua');
  for (let i = 0; i < 1600; i++) {
    game.state.hp = 100;
    if (i % 500 === 499 && i < 1100) game.state.drones.splice(0);
    game.step(0.05);
    for (const d of game.state.drones) {
      if (!laQuai(d.type)) continue;
      const dist = Math.hypot(d.x, d.z);
      minDistByType[d.type] = Math.min(minDistByType[d.type] ?? 99, dist);
    }
    for (const ev of game.drainEvents()) {
      if (ev.type === 'droneFire' && ev.droneType === 'ong') ongShot++;
      if (ev.type === 'quaiPhun' && ev.giaiDoan === 'bao') rongBao++;
      if (ev.type === 'quaiPhun' && ev.giaiDoan === 'ban') rongBan++;
      if (ev.type === 'quaiVut') swoops++;
    }
  }
  }
  assert.ok(ongShot >= 1, `ong shot ${ongShot}`);
  assert.ok(rongBao >= 1 && rongBan >= 1, `rongcon ${rongBao}/${rongBan}`);
  assert.ok(swoops >= 1, `quaiVut ${swoops}`);
  for (const type of ['doi', 'ong', 'rongcon', 'bocanh']) {
    assert.ok(minDistByType[type] <= 4.5, `${type} minDist ${minDistByType[type]}`);
  }
  const q = game.state.drones.find(d => laQuai(d.type));
  if (q) {
    q.hp = 1;
    game.state.ammo = game.state.magSize;
    game.state.reloading = false;
    game.fire(aim(q));
    const down = game.drainEvents().find(ev => ev.type === 'droneDown' && ev.id === q.id);
    assert.equal(down?.sung, 'lua');
  }
});

test('casual child bot clears waves 1 to 4 reliably', () => {
  for (const hat of [3, 17, 42]) {
    const r = (() => { let s = hat * 1234567; return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296); })();
    const game = createGame({ rng: r });
    game.start({ wave: 1 });
    let t = 0, cd = 0;
    while (game.state.phase === 'playing' && game.state.wave < 5 && t < 500) {
      cd -= 0.05;
      if (cd <= 0 && !game.state.reloading && game.state.drones.length) {
        const tgt = game.state.bolts[0] ?? game.state.drones.find(d => laQuai(d.type)) ?? game.state.drones[0];
        const v = aim(tgt);
        // Mo phong tay be: lech nhe ~30% phat truot
        const miss = (t * 20) % 10 < 3 ? 0.25 : 0;
        const l = Math.hypot(v.x + miss, v.y, v.z);
        game.fire({ x: (v.x + miss) / l, y: v.y / l, z: v.z / l });
        cd = 0.22;
      }
      game.step(0.05);
      t += 0.05;
    }
    assert.equal(game.state.phase, 'playing', `hat ${hat} thua o ban ${game.state.wave}`);
    assert.equal(game.state.wave, 5, `hat ${hat} chi toi ban ${game.state.wave}`);
  }
});

test('mid-boss spawn counts per wave (solo and co-op), HP x1.3, lower small-monster cap', () => {
  const runCounts = (hai, wave) => {
    const game = createGame({ rng: seeded() });
    game.start({ wave, haiNguoi: hai });
    const spawned = [];
    let maxQuaiWhenTo = 0;
    for (let i = 0; i < 1600 && !game.state.drones.some(d => laTrum(d.type)); i++) {
      game.state.hp = 100;
      if (game.state.ban) game.state.ban.hp = 100;
      if (i % 14 === 0) {
        const q = game.state.drones.find(d => laQuai(d.type)) ?? game.state.drones.find(d => !laTo(d.type));
        if (q) { game.state.ammo = game.state.magSize; game.fire(aim(q)); }
      }
      game.step(0.05);
      for (const ev of game.drainEvents()) {
        if (ev.type === 'toDen') spawned.push({ type: ev.droneType, maxHp: game.state.drones.find(d => d.id === ev.id)?.maxHp });
        if (ev.type === 'quaiLen' && game.state.drones.some(d => laTo(d.type))) {
          maxQuaiWhenTo = Math.max(maxQuaiWhenTo, game.state.drones.filter(d => laQuai(d.type)).length);
        }
      }
    }
    return { spawned, maxQuaiWhenTo, waveBreak: game.state.waveBreak, hasTo: game.state.drones.some(d => laTo(d.type)) };
  };
  const s1 = runCounts(false, 4), c1 = runCounts(true, 4);
  assert.deepEqual(runCounts(false, 1).spawned, []);
  assert.deepEqual(s1.spawned.map(x => x.type), ['camap', 'camap']);
  assert.equal(s1.spawned[0].maxHp, QUAI_TO.camap.hp);
  assert.ok(s1.maxQuaiWhenTo <= 4, `solo cap during mid-boss ${s1.maxQuaiWhenTo}`);
  assert.deepEqual(c1.spawned.map(x => x.type), ['camap', 'camap', 'camap', 'camap']);
  assert.equal(c1.spawned[0].maxHp, Math.round(QUAI_TO.camap.hp * 1.3));
  assert.ok(c1.maxQuaiWhenTo <= 8, `co-op cap during mid-boss ${c1.maxQuaiWhenTo}`);

  const s2 = runCounts(false, 3), c2 = runCounts(true, 3);
  assert.deepEqual(s2.spawned.map(x => x.type), ['bocap']);
  assert.equal(s2.spawned[0].maxHp, QUAI_TO.bocap.hp);
  assert.deepEqual(c2.spawned.map(x => x.type), ['bocap', 'bocap']);
  assert.equal(c2.spawned[1].maxHp, Math.round(QUAI_TO.bocap.hp * 1.3));
  if (s1.hasTo) assert.equal(s1.waveBreak, 0);

  // Wave 5: dragon phase 2 spawns camap, phase 3 spawns bocap
  const g3 = createGame({ rng: seeded() });
  g3.start({ wave: 5 });
  const dr = g3.state.drones.find(d => d.type === 'dragon');
  dr.hp = Math.ceil(dr.maxHp * 0.66) + 1;
  g3.fire(aim(point(dr, 0, -0.8, 0)));
  assert.deepEqual(g3.drainEvents().filter(e => e.type === 'toDen').map(e => e.droneType), ['camap']);
  dr.hp = Math.ceil(dr.maxHp * 0.33) + 1;
  g3.fire(aim(point(dr, 0, -0.8, 0)));
  assert.deepEqual(g3.drainEvents().filter(e => e.type === 'toDen').map(e => e.droneType), ['bocap']);
});

test('mid-bosses stay below 14 degrees elevation over 200 seconds and never go behind player', () => {
  for (const wave of [3, 4]) {
    const game = createGame({ rng: seeded() });
    game.start({ wave });
    // Release enough small monsters to bring both mid-bosses out
    let seen = new Set();
    for (let i = 0; i < 4000; i++) {
      game.state.hp = 100;
      if (i % 10 === 0) {
        const q = game.state.drones.find(d => laQuai(d.type));
        if (q) { game.state.ammo = game.state.magSize; game.fire(aim(q)); }
      }
      game.step(0.05);
      for (const d of game.state.drones) {
        if (!laTo(d.type)) continue;
        seen.add(d.type);
        assert.ok(d.y >= -0.4501 - QUAI_TO[d.type].ha && d.y <= 0.1501 - QUAI_TO[d.type].ha, `${d.type} y=${d.y}`);
        assert.ok(gocCao(d) < 14, `ban ${wave} ${d.type} cao ${gocCao(d)} do`);
        assert.ok(d.z < -0.5, `${d.type} vong sau lung z=${d.z}`);
      }
    }
    assert.deepEqual([...seen], [wave === 3 ? 'bocap' : 'camap']);
  }
});

test('mid-boss weak hit stagger cancels charge (toChoang), bocap fires 3 shootable bolts, kill heals +8', () => {
  for (const [wave, want] of [[4, 'camap'], [3, 'bocap']]) {
    const game = createGame({ rng: seeded() });
    game.start({ wave });
    game.doiSung('truong');
    let target = null;
    for (let i = 0; i < 2000 && !target; i++) {
      game.state.hp = 100;
      const q = game.state.drones.find(d => laQuai(d.type));
      if (q && i % 8 === 0) { game.state.ammo = game.state.magSize; game.fire(aim(q)); }
      game.step(0.05);
      target = game.state.drones.find(d => d.type === want);
    }
    assert.ok(target, `khong thay ${want}`);
    // Clear others & stray bolts so only mid-boss attacks
    game.state.drones.splice(0, game.state.drones.length, target);
    game.state.bolts.length = 0;
    let gong = false;
    // Keep lane clear until mid-boss starts charging
    for (let i = 0; i < 300 && !gong; i++) {
      game.state.hp = 100;
      game.state.drones.splice(0, game.state.drones.length, target);
      game.state.bolts.length = 0;
      game.step(0.05);
      gong = game.drainEvents().some(e => e.type === 'toGong' && e.id === target.id);
    }
    assert.ok(gong && target.charging > 0);
    // Core hit (3 dmg) x2 = 6 >= 5 => stagger 1s, cancels charge
    const loi = () => aim(diemRong(target, 0, 0, 0.12, {}));
    game.state.reloading = false;
    game.state.ammo = game.state.magSize;
    game.fire(loi());
    const hit1 = game.drainEvents().find(e => e.type === 'droneHit' && e.id === target.id);
    assert.equal(hit1.part, 'core');
    assert.equal(hit1.dmg, 3);
    game.fire(loi());
    const evs = game.drainEvents();
    assert.ok(evs.some(e => e.type === 'toChoang' && e.id === target.id));
    assert.equal(target.charging, 0);
    assert.equal(target.stagger, 1);

    // Let bocap complete an un-interrupted charge -> fires 3 bolts
    if (want === 'bocap') {
      let shots = 0;
      for (let i = 0; i < 300 && shots < 3; i++) {
        game.state.hp = 100;
        game.step(0.05);
        shots += game.drainEvents().filter(e => e.type === 'toBan' && e.id === target.id).length;
      }
      assert.equal(shots, 3);
      assert.ok(game.state.bolts.length >= 1);
    }

    // Kill heals +8
    game.state.drones.splice(0, game.state.drones.length, target);
    game.state.bolts.length = 0;
    target.hp = 1;
    game.state.hp = 50;
    game.state.reloading = false;
    game.state.ammo = game.state.magSize;
    game.fire(loi());
    assert.equal(game.state.hp, 58);
  }
});

test('slow player (0.5s per shot, 60% hit rate) clears waves 1 to 4 with starter gauntlets', () => {
  for (const gun of [TAY_BE.xanh, TAY_BE.do]) {
    const r = seeded();
    const game = createGame({ rng: r });
    game.start({ wave: 1 });
    game.doiSung(gun);
    let t = 0, cd = 0, shots = 0;
    while (game.state.phase === 'playing' && game.state.wave < 5 && t < 900) {
      cd -= 0.05;
      if (cd <= 0 && !game.state.reloading && game.state.drones.length) {
        const tgt = game.state.bolts[0] ?? game.state.drones.find(d => laQuai(d.type)) ?? game.state.drones[0];
        const hit = (shots++ % 5) < 3; // 60% trung
        if (hit) {
          game.fire(laTo(tgt.type) || laTrum(tgt.type) ? aim(diemRong(tgt, 0, 0, 0.12, {})) : aim(tgt));
        } else {
          game.fire({ x: 0, y: 1, z: 0 });
        }
        cd = 0.5;
      }
      game.step(0.05);
      t += 0.05;
    }
    assert.equal(game.state.phase, 'playing', `${gun}: nguoi tay cham thua o ban ${game.state.wave}`);
    assert.equal(game.state.wave, 5, `${gun}: nguoi tay cham chi toi ban ${game.state.wave}`);
  }
});
