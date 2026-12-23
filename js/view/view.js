import * as THREE from 'three';
import { createViewTextures } from './textures.js';
import { createGun } from './gun.js';
import { createDroneManager } from './drones.js';
import { createFXManager } from './fx.js';

const _muzzlePos = new THREE.Vector3();
const _showcaseEuler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * 3D AR WebGL View (transparent canvas over rear camera video).
 * Contract: createView(canvas) -> { camera, resize(w,h), render(state, dt), handleEvent(ev), reset() }
 */
export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 65);
  camera.position.set(0, 0, 0);
  scene.add(camera);

  // Crisp 3-point + camera-fill lighting so dark armored models read cleanly
  // against both bright sunlit rooms and dim environments.
  const hemiLight = new THREE.HemisphereLight(0xdce9fa, 0x2d2620, 1.15);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.75);
  keyLight.position.set(4, 9, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88b4e6, 0.9);
  rimLight.position.set(-5, 3, -7);
  scene.add(rimLight);

  const camFill = new THREE.DirectionalLight(0xffcb82, 0.52);
  camFill.position.set(0.6, 0.4, 1.2);
  camera.add(camFill);

  const textures = createViewTextures();
  const gun = createGun(textures);
  camera.add(gun.root);

  const droneMgr = createDroneManager(scene, textures);
  const fx = createFXManager(scene, textures);

  // Hero 3D showcase drone hovering behind "BẮN DRONE" on the menu screen
  const showcase = droneMgr.createShowcaseDrone();
  const showcasePivot = new THREE.Group();
  showcasePivot.position.set(0, 0.24, -2.95);
  showcasePivot.add(showcase.root);
  camera.add(showcasePivot);

  const activeDrones = new Map();
  let droneSyncStamp = 0;
  let elapsed = 0;
  let currentAspect = 1;

  function resize(w, h) {
    const width = Math.max(1, Math.floor(w || window.innerWidth || 1));
    const height = Math.max(1, Math.floor(h || window.innerHeight || 1));
    currentAspect = width / height;

    // Set vertical FOV so the wider screen axis feels like ~65 deg
    const wideDeg = 65;
    let vFov;
    if (currentAspect >= 1) {
      const halfWideRad = THREE.MathUtils.degToRad(wideDeg * 0.5);
      const calcVFov = 2 * Math.atan(Math.tan(halfWideRad) / currentAspect) * THREE.MathUtils.RAD2DEG;
      vFov = Math.max(36, calcVFov);
    } else {
      vFov = wideDeg;
    }

    camera.fov = vFov;
    camera.aspect = currentAspect;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    gun.setAspect(currentAspect);

    // Frame showcase drone nicely above the title lockup in both portrait and landscape
    if (currentAspect >= 1) {
      showcasePivot.position.set(0, 0.22, -3.25);
      showcase.root.scale.setScalar(0.86);
    } else {
      showcasePivot.position.set(0, 0.34, -3.15);
      showcase.root.scale.setScalar(0.76);
    }
  }

  function updateShowcase(dt) {
    showcasePivot.visible = true;
    const t = elapsed;

    // Smooth hovering figure-8 sway + curious scanning yaw
    showcase.root.position.set(
      Math.sin(t * 1.15) * 0.22,
      Math.sin(t * 2.3) * 0.085,
      Math.cos(t * 0.9) * 0.14
    );

    _showcaseEuler.set(
      0.1 + Math.sin(t * 1.6) * 0.06,
      Math.sin(t * 0.72) * 0.42,
      -Math.cos(t * 1.15) * 0.12
    );
    showcase.tiltGroup.quaternion.setFromEuler(_showcaseEuler);

    for (let i = 0; i < showcase.rotors.length; i++) {
      const r = showcase.rotors[i];
      r.spinner.rotation.y += dt * 32 * r.dir;
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
    showcase.eyeMat.emissiveIntensity = 1.7 + pulse * 1.1;
    showcase.eyeFlare.scale.setScalar((0.8 + pulse * 0.25) * showcase.eyeScale);
  }

  function syncDrones(drones, dt) {
    droneSyncStamp++;
    if (drones && drones.length > 0) {
      for (let i = 0; i < drones.length; i++) {
        const d = drones[i];
        if (!d || d.dead) continue;
        let entry = activeDrones.get(d.id);
        if (!entry) {
          entry = droneMgr.acquire(d.type);
          activeDrones.set(d.id, entry);
        }
        entry.syncStamp = droneSyncStamp;
        droneMgr.updateEntry(entry, d, dt, elapsed);
      }
    }

    for (const [id, entry] of activeDrones) {
      if (entry.syncStamp !== droneSyncStamp) {
        droneMgr.release(entry);
        activeDrones.delete(id);
      }
    }
  }

  function render(state, rawDt) {
    const dt = Math.min(Math.max(rawDt || 0, 0), 0.1);
    elapsed += dt;

    const isMenu = !state || state.phase === 'menu';
    if (isMenu) {
      updateShowcase(dt);
    } else {
      showcasePivot.visible = false;
    }

    syncDrones(state ? state.drones : null, dt);
    fx.syncBolts(state ? state.bolts : null, dt);
    gun.update(state, dt, camera);
    fx.update(dt);

    renderer.render(scene, camera);
  }

  function handleEvent(ev) {
    if (!ev || !ev.type) return;

    switch (ev.type) {
      case 'shot': {
        gun.triggerShot();
        gun.getMuzzleWorldPosition(_muzzlePos);
        if (typeof ev.x === 'number' && typeof ev.y === 'number' && typeof ev.z === 'number') {
          fx.spawnTracer(_muzzlePos, ev.x, ev.y, ev.z, Boolean(ev.hit));
        }
        break;
      }
      case 'empty': {
        gun.triggerEmpty();
        break;
      }
      case 'reloadStart': {
        // Reload pose is smoothly driven by state.reloading & state.reloadT
        break;
      }
      case 'reloadEnd': {
        gun.triggerReloadEnd();
        break;
      }
      case 'droneHit': {
        if (typeof ev.x === 'number') {
          fx.spawnHitSparks(ev.x, ev.y, ev.z);
        }
        const hitDrone = activeDrones.get(ev.id);
        if (hitDrone) {
          hitDrone.hitJolt = 1.0;
        }
        break;
      }
      case 'droneDown': {
        if (typeof ev.x === 'number') {
          fx.spawnDroneExplosion(ev.x, ev.y, ev.z, ev.droneType || 'scout');
          fx.spawnScore(ev.x, ev.y, ev.z, ev.points || 0, ev.combo || 1);
        }
        break;
      }
      case 'droneCharge': {
        const chDrone = activeDrones.get(ev.id);
        if (chDrone) {
          chDrone.chargePulse = 1.0;
        }
        break;
      }
      case 'droneFire': {
        if (typeof ev.x === 'number') {
          fx.spawnEnemyMuzzle(ev.x, ev.y, ev.z);
        }
        break;
      }
      case 'boltDown': {
        if (typeof ev.x === 'number') {
          fx.spawnBoltPop(ev.x, ev.y, ev.z);
        }
        break;
      }
      case 'playerHit': {
        gun.triggerHitFlinch();
        break;
      }
      case 'waveStart':
      case 'waveClear':
      case 'gameOver':
      default:
        break;
    }
  }

  function reset() {
    for (const [, entry] of activeDrones) {
      droneMgr.release(entry);
    }
    activeDrones.clear();
    fx.reset();
    gun.reset();
  }

  // Initial sizing if canvas already has layout dimensions
  resize(
    canvas.clientWidth || window.innerWidth || 360,
    canvas.clientHeight || window.innerHeight || 640
  );

  return {
    camera,
    resize,
    render,
    handleEvent,
    reset,
  };
}
