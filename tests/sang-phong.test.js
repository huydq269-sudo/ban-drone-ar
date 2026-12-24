import test from 'node:test';
import assert from 'node:assert/strict';
import { tinhSang } from '../js/core/sang-phong.js';

const phong = (r, g, b) => Uint8ClampedArray.from(Array.from({ length: 16 }, () => [r, g, b, 255]).flat());
const deu = (v) => Math.max(...v) - Math.min(...v);

test('phong sang vua thi giu nguyen mau, phong toi thi diu xuong, phong sang thi sang len co chung muc', () => {
  const vua = tinhSang(phong(128, 128, 128)), toi = tinhSang(phong(12, 12, 12)), choi = tinhSang(phong(250, 250, 250));
  assert.ok(vua.every(v => Math.abs(v - 1) < 0.02), String(vua));
  assert.ok(toi.every(v => v >= 0.5 && v < 0.6), String(toi));
  assert.ok(choi.every(v => v > 1.1 && v <= 1.16), String(choi));
  for (const v of [vua, toi, choi]) assert.ok(deu(v) < 0.01);
});

test('den vang nga am, nhung khong nhuom quai theo mau tuong', () => {
  const vang = tinhSang(phong(200, 150, 90)), do_ = tinhSang(phong(255, 0, 0));
  assert.ok(vang[0] > vang[1] && vang[1] > vang[2], String(vang));
  assert.ok(do_[0] / do_[2] < 1.3, String(do_));
});
