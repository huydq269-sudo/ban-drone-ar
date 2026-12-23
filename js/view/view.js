import * as THREE from 'three';
import { createKit } from './textures.js';
import { createGun } from './gun.js';
import { createDroneManager } from './drones.js';
import { createFXManager } from './fx.js';

const _nong = new THREE.Vector3();
const RONG = 65; // goc nhin cua canh dai man hinh, do

/**
 * Khung hinh 3D trong suot nam tren hinh camera.
 * createView(canvas) -> { camera, resize(w,h), render(state,dt), handleEvent(ev), reset(), info(), onCue(fn) }
 */
export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  // May yeu thi tu giam do net, khong tu tang lai
  let tranNet = Math.min(window.devicePixelRatio || 1, 2), gopMs = 0, soKhung = 0, lanTruoc = 0;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(RONG, 1, 0.05, 65);
  scene.add(camera);
  const kit = createKit(renderer); scene.environment = kit.envMap;

  // Den gan theo camera: xoay huong nao thi sung va drone cung sang dep nhu nhau
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x4e463d, 0.85));
  const den = (mau, manh, x, y, z) => { const d = new THREE.DirectionalLight(mau, manh); d.position.set(x, y, z); camera.add(d); return d; };
  const denChinh = den(0xf6faff, 1.55, -3.4, 5.2, 4.2), venCyan = den(0x28ebff, 1.95, 5.2, 2.8, -4.4), venCam = den(0xff8c36, 1.45, -4.2, -2.4, -3.2);

  let baoNhip = null;
  const gun = createGun(kit, (ten) => baoNhip?.(ten)); camera.add(gun.root);
  const dan = createDroneManager(scene, kit), fx = createFXManager(scene, kit), dangBay = new Map();
  let sanSang = false, dau = 0, elapsed = 0, aspect = 1, rong = 360, cao = 640, fovGoc = RONG, zoom = 0;

  function datFov(menu) {
    const f = menu ? (aspect < 1 ? 50 : 42) : fovGoc * (1 - 0.15 * zoom);
    if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
  }
  function resize(w, h) {
    rong = Math.max(1, Math.floor(w || window.innerWidth || 1)); cao = Math.max(1, Math.floor(h || window.innerHeight || 1)); aspect = rong / cao;
    fovGoc = aspect < 1 ? RONG : Math.max(36, 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(RONG / 2)) / aspect) * THREE.MathUtils.RAD2DEG);
    camera.aspect = aspect; camera.fov = fovGoc; camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tranNet)); renderer.setSize(rong, cao, false); gun.setAspect(aspect, fovGoc);
  }
  function giuMuot() {
    const now = performance.now(), d = now - lanTruoc; lanTruoc = now; if (!(d > 0 && d < 200)) return;
    gopMs += d; if (++soKhung < 60) return;
    const tb = gopMs / soKhung; gopMs = soKhung = 0;
    if (tb > 22 && tranNet > 1.25) { tranNet = Math.max(1.25, tranNet - 0.25); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tranNet)); renderer.setSize(rong, cao, false); }
  }

  const gocCam = new THREE.Euler(), viTri = new THREE.Vector3(), gocXoay = new THREE.Euler(0, 0, 0, 'YXZ');
  function trungBay(dt) {
    const t = elapsed, doc = aspect < 1;
    if (doc) viTri.set(0, 0.70, -5.3); else viTri.set(-1.12 * Math.min(1, aspect / 2.1), 0.04, -3.55);
    viTri.y += Math.sin(t * 1.5) * 0.07; gocXoay.set(0.15 + Math.sin(t * 0.85) * 0.04, -0.24 + Math.sin(t * 0.52) * 0.42, Math.sin(t * 0.75) * 0.035);
    dan.showcase(viTri, gocXoay, doc ? Math.min(1.25, 1.14 * aspect / 0.462) : 1.06, dt, t);
  }

  function render(state, dtTho) {
    if (!sanSang) return;
    giuMuot();
    const menu = !state || state.phase === 'menu', dt = state?.phase === 'paused' ? 0 : Math.min(Math.max(dtTho || 0, 0), 0.1); elapsed += dt;
    zoom += ((state?.aiming && !menu ? 1 : 0) - zoom) * (1 - Math.exp(-11 * dt)); datFov(menu);
    venCyan.intensity = menu ? 2.65 : 1.95; venCam.intensity = menu ? 2.15 : 1.45 + gun.chop * 1.8; denChinh.intensity = menu ? 1.65 : 1.55;
    camera.updateMatrixWorld(); gocCam.setFromQuaternion(camera.quaternion, 'YXZ'); scene.environmentRotation.y = gocCam.y; // anh phan chieu xoay theo nguoi choi, sung khong bi loa trang

    dan.beginFrame(camera); dau++;
    if (menu) trungBay(dt);
    for (const d of (menu ? null : state.drones) ?? []) {
      if (!d || d.dead) continue;
      let e = dangBay.get(d.id); if (!e) dangBay.set(d.id, e = dan.acquire(d.type));
      e.syncStamp = dau; dan.updateEntry(e, d, dt, elapsed);
    }
    for (const [id, e] of dangBay) if (e.syncStamp !== dau) dangBay.delete(id);
    dan.commit();
    fx.syncBolts(menu ? null : state.bolts, dt, camera); if (state) gun.update(state, dt, camera); fx.update(dt);
    renderer.render(scene, camera);
  }

  function handleEvent(ev) {
    if (!ev?.type) return; const co = Number.isFinite(ev.x);
    switch (ev.type) {
      case 'shot': gun.triggerShot(); if (co) fx.spawnTracer(gun.getMuzzleWorldPosition(_nong), ev.x, ev.y, ev.z, Boolean(ev.hit)); break;
      case 'empty': gun.triggerEmpty(); break;
      case 'droneHit': { if (co) fx.spawnHitSparks(ev.x, ev.y, ev.z); const e = dangBay.get(ev.id); if (e) e.hitJolt = 1; break; }
      case 'droneDown': if (co) { fx.spawnDroneExplosion(ev.x, ev.y, ev.z, ev.droneType || 'scout'); fx.spawnScore(ev.x, ev.y, ev.z, ev.points || 0, ev.combo || 1); } break;
      case 'droneCharge': { const e = dangBay.get(ev.id); if (e) e.chargePulse = 1; break; }
      case 'droneFire': if (co) fx.spawnEnemyMuzzle(ev.x, ev.y, ev.z); break;
      case 'boltDown': if (co) fx.spawnBoltPop(ev.x, ev.y, ev.z); break;
      case 'playerHit': gun.triggerHitFlinch(); break;
      default: break;
    }
  }

  function reset() { dangBay.clear(); fx.reset(); gun.reset(); }
  const info = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio() });

  // Lop trong suot hai mat: ve mot luot. Mac dinh three.js ve hai luot va dich lai shader moi khung hinh
  scene.traverse((o) => { if (o.material?.transparent && o.material.side === THREE.DoubleSide) o.material.forceSinglePass = true; });
  resize(canvas.clientWidth, canvas.clientHeight);
  // Dich shader o nen de menu bam duoc ngay; xong moi ve khung dau. Qua 6 giay ma may khong bao xong thi cu ve.
  const xong = () => { sanSang = true; };
  renderer.compileAsync(scene, camera).then(xong, xong); setTimeout(xong, 6000);
  return { camera, resize, render, handleEvent, reset, info, onCue(fn) { baoNhip = fn; } };
}
