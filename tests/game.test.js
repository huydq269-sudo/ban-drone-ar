import test from 'node:test';
import assert from 'node:assert/strict';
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
