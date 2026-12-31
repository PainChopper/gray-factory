import assert from 'node:assert/strict';
import test from 'node:test';
import { frameOf, worldAt, zoomAt } from './camera.ts';

const circle = ({ rTo }: { rTo: number }) => ({ top: rTo, bottom: rTo, side: rTo });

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
  const cam = frameOf([{ x: -1000, y: 0, rTo: 10 }, { x: 1000, y: 100, rTo: 10 }], view, false, circle);
  assert.ok(cam);
  assert.equal(cam.k, (1000 - 168) / 2020);
  assert.deepStrictEqual(worldAt(cam, 500, 350).map(Math.round), [0, 50]);
  assert.equal(frameOf([], view, false, circle), null);
});

test('a name of two lines above or below the outermost circles stays inside, on a computer and on a phone', () => {
  // As `labelBox` puts it: 2 px from the circle, two lines of 15 px and 5 px around them.
  const name = 2 + 35;
  const list = [{ x: 0, y: -500, rTo: 10 }, { x: 40, y: 500, rTo: 14 }];
  for (const narrow of [false, true]) {
    const view = { x: 0, y: 0, w: 1200, h: 800 };
    const cam = frameOf(list, view, narrow, circle)!;
    const [top, bottom] = [(list[0].y - list[0].rTo) * cam.k + cam.y, (list[1].y + list[1].rTo) * cam.k + cam.y];
    assert.ok(top >= name && view.h - bottom >= name, `${narrow}: ${top}, ${view.h - bottom}`);
  }
});

test('in a low canvas the margins above and below take no more than 1/8 of its height each', () => {
  const cam = frameOf([{ x: 0, y: 0, rTo: 10 }, { x: 0, y: 1000, rTo: 10 }], { x: 0, y: 0, w: 800, h: 160 }, false, circle)!;
  assert.equal(cam.k, (160 - 40) / 1020);
});
