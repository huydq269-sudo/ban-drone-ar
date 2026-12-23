import * as THREE from 'three';
import { buildGun } from './gun-model.js';
import { buildHands } from './hands.js';

// Tu the sung can theo goc nhin cua ban mau; root duoc co gian (k, k, 1) de len hinh giong het o goc nhin that cua game
const DOC = { fov: 52, aspect: 390 / 844, pos: [0.205, -0.300, -1.20], rot: [0.20, 0.27, -0.05], nap: [0.20, -0.05, -1.78], napRot: [0.20, 0.80, 0.10], ngam: [-0.060, 0.040],
  trai: [-0.24, -0.84, -0.92], phai: [0.42, -0.80, -0.55], traiNap: [-0.38, -1.04, -1.06], phaiNap: [0.54, -1.04, -1.02] };
const NGANG = { fov: 44, aspect: 844 / 390, pos: [0.36, -0.25, -1.08], rot: [0.15, 0.40, -0.04], nap: [0.20, 0.02, -1.30], napRot: [0.16, 0.95, 0.08], ngam: [-0.100, 0.036],
  trai: [-0.14, -0.78, -0.76], phai: [0.64, -0.72, -0.45], traiNap: [-0.34, -0.82, -0.76], phaiNap: [0.58, -0.80, -0.68] };
const rad = THREE.MathUtils.degToRad, mix = THREE.MathUtils.lerp, kep = THREE.MathUtils.clamp;
const _q = new THREE.Quaternion();

/** Sung cam tay: giat, ngam, tre theo tay xoay, thay pin 1,35 giay. onCue(ten) bao tung nhip thay pin de phat tieng va rung. */
export function createGun(kit, onCue) {
  const sung = buildGun(kit), tay = buildHands(kit, sung), root = new THREE.Group(), kT = [0, 0, 0], kP = [0, 0, 0];
  root.add(sung.group);

  const chop1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.textures.glowOrange, color: 0xc84a0c, transparent: true, opacity: 0.56, depthWrite: false }));
  const chop2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.textures.sparkBurst, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  chop1.visible = chop2.visible = false; sung.muzzlePoint.add(chop1, chop2);

  let bo = DOC, lechX = 0, chop = 0, ngam = 0, khung = 0, dau = 0, lacX = 0, lacY = 0, time = 0, coTruoc = false;
  const truoc = new THREE.Quaternion();

  function setAspect(aspect, vFov) {
    bo = aspect < 1 ? DOC : NGANG;
    const t = Math.tan(rad(bo.fov / 2)), k = Math.tan(rad(vFov / 2)) / t;
    root.scale.set(k, k, 1); lechX = t * -bo.pos[2] * (aspect - bo.aspect) * 0.8;
  }

  function update(state, dt, camera) {
    root.visible = state.phase !== 'menu'; if (!root.visible) return;
    time += dt; chop = Math.max(0, chop - dt * 9); khung *= Math.exp(-22 * dt); dau *= Math.exp(-10 * dt);
    ngam += ((state.aiming ? 1 : 0) - ngam) * (1 - Math.exp(-12 * dt));

    // Sung tre nhe theo tay xoay cho co suc nang
    if (coTruoc && dt > 0) {
      _q.copy(truoc).invert().multiply(camera.quaternion); const dau2 = _q.w < 0 ? -2 : 2;
      lacX = kep(lacX + kep(_q.y * dau2, -0.2, 0.2) * 0.35, -0.05, 0.05); lacY = kep(lacY - kep(_q.x * dau2, -0.2, 0.2) * 0.35, -0.04, 0.04);
    }
    truoc.copy(camera.quaternion); coTruoc = true; const tat = Math.exp(-9 * dt); lacX *= tat; lacY *= tat;

    const nap = state.reloading ? kep(state.reloadT || 0, 0, 1) : null, w = sung.reloadPose(nap), ban = chop > 0.05 && !(nap > 0.1);
    const g = sung.group, p = bo.pos, r = bo.rot, n = bo.nap, nr = bo.napRot, rung = Math.sin(time * 46) * dau;
    g.position.set(mix(p[0] + lechX + bo.ngam[0] * ngam + lacX, n[0] + lechX * 0.4, w), mix(p[1] + bo.ngam[1] * ngam + lacY - khung * 0.012, n[1], w) - dau * 0.02, mix(p[2], n[2], w) + khung * 0.03);
    g.rotation.set(mix(r[0], nr[0], w) + lacY * 0.8, mix(r[1], nr[1], w) - lacX * 1.4, mix(r[2], nr[2], w) + rung * 0.05 - lacX, 'YXZ');
    sung.update(dt, time, { firing: ban, ads: state.aiming, dan: (state.ammo || 0) / (state.magSize || 20), nap, su: onCue });

    for (let i = 0; i < 3; i++) { const l = i ? 0 : lechX; kT[i] = mix(bo.trai[i] + l, bo.traiNap[i] + l * 0.4, w); kP[i] = mix(bo.phai[i] + l, bo.phaiNap[i] + l * 0.4, w); }
    tay.update(nap, kT, kP);

    chop1.visible = chop2.visible = ban;
    if (ban) { const s = (0.70 + 0.40 * chop) * (0.92 + 0.14 * Math.sin(time * 64)); chop2.scale.set(0.26 * s, 0.26 * s, 1); chop2.material.rotation = time * 14; chop1.scale.set(0.16 * s, 0.16 * s, 1); }
  }

  return {
    root, setAspect, update,
    get chop() { return chop; },
    triggerShot() { chop = 1; sung.triggerRecoil(1); },
    triggerEmpty() { khung = 1; },
    triggerHitFlinch() { dau = 1; },
    getMuzzleWorldPosition: (v) => sung.muzzlePoint.getWorldPosition(v),
    reset() { chop = khung = dau = lacX = lacY = ngam = 0; coTruoc = false; },
  };
}
