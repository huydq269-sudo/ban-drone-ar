/**
 * Mat than: lay hinh camera, nho luong phu tim nguoi, bao khung cho createNham.
 * Hinh khong roi khoi dien thoai. createNhanNguoi(nham) -> { tai(baoPhan), ghiGoc(q), quet(video, tanDoc, w, h), qHinh, san, reset() }
 * Hinh camera len man hinh cham hon cam bien xoay vai chuc ms. Moi phep ngam deu tinh theo goc may LUC CHUP hinh dang hien (qHinh),
 * nen lia may nhanh thi khung van dinh vao nguoi va trung dung cai mat dang thay.
 */
import { CO } from './core/nham-nguoi.js';
const NHA = '../vendor/mediapipe/', FILE = [['vision_wasm_module_internal.wasm', 13793942], ['efficientdet_lite0.tflite', 4602795]], TONG = 18396737;
const TRE_DOAN = 70, NGHI = 60, HAN_MO = 25000; // ms nghi giua hai lan soi cho may do nong · cho luong phu khoi dong

export function createNhanNguoi(nham) {
  const o = document.createElement('canvas'); o.width = o.height = CO; const but = o.getContext('2d', { alpha: false });
  let dang = null, soi = null, ban = false, lanCuoi = 0, dot = 0, nhip = 0, rieng = 0; const nghe = new Set(); let phan = 0;
  const bao = (v) => { phan = v; for (const f of nghe) f(v); };

  async function taiFile(ten, dem) {
    const r = await fetch(new URL(NHA + ten, import.meta.url)); if (!r.ok) throw new Error('tai ' + ten + ' ' + r.status);
    if (!r.body?.getReader) { const b = await r.arrayBuffer(); dem(b.byteLength); return b; }
    const doc = r.body.getReader(), khuc = []; let n = 0;
    for (;;) { const { done, value } = await doc.read(); if (done) break; khuc.push(value); n += value.length; dem(value.length); }
    const ra = new Uint8Array(n); let i = 0; for (const k of khuc) { ra.set(k, i); i += k.length; } return ra.buffer;
  }
  function moLuongPhu(wasm, mau) {
    return new Promise((duoc, hong) => {
      const w = new Worker(new URL('./nhan-nguoi-tho.js', import.meta.url), { type: 'module' }); let xong = null;
      const thoi = (e) => { clearTimeout(han); w.terminate(); hong(e); }, han = setTimeout(() => thoi(new Error('luong phu qua lau')), HAN_MO);
      w.onerror = (e) => { e.preventDefault?.(); if (xong) { xong([]); xong = null; } else thoi(new Error(e.message || 'luong phu hong')); };
      w.onmessage = ({ data: m }) => {
        if (m.t === 'san') { clearTimeout(han); duoc((anh) => new Promise((k) => { xong = k; w.postMessage({ t: 'anh', anh }, [anh]); })); }
        else if (m.t === 'hong') thoi(new Error(m.loi));
        else if (m.t === 'kq') { rieng = rieng ? rieng * 0.8 + m.ms * 0.2 : m.ms; xong?.(m.ds); xong = null; }
      };
      w.postMessage({ t: 'mo', wasm, mau });
    });
  }
  async function chay() {
    let n = 0; const dem = (k) => bao(Math.min(0.96, (n += k) / TONG)); bao(0);
    const [wasm, mau] = await Promise.all(FILE.map(([ten]) => taiFile(ten, dem)));
    try { soi = await moLuongPhu(wasm, mau); }
    catch (e) { // may cu khong cho dung hinh trong luong phu: chay o luong chinh, hinh co the khung hon
      console.info('nhan nguoi: chay o luong chinh vi', e.message); const { moMay } = await import('./nhan-nguoi-loi.js'), f = await moMay(wasm, mau);
      soi = async (anh) => { try { return f(anh); } finally { anh.close?.(); } };
    }
    bao(1);
  }
  function tai(baoPhan) {
    if (baoPhan) { nghe.add(baoPhan); baoPhan(phan); }
    dang ??= chay().catch((e) => { dang = null; throw e; });
    return dang.finally(() => nghe.delete(baoPhan));
  }
  // ---- Do tre hinh camera va nho lai goc may may chuc khung gan day ----
  const nhoGoc = Array.from({ length: 24 }, () => ({ luc: -1e9, x: 0, y: 0, z: 0, w: 1 })), qHinh = { x: 0, y: 0, z: 0, w: 1 }; let iGoc = 0, tre = TRE_DOAN, theo = null;
  function theoVideo(video) {
    if (theo === video) return; theo = video; if (!video.requestVideoFrameCallback) return;
    const f = (luc, tin) => { if (theo !== video) return; const v = luc - tin.captureTime; if (v > 0 && v < 400) tre = tre * 0.92 + (v + 12) * 0.08; video.requestVideoFrameCallback(f); }; video.requestVideoFrameCallback(f);
  }
  /** Goi moi khung hinh voi goc xoay may luc nay */
  function ghiGoc(q) {
    const bay = performance.now(), g = nhoGoc[iGoc = (iGoc + 1) % nhoGoc.length]; g.luc = bay; g.x = q.x; g.y = q.y; g.z = q.z; g.w = q.w;
    let sau = g; for (let k = 1; k <= nhoGoc.length; k++) {
      const truoc = nhoGoc[(iGoc - k + nhoGoc.length) % nhoGoc.length]; if (truoc.luc > bay - tre && k < nhoGoc.length) { sau = truoc; continue; }
      const u = truoc.luc < 0 ? 1 : Math.min(1, Math.max(0, (bay - tre - truoc.luc) / Math.max(1, sau.luc - truoc.luc))), dau = truoc.x * sau.x + truoc.y * sau.y + truoc.z * sau.z + truoc.w * sau.w < 0 ? -1 : 1;
      let n = 0; for (const c of ['x', 'y', 'z', 'w']) { qHinh[c] = truoc[c] * (1 - u) + sau[c] * u * dau; n += qHinh[c] ** 2; } n = Math.sqrt(n) || 1; for (const c of ['x', 'y', 'z', 'w']) qHinh[c] /= n; break;
    }
  }
  /** Goi moi khung hinh, sau ghiGoc. tanDoc: tan nua goc nhin doc; w, h: co man hinh */
  function quet(video, tanDoc, w, h) {
    theoVideo(video); const bay = performance.now(), vw = video.videoWidth, vh = video.videoHeight; if (!soi || ban || bay - lanCuoi < NGHI || video.readyState < 2 || !vw || !vh) return;
    ban = true; const canh = Math.min(vw, vh), he = canh * Math.max(w / vw, h / vh) / (h / 2) * tanDoc, goc = { ...qHinh }, d = dot;
    but.drawImage(video, (vw - canh) / 2, (vh - canh) / 2, canh, canh, 0, 0, CO, CO);
    createImageBitmap(o).then(soi).then((ds) => { const moi = performance.now() - bay + NGHI; nhip = nhip ? nhip * 0.8 + moi * 0.2 : moi; if (d === dot) nham.nhan(ds, goc, he, bay, nhip); }).catch((e) => console.info('soi hong', e?.message)).finally(() => { ban = false; lanCuoi = performance.now(); });
  }
  return { tai, ghiGoc, quet, qHinh, get tre() { return tre; }, get san() { return Boolean(soi); }, get nhip() { return nhip; }, get rieng() { return rieng; }, reset() { dot++; nham.reset(); for (const g of nhoGoc) g.luc = -1e9; } };
}
