/**
 * May tu ghi bang docs/giao-viec/xep-trum.py, dung sua tay. Cho cac manh cua hai trum trong assets/trum-bay.webp (2048x2048, o 512).
 * to: canh cua o anh (met). khop: diem quay trong o, ti le tu goc tren ben trai. gan: diem do nam o dau so voi loi giua nguc
 * (canhNgoai: so voi khop vai cua canhTrong), met, x sang phai, y len tren. mat: lech ngang, do cao, ban kinh con mat trong o.
 * Anh canh va chan la ben PHAI man hinh, ben trai lat lai.
 */
export const O_TRUM = Object.freeze({than: [0, 0], dau: [1, 0], dauHa: [2, 0], duoi: [3, 0], canhTrong: [0, 1], canhNgoai: [1, 1], chan: [2, 1]});
export const KHOP_TRUM = Object.freeze({
  daibang: {than: {to: 1.871, khop: [0.5, 0.42]}, dau: {to: 1.618, khop: [0.501, 0.914], mat: [0.098, 0.516, 0.056], gan: [0.0, 0.319]}, dauHa: {to: 1.619, khop: [0.501, 0.914], mat: [0.098, 0.517, 0.056], gan: [0.0, 0.319]}, duoi: {to: 1.92, khop: [0.501, 0.201], gan: [0.0, -0.844]}, canhTrong: {to: 1.55, khop: [0.169, 0.296], gan: [0.587, 0.194]}, canhNgoai: {to: 1.682, khop: [0.09, 0.507], gan: [1.157, -0.11]}, chan: {to: 1.473, khop: [0.5, 0.109], gan: [0.35, -0.644]}},
  sutu: {than: {to: 2.528, khop: [0.501, 0.355]}, dau: {to: 1.591, khop: [0.501, 1.066], mat: [0.101, 0.56, 0.057], gan: [0.0, 0.259]}, dauHa: {to: 1.591, khop: [0.501, 1.066], mat: [0.101, 0.56, 0.057], gan: [0.0, 0.259]}, duoi: {to: 1.851, khop: [0.5, 0.082], gan: [0.0, -0.822]}, canhTrong: {to: 1.659, khop: [0.099, 0.399], gan: [0.4, 0.586]}, canhNgoai: {to: 1.75, khop: [0.116, 0.445], gan: [1.358, 0.082]}, chan: {to: 1.88, khop: [0.506, 0.021], gan: [0.586, 0.291]}},
});
