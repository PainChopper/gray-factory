import assert from 'node:assert/strict';
import test from 'node:test';
import { frameOf, worldAt, zoomAt } from './camera.ts';

test('a zoom keeps the point under the finger, also at the ends of the scale', () => {
  for (const k of [.01, .4, 1, 2.5, 100]) {
    const cam = { x: 130, y: -40, k: 1.2 };
    const before = worldAt(cam, 500, 300);
    zoomAt(cam, k, 500, 300);
    const after = worldAt(cam, 500, 300);
    assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 1e-9, `k = ${k}`);
    assert.ok(cam.k >= .15 && cam.k <= 6);
  }
});

test('everything is framed in the middle of the free part, and nothing gives no camera', () => {
  const view = { x: 0, y: 50, w: 1000, h: 600 };
  const cam = frameOf([{ x: -1000, y: 0, rTo: 10 }, { x: 1000, y: 100, rTo: 10 }], view, false);
  assert.ok(cam);
  assert.equal(cam.k, (1000 - 168) / 2020);
  assert.deepStrictEqual(worldAt(cam, 500, 350).map(Math.round), [0, 50]);
  assert.equal(frameOf([], view, false), null);
});
