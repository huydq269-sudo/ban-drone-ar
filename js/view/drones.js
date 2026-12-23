import * as THREE from 'three';

const _toPlayer = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);
const _right = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _baseQuat = new THREE.Quaternion();
const _tiltQuat = new THREE.Quaternion();
const _tiltEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const EYE_IDLE_COLOR = new THREE.Color(0xff4a36);
const EYE_CHARGE_COLOR = new THREE.Color(0xfff1cc);
const EYE_BOSS_COLOR = new THREE.Color(0xff2a20);
const FLASH_COLOR = new THREE.Color(0xffc966);
const ZERO_COLOR = new THREE.Color(0x000000);

/**
 * Shared procedural drone builder & object pool for 4 classes:
 * scout, gunner, tank, boss — plus a hero showcase drone for the menu.
 */
export function createDroneManager(scene, textures) {
  // Shared static materials (never mutated per-drone)
  const shared = {
    steel: new THREE.MeshStandardMaterial({
      color: 0x4b5666,
      metalness: 0.85,
      roughness: 0.3,
    }),
    darkPolymer: new THREE.MeshStandardMaterial({
      color: 0x0e1217,
      metalness: 0.18,
      roughness: 0.82,
    }),
    hazardAmber: new THREE.MeshStandardMaterial({
      color: 0xf5a623,
      emissive: 0x8f5608,
      emissiveIntensity: 0.45,
      metalness: 0.3,
      roughness: 0.4,
    }),
    hazardRed: new THREE.MeshStandardMaterial({
      color: 0xe6352b,
      emissive: 0x8f1812,
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.38,
    }),
    rotorBlade: new THREE.MeshStandardMaterial({
      color: 0x1b2028,
      metalness: 0.55,
      roughness: 0.4,
    }),
    blurDiscAmber: new THREE.MeshBasicMaterial({
      map: textures.rotorBlurAmber,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    blurDiscRed: new THREE.MeshBasicMaterial({
      map: textures.rotorBlurRed,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    hpBg: new THREE.MeshBasicMaterial({
      color: 0x090c10,
      transparent: true,
      opacity: 0.82,
      depthTest: false,
    }),
  };

  // Shared reusable geometries
  const geos = {
    blade: new THREE.BoxGeometry(0.46, 0.012, 0.055),
    blurDisc: new THREE.CircleGeometry(0.26, 20),
    rotorHub: new THREE.CylinderGeometry(0.055, 0.068, 0.075, 10),
    shroudRing: new THREE.TorusGeometry(0.27, 0.028, 8, 20),
    eyeSphere: new THREE.SphereGeometry(0.16, 14, 12),
    eyeBezel: new THREE.TorusGeometry(0.175, 0.026, 8, 18),
    chargePlane: new THREE.PlaneGeometry(0.75, 0.75),
    hpBgPlane: new THREE.PlaneGeometry(1.18, 0.14),
    hpFillPlane: (() => {
      const g = new THREE.PlaneGeometry(1.1, 0.08);
      g.translate(0.55, 0, 0);
      return g;
    })(),
    scoutBody: makeScoutBodyGeo(),
    gunnerBody: makeHexBodyGeo(0.48, 0.24),
    tankBody: makeHexBodyGeo(0.68, 0.34),
    bossBody: makeOctBodyGeo(0.74, 0.42),
    armBox: new THREE.BoxGeometry(0.085, 0.065, 0.68),
    cannonBarrel: new THREE.CylinderGeometry(0.032, 0.038, 0.42, 8),
    tankShield: makeBevelPlateGeo(0.44, 0.38, 0.06),
    bossRadar: new THREE.TorusGeometry(0.62, 0.038, 8, 24),
  };
  geos.blurDisc.rotateX(-Math.PI * 0.5);
  geos.shroudRing.rotateX(Math.PI * 0.5);
  geos.cannonBarrel.rotateX(Math.PI * 0.5);
  geos.bossRadar.rotateX(Math.PI * 0.5);

  function createRotorAssembly(radiusScale, shrouded, redBlur) {
    const g = new THREE.Group();

    const hub = new THREE.Mesh(geos.rotorHub, shared.steel);
    g.add(hub);

    if (shrouded) {
      const ring = new THREE.Mesh(geos.shroudRing, shared.darkPolymer);
      ring.scale.setScalar(radiusScale);
      g.add(ring);
    }

    const spinner = new THREE.Group();
    spinner.position.y = 0.036;
    g.add(spinner);

    // 3 physical blades
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(geos.blade, shared.rotorBlade);
      blade.scale.set(radiusScale, 1, radiusScale);
      blade.rotation.y = (i * Math.PI * 2) / 3;
      spinner.add(blade);
    }

    // Motion blur disc slightly above blades
    const disc = new THREE.Mesh(geos.blurDisc, redBlur ? shared.blurDiscRed : shared.blurDiscAmber);
    disc.position.y = 0.008;
    disc.scale.setScalar(radiusScale * 1.04);
    spinner.add(disc);

    return { group: g, spinner };
  }

  function buildDroneInstance(type) {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    // Per-instance dynamic materials (for hit flash, charge glow, HP bar color)
    const armorMat = new THREE.MeshStandardMaterial({
      color: type === 'tank' ? 0x1e242c : type === 'boss' ? 0x141820 : 0x181e26,
      metalness: 0.72,
      roughness: 0.38,
      bumpMap: textures.panelBump,
      bumpScale: 0.008,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff4030,
      emissive: type === 'boss' ? 0xff261c : 0xff4532,
      emissiveIntensity: 1.8,
      roughness: 0.15,
      metalness: 0.1,
    });

    const eyeFlareMat = new THREE.SpriteMaterial({
      map: textures.glowThreat,
      color: 0xff5a45,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const contactGlowMat = new THREE.SpriteMaterial({
      map: textures.glowSoft,
      color: type === 'boss' ? 0xff3b30 : 0xf5a623,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const chargeMat = new THREE.MeshBasicMaterial({
      map: textures.chargeRing,
      color: 0xff453a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: type === 'boss' ? 0xff3b30 : 0xf5a623,
      transparent: true, // cùng lượt vẽ với nền, nếu không nền sẽ đè lên
      depthTest: false,
    });

    const rotors = [];
    let radarMesh = null;
    let eyePosZ = 0.44;
    let eyeScale = 1.0;

    if (type === 'scout') {
      // Sleek forward-swept stealth fuselage
      const chassis = new THREE.Mesh(geos.scoutBody, armorMat);
      tiltGroup.add(chassis);

      // Dorsal spine ridge in brushed steel
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.74), shared.steel);
      spine.position.set(0, 0.14, -0.06);
      tiltGroup.add(spine);

      // Rear amber exhaust strip
      const tailStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), shared.hazardAmber);
      tailStrip.position.set(0, 0.04, -0.52);
      tiltGroup.add(tailStrip);

      // Twin lateral ducted tilt-rotors
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.14), shared.steel);
        strut.position.set(side * 0.44, 0.05, -0.04);
        strut.rotation.z = side * -0.14;
        tiltGroup.add(strut);

        const r = createRotorAssembly(1.18, true, false);
        r.group.position.set(side * 0.68, 0.08, -0.06);
        r.group.rotation.z = side * -0.1;
        tiltGroup.add(r.group);
        rotors.push({ spinner: r.spinner, dir: side });
      }

      eyePosZ = 0.56;
      eyeScale = 0.95;
    } else if (type === 'gunner') {
      // Tactical quad-rotor X-frame with under-slung twin plasma cannons
      const core = new THREE.Mesh(geos.gunnerBody, armorMat);
      tiltGroup.add(core);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.12, 6), shared.steel);
      cap.position.y = 0.18;
      tiltGroup.add(cap);

      // Tactical amber trim cheeks
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.34), shared.hazardAmber);
        cheek.position.set(side * 0.42, 0.04, 0.12);
        tiltGroup.add(cheek);
      }

      // 4 diagonal X-arms + rotors
      const angles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
      for (let i = 0; i < 4; i++) {
        const a = angles[i];
        const arm = new THREE.Mesh(geos.armBox, shared.darkPolymer);
        arm.position.set(Math.sin(a) * 0.54, 0.08, Math.cos(a) * 0.54);
        arm.rotation.y = a;
        tiltGroup.add(arm);

        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 8), shared.steel);
        pod.position.set(Math.sin(a) * 0.82, 0.08, Math.cos(a) * 0.82);
        tiltGroup.add(pod);

        const r = createRotorAssembly(1.06, false, i < 2);
        r.group.position.set(Math.sin(a) * 0.82, 0.15, Math.cos(a) * 0.82);
        tiltGroup.add(r.group);
        rotors.push({ spinner: r.spinner, dir: i % 2 === 0 ? 1 : -1 });
      }

      // Under-slung twin cannons
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), shared.darkPolymer);
      mount.position.set(0, -0.22, 0.12);
      tiltGroup.add(mount);

      for (const side of [-1, 1]) {
        const gun = new THREE.Mesh(geos.cannonBarrel, shared.steel);
        gun.position.set(side * 0.2, -0.23, 0.32);
        tiltGroup.add(gun);

        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 8), eyeMat);
        tip.rotation.x = Math.PI * 0.5;
        tip.position.set(side * 0.2, -0.23, 0.54);
        tiltGroup.add(tip);
      }

      eyePosZ = 0.46;
      eyeScale = 1.05;
    } else if (type === 'tank') {
      // Heavy armored hexacopter with twin ballistic front shields
      const core = new THREE.Mesh(geos.tankBody, armorMat);
      tiltGroup.add(core);

      // Upper armored dome + hazard stripe collar
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.22, 6), shared.steel);
      dome.position.y = 0.24;
      tiltGroup.add(dome);

      const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.26, 8), shared.darkPolymer);
      reactor.position.y = -0.28;
      tiltGroup.add(reactor);

      const reactorGlow = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 14), shared.hazardRed);
      reactorGlow.rotation.x = Math.PI * 0.5;
      reactorGlow.position.y = -0.27;
      tiltGroup.add(reactorGlow);

      // Twin angled front riot-shield armor plates framing the optic eye
      for (const side of [-1, 1]) {
        const shield = new THREE.Mesh(geos.tankShield, armorMat);
        shield.position.set(side * 0.46, -0.02, 0.52);
        shield.rotation.y = side * -0.42;
        tiltGroup.add(shield);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), shared.hazardAmber);
        stripe.position.set(side * 0.57, -0.02, 0.48);
        stripe.rotation.y = side * -0.42;
        tiltGroup.add(stripe);
      }

      // 6 outer shrouded rotors in defensive ring
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + Math.PI / 6;
        const px = Math.sin(a) * 0.88;
        const pz = Math.cos(a) * 0.88;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.44), shared.steel);
        strut.position.set(Math.sin(a) * 0.64, 0.08, Math.cos(a) * 0.64);
        strut.rotation.y = a;
        tiltGroup.add(strut);

        const r = createRotorAssembly(0.86, true, true);
        r.group.position.set(px, 0.14, pz);
        tiltGroup.add(r.group);
        rotors.push({ spinner: r.spinner, dir: i % 2 === 0 ? 1 : -1 });
      }

      eyePosZ = 0.62;
      eyeScale = 1.2;
    } else {
      // BOSS: multi-tiered octagonal command dreadnought with twin coaxial ducts & rotating radar
      const citadel = new THREE.Mesh(geos.bossBody, armorMat);
      tiltGroup.add(citadel);

      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.64, 0.26, 8), shared.steel);
      bridge.position.y = 0.34;
      tiltGroup.add(bridge);

      const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.32, 0.34, 8), shared.darkPolymer);
      belly.position.y = -0.34;
      tiltGroup.add(belly);

      // Rotating dorsal radar ring with 4 sensor spires
      radarMesh = new THREE.Group();
      radarMesh.position.y = 0.52;
      const ring = new THREE.Mesh(geos.bossRadar, shared.hazardRed);
      radarMesh.add(ring);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const spire = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), shared.steel);
        spire.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62);
        radarMesh.add(spire);
      }
      tiltGroup.add(radarMesh);

      // 4 massive heavy struts with coaxial twin-stacked turbine rotors
      const angles = [Math.PI * 0.28, Math.PI * 0.72, -Math.PI * 0.72, -Math.PI * 0.28];
      for (let i = 0; i < 4; i++) {
        const a = angles[i];
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.85), shared.steel);
        strut.position.set(Math.sin(a) * 0.65, 0.04, Math.cos(a) * 0.65);
        strut.rotation.y = a;
        tiltGroup.add(strut);

        const rx = Math.sin(a) * 1.02;
        const rz = Math.cos(a) * 1.02;

        const rTop = createRotorAssembly(1.12, true, true);
        rTop.group.position.set(rx, 0.18, rz);
        tiltGroup.add(rTop.group);
        rotors.push({ spinner: rTop.spinner, dir: 1 });

        const rBot = createRotorAssembly(1.02, false, false);
        rBot.group.position.set(rx, -0.06, rz);
        tiltGroup.add(rBot.group);
        rotors.push({ spinner: rBot.spinner, dir: -1 });
      }

      // Twin heavy flank railguns
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.74), armorMat);
        pod.position.set(side * 0.76, -0.18, 0.22);
        tiltGroup.add(pod);

        const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.78), shared.steel);
        railTop.position.set(side * 0.76, -0.1, 0.44);
        tiltGroup.add(railTop);

        const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.66), eyeMat);
        railGlow.position.set(side * 0.76, -0.18, 0.46);
        tiltGroup.add(railGlow);

        const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.78), shared.steel);
        railBot.position.set(side * 0.76, -0.26, 0.44);
        tiltGroup.add(railBot);
      }

      // Secondary flank visor eyes
      for (const side of [-1, 1]) {
        const subEye = new THREE.Mesh(geos.eyeSphere, eyeMat);
        subEye.scale.setScalar(0.55);
        subEye.position.set(side * 0.34, 0.06, 0.66);
        tiltGroup.add(subEye);
      }

      eyePosZ = 0.74;
      eyeScale = 1.45;
    }

    // Central Optic Eye + Bezel + Lens Flare + Charge Telegraph Ring
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0, 0.02, eyePosZ);
    tiltGroup.add(eyeGroup);

    const eyeBezel = new THREE.Mesh(geos.eyeBezel, shared.steel);
    eyeBezel.scale.setScalar(eyeScale);
    eyeGroup.add(eyeBezel);

    const eyeMesh = new THREE.Mesh(geos.eyeSphere, eyeMat);
    eyeMesh.scale.setScalar(eyeScale);
    eyeGroup.add(eyeMesh);

    const eyeFlare = new THREE.Sprite(eyeFlareMat);
    eyeFlare.position.set(0, 0, 0.14 * eyeScale);
    eyeFlare.scale.setScalar(0.75 * eyeScale);
    eyeGroup.add(eyeFlare);

    const chargeRing = new THREE.Mesh(geos.chargePlane, chargeMat);
    chargeRing.position.set(0, 0, 0.18 * eyeScale);
    chargeRing.visible = false;
    eyeGroup.add(chargeRing);

    // Soft contact halo behind/around drone for dark-room readability
    const contactGlow = new THREE.Sprite(contactGlowMat);
    contactGlow.scale.setScalar(type === 'boss' ? 2.8 : 2.1);
    tiltGroup.add(contactGlow);

    // Lightweight 3D billboard HP bar above drone
    const hpGroup = new THREE.Group();
    hpGroup.position.set(0, type === 'boss' ? 1.15 : 0.92, 0);
    hpGroup.visible = false;
    root.add(hpGroup);

    const hpBg = new THREE.Mesh(geos.hpBgPlane, shared.hpBg);
    hpBg.renderOrder = 20;
    hpGroup.add(hpBg);

    const hpFill = new THREE.Mesh(geos.hpFillPlane, hpFillMat);
    hpFill.position.set(-0.55, 0, 0.01);
    hpFill.renderOrder = 21;
    hpGroup.add(hpFill);

    return {
      type,
      root,
      tiltGroup,
      rotors,
      radarMesh,
      armorMat,
      eyeMat,
      eyeFlare,
      eyeFlareMat,
      contactGlowMat,
      chargeRing,
      chargeMat,
      hpGroup,
      hpFill,
      hpFillMat,
      eyeScale,
      phase: Math.random() * Math.PI * 2,
      hitJolt: 0,
      chargePulse: 0,
      rollSmooth: 0,
      pitchSmooth: 0,
    };
  }

  // Per-type free pools (zero destroy/recreate churn during waves)
  const pools = {
    scout: [],
    gunner: [],
    tank: [],
    boss: [],
  };

  // Pre-warm common types so Wave 1 has zero first-frame hitch
  for (let i = 0; i < 4; i++) pools.scout.push(buildDroneInstance('scout'));
  for (let i = 0; i < 3; i++) pools.gunner.push(buildDroneInstance('gunner'));
  for (let i = 0; i < 2; i++) pools.tank.push(buildDroneInstance('tank'));
  pools.boss.push(buildDroneInstance('boss'));

  function acquire(rawType) {
    const type = pools[rawType] ? rawType : 'scout';
    const entry = pools[type].length > 0 ? pools[type].pop() : buildDroneInstance(type);
    entry.root.visible = true;
    entry.hitJolt = 0;
    entry.chargePulse = 0;
    entry.rollSmooth = 0;
    entry.pitchSmooth = 0;
    entry.hpGroup.visible = false;
    entry.chargeRing.visible = false;
    entry.armorMat.emissive.copy(ZERO_COLOR);
    entry.armorMat.emissiveIntensity = 0;
    scene.add(entry.root);
    return entry;
  }

  function release(entry) {
    entry.root.visible = false;
    scene.remove(entry.root);
    pools[entry.type].push(entry);
  }

  function updateEntry(entry, d, dt, time) {
    // Position & scale match hitbox radius smoothly
    const radius = d.radius > 0.05 ? d.radius : 0.55;
    const hoverY = Math.sin(time * 3.1 + entry.phase) * 0.08 * radius;
    const hoverX = Math.cos(time * 2.1 + entry.phase) * 0.04 * radius;

    entry.root.position.set(d.x + hoverX, d.y + hoverY, d.z);
    entry.root.scale.setScalar(radius * (entry.type === 'boss' ? 0.92 : 1.0));

    // Orient root to face player at origin (0, 0, 0)
    // Drone local +Z is forward (eye side), so lookAt(0,0,0) aligns +Z directly at camera!
    _toPlayer.set(-d.x, -d.y, -d.z);
    const distSq = _toPlayer.lengthSq();
    if (distSq > 0.0001) {
      _toPlayer.multiplyScalar(1 / Math.sqrt(distSq));
      // THREE.Matrix4.lookAt(eye, target, up) aligns local +Z along (eye - target),
      // so eye=_origin, target=dronePos points drone +Z (eye side) straight at player.
      _lookMat.lookAt(_origin, entry.root.position, _up);
      _baseQuat.setFromRotationMatrix(_lookMat);
      entry.root.quaternion.copy(_baseQuat);
    }

    // Tilt smoothly into velocity vector (vx, vy, vz)
    _vel.set(d.vx || 0, d.vy || 0, d.vz || 0);
    // Local right vector perpendicular to facing
    _right.crossVectors(_up, _toPlayer);
    if (_right.lengthSq() > 0.0001) _right.normalize();
    const lateralSpeed = _vel.dot(_right);
    const forwardSpeed = _vel.dot(_toPlayer);

    const bankGain = entry.type === 'scout' ? 0.16 : entry.type === 'gunner' ? 0.12 : 0.07;
    const targetRoll = THREE.MathUtils.clamp(-lateralSpeed * bankGain, -0.42, 0.42);
    const targetPitch = THREE.MathUtils.clamp(forwardSpeed * bankGain, -0.32, 0.32);

    const smooth = 1 - Math.exp(-8 * dt);
    entry.rollSmooth += (targetRoll - entry.rollSmooth) * smooth;
    entry.pitchSmooth += (targetPitch - entry.pitchSmooth) * smooth;

    // Hit jolt impulse
    entry.hitJolt *= Math.exp(-14 * dt);
    entry.chargePulse *= Math.exp(-6 * dt);

    _tiltEuler.set(
      entry.pitchSmooth - entry.hitJolt * 0.28 + Math.sin(time * 2.4 + entry.phase) * 0.04,
      Math.cos(time * 1.7 + entry.phase) * 0.05,
      entry.rollSmooth + entry.hitJolt * 0.18
    );
    _tiltQuat.setFromEuler(_tiltEuler);
    entry.tiltGroup.quaternion.copy(_tiltQuat);
    entry.tiltGroup.position.z = -entry.hitJolt * 0.24;

    // Spin rotors fast + boss radar
    const spinSpeed = entry.type === 'scout' ? 38 : entry.type === 'boss' ? 24 : 31;
    const chargeBoost = 1 + (d.charging || 0) * 0.65;
    for (let i = 0; i < entry.rotors.length; i++) {
      const r = entry.rotors[i];
      r.spinner.rotation.y += dt * spinSpeed * chargeBoost * r.dir;
    }
    if (entry.radarMesh) {
      entry.radarMesh.rotation.y += dt * (1.2 + (d.charging || 0) * 2.4);
    }

    // Eye charging telegraph
    const ch = THREE.MathUtils.clamp(d.charging || 0, 0, 1);
    const baseEye = entry.type === 'boss' ? EYE_BOSS_COLOR : EYE_IDLE_COLOR;
    entry.eyeMat.emissive.copy(baseEye).lerp(EYE_CHARGE_COLOR, ch * 0.78);
    entry.eyeMat.emissiveIntensity = 1.6 + ch * 3.2 + entry.chargePulse * 1.4;

    const flareScale = (0.72 + ch * 1.25 + entry.chargePulse * 0.5) * entry.eyeScale;
    entry.eyeFlare.scale.setScalar(flareScale);
    entry.eyeFlareMat.opacity = 0.62 + ch * 0.38;

    if (ch > 0.04 || entry.chargePulse > 0.05) {
      entry.chargeRing.visible = true;
      const ringScale = (1.65 - ch * 0.92) * entry.eyeScale;
      entry.chargeRing.scale.setScalar(ringScale);
      entry.chargeRing.rotation.z -= dt * (3.5 + ch * 9.0);
      entry.chargeMat.opacity = Math.min(0.95, ch * 0.95 + entry.chargePulse * 0.6);
    } else {
      entry.chargeRing.visible = false;
    }

    // Armor hit flash reaction
    const fl = THREE.MathUtils.clamp(d.flash || 0, 0, 1);
    if (fl > 0.01) {
      entry.armorMat.emissive.copy(FLASH_COLOR);
      entry.armorMat.emissiveIntensity = fl * 1.65;
    } else if (entry.armorMat.emissiveIntensity > 0) {
      entry.armorMat.emissive.copy(ZERO_COLOR);
      entry.armorMat.emissiveIntensity = 0;
    }

    // Compact floating HP bar (shown when damaged or always for boss)
    const maxHp = d.maxHp || 1;
    const hpRatio = THREE.MathUtils.clamp((d.hp ?? maxHp) / maxHp, 0, 1);
    const showHp = entry.type === 'boss' || hpRatio < 0.995;
    entry.hpGroup.visible = showHp;
    if (showHp) {
      entry.hpFill.scale.x = Math.max(0.01, hpRatio);
      entry.hpFillMat.color.setHex(hpRatio < 0.35 || entry.type === 'boss' ? 0xff3b30 : 0xf5a623);
    }
  }

  function createShowcaseDrone() {
    // Dedicated hero Gunner drone hovering behind the "BẮN DRONE" menu title
    const entry = buildDroneInstance('gunner');
    entry.hpGroup.visible = false;
    entry.contactGlowMat.opacity = 0.32;
    return entry;
  }

  return {
    acquire,
    release,
    updateEntry,
    createShowcaseDrone,
  };
}

function makeScoutBodyGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.54);
  shape.lineTo(0.38, 0.04);
  shape.lineTo(0.24, -0.52);
  shape.lineTo(-0.24, -0.52);
  shape.lineTo(-0.38, 0.04);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.09);
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function makeHexBodyGeo(radius, height) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + Math.PI / 6;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -height * 0.5);
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function makeOctBodyGeo(radius, height) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -height * 0.5);
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function makeBevelPlateGeo(w, h, depth) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = 0.07;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}
