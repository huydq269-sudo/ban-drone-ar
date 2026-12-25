/**
 * May tu ghi bang docs/giao-viec/xep-quai-to.py, dung sua tay. Cho cac manh cua hai quai to trong assets/quai-to.webp (2048x2048, o 512).
 * to: canh cua o anh (met). khop: diem quay trong o, ti le tu goc tren ben trai. gan: diem do nam o dau so voi loi giua nguc
 * (canhNgoai: so voi khop vai cua canhTrong), met, x sang phai, y len tren. mat: lech ngang, do cao, ban kinh con mat trong o.
 * Anh canh va chan la ben PHAI man hinh, ben trai lat lai.
 */
export const O_TO = Object.freeze({than: [0, 0], dau: [1, 0], dauHa: [2, 0], duoi: [3, 0], canhTrong: [0, 1], canhNgoai: [1, 1], chan: [2, 1]});
export const KHOP_TO = Object.freeze({
  camap: {than: {to: 1.417, khop: [0.5, 0.506]}, dau: {to: 1.011, khop: [0.501, 0.942], mat: [0.136, 0.302, 0.036], gan: [0.0, 0.254]}, dauHa: {to: 1.12, khop: [0.5, 0.853], mat: [0.122, 0.367, 0.033], gan: [0.0, 0.254]}, duoi: {to: 0.919, khop: [0.433, 0.136], gan: [0.0, -0.478]}, canhTrong: {to: 0.622, khop: [0.142, 0.623], gan: [0.417, 0.511]}, canhNgoai: {to: 0.853, khop: [0.115, 0.626], gan: [0.246, 0.223]}, chan: {to: 0.81, khop: [0.178, 0.113], gan: [0.403, 0.234]}},
  bocap: {than: {to: 1.403, khop: [0.501, 0.406]}, dau: {to: 0.47, khop: [0.503, 0.845], mat: [0.176, 0.431, 0.079], gan: [0.0, 0.242]}, dauHa: {to: 0.47, khop: [0.503, 0.845], mat: [0.176, 0.431, 0.079], gan: [0.0, 0.242]}, duoi: {to: 0.954, khop: [0.602, 0.878], gan: [0.085, 0.611]}, canhTrong: {to: 0.928, khop: [0.122, 0.482], gan: [0.522, 0.447]}, canhNgoai: {to: 1.173, khop: [0.095, 0.789], gan: [-0.221, 0.073]}, chan: {to: 0.991, khop: [0.151, 0.081], gan: [0.403, 0.221]}},
});
