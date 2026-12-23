import * as THREE from 'three';

const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Fully pooled VFX system (zero per-frame heap allocation):
 * - Player shot tracers
 * - Enemy plasma bolts synced by id
 * - Sparks & metallic debris chunks
 * - Explosion flashes & shockwave rings
 * - Floating score popups (pooled CanvasTextures)
 */
export function createFXManager(scene, textures) {
  // ---------------- 1. TRACERS ----------------
  const tracerGeo = new THREE.CylinderGeometry(0.012, 0.02, 1, 6, 1, true);
  tracerGeo.rotateX(Math.PI * 0.5);

  const tracers = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd275,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(tracerGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    tracers.push({ mesh, mat, active: false, life: 0, maxLife: 0.095 });
  }
  let tracerCursor = 0;

  function spawnTracer(startVec, endX, endY, endZ, hit) {
    const t = tracers[tracerCursor];
    tracerCursor = (tracerCursor + 1) % tracers.length;

    _vStart.copy(startVec);
    _vEnd.set(endX, endY, endZ);
    const dist = _vStart.distanceTo(_vEnd);
    if (dist < 0.05) return;

    _vMid.addVectors(_vStart, _vEnd).multiplyScalar(0.5);
    t.mesh.position.copy(_vMid);
    t.mesh.lookAt(_vEnd);
    t.mesh.scale.set(hit ? 1.35 : 0.9, hit ? 1.35 : 0.9, dist);
    t.mat.color.setHex(hit ? 0xffe49c : 0xf5a623);
    t.mat.opacity = 0.95;
    t.mesh.visible = true;
    t.active = true;
    t.life = 0;
    t.maxLife = hit ? 0.1 : 0.075;
  }

  // ---------------- 2. ENEMY BOLTS (SYNCED BY ID) ----------------
  const boltCoreGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const boltRingGeo = new THREE.TorusGeometry(0.68, 0.11, 6, 14);
  const boltTailGeo = new THREE.ConeGeometry(0.32, 1.9, 8, 1, true);
  boltTailGeo.rotateX(-Math.PI * 0.5);
  boltTailGeo.translate(0, 0, -0.95);

  const boltCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff0e6 });
  const boltRingMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const boltTailMat = new THREE.MeshBasicMaterial({
    color: 0xff453a,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const boltAuraMat = new THREE.SpriteMaterial({
    map: textures.glowThreat,
    color: 0xff453a,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const boltPool = [];
  const activeBolts = new Map();
  let boltSyncStamp = 0;

  function makeBoltMesh() {
    const root = new THREE.Group();
    const core = new THREE.Mesh(boltCoreGeo, boltCoreMat);
    root.add(core);

    const ring = new THREE.Mesh(boltRingGeo, boltRingMat);
    root.add(ring);

    const tail = new THREE.Mesh(boltTailGeo, boltTailMat);
    root.add(tail);

    const aura = new THREE.Sprite(boltAuraMat);
    aura.scale.setScalar(2.4);
    root.add(aura);

    root.visible = false;
    return { root, ring, syncStamp: 0 };
  }

  for (let i = 0; i < 20; i++) boltPool.push(makeBoltMesh());

  function syncBolts(bolts, dt) {
    boltSyncStamp++;
    if (bolts && bolts.length > 0) {
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        if (!b || b.dead) continue;
        let entry = activeBolts.get(b.id);
        if (!entry) {
          entry = boltPool.length > 0 ? boltPool.pop() : makeBoltMesh();
          entry.root.visible = true;
          scene.add(entry.root);
          activeBolts.set(b.id, entry);
        }
        entry.syncStamp = boltSyncStamp;
        entry.root.position.set(b.x, b.y, b.z);
        const r = b.radius > 0.04 ? b.radius : 0.22;
        // Thu nhỏ khi sát camera để viên đạn không phủ kín màn hình
        const near = Math.min(1, Math.sqrt(b.x * b.x + b.y * b.y + b.z * b.z) / 2.5);
        entry.root.scale.setScalar(r * near);

        // Align tail along velocity vector
        const vx = b.vx || 0;
        const vy = b.vy || 0;
        const vz = b.vz || 0;
        const speedSq = vx * vx + vy * vy + vz * vz;
        if (speedSq > 0.0001) {
          _vEnd.set(b.x + vx, b.y + vy, b.z + vz);
          entry.root.lookAt(_vEnd);
        }
        entry.ring.rotation.z += dt * 11;
        entry.ring.rotation.x += dt * 6;
      }
    }

    // Release vanished or dead bolts without allocation
    for (const [id, entry] of activeBolts) {
      if (entry.syncStamp !== boltSyncStamp) {
        entry.root.visible = false;
        scene.remove(entry.root);
        boltPool.push(entry);
        activeBolts.delete(id);
      }
    }
  }

  // ---------------- 3. SPARKS ----------------
  const sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.34);
  const sparkMatAmber = new THREE.MeshBasicMaterial({
    color: 0xffca57,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkMatRed = new THREE.MeshBasicMaterial({
    color: 0xff5245,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const sparks = [];
  for (let i = 0; i < 140; i++) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMatAmber);
    mesh.visible = false;
    scene.add(mesh);
    sparks.push({
      mesh,
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 0.35,
      scale: 1,
    });
  }
  let sparkCursor = 0;

  function spawnSparks(x, y, z, count, speed, isRed) {
    const mat = isRed ? sparkMatRed : sparkMatAmber;
    for (let i = 0; i < count; i++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % sparks.length;

      // Uniform spherical burst
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const rad = Math.sqrt(1 - u * u);
      const spd = speed * (0.45 + Math.random() * 0.85);

      s.x = x;
      s.y = y;
      s.z = z;
      s.vx = rad * Math.cos(theta) * spd;
      s.vy = u * spd + 1.1;
      s.vz = rad * Math.sin(theta) * spd;
      s.life = 0;
      s.maxLife = 0.22 + Math.random() * 0.32;
      s.scale = 0.75 + Math.random() * 0.9;
      s.active = true;
      s.mesh.material = mat;
      s.mesh.position.set(x, y, z);
      s.mesh.scale.setScalar(s.scale);
      s.mesh.visible = true;
    }
  }

  // ---------------- 4. DEBRIS CHUNKS ----------------
  const debrisGeoA = new THREE.DodecahedronGeometry(0.11, 0);
  const debrisGeoB = new THREE.BoxGeometry(0.2, 0.045, 0.14);
  const debrisMatDark = new THREE.MeshStandardMaterial({
    color: 0x202731,
    metalness: 0.78,
    roughness: 0.38,
    emissive: 0x3a1804,
    emissiveIntensity: 0.45,
  });
  const debrisMatHot = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.82,
    roughness: 0.32,
    emissive: 0xf57c1f,
    emissiveIntensity: 0.85,
  });

  const debris = [];
  for (let i = 0; i < 72; i++) {
    const mesh = new THREE.Mesh(
      i % 2 === 0 ? debrisGeoA : debrisGeoB,
      i % 3 === 0 ? debrisMatHot : debrisMatDark
    );
    mesh.visible = false;
    scene.add(mesh);
    debris.push({
      mesh,
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      life: 0, maxLife: 0.8,
      baseScale: 1,
    });
  }
  let debrisCursor = 0;

  function spawnDebris(x, y, z, count, speed, scaleMul) {
    for (let i = 0; i < count; i++) {
      const d = debris[debrisCursor];
      debrisCursor = (debrisCursor + 1) % debris.length;

      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const rad = Math.sqrt(1 - u * u);
      const spd = speed * (0.4 + Math.random() * 0.9);

      d.x = x;
      d.y = y;
      d.z = z;
      d.vx = rad * Math.cos(theta) * spd;
      d.vy = u * spd + 1.8;
      d.vz = rad * Math.sin(theta) * spd;
      d.rx = (Math.random() - 0.5) * 16;
      d.ry = (Math.random() - 0.5) * 16;
      d.rz = (Math.random() - 0.5) * 16;
      d.life = 0;
      d.maxLife = 0.58 + Math.random() * 0.45;
      d.baseScale = (0.7 + Math.random() * 0.9) * scaleMul;
      d.active = true;
      d.mesh.position.set(x, y, z);
      d.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.mesh.scale.setScalar(d.baseScale);
      d.mesh.visible = true;
    }
  }

  // ---------------- 5. EXPLOSION FLASHES & SHOCKWAVE RINGS ----------------
  const flashes = [];
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.SpriteMaterial({
      map: textures.glowHot,
      color: 0xffd17a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    flashes.push({ sprite, mat, active: false, life: 0, maxLife: 0.24, maxScale: 2.2 });
  }
  let flashCursor = 0;

  const ringGeo = new THREE.RingGeometry(0.91, 1.0, 64);
  const rings = [];
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffb830,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    rings.push({ mesh, mat, active: false, life: 0, maxLife: 0.32, maxScale: 2.0 });
  }
  let ringCursor = 0;

  function spawnFlash(x, y, z, maxScale, duration, isRed) {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % flashes.length;
    f.sprite.position.set(x, y, z);
    f.mat.map = isRed ? textures.glowThreat : textures.glowHot;
    f.mat.color.setHex(isRed ? 0xff6b5c : 0xffe099);
    f.mat.opacity = 1;
    f.life = 0;
    f.maxLife = duration;
    f.maxScale = maxScale;
    f.sprite.scale.setScalar(maxScale * 0.35);
    f.sprite.visible = true;
    f.active = true;
  }

  function spawnRing(x, y, z, maxScale, duration, colorHex) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.mesh.position.set(x, y, z);
    r.mesh.lookAt(_origin);
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.7;
    r.life = 0;
    r.maxLife = duration;
    r.maxScale = maxScale;
    r.mesh.scale.setScalar(0.15);
    r.mesh.visible = true;
    r.active = true;
  }

  // ---------------- 6. FLOATING SCORE POPUPS (POOLED CANVAS TEXTURES) ----------------
  const scorePopups = [];
  for (let i = 0; i < 10; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 30;
    sprite.visible = false;
    scene.add(sprite);
    scorePopups.push({
      sprite,
      mat,
      tex,
      ctx,
      canvas,
      active: false,
      x: 0, y: 0, z: 0,
      life: 0, maxLife: 0.9,
      baseScale: 1,
    });
  }
  let scoreCursor = 0;

  function spawnScore(x, y, z, points, combo) {
    if (!points) return;
    const p = scorePopups[scoreCursor];
    scoreCursor = (scoreCursor + 1) % scorePopups.length;

    const ctx = p.ctx;
    ctx.clearRect(0, 0, 256, 80);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = combo && combo > 1 ? `+${points}  x${combo}` : `+${points}`;
    ctx.font = '900 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(9, 12, 16, 0.92)';
    ctx.strokeText(label, 128, 42);

    ctx.fillStyle = combo && combo >= 3 ? '#FFC44D' : '#F4F6F8';
    ctx.fillText(label, 128, 42);
    p.tex.needsUpdate = true;

    const dist = Math.max(3, Math.hypot(x, y, z));
    p.x = x;
    p.y = y + 0.3;
    p.z = z;
    p.life = 0;
    p.maxLife = 0.88;
    p.baseScale = dist * 0.145;
    p.sprite.position.set(p.x, p.y, p.z);
    p.sprite.scale.set(p.baseScale * 3.2, p.baseScale, 1);
    p.mat.opacity = 1;
    p.sprite.visible = true;
    p.active = true;
  }

  // ---------------- COMPOSITE EVENT BURSTS ----------------
  function spawnHitSparks(x, y, z) {
    spawnSparks(x, y, z, 9, 4.8, false);
    spawnFlash(x, y, z, 0.72, 0.11, false);
  }

  function spawnDroneExplosion(x, y, z, droneType) {
    const isBoss = droneType === 'boss';
    const isTank = droneType === 'tank';
    const scale = isBoss ? 2.15 : isTank ? 1.45 : droneType === 'gunner' ? 1.15 : 0.95;

    spawnFlash(x, y, z, 2.5 * scale, isBoss ? 0.36 : 0.24, false);
    spawnFlash(x, y, z, 1.8 * scale, 0.2, true);
    spawnRing(x, y, z, 2.2 * scale, isBoss ? 0.44 : 0.32, 0xffb830);
    if (isBoss || isTank) {
      spawnRing(x, y, z, 3.1 * scale, 0.5, 0xff453a);
    }
    spawnSparks(x, y, z, isBoss ? 36 : isTank ? 24 : 16, 6.2 * Math.sqrt(scale), false);
    spawnSparks(x, y, z, isBoss ? 18 : 8, 4.4 * Math.sqrt(scale), true);
    spawnDebris(x, y, z, isBoss ? 20 : isTank ? 13 : 9, 5.2 * Math.sqrt(scale), scale);
  }

  function spawnBoltPop(x, y, z) {
    spawnFlash(x, y, z, 1.15, 0.16, true);
    spawnRing(x, y, z, 1.05, 0.22, 0xff5245);
    spawnSparks(x, y, z, 12, 4.6, true);
  }

  function spawnEnemyMuzzle(x, y, z) {
    spawnFlash(x, y, z, 0.95, 0.13, true);
    spawnSparks(x, y, z, 5, 3.2, true);
  }

  // ---------------- PER-FRAME UPDATE (ZERO ALLOCATION) ----------------
  function update(dt) {
    // Tracers
    for (let i = 0; i < tracers.length; i++) {
      const t = tracers[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        t.mesh.visible = false;
      } else {
        const k = 1 - t.life / t.maxLife;
        t.mat.opacity = k * 0.95;
        t.mesh.scale.x = k * 1.1;
        t.mesh.scale.y = k * 1.1;
      }
    }

    // Sparks
    const drag = Math.exp(-3.6 * dt);
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vy -= 7.2 * dt;
      s.vx *= drag;
      s.vy *= drag;
      s.vz *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);

      _vDir.set(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      s.mesh.lookAt(_vDir);
      const k = 1 - s.life / s.maxLife;
      s.mesh.scale.set(s.scale * k, s.scale * k, s.scale * (0.4 + k * 0.8));
    }

    // Debris chunks
    for (let i = 0; i < debris.length; i++) {
      const d = debris[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;
      d.mesh.rotation.z += d.rz * dt;

      const t = d.life / d.maxLife;
      const shrink = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      d.mesh.scale.setScalar(Math.max(0.01, d.baseScale * shrink));
    }

    // Flashes
    for (let i = 0; i < flashes.length; i++) {
      const f = flashes[i];
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
        f.sprite.visible = false;
        continue;
      }
      const p = f.life / f.maxLife;
      const easeOut = 1 - (1 - p) * (1 - p);
      f.sprite.scale.setScalar(f.maxScale * (0.35 + 0.65 * easeOut));
      f.mat.opacity = 1 - p * p;
    }

    // Shockwave rings
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - p, 3);
      r.mesh.scale.setScalar(0.15 + r.maxScale * easeOut);
      r.mat.opacity = (1 - p) * 0.85;
    }

    // Floating score popups
    for (let i = 0; i < scorePopups.length; i++) {
      const p = scorePopups[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.y += dt * (1.25 * (1 - t * 0.6));
      p.sprite.position.set(p.x, p.y, p.z);
      const pop = t < 0.14 ? 0.7 + (t / 0.14) * 0.42 : 1.12 - Math.min(0.12, (t - 0.14) * 0.6);
      p.sprite.scale.set(p.baseScale * 3.2 * pop, p.baseScale * pop, 1);
      p.mat.opacity = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1;
    }
  }

  function reset() {
    for (let i = 0; i < tracers.length; i++) {
      tracers[i].active = false;
      tracers[i].mesh.visible = false;
    }
    for (let i = 0; i < sparks.length; i++) {
      sparks[i].active = false;
      sparks[i].mesh.visible = false;
    }
    for (let i = 0; i < debris.length; i++) {
      debris[i].active = false;
      debris[i].mesh.visible = false;
    }
    for (let i = 0; i < flashes.length; i++) {
      flashes[i].active = false;
      flashes[i].sprite.visible = false;
    }
    for (let i = 0; i < rings.length; i++) {
      rings[i].active = false;
      rings[i].mesh.visible = false;
    }
    for (let i = 0; i < scorePopups.length; i++) {
      scorePopups[i].active = false;
      scorePopups[i].sprite.visible = false;
    }
    for (const [, entry] of activeBolts) {
      entry.root.visible = false;
      scene.remove(entry.root);
      boltPool.push(entry);
    }
    activeBolts.clear();
  }

  return {
    syncBolts,
    spawnTracer,
    spawnHitSparks,
    spawnDroneExplosion,
    spawnBoltPop,
    spawnEnemyMuzzle,
    spawnScore,
    update,
    reset,
  };
}
