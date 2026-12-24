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
  doi: {than: {to: 2.041, khop: [0.5, 0.205]}, dau: {to: 2.493, khop: [0.501, 0.886], mat: [0.13, 0.652, 0.054], gan: [0.0, 0.201]}, duoi: {to: 1.332, khop: [0.5, 0.121], gan: [0.0, -1.474]}, canhTrong: {to: 1.962, khop: [0.075, 0.295], gan: [0.67, -0.084]}, canhNgoai: {to: 1.96, khop: [0.067, 0.292], gan: [1.582, -0.005]}},
  ong: {than: {to: 2.799, khop: [0.5, 0.27]}, dau: {to: 2.194, khop: [0.5, 0.784], mat: [0.134, 0.467, 0.059], gan: [0.0, 0.391]}, duoi: {to: 0.795, khop: [0.5, 0.05], gan: [0.0, -1.87]}, canhTrong: {to: 2.328, khop: [0.08, 0.514], gan: [0.544, 0.204]}, canhNgoai: {to: 1.64, khop: [0.073, 0.403], gan: [-0.068, -0.204]}},
  rongcon: {than: {to: 1.815, khop: [0.5, 0.2]}, dau: {to: 1.737, khop: [0.5, 0.858], mat: [0.178, 0.475, 0.067], gan: [0.0, 0.159]}, duoi: {to: 1.624, khop: [0.5, 0.107], gan: [0.0, -1.298]}, canhTrong: {to: 1.623, khop: [0.105, 0.373], gan: [0.53, 0.079]}, canhNgoai: {to: 1.778, khop: [0.108, 0.467], gan: [1.164, 0.088]}},
  bocanh: {than: {to: 2.521, khop: [0.5, 0.259]}, dau: {to: 2.088, khop: [0.5, 0.853], mat: [0.151, 0.571, 0.047], gan: [0.0, 0.088]}, duoi: {to: 1.245, khop: [0.5, 0.104], gan: [0.0, -1.15]}, canhTrong: {to: 1.824, khop: [0.109, 0.481], gan: [0.797, -0.0]}, canhNgoai: {to: 2.157, khop: [0.105, 0.442], gan: [-0.119, -0.354]}},
});
