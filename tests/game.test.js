import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createGame, hasTarget } from '../js/core/game.js';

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
  game.drainEvents();
  return game;
}

function aim(target) {
  const length = Math.hypot(target.x, target.y, target.z);
  return { x: target.x / length, y: target.y / length, z: target.z / length };
}

function runBot(game, targetWave) {
  let elapsed = 0;
  let cooldown = 0;
  let maxChargers = 0;
  const history = [];
  while (game.state.phase === 'playing' && game.state.wave < targetWave && elapsed < 180) {
    if (cooldown <= 0 && !game.state.reloading && game.state.drones.length) {
      const target = game.state.drones[0];
      game.fire(aim(target));
      cooldown = 0.15;
    }
    game.step(0.05);
    history.push(...game.drainEvents());
    cooldown -= 0.05;
    elapsed += 0.05;
    maxChargers = Math.max(maxChargers, game.state.drones.filter(drone => drone.charging > 0).length);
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
  const game = createGame({ rng: () => 0.5 });
  game.start();
  let maxCharging = 0;
  let chargeEvents = 0;
  for (let i = 0; i < 1200 && game.state.phase === 'playing'; i++) {
    game.step(0.05);
    const charging = game.state.drones.filter(drone => drone.charging > 0).length;
    maxCharging = Math.max(maxCharging, charging);
    assert.ok(charging <= 2);
    chargeEvents += game.drainEvents().filter(ev => ev.type === 'droneCharge').length;
  }
  assert.equal(maxCharging, 2);
  assert.ok(chargeEvents > 2);
});

test('a simple aiming bot clears wave 3', () => {
  const game = newGame();
  const result = runBot(game, 4);
  assert.equal(game.state.wave, 4);
  assert.equal(game.state.phase, 'playing');
  assert.ok(result.history.some(ev => ev.type === 'waveClear' && ev.wave === 3));
  assert.ok(game.state.kills >= 12);
  assert.ok(game.state.hp > 0);
});

test('wave five contains a boss and announces it', () => {
  const game = newGame();
  const result = runBot(game, 5);
  assert.equal(game.state.wave, 5);
  assert.equal(game.state.drones.filter(drone => drone.type === 'boss').length, 1);
  assert.ok(result.history.some(ev => ev.type === 'waveStart' && ev.wave === 5 && ev.boss));
  assert.ok(result.maxChargers <= 2);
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
  const game = createGame({ rng });
  game.start({ wave: 10 });
  return game;
}

function point(d, x, y, z) {
  const c = Math.cos(d.facing), s = Math.sin(d.facing);
  return { x: d.x + x*c + z*s, y: d.y + y, z: d.z - x*s + z*c };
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
  for (const wave of [0, 11, 1.5, '10']) {
    g.start({ wave });
    assert.equal(g.state.wave, 1);
  }
  g.start({ wave: 9 });
  runBot(g, 10);
  assert.equal(g.state.drones[0].type, 'dragon');
  g.start({ wave: 10 });
  assert.deepEqual(g.drainEvents(), [{ type: 'waveStart', wave: 10, boss: true, dragon: true }]);
  assert.deepEqual(g.state.drones.map(d => d.type), ['dragon', 'scout', 'scout']);
  const d = g.state.drones[0];
  g.step(2);
  assert.ok(Math.abs(Math.hypot(d.x, d.z) - 11) < 1e-8);
  assert.equal(d.facing, Math.atan2(-d.x, -d.z));
  assert.ok(d.x > 0 && d.x < 1);
});

test('rotated zones use exact surfaces and highest multiplier, including a grazing core behind body', () => {
  const g = dragonGame();
  const [d, scout] = g.state.drones;
  g.step(2);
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
    assert.ok(Math.abs(Math.hypot(hit.x-center.x, hit.y-center.y, hit.z-center.z) - r) < 1e-8);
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
  g.step(2.2 + 0.45 + 5);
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
    g.step(phase === 3 ? 1.69 : 2.19);
    assert.ok(d.charging > 0.99);
    assert.equal(g.state.bolts.length, 0);
    g.step(0.01);
    const events = g.drainEvents();
    assert.ok(events.some(e => e.type === 'dragonCharge'));
    assert.ok(!events.some(e => e.type === 'droneCharge'));
    const breath = events.find(e => e.type === 'dragonBreath');
    const mouth = point(d, 0, 2.15, 2);
    for (const axis of ['x','y','z']) assert.equal(breath[axis], mouth[axis]);
    for (let i = 1; i < phase + 2; i++) {
      g.step(0.21);
      assert.equal(g.state.bolts.length, i);
      g.step(0.01);
    }
    assert.equal(g.state.bolts.length, phase + 2);
    for (const b of g.state.bolts) {
      assert.equal(b.kind, 'fire');
      assert.equal(b.radius, 0.3);
      assert.ok(Math.abs(Math.hypot(b.vx,b.vy,b.vz) - 6.8) < 1e-8);
    }
    g.fire(aim(g.state.bolts[0]));
    assert.equal(g.state.bolts.length, phase + 1);
    g.step(1.5);
    assert.equal(g.state.hp, 100 - 9 * (phase + 1));
  });
}

test('phase thresholds, one heal, escorts and simultaneous charge cap', () => {
  const g = dragonGame(() => 0.5);
  const { state } = g;
  const d = state.drones[0];
  state.hp = 40;
  for (const phase of [2,3]) {
    if (phase === 3) state.drones.length = 1;
    d.hp = Math.ceil(d.maxHp * (phase === 2 ? 0.66 : 0.33)) + 1;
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
  g.step(7.3);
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
  assert.equal(state.wave, 10);
  const events = g.drainEvents();
  assert.equal(events.at(-2).droneType, 'dragon');
  assert.deepEqual(events.filter(e => e.type === 'gameOver'), [
    { type: 'gameOver', won: true, score: 10000, best: 10000, newBest: true },
  ]);
  g.start({ wave: 10 });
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
  for (const [search, wave] of [['',1], ['?dot=1',1], ['?dot=10',10], ['?dot=5',5],
    ['?dot=11',1], ['?dot=2.5',1], ['?dot=3x',1], ['?dot=0',1]]) {
    const handlers = {}, writes = [], vibrations = [], pans = [];
    const game = newGame();
    let over, frame;
    const ui = {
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
      createGame: () => game, hasTarget,
      createDoiMay: () => ({ dang: false, trongTran: false, phia: 1, phong: null, moBangLink: noop, choiLai: noop, roi: noop, dung: noop, tiep: noop, hud: noop, ghiKet: noop }), Vector3: Vector, Quaternion: Vector,
      createUI: () => ui, createCamera: () => ({ start: () => true }),
      createOrientation: () => ({ requestPermission: noop, beginMatch: noop, update: () => ({}) }),
      createAudio: () => ({ unlock: noop, handleEvent: (ev, pan) => { if (ev.x) pans.push(pan); } }),
      createView: () => ({ camera: { quaternion: new Vector() }, resize: noop,
        onCue: noop, handleEvent: noop, render: noop, reset: noop }),
      requestAnimationFrame: fn => { frame = fn; },
    });
    await handlers.start();
    assert.equal(game.state.wave, wave);
    game.start({ wave: 2 });
    await handlers.restart();
    assert.equal(game.state.wave, wave);
    game.drainEvents = () => [
      ...['dragonBreath','dragonPart','dragonPhase'].map(type => ({ type, x: 3, y: 0, z: -4 })),
      { type: 'gameOver', won: wave === 10 },
    ];
    frame(1);
    assert.equal(over.won, wave === 10);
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
