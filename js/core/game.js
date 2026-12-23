const MAG_SIZE = 20;
const MAX_HP = 100;
const RELOAD_SECONDS = 1.35;
const WAVE_BREAK_SECONDS = 2.5;
const SHOT_RANGE = 30;
const NO_EVENTS = Object.freeze([]);
const DEG = Math.PI / 180;

const TYPES = {
  scout: { hp: 1, radius: 0.42, speed: 0.16, charge: 2.1, damage: 8, points: 100 },
  gunner: { hp: 2, radius: 0.56, speed: 0.12, charge: 1.8, damage: 11, points: 180 },
  tank: { hp: 4, radius: 0.75, speed: 0.08, charge: 2.3, damage: 15, points: 300 },
  boss: { hp: 20, radius: 1.45, speed: 0.055, charge: 2.2, damage: 22, points: 1500 },
};

function hitDistance(dir, target, aiming) {
  const projection = dir.x * target.x + dir.y * target.y + dir.z * target.z;
  if (projection <= 0 || target.dead) return Infinity;
  const radius = target.radius + projection * (aiming ? 0.008 : 0.018);
  const offsetSq = target.x ** 2 + target.y ** 2 + target.z ** 2 - projection ** 2;
  if (offsetSq > radius ** 2) return Infinity;
  const distance = Math.max(0, projection - Math.sqrt(Math.max(0, radius ** 2 - offsetSq)));
  return distance <= SHOT_RANGE ? distance : Infinity;
}

export function hasTarget(state, dir) {
  for (const drone of state.drones) {
    if (hitDistance(dir, drone, state.aiming) < Infinity) return true;
  }
  for (const bolt of state.bolts) {
    if (hitDistance(dir, bolt, state.aiming) < Infinity) return true;
  }
  return false;
}

function removeDead(list) {
  let next = 0;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].dead) list[next++] = list[i];
  }
  list.length = next;
}

export function createGame({ rng = Math.random } = {}) {
  const state = {
    phase: 'menu', hp: MAX_HP, maxHp: MAX_HP, ammo: MAG_SIZE, magSize: MAG_SIZE,
    reloading: false, reloadT: 0, aiming: false, wave: 0, waveBreak: 0,
    score: 0, combo: 0, kills: 0, shots: 0, hits: 0, best: 0, time: 0,
    drones: [], bolts: [], pickups: [],
  };
  let events = [];
  let nextId = 1;
  let reloadElapsed = 0;
  const movement = new WeakMap();
  const projectiles = new WeakMap();

  function eventAt(type, entity, extra = {}) {
    events.push({ type, id: entity.id, x: entity.x, y: entity.y, z: entity.z, ...extra });
  }

  function spawnDrone(type, yaw, pitch, distance) {
    const stats = TYPES[type];
    const horizontal = distance * Math.cos(pitch);
    const drone = {
      id: nextId++, type, x: horizontal * Math.sin(yaw), y: distance * Math.sin(pitch),
      z: -horizontal * Math.cos(yaw), vx: 0, vy: 0, vz: 0, radius: stats.radius,
      hp: stats.hp, maxHp: stats.hp, charging: 0, flash: 0, dead: false,
    };
    movement.set(drone, {
      yaw, pitch, distance, baseDistance: distance, direction: rng() < 0.5 ? -1 : 1,
      phase: rng() * Math.PI * 2, cooldown: 2.5 + rng() * 3,
    });
    state.drones.push(drone);
  }

  function spawnWave() {
    state.wave++;
    const wave = state.wave;
    const boss = wave % 5 === 0;
    const count = Math.min(16, wave + 2);
    for (let i = 0; i < count; i++) {
      const type = i === 0 && boss ? 'boss'
        : wave >= 3 && i % 5 === 4 ? 'tank'
          : wave >= 2 && i % 3 === 2 ? 'gunner' : 'scout';
      const spread = Math.min(175, 22 + (wave - 1) * 22) * DEG;
      const yaw = i === 0 && boss ? 0 : (2 * i / (count - 1) - 1) * spread;
      const pitch = (rng() * (wave === 1 ? 10 : 34) - 5) * DEG;
      spawnDrone(type, yaw, pitch, type === 'boss' ? 11 : 6 + rng() * 5);
    }
    events.push({ type: 'waveStart', wave, boss });
  }

  function start() {
    events = [];
    Object.assign(state, {
      phase: 'playing', hp: MAX_HP, ammo: MAG_SIZE, reloading: false, reloadT: 0,
      aiming: false, wave: 0, waveBreak: 0, score: 0, combo: 0, kills: 0,
      shots: 0, hits: 0, time: 0,
    });
    state.drones.length = state.bolts.length = state.pickups.length = 0;
    reloadElapsed = 0;
    spawnWave();
  }

  function pause() {
    if (state.phase === 'playing') {
      state.phase = 'paused';
      state.aiming = false;
    }
  }

  function resume() {
    if (state.phase === 'paused') state.phase = 'playing';
  }

  function setAiming(value) {
    state.aiming = state.phase === 'playing' && Boolean(value);
  }

  function reload() {
    if (state.phase !== 'playing' || state.reloading || state.ammo === MAG_SIZE) return;
    state.reloading = true;
    state.reloadT = reloadElapsed = 0;
    events.push({ type: 'reloadStart' });
  }

  function clearWave() {
    if (state.drones.length || state.waveBreak || state.phase !== 'playing') return;
    state.bolts.length = 0;
    state.hp = Math.min(MAX_HP, state.hp + 18);
    state.waveBreak = WAVE_BREAK_SECONDS;
    events.push({ type: 'waveClear', wave: state.wave });
  }

  function fire(dir) {
    if (state.phase !== 'playing') return;
    if (state.ammo === 0) {
      events.push({ type: 'empty' });
      reload();
      return;
    }
    if (state.reloading) return;

    state.ammo--;
    state.shots++;
    let nearest = Infinity;
    let hit = null;
    for (const drone of state.drones) {
      const distance = hitDistance(dir, drone, state.aiming);
      if (distance < nearest) {
        nearest = distance;
        hit = drone;
      }
    }
    for (const bolt of state.bolts) {
      const distance = hitDistance(dir, bolt, state.aiming);
      if (distance < nearest) {
        nearest = distance;
        hit = bolt;
      }
    }
    const distance = hit ? nearest : SHOT_RANGE;
    events.push({ type: 'shot', hit: Boolean(hit), x: dir.x * distance, y: dir.y * distance, z: dir.z * distance });
    if (!hit) {
      state.combo = 0;
    } else {
      state.hits++;
      if ('type' in hit) {
        hit.hp = Math.max(0, hit.hp - 1);
        hit.flash = 1;
        eventAt('droneHit', hit);
        if (hit.hp === 0) {
          hit.dead = true;
          state.kills++;
          state.combo++;
          const points = Math.round(TYPES[hit.type].points * (1 + Math.min(10, state.combo - 1) * 0.1));
          state.score += points;
          eventAt('droneDown', hit, { droneType: hit.type, points, combo: state.combo });
          removeDead(state.drones);
          clearWave();
        }
      } else {
        hit.dead = true;
        state.score += 25;
        events.push({ type: 'boltDown', x: hit.x, y: hit.y, z: hit.z });
        removeDead(state.bolts);
      }
    }
    if (state.ammo === 0) reload();
  }

  function launchBolt(drone, stats) {
    const distance = Math.hypot(drone.x, drone.y, drone.z);
    const speed = 5.5 + Math.min(3, state.wave * 0.25);
    const bolt = {
      id: nextId++, x: drone.x, y: drone.y, z: drone.z,
      vx: -drone.x / distance * speed, vy: -drone.y / distance * speed,
      vz: -drone.z / distance * speed, radius: 0.18, dead: false,
    };
    projectiles.set(bolt, { damage: stats.damage, x: drone.x, y: drone.y, z: drone.z });
    state.bolts.push(bolt);
    eventAt('droneFire', drone);
  }

  function endGame() {
    const newBest = state.score > state.best;
    state.best = Math.max(state.score, state.best);
    state.phase = 'over';
    state.aiming = false;
    events.push({ type: 'gameOver', score: state.score, best: state.best, newBest });
  }

  function tick(dt) {
    state.time += dt;
    if (state.reloading) {
      reloadElapsed += dt;
      state.reloadT = Math.min(1, reloadElapsed / RELOAD_SECONDS);
      if (reloadElapsed >= RELOAD_SECONDS) {
        state.ammo = MAG_SIZE;
        state.reloading = false;
        state.reloadT = 0;
        events.push({ type: 'reloadEnd' });
      }
    }
    if (state.waveBreak > 0) {
      state.waveBreak = Math.max(0, state.waveBreak - dt);
      if (state.waveBreak === 0) spawnWave();
      return;
    }

    let charging = 0;
    for (const drone of state.drones) if (drone.charging > 0) charging++;
    for (const drone of state.drones) {
      const motion = movement.get(drone);
      const stats = TYPES[drone.type];
      const speed = stats.speed * (1 + Math.min(0.85, (state.wave - 1) * 0.065));
      motion.yaw += motion.direction * speed * dt * (drone.charging ? 0.45 : 1);
      const sway = Math.sin(state.time * 0.9 + motion.phase);
      const pitch = Math.max(-15 * DEG, Math.min(45 * DEG, motion.pitch + sway * 6 * DEG));
      motion.distance = Math.max(4, Math.min(14, motion.baseDistance + sway * 0.65));
      const oldX = drone.x, oldY = drone.y, oldZ = drone.z;
      const horizontal = motion.distance * Math.cos(pitch);
      drone.x = horizontal * Math.sin(motion.yaw);
      drone.y = motion.distance * Math.sin(pitch);
      drone.z = -horizontal * Math.cos(motion.yaw);
      drone.vx = (drone.x - oldX) / dt;
      drone.vy = (drone.y - oldY) / dt;
      drone.vz = (drone.z - oldZ) / dt;
      drone.flash = Math.max(0, drone.flash - dt * 5);

      if (drone.charging > 0) {
        drone.charging += dt / Math.max(0.85, stats.charge - (state.wave - 1) * 0.045);
        if (drone.charging >= 1) {
          launchBolt(drone, stats);
          drone.charging = 0;
          charging--;
          motion.cooldown = Math.max(0.8, 3.4 - state.wave * 0.12) + rng() * 2;
        }
      } else {
        motion.cooldown -= dt;
        if (motion.cooldown <= 0 && charging < 2) {
          drone.charging = 0.001;
          charging++;
          eventAt('droneCharge', drone);
        }
      }
    }

    for (const bolt of state.bolts) {
      const distance = Math.hypot(bolt.x, bolt.y, bolt.z);
      if (distance <= Math.hypot(bolt.vx, bolt.vy, bolt.vz) * dt + 0.25) {
        bolt.dead = true;
        const source = projectiles.get(bolt);
        state.hp = Math.max(0, state.hp - source.damage);
        state.combo = 0;
        events.push({ type: 'playerHit', damage: source.damage, x: source.x, y: source.y, z: source.z });
        if (state.hp === 0) {
          endGame();
          break;
        }
      } else {
        bolt.x += bolt.vx * dt;
        bolt.y += bolt.vy * dt;
        bolt.z += bolt.vz * dt;
      }
    }
    removeDead(state.bolts);
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    while (dt > 0 && state.phase === 'playing') {
      const slice = Math.min(0.05, dt);
      tick(slice);
      dt -= slice;
    }
  }

  function drainEvents() {
    if (events.length === 0) return NO_EVENTS;
    const drained = events;
    events = [];
    return drained;
  }

  return { state, start, pause, resume, setAiming, reload, fire, step, drainEvents };
}
