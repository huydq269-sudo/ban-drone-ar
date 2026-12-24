/**
 * Do anh sang can phong tu hinh camera de quai sang toi theo phong that.
 * Cu 2 giay thu mot khung hinh ve o 4x4 diem anh, lay do sang va tong mau trung binh, roi doi muot toi do.
 */
const NHIP_DO = 2; // mot lan do ton 6 den 14 ms khi CPU cham 4 lan, dung do day hon
const kep = (v, a, b) => Math.max(a, Math.min(b, v));

/** diem: mang RGBA. Tra ve he so nhan mau [do, luc, lam], phong sang vua la quanh 1. */
export function tinhSang(diem) {
  let r = 0, g = 0, b = 0;
  const n = diem.length / 4;
  for (let i = 0; i < diem.length; i += 4) { r += diem[i]; g += diem[i + 1]; b += diem[i + 2]; }
  r /= n * 255; g /= n * 255; b /= n * 255;
  const sang = 0.2126 * r + 0.7152 * g + 0.0722 * b, manh = kep(0.5 + sang, 0.55, 1.15);
  // Chi nga mau nhe: camera tu can trang, lay nguyen tong mau thi quai bi nhuom theo buc tuong
  const mau = (k) => manh * kep(((k + 0.05) / (sang + 0.05)) ** 0.35, 0.88, 1.12);
  return [mau(r), mau(g), mau(b)];
}

export function createSangPhong(video) {
  const o = document.createElement('canvas');
  o.width = o.height = 4;
  const ve = o.getContext('2d', { willReadFrequently: true });
  const nay = [1, 1, 1];
  let dich = [1, 1, 1], cho = 0;
  return {
    mau: nay,
    khung(dt) {
      if ((cho -= dt) <= 0 && ve) {
        cho = NHIP_DO;
        if (video.srcObject && video.readyState >= 2 && video.videoWidth) {
          try {
            ve.drawImage(video, 0, 0, 4, 4);
            dich = tinhSang(ve.getImageData(0, 0, 4, 4).data);
          } catch { /* May chan doc hinh thi giu muc sang cu */ }
        } else dich = [1, 1, 1];
      }
      const k = 1 - Math.exp(-2.5 * dt);
      for (let i = 0; i < 3; i++) nay[i] += (dich[i] - nay[i]) * k;
      return nay;
    },
  };
}
