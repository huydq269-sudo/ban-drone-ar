/**
 * Noi thang hai dien thoai voi nhau bang WebRTC.
 * May chu trung gian chi dung luc dau de hai may tim thay nhau qua ma phong; tran dau di thang giua hai may, khong co hinh anh hay tieng nao duoc gui.
 * Qua HAN_THANG ma chua noi thang duoc (khac wifi, 4G) thi di duong vong, xem vong.js. phong.duong: 'thang' | 'vong'.
 *
 * moPhong({ chu, ma, moiGioi }) -> { ma, tre, noi, gui(tin, nhanh), dong(), onNhan(tin), onTrangThai(ten, lyDo) }
 *   chu = true: tao phong. ten: 'cho' | 'dangNoi' | 'noi' | 'mat' | 'het'
 *   lyDo khi 'het': 'khongThay' | 'day' | 'khongNoiDuoc' | 'mangLoi' | 'banRoi' | 'tuDong'
 */
import { moVong as moVongThat, moiVong } from './vong.js';

const TIEN_TO = 'bdar9m-'; // doi so khi them sung hay doi tin: may con ban cu khong vao nham phong ban moi
const MAY_CHU = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4';
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const HAN_MOI_GIOI = 15000, HAN_NOI = 25000, HAN_THANG = 2500, HAN_IM = 5000, HAN_NOI_LAI = 25000;

const ngauNhien = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');
export const maMoi = () => String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
export const maDung = (ma) => /^\d{4}$/.test(String(ma ?? ''));

/** Nguoi moi gioi cong cong cua PeerJS, noi thang bang WebSocket nen khong can them thu vien.
 * Tin phai dung mau chuan cua PeerJS (sdp, type, connectionId...), sai mau la may chu ngat luon. */
export function moiGioiPeer(id, nhan, the = ngauNhien(12)) {
  return new Promise((duoc, hong) => {
    const ws = new WebSocket(`${MAY_CHU}&id=${encodeURIComponent(id)}&token=${the}`); let mo = false, nhip = 0;
    const han = setTimeout(() => { hong(new Error('mangLoi')); ws.close(); }, HAN_MOI_GIOI);
    const cua = {
      gui(den, loai, noiDung) { if (ws.readyState === 1) ws.send(JSON.stringify({ type: loai, dst: den, payload: noiDung })); },
      get song() { return ws.readyState === 1; },
      dong() { clearInterval(nhip); ws.onclose = null; ws.close(); },
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { mo = true; clearTimeout(han); nhip = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000); duoc(cua); }
      else if (m.type === 'ID-TAKEN') { clearTimeout(han); hong(new Error('trungMa')); ws.close(); }
      else if (m.type === 'ERROR') { clearTimeout(han); if (!mo) hong(new Error('mangLoi')); }
      else nhan(m.src, m.type, m.payload);
    };
    ws.onerror = () => { clearTimeout(han); if (!mo) hong(new Error('mangLoi')); };
    ws.onclose = () => { clearInterval(nhip); clearTimeout(han); if (!mo) hong(new Error('mangLoi')); };
  });
}

export function moPhong({ chu, ma, moiGioi = moiGioiPeer, moVong = moVongThat }) {
  let cua = null, pc = null, chac = null, nhanh = null, doiTac = null, choIce = [], coMoTa = false, xong = false, tungNoi = false;
  let vong = null, moi = null, hanThang = 0; // duong vong
  let hanNoi = 0, nhip = 0, nghe = 0, luot = '', matLuc = 0; // luot: ten cua lan goi dang dung, tin cua lan goi cu thi bo
  const the = ngauNhien(12); let dangMoLai = false;
  const phong = { ma, tre: 0, noi: false, duong: 'thang', onNhan: null, onTrangThai: null, gui, dong: () => ket('tuDong') };
  const bao = (ten, lyDo) => phong.onTrangThai?.(ten, lyDo);

  function ket(lyDo) {
    if (xong) return; if (lyDo === 'tuDong') gui({ t: '_roi' });
    xong = true; phong.noi = false; clearTimeout(hanNoi); clearTimeout(hanThang); clearInterval(nhip);
    const p = pc, c = cua, v = vong; setTimeout(() => { p?.close(); c?.dong(); v?.dong(); }, 150); bao('het', lyDo);
  }
  function gui(tin, voi = false) {
    if (vong?.mo) return vong.gui(tin, voi);
    const k = voi ? nhanh : chac; if (k?.readyState !== 'open') return false;
    if (voi && k.bufferedAmount > 60000) return false; // mang dang nghen: bo khung cu, khong don ung
    try { k.send(JSON.stringify(tin)); return true; } catch { return false; }
  }
  function nhanTin(e) { let m; try { m = JSON.parse(e.data); } catch { return; } docTin(m); }
  function docTin(m) {
    nghe = performance.now();
    if (m.t === '_p') gui({ t: '_q', s: m.s });
    else if (m.t === '_q') { const v = performance.now() - m.s; phong.tre = phong.tre ? phong.tre * 0.7 + v * 0.3 : v; }
    else if (m.t === '_roi') ket('banRoi');
    else phong.onNhan?.(m);
  }
  function boVong() { clearTimeout(hanThang); vong?.dong(); vong = null; }
  /** Noi thang chua duoc thi mo duong vong. Hai duong chay dua, may vao phong la ben chot */
  function diVong() {
    clearTimeout(hanThang); if (xong || phong.noi || vong || !moi) return; const l = luot;
    vong = moVong({ chu, moi, onTin: docTin,
      duocMo: () => !xong && l === luot && (chu || !phong.noi),
      onMo: () => { const p = pc; pc = null; p?.close(); if (phong.noi) { phong.noi = false; bao('mat'); } daNoi('vong'); },
      onDong: () => { if (l === luot) { vong = null; mat(); } } });
  }
  function daNoi(duong) { clearTimeout(hanNoi); clearTimeout(hanThang); nghe = performance.now(); matLuc = 0; phong.duong = duong; phong.tre = 0; phong.noi = tungNoi = true; bao('noi'); }
  function dungNoi() {
    boVong(); pc?.close(); choIce = []; coMoTa = false; const l = luot, p = pc = new RTCPeerConnection({ iceServers: ICE });
    chac = p.createDataChannel('chac', { negotiated: true, id: 0, ordered: true });
    nhanh = p.createDataChannel('nhanh', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    chac.onmessage = nhanh.onmessage = nhanTin;
    p.onicecandidate = (e) => { if (e.candidate && pc === p) cua?.gui(doiTac, 'CANDIDATE', { candidate: e.candidate.toJSON(), type: 'data', connectionId: l }); };
    p.onconnectionstatechange = () => { if (pc === p && p.connectionState === 'failed') { if (phong.noi) mat(); else diVong(); } };
    chac.onopen = () => { if (pc !== p || xong) return; boVong(); daNoi('thang'); };
    chac.onclose = () => { if (pc === p) mat(); };
    hanThang = setTimeout(diVong, phong.duong === 'vong' ? 500 : HAN_THANG); // lan truoc da phai di vong thi khong cho lau nua
    return p;
  }
  function mat() {
    if (xong || !phong.noi) return; phong.noi = false; matLuc = performance.now(); boVong(); bao('mat'); if (!chu) goiLai();
  }
  async function goi() { // may vao phong luon la ben goi truoc
    luot = 'dc_' + ngauNhien(12); moi = moiVong(); const p = dungNoi(), l = luot; await p.setLocalDescription(await p.createOffer());
    if (pc === p) cua.gui(TIEN_TO + ma, 'OFFER', { sdp: { type: 'offer', sdp: p.localDescription.sdp }, type: 'data', connectionId: l, label: 'tran', reliable: true, serialization: 'json', metadata: { vong: moi } });
  }
  async function goiLai() {
    while (!xong && !phong.noi) {
      if (performance.now() - matLuc > HAN_NOI_LAI) return ket('khongNoiDuoc');
      try { if (!cua?.song) { cua?.dong(); cua = await moiGioi(TIEN_TO + 'k' + ngauNhien(10), nhanMoiGioi); } await goi(); } catch { /* mang chua co lai, thu tiep */ }
      for (let i = 0; i < 90 && !phong.noi && !xong; i++) await new Promise((k) => setTimeout(k, 100));
    }
  }
  async function nhanMoiGioi(tu, loai, d) {
    if (xong) return;
    try {
      if (loai === 'OFFER' && chu) {
        if (phong.noi && tu !== doiTac && performance.now() - nghe < HAN_IM) { cua.gui(tu, 'ANSWER', { sdp: { type: 'answer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' }, type: 'data', connectionId: 'day_' + d.connectionId }); return; }
        const vuaMat = phong.noi; phong.noi = false; doiTac = tu; luot = d.connectionId; moi = d.metadata?.vong ?? null; if (vuaMat) bao('mat'); else if (!tungNoi) bao('dangNoi');
        const p = dungNoi(); await p.setRemoteDescription({ type: 'offer', sdp: d.sdp.sdp }); await p.setLocalDescription(await p.createAnswer());
        if (pc !== p) return; cua.gui(tu, 'ANSWER', { sdp: { type: 'answer', sdp: p.localDescription.sdp }, type: 'data', connectionId: luot }); await xaIce(p);
      } else if (loai === 'ANSWER' && !chu && !phong.noi && d.connectionId === 'day_' + luot) ket('day');
      else if (loai === 'ANSWER' && !chu && d.connectionId === luot) {
        const p = pc; if (!p) return; await p.setRemoteDescription({ type: 'answer', sdp: d.sdp.sdp }); await xaIce(p);
      } else if (loai === 'CANDIDATE' && d.connectionId === luot) {
        if (!pc) return; if (coMoTa) await pc.addIceCandidate(d.candidate); else choIce.push(d.candidate);
      } else if (loai === 'EXPIRE' && !chu && !tungNoi) ket('khongThay');
    } catch (e) { console.warn('noi may', e); }
  }
  async function xaIce(p) { coMoTa = true; for (const c of choIce.splice(0)) if (pc === p) await p.addIceCandidate(c); }

  (async () => {
    try {
      if (chu) {
        for (let i = 0; !cua; i++) {
          try { phong.ma = ma = i || !maDung(ma) ? maMoi() : ma; cua = await moiGioi(TIEN_TO + ma, nhanMoiGioi, the); }
          catch (e) { if (e.message !== 'trungMa' || i > 5) throw e; }
        }
        if (xong) return cua.dong(); bao('cho');
      } else {
        bao('dangNoi'); doiTac = TIEN_TO + ma; cua = await moiGioi(TIEN_TO + 'k' + ngauNhien(10), nhanMoiGioi); if (xong) return cua.dong();
        hanNoi = setTimeout(() => { if (!phong.noi) ket(coMoTa ? 'khongNoiDuoc' : 'khongThay'); }, HAN_NOI); await goi();
      }
    } catch { ket('mangLoi'); }
  })();
  // May chu trung gian ngat giua chung: chu phong mo lai dung so cu de ban vao lai duoc
  async function giuCua() {
    if (!chu || dangMoLai || !cua || cua.song || xong) return; dangMoLai = true;
    try { const c = await moiGioi(TIEN_TO + ma, nhanMoiGioi, the); if (xong) c.dong(); else cua = c; } catch { /* nhip sau thu tiep */ } finally { setTimeout(() => { dangMoLai = false; }, 2000); }
  }
  nhip = setInterval(() => {
    giuCua();
    if (phong.noi) { gui({ t: '_p', s: performance.now() }); if (performance.now() - nghe > HAN_IM) mat(); }
    else if (chu && tungNoi && matLuc && performance.now() - matLuc > HAN_NOI_LAI) ket('khongNoiDuoc');
  }, 1000);
  return phong;
}
