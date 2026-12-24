/** Luong phu: soi nguoi o day de hinh tran dau khong bi khung. */
import { moMay } from './nhan-nguoi-loi.js';
let soi = null;
self.onmessage = async ({ data: m }) => {
  if (m.t === 'mo') {
    try { soi = await moMay(m.wasm, m.mau); soi(new ImageData(320, 320)); self.postMessage({ t: 'san' }); } catch (e) { self.postMessage({ t: 'hong', loi: String(e?.message ?? e) }); }
  } else if (m.t === 'anh') {
    const t0 = performance.now(); let ds = [];
    try { ds = soi(m.anh); } catch (e) { self.postMessage({ t: 'loi', loi: String(e?.message ?? e) }); } finally { m.anh.close?.(); }
    self.postMessage({ t: 'kq', ds, ms: performance.now() - t0 });
  }
};
