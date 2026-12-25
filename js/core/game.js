export const MAG_SIZE = 20;
const MAX_HP = 100;
export const RELOAD_SECONDS = 1.35;
const WAVE_BREAK_SECONDS = 2.5;
const SHOT_RANGE = 30;
// Hai nguoi: dong doi dung ben phai chu phong, hai may cung quay mot huong
export const CHO_DUNG = Object.freeze({ x: 1.5, y: -0.2, z: 0 });
export const HOI_SINH = 8;
const GOC = Object.freeze({ x: 0, y: 0, z: 0 });
const NO_EVENTS = Object.freeze([]);
const DEG = Math.PI / 180;
const tron = (a, b, u) => a + (b - a) * u;
export const BAN_CUOI = 5;   // rong ra o vong 5, ha rong la thang
/** Ten va loi gioi thieu cua tung vong, moi vong mot kieu quai rieng */
export const VONG = Object.freeze({
  1: { ten: 'BẦY DƠI', ta: 'Dơi lượn ào ào, lúc xa lúc gần' },
  2: { ten: 'ĐỘI DROX', ta: 'Toàn drone, bay thành đội hình' },
  3: { ten: 'TỔ ONG', ta: 'Ong vụt rất nhanh, coi chừng bọ cạp' },
  4: { ten: 'HANG RỒNG CON', ta: 'Rồng con phun lửa, cá mập lao tới' },
  5: { ten: 'RỒNG ĐỎ', ta: 'Trùm cuối' },
});
export const SAN = -1.25;    // mat dat so voi mat nguoi choi, met
const TAM_NO = 2;            // ban kinh no, met (khau nao co tamNo thi theo khau do)
const CHO_HOI = 0.45;        // canh tay: ngung ban bang nay giay thi nang luong bat dau day lai

/** Kho sung. bang: so vien, nhip: giay giua hai phat, nap: giay thay dan, sat: mau moi vien, tia: so vien moi phat, toa: do lech toi da (do).
 * Canh tay cua hai be: hoi = nang luong tu day lai moi giay, lan = tia set giat sang may con ben canh. Khau moi luon them o CUOI, mang gui so thu tu. */
export const SUNG = Object.freeze({
  truong: { ten: 'SÚNG TRƯỜNG', ta: 'Bắn xa, bắn chuẩn', bang: MAG_SIZE, nhip: 0.14, nap: RELOAD_SECONDS, sat: 1, tia: 1, toa: 0 },
  hoacai: { ten: 'HOA CẢI', ta: 'Một phát trúng cả đàn', bang: 8, nhip: 0.55, nap: 1.35, sat: 1, tia: 7, toa: 4.2 },
  may: { ten: 'SÚNG MÁY', ta: 'Giữ nút, bắn liên tục', bang: 50, nhip: 0.085, nap: 2, sat: 1, tia: 1, toa: 1.2 },
  phao: { ten: 'ĐẠI BÁC', ta: 'Nổ tung cả bầy', bang: 5, nhip: 0.85, nap: 1.6, sat: 6, tia: 1, toa: 0, no: 3 },
  set: { ten: 'TIA SÉT', ta: 'Giật lan sang con bên cạnh', bang: 26, nhip: 0.12, nap: 1.3, sat: 1, tia: 1, toa: 0, hoi: 14, lan: { so: 3, tam: 2.4, sat: 1 } },
  lua: { ten: 'CẦU LỬA', ta: 'Nổ to, hợp đánh quái lớn', bang: 7, nhip: 0.6, nap: 1.5, sat: 5, tia: 1, toa: 0, no: 2, tamNo: 2.4, hoi: 3 },
});
/** Canh tay rieng cua tung be, co san khi vao tran. Bang chon sung hien canh tay cua be dang choi va bon khau sung */
export const TAY_BE = Object.freeze({ xanh: 'set', do: 'lua' });
export const khoCua = (be) => [TAY_BE[be] ?? TAY_BE.xanh, ...KHO_SUNG.filter((k) => !SUNG[k].hoi)];
export const SUNG_DAU = 'may';
export const KHO_SUNG = Object.freeze(Object.keys(SUNG));

/** Quai co canh, bay luon quanh nguoi choi. toc: met/giay luc bay toi. doi: chao lien tuc, ong: dung yen roi vut, rongcon: vong so 8 rong, bocanh: cham ma trau */
export const QUAI = Object.freeze({
  doi: { hp: 1, radius: 0.24, toc: 2.6, damage: 2, points: 50 },
  ong: { hp: 2, radius: 0.26, toc: 2.3, damage: 3, points: 80 },
  rongcon: { hp: 2, radius: 0.31, toc: 2.1, damage: 3, points: 100 },
  bocanh: { hp: 6, radius: 0.43, toc: 1.35, damage: 5, points: 220 },
});
/** Duong luon quanh cho dung cua tung loai. ngang: radian sang moi ben, doc va sau: met len xuong va ra vao, nhip: radian/giay, ne: radian tat ngang bat chot. Muon luon nhieu hon thi tang ngang va sau, dung tang doc (con be phai ngua co) */
const LUON = Object.freeze({
  doi: { ngang: 0.42, doc: 0.27, sau: 0.85, nhip: 1.65, ne: 0.23 },
  ong: { ngang: 0.46, doc: 0.36, sau: 0.8, nhip: 0, ne: 0 },
  rongcon: { ngang: 0.42, doc: 0.36, sau: 1.05, nhip: 1.35, ne: 0.2 },
  bocanh: { ngang: 0.26, doc: 0.2, sau: 0.65, nhip: 0.95, ne: 0.11 },
});
export const laQuai = (type) => Object.hasOwn(QUAI, type);

/** Trum cua vong 1 den 4, ra khi vong da sach quai. Luon xa gan, lan luot cac don trong `don`: 0 lao vao nguoi choi, 1 ban tu xa, 2 quet tia laze.
 * to: phong to bao nhieu lan so voi hinh goc. tia: mau mat khi tia quet qua. nhipVien: giay giua hai vien.
 * Dang lay da ma trung loi hoac dau du `chan` mau thi choang, mat don (tia laze thi luon ban ra, du mau thi bi cat giua chung). Con nua mau thi noi gian, danh don dap hon va goi them quai.
 * lao: mau mat khi bi lao trung, phun: mau mat moi vien, vien: so vien moi loat [thuong, noi gian], vong: lao xong vong ra sau lung roi ve (sai: bat nguoc ve cho) */
export const TRUM = Object.freeze({
  daibang: { ten: 'ĐẠI BÀNG THÉP', vong: 1, to: 1.35, hp: 115, radius: 2, points: 3000, don: [1, 2, 0], lao: 7, phun: 4, tia: 5, vien: [3, 5], nhipVien: 0.16, chan: 6, tat: 0.6 },
  sutu: { ten: 'SƯ TỬ VÀNG', vong: 4, to: 1.35, hp: 180, radius: 2.1, points: 5000, don: [1, 0], lao: 10, phun: 7, tia: 0, vien: [3, 4], nhipVien: 0.3, chan: 8, tat: 0.2 },
  droxme: { ten: 'DROX MẸ', vong: 2, to: 1.3, hp: 140, radius: 1.885, points: 3500, don: [1, 2], lao: 0, phun: 4, tia: 8, vien: [4, 6], nhipVien: 0.15, chan: 7, tat: 0 },
  bocapchua: { ten: 'BỌ CẠP CHÚA', vong: 3, to: 2.1, hp: 150, radius: 1.8, points: 4000, don: [1, 2, 0], lao: 9, phun: 4, tia: 8, vien: [4, 6], nhipVien: 0.2, chan: 7, tat: 0.35 },
});
export const laTrum = (type) => Object.hasOwn(TRUM, type);

/** Quai to ra giua ban: to hon quai nho, nho hon trum. Bay thap, mot luot ra 1 con (2 con neu hai nguoi, mau x1.3). */
export const QUAI_TO = Object.freeze({
  camap: { ten: 'CÁ MẬP THÉP', hp: 26, radius: 0.78, points: 900, lao: 6, chan: 5, gan: 4.3, ha: 0 },
  bocap: { ten: 'BỌ CẠP LỬA', hp: 32, radius: 0.84, points: 1100, ban: 4, vien: 3, chan: 5, gan: 4.9, ha: 0.3 },
});
export const laTo = (type) => Object.hasOwn(QUAI_TO, type);
const coVung = (type) => type === 'dragon' || laTrum(type) || laTo(type); // than chia vung, trung loi dau hon
// gan: luon gan nhat may met, de tren man hinh to han quai nho (dung 6 m thi trong be hon con doi). ha: bo cap co duoi vuon cao nen than bay thap hon
const TO_CAO_THAP = -0.45, TO_CAO_CAO = 0.15; // tam than quai to luon thap quanh tam mat, khong qua 14 do
const LAO = 2.6, LAY_LAO = 0.6;   // giay cho mot cu lao, phan dau lui ra lay da
const LAO_TOI = 2.1;               // lao toi cach mat nguoi choi nay met (trum to thi dung xa hon)
const TIA_NAP = 1.5, TIA_BAN = 1.6; // tia laze: giay gom nang luong, giay quet
const XA_LUI = 3.4;                // quai nho luc luon ra xa thi lui them toi da nay met
export const coSung = (ten) => typeof ten === 'string' && Object.hasOwn(SUNG, ten);
const CAN = 1.5;             // bo nhao toi cach mat nguoi choi nay met thi can
const GIAY_CAN = 1.1;        // mot cu bo nhao: LAY_DA phan dau lui ra ngoc len, con lai lao vao
const LAY_DA = 0.42;
const VE_CHO = 3.2;          // can xong vot qua vai nguoi choi, vong ra sau lung roi ve cho luon trong nay giay
const NGHI_CAN = 2.4;        // giay giua hai cu can cua ca bay
const HOI_HA_QUAI = 3;       // ha mot con quai (hoac mot chiec trong doi hinh drone) hoi lai chung nay mau
const HOI_VONG = 30;         // xong mot vong hoi lai chung nay mau

/** bay: drone co san luc vao vong. doi: cac doi hinh drone ra lan luot (V: mui ten, ran: noi duoi nhau, vong: xoay tron). to: [phan quai da ra, loai quai to]. quai: tong so quai co canh, cungLuc: nhieu nhat bao nhieu con mot luc, nhip: giay giua hai con, goc: do lech trai phai, cao: khoang do cao so voi mat (ban rong thi bay thap cho khoi che rong) */
const CAO_NHAT = 0.42;       // quai co canh khong luon cao hon mat qua muc nay (met), choi lau khong moi co
const GOC_CUOI = 16 * DEG;    // con vai con cuoi thi tu dat ve gan huong truoc mat, khoi phai di tim
const BAN = {
  1: { bay: ['scout', 'scout', 'scout'], quai: 20, cungLuc: 5, nhip: 1.1, goc: 34, cao: [-0.75, 0], trum: 'daibang', loai: ['doi'] },
  2: { bay: [], quai: 0, cungLuc: 4, nhip: 1.2, goc: 46, cao: [-0.8, 0], trum: 'droxme', loai: ['doi'], doi: [
    { kieu: 'V', ds: ['scout', 'scout', 'gunner', 'scout', 'scout'] },
    { kieu: 'ran', ds: ['gunner', 'scout', 'scout', 'scout', 'scout', 'scout'] },
    { kieu: 'vong', ds: ['gunner', 'scout', 'gunner', 'scout', 'gunner', 'scout'] },
    { kieu: 'V', ds: ['scout', 'gunner', 'tank', 'gunner', 'scout'] },
  ] },
  3: { bay: [], quai: 24, cungLuc: 5, nhip: 1.1, goc: 44, cao: [-0.8, 0.05], trum: 'bocapchua', loai: ['ong', 'ong', 'ong', 'bocanh', 'ong', 'ong'], to: [[0.5, 'bocap']] },
  4: { bay: [], quai: 26, cungLuc: 5, nhip: 1.1, goc: 46, cao: [-0.8, 0.12], trum: 'sutu', loai: ['rongcon', 'rongcon', 'doi', 'rongcon', 'rongcon'], to: [[0.33, 'camap'], [0.7, 'camap']] },
  5: { bay: [], quai: Infinity, cungLuc: 3, nhip: 2.4, goc: 42, cao: [-0.8, -0.2], loai: ['doi', 'rongcon', 'doi', 'ong'] },
};

/** Hai nguoi choi chung thi nhan them bao nhieu lan: tong so quai, so con cung luc, toc do ra. Drone va dan goi them van nhan 1,5 */
const HAI = { quai: 2.2, cungLuc: 2, nhip: 2 };

const TYPES = {
  scout: { hp: 1, radius: 0.42, speed: 0.16, charge: 2.1, damage: 5, points: 100 },
  gunner: { hp: 2, radius: 0.56, speed: 0.12, charge: 1.8, damage: 7, points: 180 },
  tank: { hp: 4, radius: 0.75, speed: 0.08, charge: 2.3, damage: 9, points: 300 },
  boss: { hp: 20, radius: 1.45, speed: 0.055, charge: 2.2, damage: 22, points: 1500 },
  dragon: { hp: 300, radius: 3.6, damage: 6, points: 10000 },
};

const TO_RONG = 1.2;        // rong phong to so voi hinh goc
const phong = (ds, k) => ds.map((v) => ({ ...v, x: v.x * k, y: v.y * k, z: v.z * k, radius: v.radius * k }));
const ZONES = phong([
  { part: 'core', x: 0, y: 0.15, z: 1, radius: 0.48, dmg: 3 },
  { part: 'head', x: 0, y: 2.35, z: 1.35, radius: 0.62, dmg: 2 },
  { part: 'wingL', x: -2.5, y: 1.35, z: -0.2, radius: 0.7, dmg: 2, wing: 'L' },
  { part: 'wingR', x: 2.5, y: 1.35, z: -0.2, radius: 0.7, dmg: 2, wing: 'R' },
  { part: 'body', x: 0, y: -0.1, z: 0.1, radius: 1.35, dmg: 1 },
  { part: 'legs', x: 0, y: -1.9, z: 0.1, radius: 1, dmg: 1 },
], TO_RONG);

/** Vung trung dan cua cac trum, met tinh tu loi giua nguc (chua nhan `to`). Rong tay hon hinh ve mot chut cho tre con */
const VUNG_TRUM = {
  daibang: phong([
    { part: 'core', x: 0, y: 0, z: 0.15, radius: 0.36, dmg: 3 },
    { part: 'head', x: 0, y: 0.78, z: 0.1, radius: 0.42, dmg: 2 },
    { part: 'body', x: 0, y: -0.3, z: 0, radius: 0.66, dmg: 1 },
    { part: 'wingL', x: -1.35, y: 0.3, z: -0.1, radius: 0.76, dmg: 1 },
    { part: 'wingR', x: 1.35, y: 0.3, z: -0.1, radius: 0.76, dmg: 1 },
    { part: 'wingL', x: -2.35, y: 0.6, z: -0.1, radius: 0.92, dmg: 1 },
    { part: 'wingR', x: 2.35, y: 0.6, z: -0.1, radius: 0.92, dmg: 1 },
    { part: 'legs', x: 0, y: -1.15, z: 0, radius: 0.6, dmg: 1 },
  ], TRUM.daibang.to),
  sutu: phong([
    { part: 'core', x: 0, y: 0, z: 0.15, radius: 0.38, dmg: 3 },
    { part: 'head', x: 0, y: 0.92, z: 0.15, radius: 0.55, dmg: 2 },
    { part: 'body', x: 0, y: -0.35, z: 0, radius: 0.8, dmg: 1 },
    { part: 'wingL', x: -1.45, y: 0.85, z: -0.1, radius: 0.75, dmg: 1 },
    { part: 'wingR', x: 1.45, y: 0.85, z: -0.1, radius: 0.75, dmg: 1 },
    { part: 'wingL', x: -2.5, y: 1.35, z: -0.1, radius: 0.75, dmg: 1 },
    { part: 'wingR', x: 2.5, y: 1.35, z: -0.1, radius: 0.75, dmg: 1 },
    { part: 'legs', x: 0, y: -1.2, z: 0, radius: 0.55, dmg: 1 },
  ], TRUM.sutu.to),
  droxme: phong([
    { part: 'core', x: 0, y: 0, z: 0.6, radius: 0.36, dmg: 3 },
    { part: 'body', x: 0, y: 0, z: 0, radius: 0.85, dmg: 1 },
    { part: 'wingL', x: -1.05, y: 0.05, z: 0, radius: 0.62, dmg: 1 },
    { part: 'wingR', x: 1.05, y: 0.05, z: 0, radius: 0.62, dmg: 1 },
  ], TRUM.droxme.to),
};
/** Vung trung dan cua hai quai to (sai canh ~2,8 m), dung lai diemRong nhu VUNG_TRUM */
const VUNG_TO = {
  camap: [
    { part: 'core', x: 0, y: 0, z: 0.17, radius: 0.31, dmg: 3 },
    { part: 'head', x: 0, y: 0.48, z: 0.14, radius: 0.36, dmg: 2 },
    { part: 'body', x: 0, y: -0.14, z: 0, radius: 0.53, dmg: 1 },
    { part: 'wingL', x: -0.73, y: 0.14, z: -0.07, radius: 0.5, dmg: 1 },
    { part: 'wingR', x: 0.73, y: 0.14, z: -0.07, radius: 0.5, dmg: 1 },
    { part: 'legs', x: 0, y: -0.59, z: 0, radius: 0.39, dmg: 1 },
  ],
  bocap: [
    { part: 'core', x: 0, y: 0, z: 0.17, radius: 0.34, dmg: 3 },
    { part: 'head', x: 0, y: 0.53, z: 0.14, radius: 0.42, dmg: 2 },
    { part: 'body', x: 0, y: -0.17, z: 0, radius: 0.62, dmg: 1 },
    { part: 'wingL', x: -0.81, y: 0.31, z: -0.07, radius: 0.5, dmg: 1 },
    { part: 'wingR', x: 0.81, y: 0.31, z: -0.07, radius: 0.5, dmg: 1 },
    { part: 'legs', x: 0, y: -0.64, z: 0, radius: 0.39, dmg: 1 },
  ],
};
VUNG_TRUM.bocapchua = phong(VUNG_TO.bocap, TRUM.bocapchua.to);
const vungCua = (type) => VUNG_TRUM[type] ?? VUNG_TO[type] ?? ZONES;

/** Rong bay so 8 truoc mat. rong: lech trai phai toi da (rad), nhip: toc do bay. Do cao va khoang cach tinh bang met. */
const BAY_RONG = { 1: { rong: 0.8, nhip: 0.56, vong: 9 }, 2: { rong: 0.9, nhip: 0.58, vong: 8.5 }, 3: { rong: 1, nhip: 0.62, vong: 8 } };
/** Mot vong quanh nguoi choi, ngang tam vai chu khong qua dau: [phan duong da di, lech ngang, ra truoc, do cao] (met). Hai dau la cho rong dang luon truoc mat. */
const DUONG_VONG = [[0], [0.114, -4, 6.2, 0.7], [0.248, -7, 0, 0.9], [0.398, -3.6, -6.9, 0.9], [0.558, 4.6, -7.4, 0.8], [0.734, 9.2, 0.4, 0.6], [1]];
const XA_RONG = 12.2;        // rong luon xa nhat bao nhieu met, luc sa vao thi con 8,6
const CAO_RONG = 0.25;       // do cao giua duong bay
const BO_NHAO = 3.2;         // giay cho mot cu bo nhao sau khi phun lua

/** Diem (x, y, z) tren minh rong doi ra cho dung trong phong: nghieng canh, cui xuong nhin nguoi choi, roi quay mat. */
export function diemRong(d, x, y, z, ra) {
  const cn = Math.cos(d.nghieng || 0), sn = Math.sin(d.nghieng || 0), cu = Math.cos(d.cui || 0), su = Math.sin(d.cui || 0), c = Math.cos(d.facing || 0), s = Math.sin(d.facing || 0);
  const ngang = x * cn - y * sn, cao = x * sn + y * cn, truoc = cao * su + z * cu;
  ra.x = d.x + ngang * c + truoc * s;
  ra.y = d.y + cao * cu - z * su;
  ra.z = d.z - ngang * s + truoc * c;
  return ra;
}

/** Mieng (noi tia laze va luong lua phun ra) cua tung trum, met tinh tu tam than, dung voi diemRong */
export const MIENG = Object.freeze({ dragon: [-0.3, 2.4, 2.4], daibang: [0, 1.04, 0.5], sutu: [0, 1.05, 0.5], droxme: [0, 0, 1], bocapchua: [0.1, 2.05, 1.35] });
export const TO_CUA_RONG = TO_RONG;
/**
 * Tia laze cua trum quet ngang truoc mat nguoi choi: diem cuoi cua tia luc u (0..1). goc: huong cua trum (rad, atan2(x, -z)), ben: 1 hoac -1.
 * Vao tu mot ben duoi san, dang len sat duoi tam mat luc u = 0,5 (luc do mat mau), roi quet sang ben kia.
 */
export function diemTia(u, goc, ben, ra) {
  const a = goc + ben * (1 - 2 * u) * 1.15, xa = 2.2 - 0.7 * Math.sin(Math.PI * u);
  ra.x = xa * Math.sin(a);
  ra.y = SAN + 0.85 * Math.sin(Math.PI * u) ** 2;
  ra.z = -xa * Math.cos(a);
  return ra;
}

/** Rong luon quay mat ve nguoi choi, ke ca luc o tren dau. */
export function nhinNguoi(d) {
  d.facing = Math.atan2(-d.x, -d.z);
  d.cui = Math.atan2(d.y, Math.hypot(d.x, d.z));
}

/** Cho cua rong tren vong bay quanh nguoi choi, u tu 0 den 1; (x, y, z) la cho dang luon, ben la 1 hoac -1. */
function choVong(u, ben, x, y, z, ra) {
  const xa = Math.hypot(x, z), fx = x / xa, fz = z / xa, n = DUONG_VONG.length - 1;
  const lay = (i, k) => (i > 0 && i < n ? DUONG_VONG[i][k + 1] * (k ? 1 : ben) : k === 0 ? 0 : k === 1 ? xa : y);
  let i = 0;
  while (i < n - 1 && u > DUONG_VONG[i + 1][0]) i++;
  const a = DUONG_VONG[i][0], h = DUONG_VONG[i + 1][0] - a, t = (u - a) / h, t2 = t * t, t3 = t2 * t;
  const doc = (j, k) => { const p = Math.max(0, j - 1), q = Math.min(n, j + 1); return (lay(q, k) - lay(p, k)) / (DUONG_VONG[q][0] - DUONG_VONG[p][0]); };
  const tai = (k) => (2 * t3 - 3 * t2 + 1) * lay(i, k) + (t3 - 2 * t2 + t) * h * doc(i, k) + (3 * t2 - 2 * t3) * lay(i + 1, k) + (t3 - t2) * h * doc(i + 1, k);
  const ngang = tai(0), truoc = tai(1);
  ra.x = truoc * fx - ngang * fz;
  ra.y = tai(2);
  ra.z = truoc * fz + ngang * fx;
  return ra;
}

const diem = { x: 0, y: 0, z: 0 };

function dragonDistance(dir, d, result) {
  if (d.dead) return Infinity;
  const vung = vungCua(d.type);
  let best = Infinity, damage = 0;
  for (let i = 0; i < vung.length; i++) {
    const zone = vung[i];
    const dmg = zone.wing && !d.wings[zone.wing] ? 1 : zone.dmg;
    if (dmg < damage) continue;
    const { x, y, z } = diemRong(d, zone.x, zone.y, zone.z, diem);
    const t = dir.x * x + dir.y * y + dir.z * z;
    const h2 = zone.radius ** 2 - (x*x + y*y + z*z - t*t);
    if (t <= 0 || h2 < 0) continue;
    const distance = t - Math.sqrt(h2);
    if (distance > SHOT_RANGE || (dmg === damage && distance >= best)) continue;
    if (!result) return distance;
    best = distance;
    damage = dmg;
    result.zone = zone;
    result.dmg = dmg;
  }
  return best;
}

function hitDistance(dir, target, aiming) {
  const projection = dir.x * target.x + dir.y * target.y + dir.z * target.z;
  if (projection <= 0 || target.dead) return Infinity;
  const radius = target.radius + projection * (aiming ? 0.008 : 0.018) * (laQuai(target.type) ? 1.8 : 1); // quai con nho, cho trung rong tay: vua bang sai canh nhin thay
  const offsetSq = target.x ** 2 + target.y ** 2 + target.z ** 2 - projection ** 2;
  if (offsetSq > radius ** 2) return Infinity;
  const distance = Math.max(0, projection - Math.sqrt(Math.max(0, radius ** 2 - offsetSq)));
  return distance <= SHOT_RANGE ? distance : Infinity;
}

/** Muc tieu gan nhat tren duong ngam. May khach cung dung ham nay de tu tinh trung theo dung hinh dang thay. */
export function findHit(state, dir, impact = {}) {
  let nearest = Infinity, hit = null;
  for (const drone of state.drones) {
    const distance = coVung(drone.type) ? dragonDistance(dir, drone, impact) : hitDistance(dir, drone, state.aiming);
    if (distance < nearest) { nearest = distance; hit = drone; }
  }
  for (const bolt of state.bolts) {
    const distance = hitDistance(dir, bolt, state.aiming);
    if (distance < nearest) { nearest = distance; hit = bolt; }
  }
  impact.hit = hit;
  impact.distance = hit ? nearest : SHOT_RANGE;
  return impact;
}

/** Cac tia cua mot phat ban. Lech theo so thu tu phat, khong ngau nhien, nen hai may tinh nhu nhau. */
function cacTia(dir, sung, lan) {
  if (!sung.toa) return [dir];
  const n = Math.hypot(dir.x, dir.z), u = n > 1e-4 ? { x: -dir.z / n, y: 0, z: dir.x / n } : { x: 1, y: 0, z: 0 };
  const v = { x: u.y * dir.z - u.z * dir.y, y: u.z * dir.x - u.x * dir.z, z: u.x * dir.y - u.y * dir.x };
  const ra = sung.tia > 1 ? [dir] : [];
  for (let i = ra.length; i < sung.tia; i++) {
    const goc = sung.tia > 1 ? i / (sung.tia - 1) * 6.2832 + lan * 0.7 : lan * 2.4;
    const xa = Math.tan(sung.toa * DEG) * (sung.tia > 1 ? (i % 2 ? 1 : 0.6) : Math.sqrt(lan * 0.618 % 1));
    const a = Math.cos(goc) * xa, b = Math.sin(goc) * xa, x = dir.x + u.x * a + v.x * b, y = dir.y + u.y * a + v.y * b, z = dir.z + u.z * a + v.z * b, l = Math.hypot(x, y, z);
    ra.push({ x: x / l, y: y / l, z: z / l });
  }
  return ra;
}

/** Mot lan bop co: tra ve tung vien { id, part, x, y, z }. Chu phong va may khach cung dung ham nay. */
export function tinhPhat(state, dir, lan = state.shots) {
  const sung = SUNG[state.sung], impact = {};
  return cacTia(dir, sung, lan).map((h) => {
    findHit(state, h, impact);
    let { hit, distance } = impact;
    if (!hit && sung.no && h.y < 0) distance = Math.min(distance, SAN / h.y); // dan phao no khi cham dat
    return { id: hit ? hit.id : null, part: hit && coVung(hit.type) ? impact.zone.part : null, x: h.x * distance, y: h.y * distance, z: h.z * distance };
  });
}

/** Tia set giat lan: may con gan con vua trung nhat, khong tinh rong. Chu phong tru mau theo ham nay, may khach dung de ve ngay */
export function lanSang(state, sung, trung) {
  const { lan } = SUNG[sung];
  if (!lan || !trung) return [];
  const xa = (o) => Math.hypot(o.x - trung.x, o.y - trung.y, o.z - trung.z) - o.radius;
  return [...state.drones, ...state.bolts].filter((o) => o !== trung && !o.dead && !coVung(o.type) && xa(o) <= lan.tam).sort((a, b) => xa(a) - xa(b)).slice(0, lan.so);
}

/** Canh tay khong thay bang: ngung ban mot chut thi nang luong day lai tung nac. nghi: giay tu phat truoc, tra ve gia tri moi */
export function hoiNang(state, dt, nghi) {
  const { hoi } = SUNG[state.sung];
  nghi += dt;
  if (!hoi || state.reloading) return nghi;
  while (state.ammo < state.magSize && nghi >= CHO_HOI + 1 / hoi) { state.ammo++; nghi -= 1 / hoi; }
  return nghi;
}

export function hasTarget(state, dir) {
  for (let i = 0; i < state.drones.length; i++) {
    const d = state.drones[i];
    if ((coVung(d.type) ? dragonDistance(dir, d) : hitDistance(dir, d, state.aiming)) < Infinity) return true;
  }
  for (let i = 0; i < state.bolts.length; i++) {
    if (hitDistance(dir, state.bolts[i], state.aiming) < Infinity) return true;
  }
  return false;
}

function removeDead(list) {
  let next = 0;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].dead) list[next++] = list[i];
  }
  list.length = next;
}

/** coQuai false: tran khong co quai va trum co canh, de do rieng tran rong va drone */
export function createGame({ rng = Math.random, coQuai = true } = {}) {
  const state = {
    phase: 'menu', hp: MAX_HP, maxHp: MAX_HP, ammo: SUNG[SUNG_DAU].bang, magSize: SUNG[SUNG_DAU].bang,
    reloading: false, reloadT: 0, aiming: false, wave: 0, waveBreak: 0,
    score: 0, combo: 0, kills: 0, shots: 0, hits: 0, best: 0, time: 0,
    drones: [], bolts: [], pickups: [], won: false, ban: null, guc: 0, sung: SUNG_DAU,
  };
  let events = [];
  let nextId = 1;
  let reloadElapsed = 0;
  let nghiBan = 0;
  let finale = 0;
  let luotNham = 0;
  let theFire = 0;
  let trumRa = false; // trum cua ban nay da ra chua
  let quaiCon = 0, quaiTong = 0, quaiCho = 0, quaiThu = 0, quaiNghi = 0, toLich = []; // quai co canh & lich ra quai to
  let doiLich = [], doiCho = 0; // cac doi hinh drone con lai cua vong
  const movement = new WeakMap();
  const projectiles = new WeakMap();

  // Tran hai nguoi: ghi ro viec nay cua ai (0 chu phong, 1 dong doi). Choi mot minh thi su kien y nhu cu.
  const cua = (nguoi) => (state.ban ? { ai: nguoi === state ? 0 : 1 } : {});
  const caHai = () => (state.ban ? [state, state.ban] : [state]);
  const hoi = (mau) => { for (const n of caHai()) if (!n.guc) n.hp = Math.min(MAX_HP, n.hp + mau); };

  function eventAt(type, entity, extra = {}) {
    events.push({ type, id: entity.id, x: entity.x, y: entity.y, z: entity.z, ...extra });
  }

  function spawnDrone(type, yaw, pitch, distance) {
    const stats = TYPES[type];
    const mau = !state.ban ? stats.hp : type === 'dragon' ? Math.round(stats.hp * 1.7) : type === 'boss' ? Math.round(stats.hp * 1.6) : stats.hp;
    const horizontal = distance * Math.cos(pitch);
    const drone = {
      id: nextId++, type, x: horizontal * Math.sin(yaw), y: distance * Math.sin(pitch),
      z: -horizontal * Math.cos(yaw), vx: 0, vy: 0, vz: 0, radius: stats.radius,
      hp: mau, maxHp: mau, charging: 0, flash: 0, dead: false,
    };
    const motion = {
      yaw, pitch, distance, baseDistance: distance, direction: rng() < 0.5 ? -1 : 1,
      phase: rng() * Math.PI * 2, cooldown: 2.5 + rng() * 3,
    };
    if (type === 'dragon') {
      Object.assign(drone, { y: CAO_RONG, facing: 0, cui: 0, nghieng: 0, phase: 1, stagger: 0, don: 0, wings: { L: 1, R: 1 } });
      Object.assign(motion, { tia: 0, luotTia: rng() < 0.5 ? 1 : 0, bay: 0, vong: 0, ben: motion.direction, luot: 0, sap: false, da: 0, rong: BAY_RONG[1].rong, bo: 0, gan: 0, sut: 0, cho: 1.8, cooldown: breathDelay(1), weakDamage: 0, remaining: 0, interval: 0 });
    }
    movement.set(drone, motion);
    state.drones.push(drone);
  }

  const soQuai = () => { let n = 0; for (const d of state.drones) if (laQuai(d.type)) n++; return n; };
  const soTo = () => { let n = 0; for (const d of state.drones) if (laTo(d.type)) n++; return n; };
  const dong = (n, he = 1.5) => (state.ban ? Math.round(n * he) : n);
  const tranQuai = () => Math.max(1, dong(BAN[state.wave].cungLuc, HAI.cungLuc) - (soTo() > 0 ? (state.ban ? 2 : 1) : 0));

  function escorts(phase) {
    const bay = () => state.drones.length - soQuai();
    if (bay() < 4) spawnDrone(phase === 3 ? 'gunner' : 'scout', -0.65, -0.03, 8);
    if (bay() < 4) spawnDrone('scout', 0.65, -0.03, 8);
  }

  /** Mot doi hinh drone chui ra tu cong khong gian roi cung luon theo mot duong bay xa gan */
  function spawnDoi({ kieu, ds }) {
    const so = dong(ds.length), pha = rng() * 6.2832, ben = rng() < 0.5 ? -1 : 1, yaw = (rng() * 2 - 1) * 0.35, xa = 13;
    events.push({ type: 'portalMo', x: xa * Math.sin(yaw), y: -0.1, z: -xa * Math.cos(yaw), loai: ds[0], so, doiHinh: kieu });
    for (let i = 0; i < so; i++) {
      spawnDrone(ds[i % ds.length], yaw, 0, xa);
      const m = movement.get(state.drones[state.drones.length - 1]);
      m.doi = { kieu, i, so, pha, ben, tuoi: 0, yaw, xa, hep: 1 };
      m.cooldown = 2.4 + rng() * 4;
    }
  }

  /** Cho cua tung chiec trong doi hinh. Khoang cach tinh bang met nen luc bay ra xa ca doi nho lai, luc sa vao thi to len */
  function choDoi(g, dt) {
    g.tuoi += dt;
    const t = g.tuoi - (g.kieu === 'ran' ? g.i * 0.36 : 0), giua = g.i - (g.so - 1) / 2, cuoi = !doiLich.length && state.drones.length <= 2;
    g.hep += ((cuoi ? 0.35 : 1) - g.hep) * (1 - Math.exp(-1.5 * dt));
    let yaw = g.ben * 0.5 * Math.sin(0.6 * t), xa = 8.8 - 3.4 * Math.sin(0.62 * t + g.pha * 0.2), y = -0.2 + 0.22 * Math.sin(0.9 * t);
    if (g.kieu === 'V') {
      xa += Math.abs(giua) * 0.7;
      yaw += giua * 1.3 / xa;
      y += Math.abs(giua) * 0.12;
    } else if (g.kieu === 'vong') {
      const a = g.i / g.so * 6.2832 + 1.25 * g.ben * t;
      yaw += (1.3 + 0.09 * g.so) * Math.cos(a) / xa;
      y += 0.62 * Math.sin(a);
    } else {
      xa = 7.6 - 3 * Math.sin(0.7 * t);
      yaw = g.ben * 0.78 * Math.min(1, 6.5 / xa) * Math.sin(0.95 * t);
      y = -0.15 + 0.42 * Math.sin(1.9 * t);
    }
    const u = Math.max(0, Math.min(1, t / 2)), em = u * u * (3 - 2 * u);
    cho.yaw = tron(g.yaw, yaw * g.hep, em);
    cho.y = tron(-0.1, y, em);
    cho.xa = tron(g.xa, Math.max(4.4, cuoi ? Math.min(7, xa) : xa), em);
  }

  function tamQuai(type) {
    if (type === 'bocanh') return 4.5 + rng() * 0.7;
    if (type === 'rongcon') return 4.2 + rng() * 1.2;
    return 4.1 + rng() * 1.3;
  }

  function spawnDotQuai() {
    const ban = BAN[state.wave], trong = tranQuai() - soQuai();
    if (trong <= 0 || quaiCon <= 0) return 0;
    const maxNhom = Math.min(4, trong, quaiCon);
    const nhom = maxNhom <= 1 ? maxNhom : Math.min(maxNhom, 2 + Math.floor(rng() * (maxNhom - 1 + 0.99)));
    const goc = ban.goc * DEG, pYaw = (rng() * 2 - 1) * (goc * 0.62), pXa = 6.6 + rng() * 0.7;
    const pY = Math.max(SAN + 0.25 + 0.62, Math.min(CAO_NHAT - 0.08, pXa * Math.tan(11 * DEG), tron(ban.cao[0], ban.cao[1], rng())));
    const doiHinh = quaiThu % 2 === 0 ? 'V' : 'quat';
    const loaiNhom = Array.from({ length: nhom }, () => ban.loai[quaiThu++ % ban.loai.length]);
    events.push({ type: 'portalMo', x: pXa * Math.sin(pYaw), y: pY, z: -pXa * Math.cos(pYaw), loai: loaiNhom[0], so: nhom, doiHinh });

    // Neu nhom co rong con thi gan cung goc luon de bay thanh cap luon song
    const pairPhase = rng() * 6.2832;
    let pairCount = 0;
    const center = (nhom - 1) / 2;
    for (let k = 0; k < nhom; k++) {
      const type = loaiNhom[k], stats = QUAI[type];
      const rel = k - center;
      const offYaw = doiHinh === 'V' ? rel * 0.16 : rel * 0.24;
      const offXa = doiHinh === 'V' ? Math.abs(rel) * 0.55 : 0.25 * (rel * rel);
      const offY = doiHinh === 'V' ? (k % 2 ? 0.12 : -0.10) : rel * 0.08;
      const isRongPair = type === 'rongcon' && nhom >= 2;
      const yawDich = isRongPair ? pYaw + (pairCount % 2 ? 0.14 : -0.14) : pYaw + offYaw;
      const phase = isRongPair ? pairPhase + pairCount * 0.35 : rng() * 6.2832;
      if (isRongPair) pairCount++;
      const quai = {
        id: nextId++, type, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        radius: stats.radius, hp: stats.hp, maxHp: stats.hp, charging: 0, flash: 0, dead: false,
      };
      const tam = Math.min(5.5, tamQuai(type) + offXa * 0.45);
      const m = {
        yaw: yawDich, goc, xa: pXa + offXa, cao: Math.max(SAN + 0.22 + stats.radius, Math.min(CAO_NHAT - 0.04, pY + offY)),
        tam, phase, huong: rng() < 0.5 ? -1 : 1,
        vong: rng() < 0.5 ? -1 : 1, dai: 0, ve: 0, vut: 0.4 + rng() * 0.4, ox: 0, oy: 0, dx: 0, dy: 0,
        tuYaw: pYaw, tuY: pY, tuXa: pXa, ra: 1.25, raLau: 1.25,
        phaOng: 0, dz: 0, oz: 0, hep: 1, tuoi: 0, nhanh: 1, nhanhDich: 1, doiY: 0.5 + rng(), tx: 0, ty: 0, tz: 0, txD: 0, tyD: 0, tzD: 0, banCho: 2.2 + rng() * 2.0, daBan: false,
        phunCho: 3.5 + rng() * 3.0, baoPhun: 0, vutCho: 0.6, doiXa: 0.8 + rng() * 3, lui: 0, luiDich: 0,
      };
      movement.set(quai, m);
      datQuai(quai, pYaw, pY, pXa);
      state.drones.push(quai);
      quaiCon--;
      eventAt('quaiLen', quai, { droneType: type });
    }
    return nhom;
  }

  function datQuai(d, yaw, y, xa) {
    d.x = xa * Math.sin(yaw);
    d.y = y;
    d.z = -xa * Math.cos(yaw);
  }

  /** Dap roi luon nhu chim: phan dau nhip vo canh leo len, phan sau dang canh truot xuong. Tra ve 0..1 */
  function dapLuon(t, nhip) {
    const u = t / nhip % 1, k = u < 0.38 ? u / 0.38 : 1 - (u - 0.38) / 0.62;
    return k * k * (3 - 2 * k) + (u < 0.38 ? 0.05 * Math.sin(k * 6 * Math.PI) * Math.sin(k * Math.PI) : 0);
  }

  const cho = { yaw: 0, y: 0, xa: 0 };
  /** Cho con quai dang luon toi: bay tu cong khong gian lai gan roi luon dung kieu cua tung loai. */
  function choLuon(d, m, dt) {
    const gan = m.xa - m.tam, p = m.phase, L = LUON[d.type];
    const t = m.ra > 0 ? 0 : (m.tuoi += dt);
    const mo = m.ra > 0 ? 0 : Math.min(1, m.tuoi / 1.1) ** 1.5; // vao vong luon tu tu, khong giat
    if (m.ra <= 0) m.xa -= Math.min(QUAI[d.type].toc * (1 + (state.wave - 1) * 0.08), Math.max(0, gan) * 1.35 + 0.15) * dt * (gan > 0 ? 1 : 0);
    const cuoi = quaiCon <= 0 && state.drones.length <= 2, goc = cuoi ? Math.min(m.goc, GOC_CUOI) : d.type === 'bocanh' ? Math.min(m.goc, 16 * DEG) : m.goc;
    if (Math.abs(m.yaw) > goc) m.huong = -Math.sign(m.yaw);
    if (m.ra <= 0) m.yaw += m.huong * (cuoi && Math.abs(m.yaw) > goc ? 0.32 : 0.15) * dt;
    m.hep += ((cuoi ? 0.4 : 1) - m.hep) * (1 - Math.exp(-1.5 * dt)); // con cuoi luon hep lai cho de tim
    // Doi y bat chot: luc vot nhanh luc cham, co khi quay dau, kem mot cu tat ngang, de khong doan truoc duoc
    if (m.ra <= 0 && (m.doiY -= dt) <= 0) {
      m.doiY = 0.7 + rng() * 1.1;
      m.nhanhDich = (rng() < 0.3 ? -1 : 1) * (0.85 + rng() * 0.9);
      m.txD = (rng() * 2 - 1) * L.ne;
      m.tyD = (rng() * 2 - 1) * L.ne * 0.9;
      m.tzD = (rng() * 2 - 1) * L.ne * 2.5;
    }
    // Luc vong ra xa, luc sa vao gan, moi con mot nhip
    if (m.ra <= 0 && (m.doiXa -= dt) <= 0) {
      m.doiXa = 1.8 + rng() * 2.4;
      m.luiDich = m.luiDich > 0.5 || rng() < 0.3 ? rng() * 0.2 : 0.65 + rng() * 0.35;
    }
    m.lui += ((cuoi ? 0 : m.luiDich) - m.lui) * (1 - Math.exp(-1.2 * dt));
    const e = 1 - Math.exp(-3.2 * dt);
    m.nhanh += (m.nhanhDich - m.nhanh) * e;
    m.tx += (m.txD - m.tx) * e;
    m.ty += (m.tyD - m.ty) * e;
    m.tz += (m.tzD - m.tz) * e;
    if (m.ra <= 0) m.dai += dt * m.nhanh;
    const w = L.nhip * m.dai + p;
    let ngang = 0, doc = 0, xaThem = 0;
    if (d.type === 'doi') {
      // Hinh so 8 nam ngang: cat qua truoc mat luc sat nhat, nga canh vong ra xa roi luon lai
      ngang = L.ngang * Math.sin(w);
      doc = L.doc * Math.sin(2 * w) + 0.16 * dapLuon(t + p, 1.2) - 0.08;
      xaThem = -L.sau * Math.cos(2 * w) * 0.5 - L.sau * 0.35 * Math.cos(w);
    } else if (d.type === 'ong') {
      // Bay giat cuc: lao ngan (0) -> phanh khung re canh ban tia (1) -> lach ngang (2)
      m.banCho -= dt;
      if ((m.vut -= dt) <= 0) {
        m.phaOng = (m.phaOng + 1) % 3;
        if (m.phaOng === 0) {
          m.vut = 0.5 + rng() * 0.2;
          m.dx = (m.dx > 0 ? -1 : 1) * L.ngang * (0.45 + rng() * 0.55);
          m.dy = (rng() * 2 - 1) * L.doc;
          m.dz = (rng() * 2 - 1) * L.sau;
          m.daBan = false;
        } else if (m.phaOng === 1) {
          m.vut = 0.6;
          m.daBan = false;
        } else {
          m.vut = 0.35 + rng() * 0.2;
          m.dx *= -0.2 - rng() * 0.4;
          m.dy = (rng() * 2 - 1) * L.doc * 0.7;
          m.dz *= -0.5;
        }
      }
      if (m.phaOng === 1 && m.vut < 0.45 && !m.daBan && m.banCho <= 0 && m.xa < 6 && m.ra <= 0 && state.bolts.length < (state.wave === 3 ? 4 : 3) && !d.charging) {
        m.daBan = true;
        m.banCho = 5.5 + rng() * 2.5;
        eventAt('droneFire', d, { co: 0.72, droneType: 'ong' });
        bayDan({ x: d.x, y: d.y, z: d.z, damage: 2, toc: 4.8, radius: 0.22, lua: false, spread: 0 });
      }
      const k = 1 - Math.exp(-(m.phaOng === 1 ? 6 : 4.4) * dt);
      m.ox += (m.dx - m.ox) * k;
      m.oy += (m.dy - m.oy) * k;
      m.oz += (m.dz - m.oz) * k;
      ngang = m.ox + (m.phaOng === 1 ? 0.012 * Math.sin(32 * t + p) : 0);
      doc = m.oy + (m.phaOng === 1 ? 0.025 * Math.sin(24 * t + p) : 0.05 * Math.sin(3.4 * t + p));
      xaThem = m.oz + 0.05 * Math.sin(14 * t + p);
    } else if (d.type === 'rongcon') {
      // Luon vong tron lon quanh mot diem, vua boi song vua luot sat lai; co cap thi bay noi duoi nhau
      ngang = L.ngang * Math.sin(w);
      doc = L.doc * Math.sin(w + 0.9) + 0.24 * dapLuon(t + p, 2.4) - 0.12;
      xaThem = L.sau * Math.cos(w);
    } else {
      // Bo canh: nang ne, chao so 8 cham
      ngang = L.ngang * Math.sin(w);
      doc = L.doc * Math.sin(2 * w);
      xaThem = L.sau * Math.cos(w);
    }
    // Tam vong luon ha xuong vua du de ca vong nam gon duoi muc CAO_NHAT, khoi bi cat phang o dinh
    const day = SAN + 0.2 + d.radius, bien = L.doc + 0.1, giua = Math.max(day + bien, Math.min(CAO_NHAT - bien, m.cao));
    cho.xa = Math.max(2.6, m.xa + (xaThem + m.tz) * mo + XA_LUI * m.lui * (d.type === 'bocanh' ? 0.6 : 1));
    cho.yaw = m.yaw + (ngang + m.tx) * mo * m.hep * Math.min(1, 5.2 / cho.xa); // o xa thi luon hep lai theo phoi canh, khong vut nhanh gap doi
    if (state.wave === 1) cho.yaw = Math.max(-58 * DEG, Math.min(58 * DEG, cho.yaw));
    cho.y = Math.max(day, Math.min(CAO_NHAT, cho.xa * Math.tan(12.2 * DEG), m.cao + (giua - m.cao + doc + m.ty) * mo));
  }

  /** Quai co canh: ra tu cong khong gian, luon theo loai, den luot thi bo nhao can, vot qua vai roi vong ve cho. */
  function tickQuai(d, m, dt, dangCan) {
    const stats = QUAI[d.type], oldX = d.x, oldY = d.y, oldZ = d.z;
    m.vutCho = Math.max(0, (m.vutCho ?? 0) - dt);
    if (d.type === 'rongcon' && !d.charging && m.ra <= 0) {
      if (m.baoPhun > 0) {
        m.baoPhun -= dt;
        if (m.baoPhun <= 0) {
          m.baoPhun = 0;
          m.phunCho = 6.5 + rng() * 2.5;
          eventAt('quaiPhun', d, { droneType: 'rongcon', giaiDoan: 'ban' });
          bayDan({ x: d.x, y: d.y, z: d.z, damage: 2, toc: 4.5, radius: 0.24, lua: true, spread: 0 });
        }
      } else {
        m.phunCho -= dt;
        if (m.phunCho <= 0 && m.xa < 6 && state.bolts.length < 3) {
          m.baoPhun = 0.65;
          eventAt('quaiPhun', d, { droneType: 'rongcon', giaiDoan: 'bao' });
        }
      }
    }
    if (d.charging > 0) {
      d.charging = Math.min(1, d.charging + dt / GIAY_CAN);
      const lay = Math.min(1, d.charging / LAY_DA), lao = Math.max(0, (d.charging - LAY_DA) / (1 - LAY_DA)) ** 1.5, em = lay * lay * (3 - 2 * lay);
      datQuai(d, m.tuYaw - m.vong * 0.3 * Math.sin(Math.PI * lao), tron(m.tuY + 0.3 * em, -0.12, lao), tron(m.tuXa + 0.7 * em, CAN, lao));
      if (d.charging >= 1) {
        d.charging = 0;
        m.ve = VE_CHO;
        m.luiDich = 0; // ve cho gan truoc, vong ra sau lung ma con lui xa nua thi bay qua nhanh
        m.lui = 0;
        m.doiXa = VE_CHO + rng() * 1.5;
        m.sau = state.wave > 1 && soQuai() > 2; // ban 1 va luc con it con: tat ngang roi ve, khong vong ra sau lung
        m.tuY = d.y;
        m.tuXa = CAN;
        quaiNghi = NGHI_CAN;
        const nham = chonNguoi();
        matMau(nham ? state.ban : state, { damage: stats.damage, x: d.x, y: d.y, z: d.z });
      }
    } else {
      choLuon(d, m, dt);
      if (m.ra > 0) {
        m.ra = Math.max(0, m.ra - dt);
        const u = 1 - m.ra / m.raLau, em = u * u * (3 - 2 * u);
        datQuai(d, tron(m.tuYaw, m.yaw, em), tron(m.tuY, m.cao, em), tron(m.tuXa, m.xa, em));
      } else if (m.ve > 0) {
        m.ve = Math.max(0, m.ve - dt);
        const u = 1 - m.ve / VE_CHO, em = u * u * (3 - 2 * u);
        datQuai(d, m.sau ? tron(m.tuYaw, cho.yaw + m.vong * 2 * Math.PI, 1 - (1 - u) ** 1.7) : tron(m.tuYaw, cho.yaw, em) + m.vong * 0.35 * Math.sin(u * Math.PI), tron(m.tuY, cho.y, em) + 0.25 * Math.sin(u * Math.PI), tron(m.tuXa, cho.xa, em) - 0.35 * Math.sin(Math.PI * Math.min(1, u / 0.35)));
      } else {
        datQuai(d, cho.yaw, cho.y, cho.xa);
        if (!dangCan && quaiNghi <= 0 && m.xa - m.tam < 0.5 && m.lui < 0.3 && !(m.baoPhun > 0)) {
          d.charging = 1e-3;
          m.tuYaw = cho.yaw;
          m.tuY = cho.y;
          m.tuXa = cho.xa;
          eventAt('quaiCan', d, { droneType: d.type });
        }
      }
    }
    d.vx = (d.x - oldX) / dt;
    d.vy = (d.y - oldY) / dt;
    d.vz = (d.z - oldZ) / dt;
    const xaHien = Math.hypot(d.x, d.z);
    if (xaHien < 2.25 && Math.hypot(d.vx, d.vy, d.vz) > 2.5 && m.vutCho <= 0) {
      m.vutCho = 1.8;
      eventAt('quaiVut', d, { droneType: d.type, vx: d.vx, vy: d.vy, vz: d.vz });
    }
  }

  /** Quai to ra giua ban. Hai nguoi choi chung thi ra 2 con, mau x1.3. Ban 3 thi bay thap hai ben, khong che rong. */
  function spawnQuaiTo(type, canhRong = false, benChinh = 0) {
    const stats = QUAI_TO[type], so = state.ban ? 2 : 1;
    const mau = Math.round(stats.hp * (state.ban ? 1.3 : 1));
    const bens = so === 2 ? [-1, 1] : [benChinh || (rng() < 0.5 ? -1 : 1)];
    for (const ben of bens) {
      const yaw = canhRong ? ben * 0.55 : ben * (so === 2 ? 0.36 : 0.18 + rng() * 0.18);
      const y = (canhRong ? -0.35 : -0.18 + (rng() * 2 - 1) * 0.16) - stats.ha;
      const xa = 8.4;
      const d = {
        id: nextId++, type, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        radius: stats.radius, hp: mau, maxHp: mau, charging: 0, flash: 0, dead: false,
        facing: 0, cui: 0, nghieng: 0, stagger: 0,
      };
      const m = {
        dai: rng() * 6.2832, yaw, y, xa, tam: stats.gan + 0.4 + rng() * 0.6, ben, canhRong,
        huong: -ben, doiHuong: 1.8 + rng() * 1.8, tocYaw: 0.22 + rng() * 0.08,
        cooldown: 2.6 + rng() * 1.4, weakDamage: 0, remaining: 0, interval: 0,
        ve: 1.1, veLau: 1.1, veNgang: 0, tuYaw: yaw, tuY: y, tuXa: xa,
      };
      movement.set(d, m);
      datQuai(d, yaw, y, xa);
      nhinNguoi(d);
      state.drones.push(d);
      eventAt('toDen', d, { droneType: type });
    }
  }

  function tickTo(d, m, dt, dangCan) {
    const stats = QUAI_TO[d.type], oldX = d.x, oldY = d.y, oldZ = d.z;
    const kepTo = (y) => Math.max(TO_CAO_THAP - stats.ha, Math.min(TO_CAO_CAO - stats.ha, y));
    const ban = d.stagger > 0 || d.charging > 0 || m.remaining > 0;
    const motMinh = state.drones.length === 1;
    if ((m.doiHuong -= dt) <= 0 && !ban) {
      m.doiHuong = 1.8 + rng() * 1.8;
      m.huong = rng() < 0.65 ? -m.huong : m.huong;
      m.tocYaw = 0.2 + rng() * 0.14;
      m.tam = stats.gan + 0.3 + rng() * 0.8;
    }
    const gioi = motMinh ? GOC_CUOI : m.canhRong ? 0.76 : 0.85;
    const tamYaw = m.canhRong && !motMinh ? m.ben * 0.55 : 0;
    const lech = m.yaw - tamYaw;
    if (lech > gioi) m.huong = -1;
    else if (lech < -gioi) m.huong = 1;
    const mucYaw = tamYaw + Math.max(-gioi, Math.min(gioi, lech + m.huong * (ban ? 0.05 : m.tocYaw) * dt));
    const t = m.dai += dt * (ban ? 0.22 : 0.85);
    const mucXa = Math.max(stats.gan, Math.min(stats.gan + 3, m.tam + 1.2 * (1 - Math.cos(0.75 * t)))); // sa vao gan roi vong ra xa
    const mucY = kepTo((m.canhRong ? -0.35 : -0.15) - stats.ha + 0.18 * Math.sin(0.95 * t));

    if (d.stagger > 0) {
      d.stagger = Math.max(0, d.stagger - dt); // choang dung 1 giay (1 -> 0)
      m.y = kepTo(m.y - 0.18 * dt);
      if (!d.stagger) {
        m.ve = m.veLau = 0.9;
        m.veNgang = 0;
        m.tuYaw = m.yaw;
        m.tuY = m.y;
        m.tuXa = m.xa;
      }
    } else if (d.charging > 0 && d.type === 'camap') {
      d.charging = Math.min(1, d.charging + dt / 2.2);
      if (d.charging < 0.55) {
        const u = d.charging / 0.55, e = u * u * (3 - 2 * u);
        m.yaw = m.tuYaw;
        m.y = kepTo(tron(m.tuY, m.tuY + 0.12, e));
        m.xa = tron(m.tuXa, m.tuXa + 0.7, e);
      } else {
        const u = (d.charging - 0.55) / 0.45, lao = u ** 1.4;
        m.yaw = Math.max(-1.05, Math.min(1.05, m.tuYaw - m.ben * 0.24 * Math.sin(Math.PI * u)));
        m.y = kepTo(tron(m.tuY + 0.12, -0.18, lao));
        m.xa = tron(m.tuXa + 0.7, LAO_TOI, lao);
      }
      if (d.charging >= 1) {
        d.charging = 0;
        m.cooldown = 2.6 + rng() * 1.2;
        m.ve = m.veLau = 1.65;
        m.veNgang = -(Math.sign(m.yaw) || m.ben) * 0.42;
        m.tuYaw = m.yaw;
        m.tuY = m.y;
        m.tuXa = m.xa;
        eventAt('toCan', d, { droneType: d.type });
        matMau(chonNguoi() ? state.ban : state, { damage: stats.lao, x: d.x, y: d.y, z: d.z });
      }
    } else if (d.charging > 0 && d.type === 'bocap') {
      d.charging = Math.min(1, d.charging + dt / 1.6);
      m.y = kepTo(mucY);
      m.xa += (mucXa - m.xa) * (1 - Math.exp(-3 * dt));
      if (d.charging >= 1) {
        d.charging = 0;
        m.remaining = stats.vien;
        m.interval = 0;
      }
    } else if (m.ve > 0) {
      m.ve = Math.max(0, m.ve - dt);
      const u = 1 - m.ve / m.veLau, e = u * u * (3 - 2 * u);
      m.yaw = Math.max(-1.08, Math.min(1.08, tron(m.tuYaw, mucYaw, e) + m.veNgang * Math.sin(u * Math.PI)));
      m.y = kepTo(tron(m.tuY, mucY, e));
      m.xa = tron(m.tuXa, mucXa, e);
    } else {
      m.yaw = motMinh && Math.abs(m.yaw) > GOC_CUOI ? m.yaw + (mucYaw - m.yaw) * (1 - Math.exp(-1.5 * dt)) : mucYaw;
      m.y = kepTo(m.y + (mucY - m.y) * (1 - Math.exp(-2.8 * dt)));
      m.xa += (mucXa - m.xa) * (1 - Math.exp(-2.6 * dt));
    }

    datQuai(d, m.yaw, m.y, m.xa);
    d.vx = (d.x - oldX) / dt;
    d.vy = (d.y - oldY) / dt;
    d.vz = (d.z - oldZ) / dt;
    nhinNguoi(d);
    const ngang = d.vx * Math.cos(d.facing) - d.vz * Math.sin(d.facing);
    d.nghieng += (Math.max(-0.45, Math.min(0.45, -0.11 * ngang)) - d.nghieng) * (1 - Math.exp(-5 * dt));

    if (d.stagger > 0 || d.charging > 0) return;
    if (m.remaining > 0) {
      m.interval -= dt;
      if (m.interval > 1e-9) return;
      const diemBan = diemRong(d, 0, 0.42, 0.2, diem);
      eventAt('toBan', d, { droneType: d.type, x: diemBan.x, y: diemBan.y, z: diemBan.z });
      bayDan({ x: diemBan.x, y: diemBan.y, z: diemBan.z, damage: stats.ban, toc: 5.8, radius: 0.2, lua: true, spread: 0 });
      m.remaining--;
      m.interval += 0.25;
      if (m.remaining === 0) m.cooldown = 2.8 + rng() * 1.3;
    } else if (!m.ve && (m.cooldown -= dt) <= 1e-9 && !dangCan) {
      d.charging = 1e-3;
      m.weakDamage = 0;
      m.tuYaw = m.yaw;
      m.tuY = m.y;
      m.tuXa = m.xa;
      eventAt('toGong', d, { droneType: d.type });
    }
  }

  function hitTo(d, n, { part }, dmg, mat, x, y, z) {
    const m = movement.get(d);
    events.push({ type: 'droneHit', id: d.id, x, y, z, part, dmg, crit: dmg >= 2, ...cua(n) });
    if (!d.hp || !d.charging || (part !== 'core' && part !== 'head')) return;
    m.weakDamage += mat;
    if (m.weakDamage < QUAI_TO[d.type].chan) return;
    d.stagger = 1;
    d.charging = m.remaining = m.ve = 0;
    m.cooldown = 2.6 + rng() * 1.2;
    eventAt('toChoang', d, { droneType: d.type });
  }

  /** Trum tu tren cao phia xa sa xuong khi ban da sach quai */
  function spawnTrum(type) {
    const stats = TRUM[type], mau = Math.round(stats.hp * (state.ban ? 1.6 : 1));
    trumRa = true;
    const d = {
      id: nextId++, type, x: 0, y: 2.6, z: -17, vx: 0, vy: 0, vz: 0, radius: stats.radius, hp: mau, maxHp: mau, charging: 0, flash: 0, dead: false,
      facing: 0, cui: 0, nghieng: 0, phase: 1, stagger: 0, don: 0,
    };
    const m = {
      dai: 0, da: 1, sut: 0, cooldown: 4.6, weakDamage: 0, remaining: 0, interval: 0, luot: 0, tia: 0,
      yaw: 0, y: 2.6, xa: 17, ve: 2.4, veLau: 2.4, veNgang: 0, tuYaw: 0, tuY: 2.6, tuXa: 17,
    };
    movement.set(d, m);
    nhinNguoi(d);
    state.drones.push(d);
    eventAt('trumDen', d, { droneType: type });
  }

  /** Cho trum dang luon toi: vong ra 11-12 met roi sa vao 6-7 met. Dai bang luon rong va dai hoi, su tu nang hon, drox me truot ngang, bo cap chua bay thap vi duoi vuon cao */
  function choTrum(d, m, dt) {
    const t = m.dai += dt * m.da * (d.phase === 2 ? 1.2 : 1);
    if (d.type === 'daibang') {
      cho.yaw = 0.52 * Math.sin(0.6 * t);
      cho.xa = 9.4 + 2.6 * Math.sin(0.72 * t + 1);
      cho.y = -0.1 + 0.75 * (dapLuon(t, 2.6) - 0.5) + 0.2 * Math.sin(1.1 * t);
    } else if (d.type === 'droxme') {
      cho.yaw = 0.5 * Math.sin(0.62 * t) + 0.12 * Math.sin(1.9 * t);
      cho.xa = 9.6 + 2.6 * Math.sin(0.8 * t + 1);
      cho.y = 0.3 * Math.sin(1.2 * t);
    } else if (d.type === 'bocapchua') {
      cho.yaw = 0.48 * Math.sin(0.55 * t) + 0.09 * Math.sin(1.6 * t);
      cho.xa = 8.4 + 2.2 * Math.sin(0.76 * t + 1);
      cho.y = -0.5 + 0.28 * Math.sin(0.95 * t);
    } else {
      cho.yaw = 0.52 * Math.sin(0.52 * t) + 0.08 * Math.sin(1.7 * t);
      cho.xa = 9 + 2.4 * Math.sin(0.68 * t + 2);
      cho.y = -0.15 + 0.55 * (dapLuon(t, 1.7) - 0.5) + 0.25 * Math.sin(0.88 * t);
    }
  }

  /** Bay ve cho luon trong `lau` giay. ngang: tat sang mot ben bao nhieu rad tren duong ve, luon o truoc mat nguoi choi */
  function veCho(m, lau, ngang) {
    m.ve = m.veLau = lau;
    m.veNgang = ngang;
    m.tuYaw = m.yaw;
    m.tuY = m.y;
    m.tuXa = m.xa;
  }

  function nghiDon(d) {
    return d.phase === 2 ? 1.8 + rng() * 0.9 : 3 + rng() * 1.2;
  }

  /** Tia laze cua trum va cua rong: gom nang luong, roi quet ngang qua nguoi choi. Luc nap van tinh mau vao loi, nhung tia da ban ra moi bi cat */
  function moTia(d, m) {
    d.don = 2;
    d.charging = 1e-3;
    m.tia = m.weakDamage = 0;
    m.tiaTrung = false;
    m.tiaBen = rng() < 0.5 ? -1 : 1;
    eventAt('tiaNap', d, { droneType: d.type, giay: TIA_NAP, ben: m.tiaBen });
  }

  /** Tra ve true khi tia bi ban cat */
  function tickTia(d, m, dt, sat, chan) {
    if (!m.tia) {
      d.charging = Math.min(1, d.charging + dt / TIA_NAP);
      if (d.charging < 1) return false;
      m.tia = 1e-9;
      eventAt('tiaBan', d, { droneType: d.type, giay: TIA_BAN, ben: m.tiaBen });
      return false;
    }
    m.tia += dt / TIA_BAN;
    if (m.tia > 0.2 && m.weakDamage >= chan) return true;
    if (m.tia >= 0.5 && !m.tiaTrung) {
      m.tiaTrung = true;
      for (const n of caHai()) if (state.phase === 'playing') matMau(n, { damage: sat, x: d.x, y: d.y, z: d.z });
    }
    if (m.tia >= 1) m.tia = d.charging = 0;
    return false;
  }

  function tatTia(d, m) {
    if (d.don === 2 && d.charging) eventAt('tiaTat', d, { droneType: d.type });
    m.tia = 0;
  }

  function choangTrum(d, m) {
    tatTia(d, m);
    d.stagger = 1;
    d.charging = m.remaining = m.ve = 0;
    m.cooldown = nghiDon(d);
    eventAt('trumChoang', d, { droneType: d.type });
  }

  function tickTrum(d, m, dt) {
    const stats = TRUM[d.type], gian = d.phase === 2, oldX = d.x, oldY = d.y, oldZ = d.z;
    const ban = d.stagger > 0 || d.charging > 0 || m.remaining > 0;
    m.da += ((ban ? 0.12 : 1) - m.da) * (1 - Math.exp(-4 * dt));
    m.sut += ((d.stagger > 0 ? 1 : 0) - m.sut) * (1 - Math.exp(-5 * dt));
    choTrum(d, m, dt);
    if (d.stagger > 0) {
      d.stagger = Math.max(0, d.stagger - dt / 1.5);
      if (!d.stagger) veCho(m, 1.4, 0);
    } else if (d.charging > 0 && d.don === 0) {
      d.charging = Math.min(1, d.charging + dt / (gian ? LAO * 0.85 : LAO));
      const lay = Math.min(1, d.charging / LAY_LAO), em = lay * lay * (3 - 2 * lay), lao = Math.max(0, (d.charging - LAY_LAO) / (1 - LAY_LAO)) ** 1.6;
      m.yaw = m.tuYaw - m.huong * 0.35 * Math.sin(Math.PI * lao);
      m.y = tron(m.tuY + 0.5 * em, -0.25, lao);
      m.xa = tron(m.tuXa + 1.1 * em, LAO_TOI * 1.35, lao);
      if (d.charging >= 1) {
        d.charging = 0;
        m.cooldown = nghiDon(d);
        veCho(m, 1.9 + stats.tat * 2, -(Math.sign(m.yaw) || m.huong) * stats.tat);
        eventAt('trumCan', d, { droneType: d.type });
        matMau(chonNguoi() ? state.ban : state, { damage: stats.lao, x: d.x, y: d.y, z: d.z });
      }
    } else if (m.ve > 0) {
      m.ve = Math.max(0, m.ve - dt);
      const u = 1 - m.ve / m.veLau, em = u * u * (3 - 2 * u);
      m.yaw = tron(m.tuYaw, cho.yaw, em) + m.veNgang * Math.sin(u * Math.PI);
      m.y = tron(m.tuY, cho.y, em) + 0.25 * Math.sin(u * Math.PI);
      m.xa = tron(m.tuXa, cho.xa, em);
    } else {
      m.yaw = cho.yaw;
      m.y = cho.y;
      m.xa = cho.xa;
    }
    datQuai(d, m.yaw, m.y - 0.4 * m.sut, m.xa);
    d.vx = (d.x - oldX) / dt;
    d.vy = (d.y - oldY) / dt;
    d.vz = (d.z - oldZ) / dt;
    nhinNguoi(d);
    const ngang = d.vx * Math.cos(d.facing) - d.vz * Math.sin(d.facing);
    d.nghieng += (Math.max(-0.5, Math.min(0.5, -0.13 * ngang)) - d.nghieng) * (1 - Math.exp(-5 * dt));
    if (d.stagger > 0 || (d.charging > 0 && d.don === 0)) return;

    if (d.charging > 0 && d.don === 2) {
      if (tickTia(d, m, dt, stats.tia, stats.chan * 2 * (state.ban ? 1.6 : 1))) choangTrum(d, m);
      else if (!d.charging) m.cooldown = nghiDon(d);
    } else if (m.remaining) {
      m.interval -= dt;
      if (m.interval > 1e-9) return;
      phunTrum(d, m, stats);
      if (!--m.remaining) m.cooldown = nghiDon(d);
      m.interval += stats.nhipVien;
    } else if (d.charging > 0) {
      d.charging += dt / (gian ? 1.35 : 1.7);
      if (d.charging < 1) return;
      d.charging = 0;
      m.remaining = m.count = stats.vien[d.phase - 1];
      m.interval = 0;
    } else if (!m.ve && (m.cooldown -= dt) <= 1e-9) {
      d.don = stats.don[m.luot++ % stats.don.length]; // don dau tien la ban tu xa, de lam quen
      if (d.don === 2) {
        moTia(d, m);
        return;
      }
      d.charging = 1e-9;
      m.weakDamage = 0;
      m.huong = rng() < 0.5 ? -1 : 1;
      m.tuYaw = m.yaw;
      m.tuY = m.y;
      m.tuXa = m.xa;
      eventAt('trumGong', d, { droneType: d.type, don: d.don });
    }
  }

  /** Dai bang ban loat dan tu hai canh, drox me ban tu hai ben than, su tu phun luong lua tu mieng, bo cap chua ban kim lua tu duoi */
  function phunTrum(d, m, stats) {
    const thu = m.count - m.remaining, lua = d.type === 'sutu' || d.type === 'bocapchua', ben = thu % 2 ? 1 : -1;
    const { x, y, z } = lua ? diemRong(d, ...MIENG[d.type], diem) : diemRong(d, ben * (d.type === 'droxme' ? 1.5 : 0.95 + 0.4 * thu), d.type === 'droxme' ? -0.1 : 0.8, 0.4, diem);
    if (!thu) {
      eventAt('trumPhun', d, { droneType: d.type });
      if (d.type === 'sutu') eventAt('luaPhun', d, { droneType: d.type, giay: m.count * stats.nhipVien + 0.4 });
    } else if (d.type !== 'sutu') events.push({ type: 'droneFire', id: d.id, x, y, z });
    const sutu = d.type === 'sutu';
    bayDan({ x, y, z, damage: stats.phun, toc: sutu ? 5 : lua ? 5.6 : 6.4, radius: sutu ? 0.34 : lua ? 0.24 : 0.18, lua, spread: lua ? (m.remaining - (m.count + 1) / 2) * 0.17 : 0 });
  }

  function hitTrum(d, n, { part }, dmg, mat, x, y, z) {
    const m = movement.get(d);
    events.push({ type: 'droneHit', id: d.id, x, y, z, part, dmg, crit: dmg >= 2, ...cua(n) });
    if (!d.hp) return;
    if (d.phase === 1 && d.hp <= d.maxHp / 2) {
      d.phase = 2;
      hoi(10);
      if (d.type === 'droxme') spawnDoi({ kieu: 'vong', ds: ['scout', 'scout', 'scout'] });
      else if (coQuai) { quaiCon += dong(2); quaiCho = 0.8; }
      eventAt('trumGian', d, { droneType: d.type });
    }
    if (!d.charging || (part !== 'core' && part !== 'head')) return;
    m.weakDamage += mat;
    if (d.don !== 2 && m.weakDamage >= TRUM[d.type].chan * (state.ban ? 1.6 : 1)) choangTrum(d, m);
  }

  function spawnWave() {
    state.wave++;
    trumRa = false;
    const wave = state.wave;
    const ban = BAN[wave];
    quaiCon = !coQuai ? 0 : ban.quai === Infinity ? Infinity : dong(ban.quai, HAI.quai);
    quaiTong = quaiCon;
    toLich = coQuai ? (ban.to ?? []).map(([phan, type]) => ({ moc: Math.ceil(quaiTong * phan), type })) : [];
    doiLich = [...(ban.doi ?? [])];
    doiCho = 0.9;
    quaiCho = 0.9;
    quaiThu = 0;
    quaiNghi = 1.5;
    if (wave === BAN_CUOI) {
      spawnDrone('dragon', 0, 0, XA_RONG);
      escorts(1);
      events.push({ type: 'waveStart', wave, boss: true, dragon: true });
      return;
    }
    const count = dong(ban.bay.length);
    const spread = 22 * DEG;
    for (let i = 0; i < count; i++) {
      const yaw = (2 * i / (count - 1) - 1) * spread;
      const pitch = (rng() * 8 - 7) * DEG;
      spawnDrone(ban.bay[i % ban.bay.length], yaw, pitch, 6 + rng() * 5);
    }
    events.push({ type: 'waveStart', wave, boss: false });
  }

  function start({ wave = 1, haiNguoi = false, sung = null } = {}) {
    if (!Number.isInteger(wave) || wave < 1 || wave > BAN_CUOI) wave = 1;
    if (coSung(sung)) state.sung = sung;
    const bang = SUNG[state.sung].bang;
    events = [];
    Object.assign(state, {
      phase: 'playing', hp: MAX_HP, ammo: bang, magSize: bang, reloading: false, reloadT: 0,
      aiming: false, wave: wave - 1, waveBreak: 0, score: 0, combo: 0, kills: 0, won: false,
      shots: 0, hits: 0, time: 0, guc: 0,
      ban: haiNguoi ? { hp: MAX_HP, maxHp: MAX_HP, guc: 0, combo: 0, kills: 0, shots: 0, hits: 0, ammo: SUNG[SUNG_DAU].bang, reloading: false, aiming: false, sung: SUNG_DAU } : null,
    });
    luotNham = 0;
    theFire = 0.6;
    state.drones.length = state.bolts.length = state.pickups.length = 0;
    reloadElapsed = 0;
    finale = 0;
    spawnWave();
  }

  function pause() {
    if (state.phase === 'playing') {
      state.phase = 'paused';
      state.aiming = false;
    }
  }

  function resume() {
    if (state.phase === 'paused') state.phase = 'playing';
  }

  function setAiming(value) {
    state.aiming = state.phase === 'playing' && !state.guc && Boolean(value);
  }

  function reload() {
    if (finale || state.phase !== 'playing' || state.guc || state.reloading || state.ammo === state.magSize) return;
    state.reloading = true;
    state.reloadT = reloadElapsed = 0;
    events.push({ type: 'reloadStart' });
  }

  /** Sung cat di duoc nap day san, nen doi sung luon co dan ngay. Giua tran bam doi luc dang thay dan cung duoc. */
  function doiSung(ten) {
    if (finale || state.phase !== 'playing' || state.guc || !coSung(ten) || ten === state.sung) return false;
    state.sung = ten;
    state.ammo = state.magSize = SUNG[ten].bang;
    state.reloading = false;
    state.reloadT = reloadElapsed = 0;
    events.push({ type: 'doiSung', sung: ten });
    return true;
  }

  function clearWave() {
    if (state.drones.length || quaiCon > 0 || toLich.length || doiLich.length || state.waveBreak || state.phase !== 'playing') return;
    const { trum } = BAN[state.wave];
    if (coQuai && trum && !trumRa) {
      spawnTrum(trum);
      return;
    }
    state.bolts.length = 0;
    for (const n of caHai()) if (n.guc) dungDay(n);
    hoi(HOI_VONG);
    state.waveBreak = WAVE_BREAK_SECONDS;
    events.push({ type: 'waveClear', wave: state.wave });
  }

  function fire(dir) {
    if (finale || state.phase !== 'playing' || state.guc) return;
    if (state.ammo === 0) {
      events.push({ type: 'empty' });
      reload();
      return;
    }
    if (state.reloading) return;

    const vien = tinhPhat(state, dir);
    state.ammo--;
    nghiBan = 0;
    anDan(state, state.sung, vien);
    if (state.ammo === 0) reload();
  }

  /**
   * Phat ban cua dong doi, may ben kia da tu tinh trung theo hinh ho dang thay.
   * vien: [{ id, part, x, y, z }], id bo trong la vien truot. Muc tieu da mat thi tinh la truot.
   */
  function fireBan({ sung = 'truong', vien = null, id = null, part = null, x, y, z }) {
    const n = state.ban, ds = vien ?? [{ id, part, x, y, z }], loai = coSung(sung) ? SUNG[sung] : null;
    if (!n || !loai || finale || state.phase !== 'playing' || n.guc || !ds.length || ds.length > loai.tia) return;
    const phi = Math.min(0.5, loai.nhip);
    if (theFire < phi || !ds.every(v => [v.x, v.y, v.z].every(Number.isFinite))) return;
    theFire -= phi;
    anDan(n, sung, ds);
  }

  const tim = (id) => (id === null ? null : state.drones.find(d => d.id === id && !d.dead) ?? state.bolts.find(b => b.id === id && !b.dead) ?? null);

  /** Tinh ket qua mot phat: gom cac vien vao cung muc tieu, dai bac them sat thuong no xung quanh. */
  function anDan(n, tenSung, vien) {
    const sung = SUNG[tenSung], dich = new Map(), [dau] = vien;
    for (const v of vien) {
      const hit = tim(v.id);
      if (!hit) continue;
      let zone = null, dmg = 1;
      if (coVung(hit.type)) {
        const vung = vungCua(hit.type);
        zone = vung.find(o => o.part === v.part) ?? vung.find(o => o.part === 'body');
        dmg = zone.wing && !hit.wings[zone.wing] ? 1 : zone.dmg;
      }
      const cu = dich.get(hit);
      if (!cu) dich.set(hit, { mat: dmg * sung.sat, zone, dmg, x: v.x, y: v.y, z: v.z });
      else {
        cu.mat += dmg * sung.sat;
        if (dmg > cu.dmg) Object.assign(cu, { zone, dmg, x: v.x, y: v.y, z: v.z });
      }
    }
    const lan = lanSang(state, tenSung, tim(dau.id));
    for (const o of lan) dich.set(o, { mat: sung.lan.sat, zone: null, dmg: 1, x: o.x, y: o.y, z: o.z });
    const tamNo = sung.tamNo ?? TAM_NO;
    if (sung.no) {
      for (const o of [...state.drones, ...state.bolts]) {
        if (o.dead || dich.has(o) || o.type === 'dragon' || Math.hypot(o.x - dau.x, o.y - dau.y, o.z - dau.z) > tamNo + o.radius) continue;
        dich.set(o, { mat: sung.no, zone: null, dmg: 1, x: o.x, y: o.y, z: o.z });
      }
    }
    n.shots++;
    const shot = { type: 'shot', hit: dich.size > 0, x: dau.x, y: dau.y, z: dau.z, ...cua(n) };
    if (tenSung !== 'truong') shot.sung = tenSung;
    if (vien.length > 1) shot.vien = vien.slice(1).map(v => [v.x, v.y, v.z]);
    if (lan.length) shot.lan = lan.map(o => [o.x, o.y, o.z]);
    events.push(shot);
    if (sung.no) events.push({ type: 'no', x: dau.x, y: dau.y, z: dau.z, tam: tamNo, ...cua(n), ...(tenSung === 'phao' ? {} : { sung: tenSung }) });
    if (!dich.size) {
      n.combo = 0;
      return;
    }
    n.hits++;
    for (const [hit, k] of dich) {
      trungDich(n, hit, k, tenSung);
      if (finale) return;
    }
    removeDead(state.bolts);
    removeDead(state.drones);
    clearWave();
  }

  function trungDich(n, hit, { mat, zone, dmg, x, y, z }, tenSung) {
    if (!('type' in hit)) {
      hit.dead = true;
      state.score += 25;
      events.push({ type: 'boltDown', x: hit.x, y: hit.y, z: hit.z, ...cua(n), ...(state.ban ? { id: hit.id, di: hit.di } : {}) });
      return;
    }
    const dragon = hit.type === 'dragon';
    hit.hp = Math.max(0, hit.hp - mat);
    hit.flash = 1;
    if (dragon) hitDragon(hit, n, zone, dmg, mat, x, y, z);
    else if (laTrum(hit.type)) hitTrum(hit, n, zone ?? { part: 'body' }, dmg, mat, x, y, z);
    else if (laTo(hit.type)) hitTo(hit, n, zone ?? { part: 'body' }, dmg, mat, x, y, z);
    else eventAt('droneHit', hit, cua(n));
    if (hit.hp > 0) return;
    if (hit.don === 2) tatTia(hit, movement.get(hit));
    hit.dead = true;
    n.kills++;
    n.combo++;
    const points = dragon ? TYPES.dragon.points
      : Math.round((TYPES[hit.type] ?? QUAI[hit.type] ?? QUAI_TO[hit.type] ?? TRUM[hit.type]).points * (1 + Math.min(10, n.combo - 1) * 0.1));
    state.score += points;
    if ((laQuai(hit.type) || movement.get(hit)?.doi) && !n.guc) n.hp = Math.min(MAX_HP, n.hp + HOI_HA_QUAI);
    if (laTo(hit.type)) hoi(8);
    eventAt('droneDown', hit, { droneType: hit.type, points, combo: n.combo, ...(laQuai(hit.type) ? { sung: tenSung } : {}), ...cua(n) });
    if (dragon) {
      state.drones.length = state.bolts.length = 0;
      quaiCon = 0;
      toLich = [];
      doiLich = [];
      finale = 2.6;
    }
  }

  function breathDelay(phase) {
    return phase === 3 ? 3.5 + rng() * 1.5 : 5 + rng() * 2;
  }

  function hitDragon(d, n, { part, wing }, dmg, mat, x, y, z) {
    const m = movement.get(d);
    events.push({ type: 'droneHit', id: d.id, x, y, z, part, dmg, crit: dmg >= 2, ...cua(n) });
    let stun = false;
    if (wing && d.wings[wing] > 0) {
      d.wings[wing] = Math.max(0, d.wings[wing] - mat / (state.ban ? 24 : 16));
      if (!d.wings[wing]) {
        state.score += 500;
        events.push({ type: 'dragonPart', id: d.id, x, y, z, part });
        stun = true;
      }
    }
    if (!d.hp) return;
    if (d.charging && (part === 'core' || part === 'head')) {
      m.weakDamage += mat;
      stun = d.don !== 2 && m.weakDamage >= (state.ban ? 15 : 9);
    }
    while (d.phase < 3 && d.hp <= d.maxHp * (d.phase === 1 ? 0.66 : 0.33)) {
      d.phase++;
      if (d.phase === 2) hoi(25);
      else if (m.cooldown > 0) m.cooldown = Math.min(m.cooldown, breathDelay(3));
      eventAt('dragonPhase', d, { phase: d.phase });
      escorts(d.phase);
      if (coQuai) spawnQuaiTo(d.phase === 2 ? 'camap' : 'bocap', true, d.phase === 2 ? -1 : 1);
    }
    if (stun) choangRong(d, m);
  }

  function choangRong(d, m) {
    tatTia(d, m);
    d.stagger = 1;
    d.charging = m.remaining = 0;
    m.sap = !m.vong;
    m.cooldown = breathDelay(d.phase);
    eventAt('dragonStagger', d);
  }

  /** Luon hinh so 8, lay da phun lua thi bay cham lai cho de ban loi. Phun xong hoac het choang thi luan phien: bay vong quanh nguoi choi roi quay ve truoc mat, hoac bo nhao lai gan. */
  function bayRong(d, m, dt) {
    const kieu = BAY_RONG[d.phase], ban = d.stagger > 0 || d.charging > 0 || m.remaining > 0;
    if (m.sap && !ban && !m.vong && !m.bo) {
      m.sap = false;
      if (m.luot++ % 2) m.bo = BO_NHAO;
      else {
        m.vong = 1e-9;
        m.ben = -m.ben;
      }
    }
    m.cho = Math.max(0, m.cho - dt);
    m.da += ((m.cho > 0 || (m.vong && m.vong < 0.8) ? 0 : ban ? 0.08 : 1) - m.da) * (1 - Math.exp(-3.5 * dt));
    m.rong += (kieu.rong - m.rong) * (1 - Math.exp(-m.da * dt));
    m.sut += ((d.stagger > 0 ? 1 : 0) - m.sut) * (1 - Math.exp(-4 * dt));
    m.bay += kieu.nhip * m.da * dt;
    m.bo = d.stagger > 0 ? 0 : Math.max(0, m.bo - dt);
    m.gan += ((m.bo > 0 ? Math.sin(m.bo / BO_NHAO * Math.PI) ** 2 : 0) - m.gan) * (1 - Math.exp(-8 * dt));
    const yaw = m.rong * Math.sin(m.bay);
    const xa = tron(XA_RONG - 1.8 * (1 - Math.cos(m.bay * 0.7)), 7.4, m.gan);
    let x = xa * Math.sin(yaw), z = -xa * Math.cos(yaw), y = tron(CAO_RONG + 0.7 * Math.sin(m.bay * 2), 0.3, m.gan);
    if (m.vong) { // nhanh dan o 15% dau, cham dan o 25% cuoi
      m.vong = Math.min(1, m.vong + dt / kieu.vong * (d.stagger > 0 ? 0.35 : 1));
      const u = m.vong, di = u < 0.15 ? u * u / 0.3 : u < 0.75 ? u - 0.075 : 0.8 - (1 - u) ** 2 / 0.5;
      ({ x, y, z } = choVong(di / 0.8, m.ben, x, y, z, diem));
      if (u >= 1) m.vong = 0;
    }
    y -= 0.6 * m.sut;
    d.vx = (x - d.x) / dt;
    d.vy = (y - d.y) / dt;
    d.vz = (z - d.z) / dt;
    d.x = x;
    d.y = y;
    d.z = z;
    nhinNguoi(d);
    const ngang = d.vx * Math.cos(d.facing) - d.vz * Math.sin(d.facing); // bay sang phai thi nghieng canh phai xuong
    d.nghieng += (Math.max(-0.55, Math.min(0.55, -0.095 * ngang)) - d.nghieng) * (1 - Math.exp(-4 * dt));
  }

  function tickDragon(d, m, dt, charging) {
    bayRong(d, m, dt);
    if (d.stagger > 0) {
      d.stagger = Math.max(0, d.stagger - dt / 1.6);
      return;
    }
    if (d.charging && d.don === 2) {
      if (tickTia(d, m, dt, 10, state.ban ? 30 : 18)) choangRong(d, m);
      else if (!d.charging) {
        m.cooldown = breathDelay(d.phase);
        m.sap = true;
      }
      return;
    }
    if (m.remaining) {
      m.interval -= dt;
      if (m.interval > 1e-9) return;
    } else if (d.charging) {
      d.charging += dt / m.duration;
      if (d.charging < 1) return;
      d.charging = 0;
      m.remaining = m.count = 2 + d.phase;
      m.interval = 0;
    } else {
      m.cooldown -= dt;
      if (m.cooldown <= 1e-9 && !m.vong && charging < (state.ban ? 3 : 2)) {
        if (d.phase > 1 && m.luotTia++ % 2 === 0) { // noi gian thi xen ke tia laze va phun lua
          moTia(d, m);
          return;
        }
        d.don = 1;
        d.charging = 1e-9;
        m.duration = d.phase === 3 ? 2.2 : 2.7;
        m.weakDamage = 0;
        eventAt('dragonCharge', d);
      }
      return;
    }
    const spread = (m.remaining - (m.count + 1) / 2) * 0.14;
    launchBolt(d, TYPES.dragon, spread, m.remaining === m.count);
    m.interval += 0.22;
    if (--m.remaining === 0) {
      m.cooldown = breathDelay(d.phase);
      m.sap = true;
    }
  }

  // Chia deu dan cho hai nguoi, bo qua nguoi dang guc
  function chonNguoi() {
    if (!state.ban || state.ban.guc) return 0;
    if (state.guc) return 1;
    return luotNham++ % 2;
  }

  function dungDay(n) {
    n.guc = 0;
    n.hp = 50;
    events.push({ type: 'dungDay', ...cua(n) });
  }

  function launchBolt(drone, stats, spread = 0, first = false) {
    const lua = drone.type === 'dragon';
    let { x, y, z } = drone;
    if (lua) { // mieng rong o (0, 2.15, 2), nghieng theo than
      ({ x, y, z } = diemRong(drone, ...MIENG.dragon, diem));
      if (first) {
        eventAt('dragonBreath', drone, { x, y, z });
        eventAt('luaPhun', drone, { droneType: 'dragon', giay: 0.9 + 0.22 * drone.phase });
      }
    } else eventAt('droneFire', drone);
    bayDan({ x, y, z, damage: stats.damage, toc: (5.5 + Math.min(0.75, state.wave * 0.25)) * (lua ? 0.85 : 1), radius: lua ? 0.3 : 0.18, lua, spread });
  }

  /** Mot vien dan dich bay toi nguoi choi. lua: qua cau lua, spread: toe ra hai ben roi tu lai */
  function bayDan({ x, y, z, damage, toc: speed, radius, lua, spread }) {
    const nham = chonNguoi(), dich = nham ? CHO_DUNG : GOC;
    const dx = x - dich.x, dy = y - dich.y, dz = z - dich.z;
    const distance = Math.hypot(dx, dy, dz);
    const bolt = {
      id: nextId++, x, y, z,
      vx: -dx / distance * speed, vy: -dy / distance * speed,
      vz: -dz / distance * speed, radius, dead: false,
    };
    if (state.ban) { bolt.nham = nham; bolt.di = 0; }
    const source = { damage, x, y, z, distance };
    if (lua) {
      bolt.kind = 'fire';
      source.spread = spread;
      source.speed = speed;
    }
    projectiles.set(bolt, source);
    state.bolts.push(bolt);
  }

  function matMau(n, { damage, x, y, z }) {
    if (n.guc) return;
    n.hp = Math.max(0, n.hp - damage);
    n.combo = 0;
    events.push({ type: 'playerHit', damage, x, y, z, ...cua(n) });
    if (n.hp > 0) return;
    if (!state.ban || (n === state ? state.ban : state).guc) {
      endGame();
      return;
    }
    n.guc = HOI_SINH;
    if (n === state) { state.aiming = state.reloading = false; state.reloadT = 0; state.ammo = state.magSize; }
    events.push({ type: 'guc', giay: HOI_SINH, ...cua(n) });
  }

  function endGame(won = false) {
    const newBest = state.score > state.best;
    state.best = Math.max(state.score, state.best);
    state.phase = 'over';
    state.won = won;
    state.aiming = false;
    events.push({ type: 'gameOver', won, score: state.score, best: state.best, newBest });
  }

  function tick(dt) {
    state.time += dt;
    theFire = Math.min(0.6, theFire + dt * 1.26);
    if (finale > 0) {
      finale -= dt;
      if (finale <= 1e-9) endGame(true);
      return;
    }
    if (state.ban) for (const n of caHai()) if (n.guc && (n.guc -= dt) <= 1e-9) dungDay(n);
    if (state.reloading) {
      reloadElapsed += dt;
      state.reloadT = Math.min(1, reloadElapsed / SUNG[state.sung].nap);
      if (reloadElapsed >= SUNG[state.sung].nap) {
        state.ammo = state.magSize;
        state.reloading = false;
        state.reloadT = 0;
        events.push({ type: 'reloadEnd' });
      }
    }
    nghiBan = hoiNang(state, dt, nghiBan);
    if (state.waveBreak > 0) {
      state.waveBreak = Math.max(0, state.waveBreak - dt);
      if (state.waveBreak === 0) spawnWave();
      return;
    }

    while (toLich.length > 0 && quaiTong - quaiCon >= toLich[0].moc) {
      spawnQuaiTo(toLich.shift().type);
    }
    if (doiLich.length) {
      doiCho -= dt;
      if (doiCho <= 0 && state.drones.length <= (doiCho < -16 ? 3 : 1)) {
        spawnDoi(doiLich.shift());
        doiCho = 2.2;
      }
    }
    quaiNghi -= dt;
    if (quaiCon > 0) {
      quaiCho -= dt;
      if (quaiCho <= 0) {
        const trong = tranQuai() - soQuai();
        if (trong === 1 && quaiCon > 1 && soQuai() > 1) {
          quaiCho = 0.25;
        } else if (trong > 0) {
          const nhom = spawnDotQuai();
          quaiCho = Math.max(1.4, BAN[state.wave].nhip * (0.85 + 0.35 * nhom) * (0.85 + rng() * 0.3)) / (state.ban ? HAI.nhip : 1);
        }
      }
    }

    let charging = 0, dangCan = 0;
    for (const d of state.drones) if (d.charging > 0) { if (laQuai(d.type) || laTrum(d.type) || laTo(d.type)) dangCan++; else charging++; }
    for (let i = 0; i < state.drones.length; i++) {
      const drone = state.drones[i];
      const motion = movement.get(drone);
      drone.flash = Math.max(0, drone.flash - dt * 5);
      if (drone.type === 'dragon') {
        if (drone.charging) charging--;
        tickDragon(drone, motion, dt, charging);
        if (drone.charging) charging++;
        continue;
      }
      if (laTrum(drone.type)) {
        tickTrum(drone, motion, dt);
        if (state.phase !== 'playing') return;
        continue;
      }
      if (laTo(drone.type)) {
        if (drone.charging) dangCan--;
        tickTo(drone, motion, dt, dangCan);
        if (drone.charging) dangCan++;
        if (state.phase !== 'playing') return;
        continue;
      }
      if (laQuai(drone.type)) {
        if (drone.charging) dangCan--;
        tickQuai(drone, motion, dt, dangCan);
        if (drone.charging) dangCan++;
        if (state.phase !== 'playing') return;
        continue;
      }
      const stats = TYPES[drone.type];
      const speed = stats.speed * (1 + Math.min(0.85, (state.wave - 1) * 0.065));
      const oldX = drone.x, oldY = drone.y, oldZ = drone.z;
      if (motion.doi) {
        choDoi(motion.doi, dt);
        datQuai(drone, cho.yaw, Math.max(SAN + 0.2 + drone.radius, cho.y), cho.xa);
      } else {
        const goc = quaiCon <= 0 && state.drones.length <= 2 ? GOC_CUOI : BAN[state.wave].goc * DEG; // toi mep thi quay lai, khong troi ra sau lung
        if (Math.abs(motion.yaw) > goc) motion.direction = -Math.sign(motion.yaw);
        motion.yaw += motion.direction * speed * dt * (drone.charging ? 0.45 : 1);
        const sway = Math.sin(state.time * 0.9 + motion.phase);
        const pitch = motion.pitch + sway * 4 * DEG;
        motion.distance = Math.max(4, Math.min(14, motion.baseDistance + 2.2 * Math.sin(state.time * 0.6 + motion.phase * 1.7)));
        const horizontal = motion.distance * Math.cos(pitch);
        drone.x = horizontal * Math.sin(motion.yaw);
        drone.y = Math.max(SAN + 0.2 + drone.radius, motion.distance * Math.sin(pitch));
        drone.z = -horizontal * Math.cos(motion.yaw);
      }
      drone.vx = (drone.x - oldX) / dt;
      drone.vy = (drone.y - oldY) / dt;
      drone.vz = (drone.z - oldZ) / dt;

      if (drone.charging > 0) {
        drone.charging += dt / Math.max(0.85, stats.charge - (state.wave - 1) * 0.045);
        if (drone.charging >= 1) {
          launchBolt(drone, stats);
          drone.charging = 0;
          charging--;
          motion.cooldown = Math.max(0.8, 3.4 - state.wave * 0.12) + rng() * 2;
        }
      } else {
        motion.cooldown -= dt;
        if (motion.cooldown <= 0 && charging < (state.ban ? 3 : 2)) {
          drone.charging = 0.001;
          charging++;
          eventAt('droneCharge', drone);
        }
      }
    }

    for (let i = 0; i < state.bolts.length; i++) {
      const bolt = state.bolts[i];
      const dich = bolt.nham ? CHO_DUNG : GOC, bx = bolt.x - dich.x, by = bolt.y - dich.y, bz = bolt.z - dich.z;
      const distance = Math.hypot(bx, by, bz);
      if (state.ban) bolt.di = Math.max(0, Math.min(1, 1 - distance / projectiles.get(bolt).distance));
      if (bolt.kind === 'fire') {
        // Fade the lateral component so every path converges on the player.
        const source = projectiles.get(bolt);
        const side = source.spread * distance / source.distance;
        const scale = source.speed / Math.hypot(1, side);
        const horizontal = Math.hypot(bx, bz);
        bolt.vx = (-bx / distance - side * bz / horizontal) * scale;
        bolt.vy = -by / distance * scale;
        bolt.vz = (-bz / distance + side * bx / horizontal) * scale;
      }
      if (distance <= Math.hypot(bolt.vx, bolt.vy, bolt.vz) * dt + 0.25) {
        bolt.dead = true;
        const source = projectiles.get(bolt);
        const n = bolt.nham ? state.ban : state;
        matMau(n, source);
        if (state.phase !== 'playing') break;
      } else {
        bolt.x += bolt.vx * dt;
        bolt.y += bolt.vy * dt;
        bolt.z += bolt.vz * dt;
      }
    }
    removeDead(state.bolts);
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    while (dt > 1e-12 && state.phase === 'playing') {
      const slice = Math.min(0.05, dt);
      tick(slice);
      dt -= slice;
    }
  }

  function drainEvents() {
    if (events.length === 0) return NO_EVENTS;
    const drained = events;
    events = [];
    return drained;
  }

  /** Dong doi roi han: choi tiep mot minh, tran giu nguyen */
  function boBan() {
    if (!state.ban) return;
    if (state.guc) dungDay(state);
    state.ban = null;
    for (const b of state.bolts) if (b.nham) b.dead = true;
    removeDead(state.bolts);
  }

  return { state, start, pause, resume, setAiming, reload, doiSung, fire, fireBan, boBan, step, drainEvents };
}
