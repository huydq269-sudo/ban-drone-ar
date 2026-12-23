import * as THREE from 'three';

const _prevQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * First-person tactical pulse carbine attached to the player camera.
 * Built with bevelled ExtrudeGeometry, multi-tone PBR materials, reflex sight,
 * reciprocating bolt, animated magazine reload, diegetic ammo bar, and muzzle flash.
 */
export function createGun(textures) {
  const root = new THREE.Group();
  root.name = 'player-gun-root';

  const body = new THREE.Group();
  root.add(body);

  // Materials — matte dark gunmetal, brushed steel, dark polymer, amber accents
  const matReceiver = new THREE.MeshStandardMaterial({
    color: 0x1c222a,
    metalness: 0.72,
    roughness: 0.42,
    bumpMap: textures.panelBump,
    bumpScale: 0.004,
  });

  const matSteel = new THREE.MeshStandardMaterial({
    color: 0x525e6d,
    metalness: 0.86,
    roughness: 0.28,
  });

  const matPolymer = new THREE.MeshStandardMaterial({
    color: 0x11151b,
    metalness: 0.14,
    roughness: 0.84,
  });

  const matAmberTrim = new THREE.MeshStandardMaterial({
    color: 0xf5a623,
    emissive: 0xd9820b,
    emissiveIntensity: 0.55,
    metalness: 0.35,
    roughness: 0.35,
  });

  const matAmmoBar = new THREE.MeshBasicMaterial({
    color: 0xffb830,
  });

  const matBoreGlow = new THREE.MeshBasicMaterial({
    color: 0xffb830,
  });

  const matLens = new THREE.MeshPhysicalMaterial({
    color: 0x99c2dd,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false,
  });

  // 1. Bevelled Extruded Upper Receiver (side profile extruded along X, centered)
  const recShape = new THREE.Shape();
  recShape.moveTo(-0.14, -0.025);
  recShape.lineTo(0.24, -0.025);
  recShape.lineTo(0.28, 0.012);
  recShape.lineTo(0.24, 0.048);
  recShape.lineTo(-0.11, 0.048);
  recShape.lineTo(-0.155, 0.022);
  recShape.closePath();

  const recGeo = new THREE.ExtrudeGeometry(recShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  recGeo.translate(0, 0, -0.028);
  // Rotate so shape +X points forward (-Z) and extrusion depth runs along X
  recGeo.rotateY(Math.PI * 0.5);

  const upperReceiver = new THREE.Mesh(recGeo, matReceiver);
  upperReceiver.position.set(0, 0.008, -0.08);
  body.add(upperReceiver);

  // 2. Lower Polymer Frame & Angled Grip
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-0.11, -0.072);
  lowerShape.lineTo(0.08, -0.068);
  lowerShape.lineTo(0.11, -0.022);
  lowerShape.lineTo(-0.13, -0.022);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  lowerGeo.translate(0, 0, -0.023);
  lowerGeo.rotateY(Math.PI * 0.5);
  const lowerFrame = new THREE.Mesh(lowerGeo, matPolymer);
  lowerFrame.position.set(0, 0.005, -0.06);
  body.add(lowerFrame);

  // Rear pistol grip (angled)
  const gripGeo = new THREE.BoxGeometry(0.036, 0.11, 0.048);
  const grip = new THREE.Mesh(gripGeo, matPolymer);
  grip.position.set(0, -0.085, 0.035);
  grip.rotation.x = 0.28;
  body.add(grip);

  // Cheek rest / compact stock spine
  const stockGeo = new THREE.BoxGeometry(0.048, 0.054, 0.13);
  const stock = new THREE.Mesh(stockGeo, matPolymer);
  stock.position.set(0, 0.002, 0.11);
  body.add(stock);

  // 3. Ventilated Front Shroud & Dual-Stage Barrel
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(-0.028, -0.03);
  shroudShape.lineTo(0.028, -0.03);
  shroudShape.lineTo(0.034, -0.01);
  shroudShape.lineTo(0.026, 0.034);
  shroudShape.lineTo(-0.026, 0.034);
  shroudShape.lineTo(-0.034, -0.01);
  shroudShape.closePath();

  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const shroud = new THREE.Mesh(shroudGeo, matReceiver);
  shroud.position.set(0, 0.012, -0.52);
  body.add(shroud);

  // Cooling vent inlays along shroud flanks
  const ventGeo = new THREE.BoxGeometry(0.072, 0.01, 0.026);
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(ventGeo, matSteel);
    vent.position.set(0, 0.022, -0.35 - i * 0.042);
    body.add(vent);
  }

  // Precision steel inner barrel + gas tube
  const barrelGeo = new THREE.CylinderGeometry(0.013, 0.0145, 0.26, 12);
  barrelGeo.rotateX(Math.PI * 0.5);
  const barrel = new THREE.Mesh(barrelGeo, matSteel);
  barrel.position.set(0, 0.024, -0.49);
  body.add(barrel);

  const gasTubeGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.2, 8);
  gasTubeGeo.rotateX(Math.PI * 0.5);
  const gasTube = new THREE.Mesh(gasTubeGeo, matSteel);
  gasTube.position.set(0, -0.004, -0.47);
  body.add(gasTube);

  // Fluted muzzle brake
  const brakeGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.068, 8);
  brakeGeo.rotateX(Math.PI * 0.5);
  const brake = new THREE.Mesh(brakeGeo, matSteel);
  brake.position.set(0, 0.024, -0.625);
  body.add(brake);

  const brakeCollarGeo = new THREE.CylinderGeometry(0.023, 0.023, 0.012, 8);
  brakeCollarGeo.rotateX(Math.PI * 0.5);
  const brakeCollar = new THREE.Mesh(brakeCollarGeo, matAmberTrim);
  brakeCollar.position.set(0, 0.024, -0.592);
  body.add(brakeCollar);

  // Glowing inner bore ring
  const boreGeo = new THREE.RingGeometry(0.004, 0.011, 12);
  const bore = new THREE.Mesh(boreGeo, matBoreGlow);
  bore.position.set(0, 0.024, -0.66);
  bore.rotation.y = Math.PI;
  body.add(bore);

  // Angled tactical foregrip
  const foregripGeo = new THREE.BoxGeometry(0.032, 0.072, 0.04);
  const foregrip = new THREE.Mesh(foregripGeo, matPolymer);
  foregrip.position.set(0, -0.052, -0.41);
  foregrip.rotation.x = -0.35;
  body.add(foregrip);

  // 4. Top Picatinny Rail Segments
  const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.01, 0.44), matSteel);
  railBase.position.set(0, 0.064, -0.22);
  body.add(railBase);

  const ribGeo = new THREE.BoxGeometry(0.036, 0.005, 0.01);
  for (let i = 0; i < 11; i++) {
    const rib = new THREE.Mesh(ribGeo, matReceiver);
    rib.position.set(0, 0.07, -0.04 - i * 0.036);
    body.add(rib);
  }

  // 5. Open Reflex Holographic Sight (center reticle at y = 0.122)
  const sightGroup = new THREE.Group();
  sightGroup.position.set(0, 0.074, -0.14);
  body.add(sightGroup);

  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.088), matSteel);
  sightBase.position.set(0, 0.008, 0);
  sightGroup.add(sightBase);

  // Hood U-frame (left wall, right wall, bevelled top bridge)
  const wallGeo = new THREE.BoxGeometry(0.007, 0.064, 0.056);
  const wallL = new THREE.Mesh(wallGeo, matReceiver);
  wallL.position.set(-0.028, 0.044, -0.005);
  wallL.rotation.z = -0.09;
  sightGroup.add(wallL);

  const wallR = new THREE.Mesh(wallGeo, matReceiver);
  wallR.position.set(0.028, 0.044, -0.005);
  wallR.rotation.z = 0.09;
  sightGroup.add(wallR);

  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.007, 0.054), matReceiver);
  hoodTop.position.set(0, 0.077, -0.005);
  sightGroup.add(hoodTop);

  // Subtle amber sight trim strips on hood edges
  const hoodTrimGeo = new THREE.BoxGeometry(0.003, 0.026, 0.004);
  const trimL = new THREE.Mesh(hoodTrimGeo, matAmberTrim);
  trimL.position.set(-0.026, 0.046, 0.024);
  sightGroup.add(trimL);
  const trimR = new THREE.Mesh(hoodTrimGeo, matAmberTrim);
  trimR.position.set(0.026, 0.046, 0.024);
  sightGroup.add(trimR);

  // Tinted lens + holographic floating reticle
  const lensMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.054), matLens);
  lensMesh.position.set(0, 0.046, -0.004);
  sightGroup.add(lensMesh);

  const sightHoloMat = new THREE.MeshBasicMaterial({
    map: textures.sightReticle,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sightHolo = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.036), sightHoloMat);
  sightHolo.position.set(0, 0.046, -0.002);
  sightGroup.add(sightHolo);

  // 6. Reciprocating Bolt Carrier & Side Charging Handle
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.028, -0.15);
  body.add(boltGroup);

  const boltSlide = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.016, 0.07), matSteel);
  boltGroup.add(boltSlide);

  const handleKnob = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.018), matAmberTrim);
  handleKnob.position.set(-0.044, 0.002, -0.015);
  boltGroup.add(handleKnob);

  // 7. Animated Detachable Magazine
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.095, -0.22);
  magGroup.rotation.x = -0.16;
  body.add(magGroup);

  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.135, 0.06), matPolymer);
  magGroup.add(magBody);

  const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.068), matSteel);
  magFloor.position.set(0, -0.072, 0);
  magGroup.add(magFloor);

  const magStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.01), matAmberTrim);
  magStrip.position.set(0, -0.005, 0.014);
  magGroup.add(magStrip);

  // 8. Diegetic Side Ammo Gauge (left & rear-facing so player sees it while hip-firing)
  const gaugeBacking = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.095), matPolymer);
  gaugeBacking.position.set(-0.036, 0.032, -0.02);
  body.add(gaugeBacking);

  const ammoBarGeo = new THREE.BoxGeometry(0.007, 0.008, 0.084);
  ammoBarGeo.translate(0, 0, 0.042); // anchor at front so scale.z shrinks toward rear
  const ammoBar = new THREE.Mesh(ammoBarGeo, matAmmoBar);
  ammoBar.position.set(-0.037, 0.032, -0.062);
  body.add(ammoBar);

  // Rear status LED visible even when aiming down sights
  const rearLed = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.004), matAmmoBar);
  rearLed.position.set(0, 0.044, 0.046);
  body.add(rearLed);

  // 9. Muzzle Tip Anchor & Additive Star Flash + PointLight
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.024, -0.68);
  body.add(muzzleAnchor);

  const flashGroup = new THREE.Group();
  flashGroup.position.set(0, 0.024, -0.685);
  flashGroup.visible = false;
  body.add(flashGroup);

  const flashMat = new THREE.MeshBasicMaterial({
    map: textures.glowHot,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const flashCore = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), flashMat);
  flashGroup.add(flashCore);

  const flashStreak1 = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.28), flashMat);
  flashStreak1.rotation.y = Math.PI * 0.5;
  flashStreak1.position.z = -0.09;
  flashGroup.add(flashStreak1);

  const flashStreak2 = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.28), flashMat);
  flashStreak2.rotation.x = Math.PI * 0.5;
  flashStreak2.position.z = -0.09;
  flashGroup.add(flashStreak2);

  const muzzleLight = new THREE.PointLight(0xffb030, 0, 2.4, 2);
  muzzleLight.position.set(0, 0.05, -0.7);
  body.add(muzzleLight);

  // Animation state (zero allocations in update)
  let hipX = 0.22;
  let hipY = -0.22;
  let hipZ = -0.5;
  const aimX = 0.0;
  const aimY = -0.12; // aligns sight reticle (y = +0.12) onto camera center axis
  const aimZ = -0.4;

  let aimBlend = 0;
  let recoilZ = 0;
  let recoilPitch = 0;
  let boltKick = 0;
  let flashTimer = 0;
  let dryJolt = 0;
  let hitFlinch = 0;
  let swayX = 0;
  let swayY = 0;
  let hasPrevQuat = false;
  let elapsed = 0;
  let lastAmmoRatio = 1;
  let lastLowFlag = false;

  function setAspect(aspect) {
    if (aspect < 0.85) {
      // Portrait phone: bring gun slightly inward so it fits narrow frame cleanly
      hipX = 0.155;
      hipY = -0.235;
      hipZ = -0.51;
    } else {
      hipX = 0.23;
      hipY = -0.215;
      hipZ = -0.49;
    }
  }

  function triggerShot() {
    const aimScale = 1 - aimBlend * 0.42;
    recoilZ = Math.min(0.085, recoilZ + 0.052 * aimScale);
    recoilPitch = Math.min(0.16, recoilPitch + 0.088 * aimScale);
    boltKick = 0.042;
    flashTimer = 0.048;
    flashGroup.visible = true;
    flashGroup.rotation.z = Math.random() * Math.PI * 2;
    const s = 0.85 + Math.random() * 0.35;
    flashGroup.scale.set(s, s, s);
    muzzleLight.intensity = 4.2;
  }

  function triggerEmpty() {
    dryJolt = 0.018;
  }

  function triggerReloadEnd() {
    recoilPitch = Math.max(recoilPitch, 0.045);
    boltKick = 0.036;
  }

  function triggerHitFlinch() {
    hitFlinch = 1.0;
  }

  function getMuzzleWorldPosition(outVec) {
    muzzleAnchor.updateWorldMatrix(true, false);
    return outVec.setFromMatrixPosition(muzzleAnchor.matrixWorld);
  }

  function reset() {
    aimBlend = 0;
    recoilZ = 0;
    recoilPitch = 0;
    boltKick = 0;
    flashTimer = 0;
    dryJolt = 0;
    hitFlinch = 0;
    swayX = 0;
    swayY = 0;
    hasPrevQuat = false;
    flashGroup.visible = false;
    muzzleLight.intensity = 0;
    magGroup.position.set(0, -0.095, -0.22);
    boltGroup.position.z = -0.15;
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
  }

  function update(state, dt, camera) {
    elapsed += dt;

    // Hide gun cleanly on menu so the hovering 3D showcase drone owns the frame
    const showGun = Boolean(state && state.phase !== 'menu');
    root.visible = showGun;
    if (!showGun) return;

    // Aim interpolation
    const targetAim = state.aiming && !state.reloading ? 1 : 0;
    const aimRate = 1 - Math.exp(-15 * dt);
    aimBlend += (targetAim - aimBlend) * aimRate;

    // Camera rotational inertia sway (zero allocation)
    if (camera) {
      if (hasPrevQuat) {
        _deltaQuat.copy(_prevQuat).invert().multiply(camera.quaternion);
        _eulerTmp.setFromQuaternion(_deltaQuat, 'YXZ');
        const swayClamp = 0.045 * (1 - aimBlend * 0.65);
        swayX = THREE.MathUtils.clamp(swayX - _eulerTmp.y * 0.32, -swayClamp, swayClamp);
        swayY = THREE.MathUtils.clamp(swayY + _eulerTmp.x * 0.28, -swayClamp, swayClamp);
      }
      _prevQuat.copy(camera.quaternion);
      hasPrevQuat = true;
    }

    const swayDecay = Math.exp(-10 * dt);
    swayX *= swayDecay;
    swayY *= swayDecay;

    // Recoil & flinch spring decay
    const recDecay = Math.exp(-18 * dt);
    recoilZ *= recDecay;
    recoilPitch *= Math.exp(-15 * dt);
    boltKick *= Math.exp(-24 * dt);
    dryJolt *= Math.exp(-26 * dt);
    hitFlinch *= Math.exp(-11 * dt);

    // Muzzle flash timer
    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) {
        flashTimer = 0;
        flashGroup.visible = false;
        muzzleLight.intensity = 0;
      } else {
        muzzleLight.intensity = 4.2 * (flashTimer / 0.048);
      }
    }

    // Subtle breathing motion (dampened while aiming)
    const breatheAmp = 1 - aimBlend * 0.72;
    const bx = Math.sin(elapsed * 1.9) * 0.004 * breatheAmp;
    const by = Math.cos(elapsed * 3.8) * 0.003 * breatheAmp;

    // Tactical reload animation driven by state.reloading & state.reloadT (0..1)
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    let magDropY = 0;
    let reloadBolt = 0;

    if (state.reloading) {
      const t = THREE.MathUtils.clamp(state.reloadT || 0, 0, 1);
      // Smooth envelope in/out for weapon cant
      const cantEnv = Math.sin(Math.min(1, t / 0.14) * Math.PI * 0.5) *
        (t > 0.86 ? Math.cos(((t - 0.86) / 0.14) * Math.PI * 0.5) : 1);
      reloadRoll = 0.44 * cantEnv;
      reloadPitch = -0.22 * cantEnv;
      reloadDropY = -0.045 * cantEnv;

      if (t < 0.38) {
        // Mag ejects downward
        const p = Math.min(1, t / 0.34);
        magDropY = -0.22 * p * p;
      } else if (t < 0.72) {
        // Fresh mag slides upward and seats
        const p = (t - 0.38) / 0.34;
        const ease = 1 - Math.pow(1 - p, 3);
        magDropY = -0.22 * (1 - ease);
        if (p > 0.88) {
          reloadDropY += 0.012 * Math.sin(((p - 0.88) / 0.12) * Math.PI);
        }
      } else if (t < 0.9) {
        // Rack charging handle
        const p = (t - 0.72) / 0.18;
        reloadBolt = 0.046 * Math.sin(p * Math.PI);
      }
    }

    // Compose root position
    const baseX = THREE.MathUtils.lerp(hipX, aimX, aimBlend);
    const baseY = THREE.MathUtils.lerp(hipY, aimY, aimBlend);
    const baseZ = THREE.MathUtils.lerp(hipZ, aimZ, aimBlend);

    root.position.set(
      baseX + swayX + bx,
      baseY + swayY + by + reloadDropY - hitFlinch * 0.022,
      baseZ + recoilZ + dryJolt
    );

    const restYaw = THREE.MathUtils.lerp(0.055, 0, aimBlend);
    const restPitch = THREE.MathUtils.lerp(0.018, 0, aimBlend);
    const flinchRoll = hitFlinch > 0.001 ? Math.sin(elapsed * 48) * 0.09 * hitFlinch : 0;

    body.rotation.set(
      restPitch + recoilPitch + reloadPitch - hitFlinch * 0.08,
      restYaw - swayX * 1.4,
      reloadRoll + flinchRoll - swayX * 1.8
    );

    magGroup.position.y = -0.095 + magDropY;
    boltGroup.position.z = -0.15 + boltKick + reloadBolt;

    // Update diegetic ammo gauge
    const magSize = state.magSize || 20;
    const ammoRatio = THREE.MathUtils.clamp((state.ammo || 0) / magSize, 0, 1);
    if (Math.abs(ammoRatio - lastAmmoRatio) > 0.002) {
      ammoBar.scale.z = Math.max(0.02, ammoRatio);
      lastAmmoRatio = ammoRatio;
    }

    const isLow = state.reloading || (state.ammo || 0) <= Math.max(4, Math.floor(magSize * 0.25));
    if (state.reloading) {
      // Blink gauge softly during reload
      const pulse = 0.55 + 0.45 * Math.sin(elapsed * 14);
      matAmmoBar.color.setRGB(1.0 * pulse, 0.24 * pulse, 0.19 * pulse);
      lastLowFlag = null; // force crisp restore as soon as reload ends
    } else if (isLow !== lastLowFlag) {
      matAmmoBar.color.setHex(isLow ? 0xff3b30 : 0xffb830);
      lastLowFlag = isLow;
    }
  }

  return {
    root,
    setAspect,
    triggerShot,
    triggerEmpty,
    triggerReloadEnd,
    triggerHitFlinch,
    getMuzzleWorldPosition,
    update,
    reset,
  };
}
