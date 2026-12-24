/**
 * Loi bo nhan nguoi (MediaPipe ObjectDetector + EfficientDet-Lite0), chay duoc ca trong luong phu lan luong chinh.
 * Hinh chi nam trong may. Thu vien co goi thong ke rieng ve Google moi phut: chan het moi dia chi ngoai trang nay.
 */
const NHA = '../vendor/mediapipe/';

/** Thu vien in tin thuong qua console.error, bo di cho khoi lan voi loi that */
function boTinThuong(noi = console) { const goc = noi.error.bind(noi); noi.error = (...a) => { if (!String(a[0]).startsWith('INFO:')) goc(...a); }; }

export function chanMangNgoai(noi = globalThis) {
  if (noi.__daChan) return; const goc = noi.fetch.bind(noi); noi.__daChan = true;
  noi.fetch = (u, o) => {
    const d = new URL(u?.url ?? u, noi.location.href);
    return d.protocol === 'blob:' || d.protocol === 'data:' || d.origin === noi.location.origin ? goc(u, o) : Promise.reject(new TypeError('chan mang ngoai'));
  };
}

/** wasm, mau: ArrayBuffer. Tra ve soi(anh) -> [[diem, x, y, rong, cao], ...] theo diem anh */
export async function moMay(wasm, mau) {
  chanMangNgoai(); boTinThuong();
  const { ObjectDetector } = await import(NHA + 'vision_bundle.mjs');
  await import(NHA + 'vision_wasm_module_internal.js'); // tu dat ModuleFactory, nen khong dua duong dan nap cho thu vien nua
  const duong = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  const may = await ObjectDetector.createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: duong }, {
    baseOptions: { modelAssetBuffer: new Uint8Array(mau), delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: 0.2, maxResults: 5, categoryAllowlist: ['person'],
  });
  URL.revokeObjectURL(duong);
  return (anh) => may.detect(anh).detections.map(({ categories: [c], boundingBox: b }) => [c.score, b.originX, b.originY, b.width, b.height]);
}
