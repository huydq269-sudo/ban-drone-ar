import * as THREE from 'three';

/**
 * HINH TAM de thu luat choi. Codex ve lai ca file nay, giu nguyen giao dien:
 * createQuai(scene, kit) -> { root, update(ds, camera, dt, time), handleEvent(ev), reset() }
 */
const LOAI = { bo: [0xff4b3a, 1.15, 0.7], nhen: [0xa45bff, 1.3, 0.75], coc: [0x49d86a, 1.1, 0.95], rua: [0xffa12e, 1.2, 0.85] };

export function createQuai(scene) {
  const root = new THREE.Group(), hinh = new THREE.SphereGeometry(1, 14, 10), mat = new THREE.MeshBasicMaterial(), toi = new THREE.MeshBasicMaterial({ color: 0x15171c });
  const TOI_DA = 24, than = new THREE.InstancedMesh(hinh, mat, TOI_DA), mieng = new THREE.InstancedMesh(hinh, toi, TOI_DA * 2);
  than.frustumCulled = mieng.frustumCulled = false; root.add(than, mieng); scene.add(root);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);

  function update(ds, _camera, _dt, time) {
    let n = 0;
    for (const d of ds) {
      if (n >= TOI_DA) break;
      const [mau, ngang, cao] = LOAI[d.type], r = d.radius, a = Math.atan2(-d.x, -d.z), nay = 1 + Math.sin(time * 14 + d.id) * 0.06;
      q.setFromAxisAngle(Y, a);
      than.setMatrixAt(n, m.compose(p.set(d.x, d.y, d.z), q, s.set(r * ngang, r * cao * nay, r)));
      than.setColorAt(n, c.setHex(d.charging > 0 || d.flash > 0.4 ? 0xffffff : mau));
      for (const ben of [-1, 1]) {
        p.set(ben * r * 0.4, r * 0.25, r * 0.82).applyQuaternion(q);
        mieng.setMatrixAt(n * 2 + (ben + 1) / 2, m.compose(p.set(p.x + d.x, p.y + d.y, p.z + d.z), q, s.setScalar(r * 0.17)));
      }
      n++;
    }
    than.count = n; mieng.count = n * 2; than.visible = mieng.visible = n > 0;
    than.instanceMatrix.needsUpdate = mieng.instanceMatrix.needsUpdate = true; if (than.instanceColor) than.instanceColor.needsUpdate = true;
  }
  update([], null, 0, 0);
  return { root, update, handleEvent() {}, reset() { update([], null, 0, 0); } };
}
