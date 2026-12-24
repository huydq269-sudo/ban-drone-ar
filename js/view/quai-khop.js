/**
 * Cho moi manh anh cua quai co canh nam trong assets/quai-bay.webp (2048x1024) va cach cac manh gan vao nhau.
 * Moi loai mot o 1024x512, theo thu tu doi, ong / rongcon, bocanh. Trong o: than ben trai, bon manh nho ben phai.
 */
export const LOAI_QUAI = Object.freeze(['doi', 'ong', 'rongcon', 'bocanh']);
/** [x, y, rong, cao] tinh bang diem anh trong o cua loai do, goc tren ben trai */
export const O_MANH = Object.freeze({
  than: [0, 0, 512, 512], dau: [512, 0, 256, 256], duoi: [768, 0, 256, 256],
  canhTrong: [512, 256, 256, 256], canhNgoai: [768, 256, 256, 256],
});
/**
 * to: canh cua o anh, tinh bang BAN KINH con quai. khop: diem quay trong o anh, 0..1 tu goc tren ben trai.
 * gan: diem quay do nam o dau so voi tam than (canhNgoai: so voi khop cua canhTrong), bang ban kinh, x sang phai, y len tren.
 * Anh canh la canh ben PHAI man hinh, goc canh ben trai o anh. Canh ben trai lat lai.
 */
export const KHOP = Object.freeze({
  doi: { than: { to: 2.5, khop: [0.5, 0.5] }, dau: { to: 1.7, khop: [0.5, 0.85], gan: [0, 0.35] }, duoi: { to: 0.9, khop: [0.5, 0.08], gan: [0, -0.7] }, canhTrong: { to: 1.7, khop: [0.06, 0.4], gan: [0.45, 0.3] }, canhNgoai: { to: 1.7, khop: [0.06, 0.4], gan: [1.5, 0] } },
  ong: { than: { to: 2.5, khop: [0.5, 0.5] }, dau: { to: 1.5, khop: [0.5, 0.8], gan: [0, 0.4] }, duoi: { to: 0.9, khop: [0.5, 0.08], gan: [0, -0.8] }, canhTrong: { to: 1.5, khop: [0.06, 0.5], gan: [0.4, 0.5] }, canhNgoai: { to: 1.4, khop: [0.06, 0.5], gan: [1.25, 0.1] } },
  rongcon: { than: { to: 2.5, khop: [0.5, 0.5] }, dau: { to: 1.7, khop: [0.5, 0.85], gan: [0, 0.45] }, duoi: { to: 1.6, khop: [0.5, 0.06], gan: [0, -0.75] }, canhTrong: { to: 1.7, khop: [0.06, 0.5], gan: [0.5, 0.4] }, canhNgoai: { to: 1.8, khop: [0.06, 0.5], gan: [1.5, 0.05] } },
  bocanh: { than: { to: 2.6, khop: [0.5, 0.5] }, dau: { to: 1.5, khop: [0.5, 0.7], gan: [0, 0.1] }, duoi: { to: 0.8, khop: [0.5, 0.08], gan: [0, -0.85] }, canhTrong: { to: 1.6, khop: [0.06, 0.55], gan: [0.5, 0.6] }, canhNgoai: { to: 1.7, khop: [0.06, 0.5], gan: [0.9, -0.1] } },
});
