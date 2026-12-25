import test from 'node:test';
import assert from 'node:assert/strict';
import { createManHinh } from '../js/man-hinh.js';
import { loiChi } from '../js/ui-iphone.js';
import { createOrientation, forwardVector } from '../js/core/orientation.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; SM-S938B) Chrome/143 Mobile', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1', IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/604.1';
function gia({ ua = ANDROID, api = true, cham = true, app = false, standalone, choPhep = true, choKhoa = true, co = [393, 851] } = {}) {
  const nghe = {}, nhac = { hidden: true }, dem = { xin: 0, tuyChon: null, khoa: [] };
  const tl = { fullscreenElement: null, addEventListener: (t, f) => { (nghe[t] ??= []).push(f); }, getElementById: (id) => id === 'nhac-iphone' ? nhac : null, documentElement: {} };
  if (api) tl.documentElement.requestFullscreen = async (o) => { dem.xin++; dem.tuyChon = o; if (!choPhep) throw new TypeError('khong cho'); tl.fullscreenElement = tl.documentElement; ban('fullscreenchange'); };
  const ban = (t) => (nghe[t] ?? []).forEach((f) => f({}));
  const cua = { document: tl, navigator: { userAgent: ua, standalone }, addEventListener: () => {}, innerWidth: co[0], innerHeight: co[1], screen: { orientation: { lock: async (k) => { if (!tl.fullscreenElement || !choKhoa) throw new Error('khong khoa duoc'); dem.khoa.push(k); } } }, matchMedia: (q) => ({ matches: q.includes('coarse') ? cham : app }) };
  return { m: createManHinh({ cua }), dem, nhac, ban, ra: () => { tl.fullscreenElement = null; ban('fullscreenchange'); }, tran: () => Boolean(tl.fullscreenElement) };
}
const cho = () => new Promise((r) => setImmediate(r));

test('Android: bam bat dau la vao toan man hinh, an luon thanh dieu huong', async () => {
  const g = gia(); assert.equal(g.dem.xin, 0); g.m.vao(); await cho();
  assert.ok(g.tran()); assert.deepEqual(g.dem.tuyChon, { navigationUI: 'hide' }); assert.equal(g.nhac.hidden, true);
});
test('bang hoi quyen camera day ra thi cu cham sau vao lai', async () => {
  const g = gia(); g.m.vao(); await cho(); g.ra(); g.ban('pointerup'); await cho(); assert.equal(g.tran(), false, 'dang hoi quyen thi chua xin lai');
  g.m.xong(); g.ban('pointerup'); await cho(); assert.ok(g.tran());
});
test('nguoi choi tu vuot ra thi khong bi keo vao, bam choi tiep moi vao lai', async () => {
  const g = gia(); g.m.vao(); await cho(); g.m.xong(); g.ra(); g.ban('pointerup'); await cho(); assert.equal(g.tran(), false);
  g.m.vao(); await cho(); assert.ok(g.tran());
});
test('trinh duyet khong cho thi thu toi da ba lan, khong bao loi', async () => {
  const g = gia({ choPhep: false }); g.m.vao(); await cho(); g.m.xong();
  for (let i = 0; i < 10; i++) { g.ban('pointerup'); await cho(); } assert.equal(g.dem.xin, 3);
});
test('vao toan man hinh xong thi khoa ngang, choi lai thi khoa lai, may khong cho khoa van choi duoc', async () => {
  const g = gia(); g.m.vao(); await cho(); assert.deepEqual(g.dem.khoa, ['landscape']); g.m.xong(); g.m.vao(); await cho(); assert.equal(g.dem.khoa.length, 2); assert.equal(g.dem.xin, 1);
  const k = gia({ choKhoa: false }); k.m.vao(); await cho(); assert.ok(k.tran()); assert.equal(k.dem.khoa.length, 0);
});
test('chi nhac xoay ngang khi dien thoai con dung doc', () => {
  assert.equal(gia().m.doc(), true); assert.equal(gia({ co: [851, 393] }).m.doc(), false); assert.equal(gia({ cham: false }).m.doc(), false);
});
test('may tinh va game mo tu bieu tuong thi khong xin', async () => {
  for (const o of [{ cham: false }, { app: true }]) { const g = gia(o); g.m.vao(); g.m.xong(); g.ban('pointerup'); await cho(); assert.equal(g.dem.xin, 0); }
});
test('iPad hoi quyen cam bien truoc, cu cham sau moi xin toan man hinh', async () => {
  const g = gia({ ua: IPAD }); g.m.vao(); await cho(); assert.equal(g.dem.xin, 0); g.m.xong(); g.ban('pointerup'); await cho(); assert.ok(g.tran());
});
test('loi chi tren iPhone dung cho tung trinh duyet', () => {
  const chrome = loiChi('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) CriOS/143.0 Mobile/15E148 Safari/604.1'), zalo = loiChi(IPHONE + ' Zalo iOS/600');
  assert.match(chrome.dau, /thanh địa chỉ/); assert.equal(chrome.trong, false); assert.match(loiChi(IPHONE).dau, /•••/); assert.equal(zalo.trong, true); assert.match(zalo.dau, /Safari/);
});
test('chi iPhone mo bang trinh duyet moi hien nut chi cach tran man hinh', () => {
  assert.equal(gia({ ua: IPHONE, api: false }).nhac.hidden, false);
  assert.equal(gia({ ua: IPHONE, api: false, standalone: true }).nhac.hidden, true);
  assert.equal(gia({ ua: ANDROID }).nhac.hidden, true);
});
test('iPhone mo tu man hinh chinh, nam ngang ma iOS bao may dung: van ngam dung huong', () => {
  const cu = globalThis.window, huong = (tuApp, goc, beta, gamma) => {
    let nghe; globalThis.window = { screen: { orientation: { angle: goc } }, navigator: { standalone: tuApp }, innerWidth: 844, innerHeight: 390, DeviceOrientationEvent: class {}, addEventListener: (t, f) => { nghe = f; } };
    const o = createOrientation(); return o.requestPermission().then(() => { nghe({ alpha: 90, beta, gamma }); o.beginMatch(); const q = { ...o.update(1) }, up = 1 - 2 * (q.x * q.x + q.z * q.z); return { up, truoc: forwardVector(q) }; });
  };
  return (async () => { try {
    for (const [b, g] of [[0, -89], [0, 89], [179, -80], [2, -75]]) { const r = await huong(true, 0, b, g); assert.ok(r.up > 0.9, `lat hinh o beta ${b} gamma ${g}: ${r.up}`); }
    assert.ok((await huong(false, 0, 0, -89)).up < 0.5, 'doi chung: khong co phan sua thi hinh phai lech');
  } finally { globalThis.window = cu; } })();
});
