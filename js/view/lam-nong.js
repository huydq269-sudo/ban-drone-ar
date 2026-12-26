/**
 * Ve thu truoc moi vat trong canh ra mot diem anh, rai ra nhieu khung hinh. Lan ve dau cua mot chat lieu phai hoi lai
 * chuong trinh do hoa, nap luoi va anh, may yeu mat gan mot giay: de luc con o man cho, dung de luc vao tran moi lam.
 */
const LOP = 31; // lop rieng cho viec ve thu, canh that chi dung lop 0

export function lamNong(renderer, scene, camera, goc = scene, { nhip = 6, xin = requestAnimationFrame } = {}) {
  const ds = [], xong = new Set();
  scene.traverse((o) => { if (o.isLight) o.layers.enable(LOP); }); // thieu den thi ra chuong trinh khac
  goc.traverse((o) => {
    if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.material || !o.geometry?.attributes.position) return; // tay chua nap xong thi chua co luoi
    const ma = [o.type, o.isInstancedMesh ? 'i' + Boolean(o.instanceColor) : '', o.geometry?.uuid, ...[o.material].flat().map((m) => m.uuid)].join();
    if (!xong.has(ma)) { xong.add(ma); ds.push(o); }
  });

  /** Ve mot vat: tam bat no va cac nhom chua no, ve xong tra lai nguyen trang */
  function veThu(o) {
    const cu = [], { frustumCulled, count } = o, lopCam = camera.layers.mask, viTri = o.isInstancedMesh && count === 0 && o.instanceMatrix.count > 0;
    for (let x = o; x; x = x.parent) if (!x.visible) { cu.push(x); x.visible = true; }
    o.layers.enable(LOP); camera.layers.set(LOP); o.frustumCulled = false; if (viTri) o.count = 1;
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
    try { renderer.render(scene, camera); } finally {
      renderer.setScissorTest(false); camera.layers.mask = lopCam; o.layers.disable(LOP); o.frustumCulled = frustumCulled; if (viTri) o.count = count;
      for (const x of cu) x.visible = false;
    }
  }

  return new Promise((ra) => {
    const buoc = () => {
      const t = performance.now();
      try { while (ds.length && performance.now() - t < nhip) veThu(ds.pop()); } catch { ds.length = 0; /* ve thu hong thi thoi, vao tran van ve that */ }
      if (ds.length) xin(buoc); else ra();
    };
    buoc();
  });
}
