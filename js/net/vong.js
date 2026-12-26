/**
 * Duong vong: hai may khong nhin thay nhau (khac wifi, mot may dung 4G) thi chuyen tin tran dau qua tram MQTT cong cong, bang WebSocket.
 * Chi co vi tri quai, phat ban, mau, diem; khong co hinh anh hay tieng. Moi tin khoa bang AES-GCM, chia khoa va ten kenh di theo loi moi, moi lan noi mot bo moi.
 *
 * moiVong() -> { c, k } (chu phong nhan qua loi moi)
 * moVong({ chu, moi, duocMo, onMo, onTin, onDong }) -> { gui(tin, nhanh), dong(), get mo }. duocMo() tra false: da noi thang xong, thoi khong can duong vong
 *   May vao phong hoi 'hoi', chu dap 'co', may vao phong chon tram dap truoc roi 'chot': luc do hai ben moi tinh la noi.
 *   Tin thuong danh so, gui lai toi khi ben kia bao da nhan va giao dung thu tu. Tin nhanh mat thi bo.
 *   Duong nghen (tram ngung vai giay la chuyen da gap) thi thoi day them tin nhanh: tin cu xep hang chi lam hinh ben kia tre lau hon.
 */
// Hai ten dau cung la tram HiveMQ, mo ca hai vi co luc mot ben mat 7 giay moi mo xong. Do 25/12/2026: tin toi noi 100%, tre 0,2 giay moi chieu.
// EMQX bop nhip, mat 3/4 so tin o nhip 20 khung moi giay: chi dung khi HiveMQ khong tra loi.
const TRAM = ['wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt-dashboard.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const CHINH = 2, CHO_CHINH = 6000, MO_LAI = 1500;
const HOI = 400, GUI_LAI = 900, DAY = 16000, GIU_SONG = 25000;
const NGHEN = 1000, BAO_NHANH = 150, THAM = 500; // tin nhanh gui qua 1 giay chua thay bao nhan la duong nghen (binh thuong 0,6 giay); bao nhan 150 ms mot lan; dang nghen van gui tham moi nua giay

const chu64 = (b) => btoa(String.fromCharCode(...b)), giai64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const vietChu = new TextEncoder(), docChu = new TextDecoder();
export const moiVong = () => ({ c: Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''), k: chu64(crypto.getRandomValues(new Uint8Array(32))) });

/** Mot goi MQTT 3.1.1: loai, do dai kieu 7 bit, than */
export function goiMqtt(dau, than) {
  const dai = []; let n = than.length; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; dai.push(x); } while (n);
  const goi = new Uint8Array(1 + dai.length + than.length); goi[0] = dau; goi.set(dai, 1); goi.set(than, 1 + dai.length); return goi;
}
const ten = (s) => { const b = vietChu.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

/** Cat dong byte thanh goi. Tra ve phan con do dang de noi voi manh sau */
export function catMqtt(b, moi) {
  let i = 0;
  while (i + 1 < b.length) {
    let n = 0, k = 0, j = i + 1, x; do { if (j >= b.length) return b.subarray(i); x = b[j++]; n |= (x & 127) << k; k += 7; } while (x & 128);
    if (j + n > b.length) return b.subarray(i);
    moi(b[i] >> 4, b.subarray(j, j + n)); i = j + n;
  }
  return b.subarray(i);
}

function noiTram(dia, nghe, { onSan, onTin, onDong }) {
  const ws = new WebSocket(dia, 'mqtt'); let du = new Uint8Array(0), nhip = 0, het = false; ws.binaryType = 'arraybuffer';
  const dong = () => { if (het) return; het = true; clearInterval(nhip); onDong(); };
  ws.onopen = () => ws.send(goiMqtt(0x10, [...ten('MQTT'), 4, 2, 0, 60, ...ten('bdsr' + moiVong().c.slice(0, 18))]));
  ws.onmessage = (e) => {
    const m = new Uint8Array(e.data), b = new Uint8Array(du.length + m.length); b.set(du); b.set(m, du.length);
    du = catMqtt(b, (loai, than) => {
      if (loai === 2) { if (than[1]) return ws.close(); ws.send(goiMqtt(0x82, [0, 1, ...ten(nghe), 0])); }
      else if (loai === 9) { nhip = setInterval(() => { if (ws.readyState === 1) ws.send(goiMqtt(0xc0, [])); }, GIU_SONG); onSan(); }
      else if (loai === 3) onTin(than.slice(2 + (than[0] << 8 | than[1])));
    }).slice();
  };
  ws.onerror = ws.onclose = dong;
  return {
    get nghen() { return ws.bufferedAmount; },
    gui(kenh, than) { if (ws.readyState !== 1) return false; const d = ten(kenh), b = new Uint8Array(d.length + than.length); b.set(d); b.set(than, d.length); ws.send(goiMqtt(0x30, b)); return true; },
    dong() { het = true; clearInterval(nhip); ws.onerror = ws.onclose = null; ws.close(); },
  };
}

export function moVong({ chu, moi, duocMo = () => true, onMo, onTin, onDong, noi = noiTram, tram = TRAM }) {
  const kenh = (b) => `bdsr/${moi.c}/${b}`, [toi, kia] = chu ? ['a', 'b'] : ['b', 'a'];
  const khoa = crypto.subtle.importKey('raw', giai64(moi.k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  let chon = -1, mo = false, xong = false, hangGui = Promise.resolve(), hangNhan = Promise.resolve(), soGui = 0, cho = new Map(), soNhan = 0, soNhanh = 0, coBao = false, lucNhanh = 0, lucBao = 0; const choNhanh = new Map();
  const som = new Map(), san = new Set(), dau = performance.now(), ds = tram.map((d, i) => noiVao(i));
  function noiVao(i) {
    return noi(tram[i], kenh(toi), { onSan: () => san.add(i), onTin: (b) => nhan(i, b), onDong: () => { san.delete(i); if (chon === i) hong(); else if (chon < 0) setTimeout(() => { if (!xong && chon < 0) ds[i] = noiVao(i); }, MO_LAI); } });
  }

  function phat(i, tin) { // khoa theo hang de tin di dung thu tu
    hangGui = hangGui.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), k = await khoa, m = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: vietChu.encode(toi) }, k, vietChu.encode(JSON.stringify(tin))));
      if (xong) return; const b = new Uint8Array(12 + m.length); b.set(iv); b.set(m, 12); ds[i].gui(kenh(kia), b);
    }).catch(() => {});
  }
  function nhan(i, b) {
    hangNhan = hangNhan.then(async () => {
      let tin; try { tin = JSON.parse(docChu.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: vietChu.encode(kia) }, await khoa, b.slice(12)))); } catch { return; } // tin la, khong phai cua hai may nay
      if (!xong) doc(i, tin);
    }).catch((e) => console.warn('duong vong', e));
  }
  function doc(i, tin) {
    if (tin.x === 'hoi') { if (chu) phat(i, { x: 'co' }); return; }
    if (tin.x === 'co') { if (!chu && chon < 0) { chon = i; moRa(); } return; }
    if (chon < 0) { if (!chu || tin.m?.x !== 'chot') return; chon = i; }
    if (i !== chon) return;
    if ('a' in tin) { for (const n of cho.keys()) if (n < tin.a) cho.delete(n); return; }
    if ('f' in tin) {
      if (!mo) return; const t = performance.now();
      if ('s' in tin && t - lucBao > BAO_NHANH) { lucBao = t; phat(chon, { b: tin.s }); }
      onTin(tin.f); return;
    }
    if ('b' in tin) { coBao = true; for (const n of choNhanh.keys()) if (n <= tin.b) choNhanh.delete(n); return; }
    if (!('n' in tin)) return;
    if (tin.n >= soNhan) som.set(tin.n, tin.m);
    while (som.has(soNhan)) { const m = som.get(soNhan); som.delete(soNhan++); if (m.x === 'chot') moRa(); else onTin(m); if (xong) return; }
    phat(chon, { a: soNhan });
  }
  function moRa() {
    if (mo) return; if (!duocMo()) return dong();
    mo = true; ds.forEach((d, i) => { if (i !== chon) d.dong(); }); if (!chu) thuong({ x: 'chot' }); onMo();
  }
  function thuong(m) { const n = soGui++; cho.set(n, { m, luc: performance.now() }); phat(chon, { n, m }); }
  function guiNhanh(tin) {
    const t = performance.now(); if (ds[chon].nghen > DAY) return false;
    if (!coBao) choNhanh.clear(); // ben kia dung ban cu, khong bao nhan: khong gioi han
    else if (t - (choNhanh.values().next().value ?? t) > NGHEN && t - lucNhanh < THAM) return false;
    lucNhanh = t; choNhanh.set(soNhanh, t); phat(chon, { f: tin, s: soNhanh++ }); return true;
  }
  function hong() { if (xong) return; dong(); onDong(); }
  function dong() { xong = true; clearInterval(hoi); clearInterval(lai); const d = ds; setTimeout(() => d.forEach((x) => x.dong()), 200); }

  const hoi = setInterval(() => { if (chu || chon >= 0) return clearInterval(hoi); for (const i of san) if (i < CHINH || performance.now() - dau > CHO_CHINH) phat(i, { x: 'hoi' }); }, HOI);
  const lai = setInterval(() => { const t = performance.now(); for (const [n, c] of cho) if (t - c.luc > GUI_LAI) { c.luc = t; phat(chon, { n, m: c.m }); } }, 300);
  return {
    get mo() { return mo && !xong; },
    gui(tin, nhanh) { if (!mo || xong) return false; if (!nhanh) { thuong(tin); return true; } return guiNhanh(tin); },
    dong,
  };
}
