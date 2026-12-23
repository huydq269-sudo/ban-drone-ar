import test from 'node:test';
import assert from 'node:assert/strict';
import { orientationQuaternion, forwardVector } from '../js/core/orientation.js';

function closeVector(actual, expected) {
  for (const key of ['x', 'y', 'z']) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, `${key}: ${actual[key]} vs ${expected[key]}`);
  }
}

function upVector(q) {
  return {
    x: 2 * (q.x * q.y - q.w * q.z),
    y: 1 - 2 * (q.x * q.x + q.z * q.z),
    z: 2 * (q.y * q.z + q.w * q.x),
  };
}

for (const pose of [
  { name: 'upright portrait', alpha: 0, beta: 90, gamma: 0, screen: 0 },
  { name: 'landscape angle +90', alpha: 90, beta: 0, gamma: -90, screen: 90 },
  { name: 'landscape angle -90', alpha: -90, beta: 0, gamma: 90, screen: -90 },
]) {
  test(`orientation: ${pose.name} faces forward with up correctly aligned`, () => {
    const q = orientationQuaternion(pose.alpha, pose.beta, pose.gamma, pose.screen);
    closeVector(forwardVector(q), { x: 0, y: 0, z: -1 });
    closeVector(upVector(q), { x: 0, y: 1, z: 0 });
    const turned = orientationQuaternion(pose.alpha + 90, pose.beta, pose.gamma, pose.screen);
    closeVector(forwardVector(turned), { x: -1, y: 0, z: 0 });
    assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-9);
  });
}

test('non-horizontal pose: a phone lying face up aims downward', () => {
  const q = orientationQuaternion(0, 0, 0, 0);
  closeVector(forwardVector(q), { x: 0, y: -1, z: 0 });
});
