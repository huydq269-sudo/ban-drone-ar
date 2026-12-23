export const MAG_SIZE = 20;
const MAX_HP = 100;
export const RELOAD_SECONDS = 1.35;
const WAVE_BREAK_SECONDS = 2.5;
const SHOT_RANGE = 30;
// Hai nguoi: dong doi dung ben phai chu phong, hai may cung quay mot huong
export const CHO_DUNG = Object.freeze({ x: 1.5, y: -0.2, z: 0 });
export const HOI_SINH = 8;
const GOC = Object.freeze({ x: 0, y: 0, z: 0 });
const NO_EVENTS = Object.freeze([]);
const DEG = Math.PI / 180;

const TYPES = {
  scout: { hp: 1, radius: 0.42, speed: 0.16, charge: 2.1, damage: 8, points: 100 },
  gunner: { hp: 2, radius: 0.56, speed: 0.12, charge: 1.8, damage: 11, points: 180 },
  tank: { hp: 4, radius: 0.75, speed: 0.08, charge: 2.3, damage: 15, points: 300 },
  boss: { hp: 20, radius: 1.45, speed: 0.055, charge: 2.2, damage: 22, points: 1500 },
  dragon: { hp: 340, radius: 3.6, damage: 9, points: 10000 },
};

const ZONES = [
  { part: 'core', x: 0, y: 0.15, z: 1, radius: 0.48, dmg: 3 },
  { part: 'head', x: 0, y: 2.35, z: 1.35, radius: 0.62, dmg: 2 },
  { part: 'wingL', x: -2.5, y: 1.35, z: -0.2, radius: 0.7, dmg: 2, wing: 'L' },
  { part: 'wingR', x: 2.5, y: 1.35, z: -0.2, radius: 0.7, dmg: 2, wing: 'R' },
  { part: 'body', x: 0, y: -0.1, z: 0.1, radius: 1.35, dmg: 1 },
  { part: 'legs', x: 0, y: -1.9, z: 0.1, radius: 1, dmg: 1 },
];

function dragonDistance(dir, d, result) {
  if (d.dead) return Infinity;
  const c = Math.cos(d.facing), s = Math.sin(d.facing);
  let best = Infinity, damage = 0;
  for (let i = 0; i < ZONES.length; i++) {
    const zone = ZONES[i];
    const dmg = zone.wing && !d.wings[zone.wing] ? 1 : zone.dmg;
    if (dmg < damage) continue;
    const x = d.x + zone.x * c + zone.z * s;
    const y = d.y + zone.y;
    const z = d.z - zone.x * s + zone.z * c;
    const t = dir.x * x + dir.y * y + dir.z * z;
    const h2 = zone.radius ** 2 - (x*x + y*y + z*z - t*t);
    if (t <= 0 || h2 < 0) continue;
    const distance = t - Math.sqrt(h2);
    if (distance > SHOT_RANGE || (dmg === damage && distance >= best)) continue;
    if (!result) return distance;
    best = distance;
    damage = dmg;
    result.zone = zone;
    result.dmg = dmg;
  }
  return best;
}

function hitDistance(dir, target, aiming) {
  const projection = dir.x * target.x + dir.y * target.y + dir.z * target.z;
  if (projection <= 0 || target.dead) return Infinity;
  const radius = target.radius + projection * (aiming ? 0.008 : 0.018);
  const offsetSq = target.x ** 2 + target.y ** 2 + target.z ** 2 - projection ** 2;
  if (offsetSq > radius ** 2) return Infinity;
  const distance = Math.max(0, projection - Math.sqrt(Math.max(0, radius ** 2 - offsetSq)));
  return distance <= SHOT_RANGE ? distance : Infinity;
}

/** Muc tieu gan nhat tren duong ngam. May khach cung dung ham nay de tu tinh trung theo dung hinh dang thay. */
export function findHit(state, dir, impact = {}) {
  let nearest = Infinity, hit = null;
  for (const drone of state.drones) {
    const distance = drone.type === 'dragon' ? dragonDistance(dir, drone, impact) : hitDistance(dir, drone, state.aiming);
    if (distance < nearest) { nearest = distance; hit = drone; }
  }
  for (const bolt of state.bolts) {
    const distance = hitDistance(dir, bolt, state.aiming);
    if (distance < nearest) { nearest = distance; hit = bolt; }
  }
  impact.hit = hit;
  impact.distance = hit ? nearest : SHOT_RANGE;
  return impact;
}

export function hasTarget(state, dir) {
  for (let i = 0; i < state.drones.length; i++) {
    const d = state.drones[i];
    if ((d.type === 'dragon' ? dragonDistance(dir, d) : hitDistance(dir, d, state.aiming)) < Infinity) return true;
  }
  for (let i = 0; i < state.bolts.length; i++) {
    if (hitDistance(dir, state.bolts[i], state.aiming) < Infinity) return true;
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
    drones: [], bolts: [], pickups: [], won: false, ban: null, guc: 0,
  };
  let events = [];
  let nextId = 1;
  let reloadElapsed = 0;
  let finale = 0;
  const impact = {};
  let luotNham = 0;
  let theFire = 0;
  const movement = new WeakMap();
  const projectiles = new WeakMap();

  // Tran hai nguoi: ghi ro viec nay cua ai (0 chu phong, 1 dong doi). Choi mot minh thi su kien y nhu cu.
  const cua = (nguoi) => (state.ban ? { ai: nguoi === state ? 0 : 1 } : {});
  const caHai = () => (state.ban ? [state, state.ban] : [state]);
  const hoi = (mau) => { for (const n of caHai()) if (!n.guc) n.hp = Math.min(MAX_HP, n.hp + mau); };

  function eventAt(type, entity, extra = {}) {
    events.push({ type, id: entity.id, x: entity.x, y: entity.y, z: entity.z, ...extra });
  }

  function spawnDrone(type, yaw, pitch, distance) {
    const stats = TYPES[type];
    const mau = !state.ban ? stats.hp : type === 'dragon' ? Math.round(stats.hp * 1.7) : type === 'boss' ? Math.round(stats.hp * 1.6) : stats.hp;
    const horizontal = distance * Math.cos(pitch);
    const drone = {
      id: nextId++, type, x: horizontal * Math.sin(yaw), y: distance * Math.sin(pitch),
      z: -horizontal * Math.cos(yaw), vx: 0, vy: 0, vz: 0, radius: stats.radius,
      hp: mau, maxHp: mau, charging: 0, flash: 0, dead: false,
    };
    const motion = {
      yaw, pitch, distance, baseDistance: distance, direction: rng() < 0.5 ? -1 : 1,
      phase: rng() * Math.PI * 2, cooldown: 2.5 + rng() * 3,
    };
    if (type === 'dragon') {
      Object.assign(drone, { facing: 0, phase: 1, stagger: 0, wings: { L: 1, R: 1 } });
      Object.assign(motion, { cooldown: breathDelay(1), weakDamage: 0, remaining: 0, interval: 0 });
    }
    movement.set(drone, motion);
    state.drones.push(drone);
  }

  function escorts(phase) {
    if (state.drones.length < 4) spawnDrone(phase === 3 ? 'gunner' : 'scout', -0.65, 0.12, 8);
    if (state.drones.length < 4) spawnDrone('scout', 0.65, 0.12, 8);
  }

  function spawnWave() {
    state.wave++;
    const wave = state.wave;
    if (wave === 10) {
      spawnDrone('dragon', 0, 0, 11);
      escorts(1);
      events.push({ type: 'waveStart', wave, boss: true, dragon: true });
      return;
    }
    const boss = wave === 5;
    const count = Math.min(16, state.ban ? Math.round((wave + 2) * 1.5) : wave + 2);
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

  function start({ wave = 1, haiNguoi = false } = {}) {
    if (!Number.isInteger(wave) || wave < 1 || wave > 10) wave = 1;
    events = [];
    Object.assign(state, {
      phase: 'playing', hp: MAX_HP, ammo: MAG_SIZE, reloading: false, reloadT: 0,
      aiming: false, wave: wave - 1, waveBreak: 0, score: 0, combo: 0, kills: 0, won: false,
      shots: 0, hits: 0, time: 0, guc: 0,
      ban: haiNguoi ? { hp: MAX_HP, maxHp: MAX_HP, guc: 0, combo: 0, kills: 0, shots: 0, hits: 0, ammo: MAG_SIZE, reloading: false, aiming: false } : null,
    });
    luotNham = 0;
    theFire = 4;
    state.drones.length = state.bolts.length = state.pickups.length = 0;
    reloadElapsed = 0;
    finale = 0;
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
    state.aiming = state.phase === 'playing' && !state.guc && Boolean(value);
  }

  function reload() {
    if (finale || state.phase !== 'playing' || state.guc || state.reloading || state.ammo === MAG_SIZE) return;
    state.reloading = true;
    state.reloadT = reloadElapsed = 0;
    events.push({ type: 'reloadStart' });
  }

  function clearWave() {
    if (state.drones.length || state.waveBreak || state.phase !== 'playing') return;
    state.bolts.length = 0;
    for (const n of caHai()) if (n.guc) dungDay(n);
    hoi(18);
    state.waveBreak = WAVE_BREAK_SECONDS;
    events.push({ type: 'waveClear', wave: state.wave });
  }

  function fire(dir) {
    if (finale || state.phase !== 'playing' || state.guc) return;
    if (state.ammo === 0) {
      events.push({ type: 'empty' });
      reload();
      return;
    }
    if (state.reloading) return;

    state.ammo--;
    findHit(state, dir, impact);
    const { hit, distance } = impact;
    anDan(state, hit, dir.x * distance, dir.y * distance, dir.z * distance);
    if (state.ammo === 0) reload();
  }

  /**
   * Phat ban cua dong doi, may ben kia da tu tinh trung theo hinh ho dang thay.
   * { id, part, x, y, z }: id bo trong la ban truot. Muc tieu da mat thi tinh la truot.
   */
  function fireBan({ id = null, part = null, x, y, z }) {
    const n = state.ban;
    if (!n || finale || state.phase !== 'playing' || n.guc || theFire < 1 || ![x, y, z].every(Number.isFinite)) return;
    theFire--;
    const hit = id === null ? null : state.drones.find(d => d.id === id && !d.dead) ?? state.bolts.find(b => b.id === id && !b.dead) ?? null;
    if (hit?.type === 'dragon') {
      const zone = ZONES.find(v => v.part === part) ?? ZONES[4];
      impact.zone = zone;
      impact.dmg = zone.wing && !hit.wings[zone.wing] ? 1 : zone.dmg;
    }
    anDan(n, hit, x, y, z);
  }

  function anDan(n, hit, x, y, z) {
    n.shots++;
    events.push({ type: 'shot', hit: Boolean(hit), x, y, z, ...cua(n) });
    if (!hit) {
      n.combo = 0;
      return;
    }
    n.hits++;
    if (!('type' in hit)) {
      hit.dead = true;
      state.score += 25;
      events.push({ type: 'boltDown', x: hit.x, y: hit.y, z: hit.z, ...cua(n), ...(state.ban ? { id: hit.id, di: hit.di } : {}) });
      removeDead(state.bolts);
      return;
    }
    const dragon = hit.type === 'dragon';
    hit.hp = Math.max(0, hit.hp - (dragon ? impact.dmg : 1));
    hit.flash = 1;
    if (dragon) hitDragon(hit, n, x, y, z);
    else eventAt('droneHit', hit, cua(n));
    if (hit.hp > 0) return;
    hit.dead = true;
    n.kills++;
    n.combo++;
    const points = dragon ? TYPES.dragon.points
      : Math.round(TYPES[hit.type].points * (1 + Math.min(10, n.combo - 1) * 0.1));
    state.score += points;
    eventAt('droneDown', hit, { droneType: hit.type, points, combo: n.combo, ...cua(n) });
    if (dragon) {
      state.drones.length = state.bolts.length = 0;
      finale = 2.6;
      return;
    }
    removeDead(state.drones);
    clearWave();
  }

  function breathDelay(phase) {
    return phase === 3 ? 3.5 + rng() * 1.5 : 5 + rng() * 2;
  }

  function hitDragon(d, n, x, y, z) {
    const m = movement.get(d);
    const { zone: { part, wing }, dmg } = impact;
    events.push({ type: 'droneHit', id: d.id, x, y, z, part, dmg, crit: dmg >= 2, ...cua(n) });
    let stun = false;
    if (wing && d.wings[wing] > 0) {
      d.wings[wing] = Math.max(0, d.wings[wing] - dmg / (state.ban ? 24 : 16));
      if (!d.wings[wing]) {
        state.score += 500;
        events.push({ type: 'dragonPart', id: d.id, x, y, z, part });
        stun = true;
      }
    }
    if (!d.hp) return;
    if (d.charging && (part === 'core' || part === 'head')) {
      m.weakDamage += dmg;
      stun = m.weakDamage >= (state.ban ? 15 : 9);
    }
    while (d.phase < 3 && d.hp <= d.maxHp * (d.phase === 1 ? 0.66 : 0.33)) {
      d.phase++;
      if (d.phase === 2) hoi(25);
      else if (m.cooldown > 0) m.cooldown = Math.min(m.cooldown, breathDelay(3));
      eventAt('dragonPhase', d, { phase: d.phase });
      escorts(d.phase);
    }
    if (stun) {
      d.stagger = 1;
      d.charging = m.remaining = 0;
      m.cooldown = breathDelay(d.phase);
      eventAt('dragonStagger', d);
    }
  }

  function tickDragon(d, m, dt, charging) {
    const yaw = 0.14 * Math.sin(state.time * 0.24);
    const x = 11 * Math.sin(yaw), z = -11 * Math.cos(yaw);
    d.vx = (x - d.x) / dt;
    d.vz = (z - d.z) / dt;
    d.x = x;
    d.z = z;
    d.facing = Math.atan2(-x, -z);
    if (d.stagger > 0) {
      d.stagger = Math.max(0, d.stagger - dt / 1.6);
      return;
    }
    if (m.remaining) {
      m.interval -= dt;
      if (m.interval > 1e-9) return;
    } else if (d.charging) {
      d.charging += dt / m.duration;
      if (d.charging < 1) return;
      d.charging = 0;
      m.remaining = m.count = 2 + d.phase;
      m.interval = 0;
    } else {
      m.cooldown -= dt;
      if (m.cooldown <= 1e-9 && charging < (state.ban ? 3 : 2)) {
        d.charging = 1e-9;
        m.duration = d.phase === 3 ? 1.7 : 2.2;
        m.weakDamage = 0;
        eventAt('dragonCharge', d);
      }
      return;
    }
    const spread = (m.remaining - (m.count + 1) / 2) * 0.14;
    launchBolt(d, TYPES.dragon, spread, m.remaining === m.count);
    m.interval += 0.22;
    if (--m.remaining === 0) m.cooldown = breathDelay(d.phase);
  }

  // Chia deu dan cho hai nguoi, bo qua nguoi dang guc
  function chonNguoi() {
    if (!state.ban || state.ban.guc) return 0;
    if (state.guc) return 1;
    return luotNham++ % 2;
  }

  function dungDay(n) {
    n.guc = 0;
    n.hp = 50;
    events.push({ type: 'dungDay', ...cua(n) });
  }

  function launchBolt(drone, stats, spread = 0, first = false) {
    const fire = drone.type === 'dragon';
    const x = drone.x + (fire ? 2 * Math.sin(drone.facing) : 0);
    const y = drone.y + (fire ? 2.15 : 0);
    const z = drone.z + (fire ? 2 * Math.cos(drone.facing) : 0);
    const nham = chonNguoi(), dich = nham ? CHO_DUNG : GOC;
    const dx = x - dich.x, dy = y - dich.y, dz = z - dich.z;
    const distance = Math.hypot(dx, dy, dz);
    const speed = (5.5 + Math.min(3, state.wave * 0.25)) * (fire ? 0.85 : 1);
    const bolt = {
      id: nextId++, x, y, z,
      vx: -dx / distance * speed, vy: -dy / distance * speed,
      vz: -dz / distance * speed, radius: fire ? 0.3 : 0.18, dead: false,
    };
    if (state.ban) { bolt.nham = nham; bolt.di = 0; }
    const source = { damage: stats.damage, x, y, z, distance };
    if (fire) {
      bolt.kind = 'fire';
      source.spread = spread;
      source.speed = speed;
      if (first) eventAt('dragonBreath', drone, { x, y, z });
    } else eventAt('droneFire', drone);
    projectiles.set(bolt, source);
    state.bolts.push(bolt);
  }

  function endGame(won = false) {
    const newBest = state.score > state.best;
    state.best = Math.max(state.score, state.best);
    state.phase = 'over';
    state.won = won;
    state.aiming = false;
    events.push({ type: 'gameOver', won, score: state.score, best: state.best, newBest });
  }

  function tick(dt) {
    state.time += dt;
    theFire = Math.min(4, theFire + dt * 9);
    if (finale > 0) {
      finale -= dt;
      if (finale <= 1e-9) endGame(true);
      return;
    }
    if (state.ban) for (const n of caHai()) if (n.guc && (n.guc -= dt) <= 1e-9) dungDay(n);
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
    for (let i = 0; i < state.drones.length; i++) if (state.drones[i].charging > 0) charging++;
    for (let i = 0; i < state.drones.length; i++) {
      const drone = state.drones[i];
      const motion = movement.get(drone);
      drone.flash = Math.max(0, drone.flash - dt * 5);
      if (drone.type === 'dragon') {
        if (drone.charging) charging--;
        tickDragon(drone, motion, dt, charging);
        if (drone.charging) charging++;
        continue;
      }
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
        if (motion.cooldown <= 0 && charging < (state.ban ? 3 : 2)) {
          drone.charging = 0.001;
          charging++;
          eventAt('droneCharge', drone);
        }
      }
    }

    for (let i = 0; i < state.bolts.length; i++) {
      const bolt = state.bolts[i];
      const dich = bolt.nham ? CHO_DUNG : GOC, bx = bolt.x - dich.x, by = bolt.y - dich.y, bz = bolt.z - dich.z;
      const distance = Math.hypot(bx, by, bz);
      if (state.ban) bolt.di = Math.max(0, Math.min(1, 1 - distance / projectiles.get(bolt).distance));
      if (bolt.kind === 'fire') {
        // Fade the lateral component so every path converges on the player.
        const source = projectiles.get(bolt);
        const side = source.spread * distance / source.distance;
        const scale = source.speed / Math.hypot(1, side);
        const horizontal = Math.hypot(bx, bz);
        bolt.vx = (-bx / distance - side * bz / horizontal) * scale;
        bolt.vy = -by / distance * scale;
        bolt.vz = (-bz / distance + side * bx / horizontal) * scale;
      }
      if (distance <= Math.hypot(bolt.vx, bolt.vy, bolt.vz) * dt + 0.25) {
        bolt.dead = true;
        const source = projectiles.get(bolt);
        const n = bolt.nham ? state.ban : state;
        if (n.guc) continue;
        n.hp = Math.max(0, n.hp - source.damage);
        n.combo = 0;
        events.push({ type: 'playerHit', damage: source.damage, x: source.x, y: source.y, z: source.z, ...cua(n) });
        if (n.hp === 0) {
          if (!state.ban || (n === state ? state.ban : state).guc) {
            endGame();
            break;
          }
          n.guc = HOI_SINH;
          if (n === state) { state.aiming = state.reloading = false; state.reloadT = 0; state.ammo = MAG_SIZE; }
          events.push({ type: 'guc', giay: HOI_SINH, ...cua(n) });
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
    while (dt > 1e-12 && state.phase === 'playing') {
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

  /** Dong doi roi han: choi tiep mot minh, tran giu nguyen */
  function boBan() {
    if (!state.ban) return;
    if (state.guc) dungDay(state);
    state.ban = null;
    for (const b of state.bolts) if (b.nham) b.dead = true;
    removeDead(state.bolts);
  }

  return { state, start, pause, resume, setAiming, reload, fire, fireBan, boBan, step, drainEvents };
}
