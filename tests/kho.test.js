import test from 'node:test'; import assert from 'node:assert/strict';
import { lech, chot, thanh } from '../js/ui-kho.js'; import { KHO_SUNG, SUNG, TAY_BE, khoCua } from '../js/core/game.js'; import { existsSync } from 'node:fs';

test('kho sung xep vong tron: khau nao cung co hang xom hai ben', () => {
  for (let p = -9; p <= 9; p += 0.25) for (let i = 0; i < 4; i++) { const d = lech(i, p, 4); assert.ok(d >= -2 && d < 2, `${i} ${p} ${d}`); assert.ok(Math.abs((((i - p - d) % 4) + 4.5) % 4 - 0.5) < 1e-9); }
  assert.equal(lech(0, 3, 4), -3 + 4); assert.equal(lech(3, 0, 4), -1); assert.equal(lech(2, 2, 4), 0);
});
test('tha tay: vuot nhe quay ve cho cu, vuot nhanh sang dung mot khau, khong nhay hai khau', () => {
  assert.equal(chot(1.2, 0), 1); assert.equal(chot(1.6, 0), 2); assert.equal(chot(1.2, 6), 2); assert.equal(chot(1.1, 80), 2); assert.equal(chot(0.9, -80), 0);
});
const TAY = new Set(Object.values(TAY_BE)), coAnh = (k) => existsSync(new URL(`../assets/kho-${k}.webp`, import.meta.url));
test('ba thanh so tinh tu so that cua sung, khong vuot 1', () => {
  for (const k of KHO_SUNG) { const t = thanh(k); assert.equal(t.length, 3); for (const v of t) assert.ok(v > 0 && v <= 1); if (!TAY.has(k)) assert.ok(coAnh(k), k); }
  assert.equal(thanh('may')[1], 1); assert.equal(thanh('may')[2], 1); assert.equal(thanh('hoacai')[0], 1); assert.ok(thanh('phao')[0] > thanh('truong')[0]); assert.ok(SUNG.phao.bang < SUNG.truong.bang);
});
test('moi be thay canh tay cua minh dung dau roi bon khau sung, khong thay canh tay be kia', () => {
  assert.deepEqual(khoCua('xanh'), ['set', 'truong', 'hoacai', 'may', 'phao']); assert.deepEqual(khoCua('do'), ['lua', 'truong', 'hoacai', 'may', 'phao']); assert.deepEqual(khoCua(undefined), khoCua('xanh'));
});
test('hai canh tay co anh trong bang chon sung', { todo: 'cho anh cua Anti' }, () => { for (const k of TAY) assert.ok(coAnh(k), k); });
