import * as THREE from 'three';
import { createKit } from './textures.js';
import { createGun } from './gun.js';
import { createDroneManager } from './drones.js';
import { createDragon } from './dragon.js';
import { createFXManager } from './fx.js';
import { createDongDoi } from './dong-doi.js';
import { createQuai } from './quai.js';
import { createDoiThu } from './doi-thu.js';
import { createChuong } from './chuong.js';
import { createTrum } from './trum.js';
import { createTiaTrum } from './tia-trum.js';
import { createQuaiTo } from './quai-to.js';
import { lamNong } from './lam-nong.js';
import { laQuai, laTo, laTrum } from '../core/game.js';

const _nong = new THREE.Vector3();
const RONG = 65; // goc nhin cua canh dai man hinh, do

/**
 * Khung hinh 3D trong suot nam tren hinh camera.
 * createView(canvas) -> { camera, resize(w,h), render(state,dt), handleEvent(ev), reset(), info(), onCue(fn) }
 */
export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).get('debug') === 'do-hoa'; // hoi loi tung chuong trinh do hoa lam trang dung lai cho, chi bat khi tim loi hinh
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  // May yeu thi tu giam do net, khong tu tang lai
  const camUng = window.matchMedia('(pointer: coarse)').matches;
  let tranNet = Math.min(window.devicePixelRatio || 1, camUng ? 1.75 : 2);
  let gopMs = 0, soKhung = 0, cham = 0, lanTruoc = 0, choDo = 0;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(RONG, 1, 0.05, 65);
  scene.add(camera);
  const kit = createKit(renderer); scene.environment = kit.envMap;
  kit.sangPhong = { value: new THREE.Color(1, 1, 1) }; // anh sang can phong do tu camera, quai nhan vao mau giap

  // Den gan theo camera: xoay huong nao thi sung va drone cung sang dep nhu nhau
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x4e463d, 0.85));
  const den = (mau, manh, x, y, z) => { const d = new THREE.DirectionalLight(mau, manh); d.position.set(x, y, z); camera.add(d); return d; };
  const denChinh = den(0xf6faff, 1.55, -3.4, 5.2, 4.2), venCyan = den(0x28ebff, 1.95, 5.2, 2.8, -4.4), venCam = den(0xff8c36, 1.45, -4.2, -2.4, -3.2);

  let baoNhip = null;
  const gun = createGun(kit, (ten) => baoNhip?.(ten)); camera.add(gun.root);
  const dan = createDroneManager(scene, kit), fx = createFXManager(scene, kit);
  kit.vetCanh = fx.spawnWingTrail;
  kit.chayRoi = fx.spawnChayRoi;
  kit.noCuoi = (x, y, z, loai, dayLui) => { fx.spawnQuaiNo(x, y, z, loai); if (dayLui) fx.spawnHitSparks(x, y, z, 1.15); };
  const longThan = createDragon(scene, kit), dangBay = new Map(), dongDoi = createDongDoi(scene, kit), quai = createQuai(scene, kit), trum = createTrum(scene, kit), quaiTo = createQuaiTo(scene, kit), tiaTrum = createTiaTrum(scene, kit), dsQuai = [], dsTo = [], chuong = createChuong(scene, kit, { no: fx.spawnNo }); let rongChet = 0, rungVut = 0, rungPha = 0;
  let sanSang = false, dau = 0, elapsed = 0, aspect = 1, rong = 360, cao = 640, fovGoc = RONG, zoom = 0;

  function datFov(menu) {
    const f = menu ? (aspect < 1 ? 50 : 42) : fovGoc * (1 - 0.15 * zoom);
    if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
  }
  function resize(w, h) {
    rong = Math.max(1, Math.floor(w || window.innerWidth || 1)); cao = Math.max(1, Math.floor(h || window.innerHeight || 1)); aspect = rong / cao;
    fovGoc = aspect < 1 ? RONG : Math.max(36, 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(RONG / 2)) / aspect) * THREE.MathUtils.RAD2DEG);
    camera.aspect = aspect; camera.fov = fovGoc; camera.updateProjectionMatrix();
    const tyLe = Math.min(window.devicePixelRatio || 1, tranNet);
    if (renderer.getPixelRatio() !== tyLe || canvas.width !== Math.floor(rong * tyLe) || canvas.height !== Math.floor(cao * tyLe)) {
      renderer.setDrawingBufferSize(rong, cao, tyLe);
    }
    gun.setAspect(aspect, fovGoc);
  }
  function giuMuot() {
    const now = performance.now(), d = now - lanTruoc; lanTruoc = now; if (!(d > 0 && d < 200)) return;
    if (now < choDo) { gopMs = soKhung = cham = 0; return; } // moi vao tran may con don viec, do luc nay thi hinh bi ha net oan ca tran
    gopMs += d; if (d > 34) cham++;
    if (++soKhung < 45) return;
    const quaTai = gopMs / soKhung > 22 || cham >= 5;
    gopMs = soKhung = cham = 0;
    if (quaTai && tranNet > 1.25) {
      tranNet = Math.max(1.25, tranNet - 0.25);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tranNet));
    }
  }

  const gocCam = new THREE.Euler();

  function render(state, dtTho) {
    if (!sanSang) return;
    giuMuot();
    const menu = !state || state.phase === 'menu', dt = state?.phase === 'paused' ? 0 : Math.min(Math.max(dtTho || 0, 0), 0.1); elapsed += dt;
    zoom += ((state?.aiming && !menu ? 1 : 0) - zoom) * (1 - Math.exp(-11 * dt)); datFov(menu);
    venCyan.intensity = menu ? 2.65 : 1.95; venCam.intensity = menu ? 2.15 : 1.45 + gun.chop * 1.8; denChinh.intensity = menu ? 1.65 : 1.55;
    camera.updateMatrixWorld(); gocCam.setFromQuaternion(camera.quaternion, 'YXZ'); scene.environmentRotation.y = gocCam.y; // anh phan chieu xoay theo nguoi choi, sung khong bi loa trang

    dan.beginFrame(camera); dau++; dsQuai.length = 0; dsTo.length = 0; let rong3 = null, trum3 = null;
    for (const d of (menu ? null : state.drones) ?? []) {
      if (!d || d.dead) continue;
      if (d.type === 'dragon') { rong3 = d; continue; }
      if (laTo(d.type) || d.type === 'bocapchua') { dsTo.push(d); continue; }
      if (laQuai(d.type)) { dsQuai.push(d); continue; }
      if (laTrum(d.type) && d.type !== 'droxme') { trum3 = d; continue; }
      let e = dangBay.get(d.id); if (!e) dangBay.set(d.id, e = dan.acquire(d.type === 'droxme' ? 'boss' : d.type)); // drox me: than drone trum, phong to theo radius
      e.syncStamp = dau; dan.updateEntry(e, d, dt, elapsed);
    }
    for (const [id, e] of dangBay) if (e.syncStamp !== dau) dangBay.delete(id);
    dan.commit(); trum.update(trum3, camera, dt, elapsed); quaiTo.update(dsTo, camera, dt, elapsed); quai.update(dsQuai, camera, dt, elapsed);
    if (rong3) longThan.update(rong3, camera, dt, elapsed); else if (rongChet > 0 && !menu) { rongChet -= dt; longThan.update(null, camera, dt, elapsed); } else if (longThan.root.visible) longThan.hide();
    fx.nhanRong(rong3, dt); tiaTrum.update(dt, menu ? null : state.drones, camera);
    fx.syncBolts(menu ? null : state.bolts, dt, camera); if (state) gun.update(state, dt, camera); chuong.update(dt); fx.update(dt); dongDoi.update(dt, menu ? null : state?.ban ?? null, camera); veKhien(dt, menu);
    if (tiaTrum.rung > 0.02) rungVut = Math.max(rungVut, Math.min(1, tiaTrum.rung * 1.1)); // tia laze quet qua thi man hinh rung theo
    if (rungVut > 0) {
      rungVut = Math.max(0, rungVut - dt / 0.22);
      rungPha += dt * 68;
      const bien = rungVut * rungVut * 0.016;
      camera.position.set(Math.sin(rungPha) * bien, Math.cos(rungPha * 1.37) * bien * 0.75, 0);
    } else if (camera.position.x || camera.position.y || camera.position.z) {
      camera.position.set(0, 0, 0);
    }
    renderer.render(scene, camera);
  }

  // Khien cua doi thu khi so tai: chi dung khi vao che do nay, choi mot minh khong tai them gi
  let doiThu = null, dichMan = null; const khienCho = { thay: false, x: 0, y: 0, z: 0, rong: 0, cao: 0, hp: 1 }, diemKhien = new THREE.Vector3();
  function moDoiThu() {
    if (doiThu) return; kit.napAnh = (tex) => renderer.initTexture(tex); const truoc = scene.children.length; doiThu = createDoiThu(scene, kit); const moi = scene.children.slice(truoc);
    renderer.compileAsync(scene, camera).then(async () => { for (const o of moi) await lamNong(renderer, scene, camera, o); }).catch(() => {});
  }
  /** dich: khung nguoi tren man hinh (diem anh) kem xa (met), hp 0..1; null la khong so tai */
  function datDich(dich) { dichMan = dich; }
  function veKhien(dt, menu) {
    if (!doiThu) return; let cho = null;
    if (dichMan && !menu) {
      cho = khienCho; cho.thay = Boolean(dichMan.thay);
      if (cho.thay) {
        const k = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dichMan.xa / cao; // met tren mot diem anh, o khoang cach nay
        diemKhien.set((dichMan.x - rong / 2) * k, (cao / 2 - dichMan.y) * k, -dichMan.xa).applyMatrix4(camera.matrixWorld);
        cho.x = diemKhien.x; cho.y = diemKhien.y; cho.z = diemKhien.z; cho.rong = dichMan.rong * k; cho.cao = dichMan.cao * k; cho.hp = dichMan.hp;
      }
    }
    doiThu.update(dt, cho, camera);
  }

  function handleEvent(ev) {
    if (!ev?.type) return; const co = Number.isFinite(ev.x); longThan.handleEvent(ev); trum.handleEvent(ev); quaiTo.handleEvent(ev); quai.handleEvent(ev); tiaTrum.handleEvent(ev);
    switch (ev.type) {
      case 'shot': gun.triggerShot(ev); if (co) { gun.getMuzzleWorldPosition(_nong); if (ev.sung === 'set') { chuong.set(_nong, ev.x, ev.y, ev.z, ev.lan ?? (ev.hit ? [] : null)); if (ev.hit) fx.spawnSet(ev.x, ev.y, ev.z, ev.lan); break; } if (ev.sung === 'lua') break; /* cau lua ve o su kien 'no' ngay sau */ fx.spawnTracer(_nong, ev.x, ev.y, ev.z, Boolean(ev.hit), ev.sung === 'phao'); for (const [x, y, z] of ev.vien ?? []) fx.spawnTracer(_nong, x, y, z, false); } break;
      case 'no': if (co && ev.sung === 'lua' && !ev.ban) { gun.getMuzzleWorldPosition(_nong); chuong.lua(_nong, ev.x, ev.y, ev.z, ev.tam ?? 2.4); } else if (co) fx.spawnNo(ev.x, ev.y, ev.z, ev.tam); break;
      case 'banShot': if (co) dongDoi.ban(ev.x, ev.y, ev.z); break;
      case 'empty': gun.triggerEmpty(); break;
      case 'droneHit': { if (co) fx.spawnHitSparks(ev.x, ev.y, ev.z, Math.min(1, Math.hypot(ev.x, ev.y, ev.z) / 8)); const e = dangBay.get(ev.id); if (e) e.hitJolt = 1; if (co && ev.crit && !ev.ban) fx.spawnCrit(ev.x, ev.y, ev.z, ev.dmg); break; }
      case 'portalMo': if (co) fx.spawnPortal(ev.x, ev.y, ev.z, ev.loai); break;
      case 'quaiPhun': if (co) fx.spawnQuaiPhun(ev.x, ev.y, ev.z, ev.giaiDoan); break;
      case 'quaiVut': rungVut = Math.max(rungVut, 1); break;
      case 'droneDown': if (ev.droneType === 'dragon') rongChet = 2.7; if (co) { if (laQuai(ev.droneType)) fx.spawnHitSparks(ev.x, ev.y, ev.z, 0.95); else fx.spawnDroneExplosion(ev.x, ev.y, ev.z, ev.droneType || 'scout'); fx.spawnScore(ev.x, ev.y, ev.z, ev.points || 0, ev.combo || 1); } break;
      case 'droneCharge': { const e = dangBay.get(ev.id); if (e) e.chargePulse = 1; break; }
      case 'trumPhun': if (co) fx.spawnEnemyMuzzle(ev.x, ev.y, ev.z, 1.6); break;
      case 'toBan': if (co) fx.spawnEnemyMuzzle(ev.x, ev.y, ev.z, 1.0); break;
      case 'droneFire': if (co) fx.spawnEnemyMuzzle(ev.x, ev.y, ev.z, ev.co); break;
      case 'khienTrung': if (co) doiThu?.trung(ev.x, ev.y, ev.z); break;
      case 'khienBan': if (co) doiThu?.ban(ev.x, ev.y, ev.z); break;
      case 'voKhien': if (co) doiThu?.haGuc(ev.x, ev.y, ev.z); break;
      case 'boltDown': if (co) fx.spawnBoltPop(ev.x, ev.y, ev.z); break;
      case 'playerHit': gun.triggerHitFlinch(); break;
      default: break;
    }
  }

  function reset() { choDo = performance.now() + 5000; dangBay.clear(); rongChet = 0; rungVut = 0; rungPha = 0; camera.position.set(0, 0, 0); longThan.hide(); fx.reset(); chuong.reset(); gun.reset(); dongDoi.reset(); trum.reset(); quaiTo.reset(); quai.reset(); tiaTrum.reset(); dichMan = null; doiThu?.reset(); }
  const info = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio() });

  // Lop trong suot hai mat: ve mot luot. Mac dinh three.js ve hai luot va dich lai shader moi khung hinh
  scene.traverse((o) => { if (o.material?.transparent && o.material.side === THREE.DoubleSide) o.material.forceSinglePass = true; });
  resize(canvas.clientWidth, canvas.clientHeight);
  // Nạp từng nhóm ảnh trong lúc biên dịch shader, kể cả ảnh quái và nhiễu lửa
  // nằm trong uniforms. Nhiều lớp dùng chung ảnh nên chỉ nạp mỗi ảnh một lần.
  const ready = new Promise((resolve) => {
    const anh = new Set();
    scene.traverse((o) => {
      if (!o.material) return;
      for (const m of [o.material].flat()) {
        if (m.map) anh.add(m.map);
        for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) anh.add(u.value);
      }
    });
    function nap() {
      if (sanSang) return;
      const batDau = performance.now();
      for (const tex of anh) {
        anh.delete(tex);
        if (tex.image) renderer.initTexture(tex);
        if (performance.now() - batDau > 4) break;
      }
      if (anh.size) requestAnimationFrame(nap);
      else daNap();
    }
    function xong() {
      if (sanSang) return;
      clearTimeout(han);
      sanSang = true;
      resolve();
    }
    const han = setTimeout(xong, 9000);
    let daNap;
    const taiAnh = new Promise((done) => { daNap = done; requestAnimationFrame(nap); });
    Promise.all([renderer.compileAsync(scene, camera), taiAnh]).then(() => { if (!sanSang) return lamNong(renderer, scene, camera); }).then(xong, xong);
  });
  const datSang = ([r, g, b]) => kit.sangPhong.value.setRGB(r, g, b);
  return { camera, resize, render, handleEvent, reset, datSang, sangPhong: kit.sangPhong, moDoiThu, datDich, info, ready, gocHinh: () => fovGoc, setAllySide: dongDoi.datPhia, onCue(fn) { baoNhip = fn; } };
}
