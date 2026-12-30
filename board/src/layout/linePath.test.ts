import assert from 'node:assert/strict';
import test from 'node:test';
import { curveTo, movePath, pathPoints, pathText, straightTo, type LinePath } from './linePath.ts';

/** A straight piece, a rounded corner and a curve. */
const path: LinePath = {
  start: { x: 0, y: -10 },
  pieces: [straightTo(0, 20.5), { bends: [{ x: 0, y: 30 }], to: { x: 9, y: 30 } }, curveTo({ x: 40, y: 30 }, { x: 60, y: 90 }, { x: 60, y: 120 })],
};

test('the text of a path names every point of its pieces once, and a moved path has all of them moved', () => {
  assert.equal(pathText(path), 'M 0 -10 L 0 20.5 Q 0 30, 9 30 C 40 30, 60 90, 60 120');
  assert.equal(pathText(movePath(path, 100, -5)), 'M 100 -15 L 100 15.5 Q 100 25, 109 25 C 140 25, 160 85, 160 115');
});

test('a line is measured by points that lie on it, the ends of its pieces among them', () => {
  const points = pathPoints(path);
  const pairs = Array.from({ length: points.length / 2 }, (_, i) => `${points[2 * i]},${points[2 * i + 1]}`);
  for (const end of ['0,-10', '0,20.5', '9,30', '60,120']) assert.ok(pairs.includes(end), end);
  // The middle of the corner by the formula of a quadratic curve, that of the curve by the formula of a cubic one.
  const near = (x: number, y: number) => points.some((value, i) => i % 2 === 0 && Math.hypot(value - x, points[i + 1] - y) < 1e-9);
  assert.ok(near((0 + 2 * 0 + 9) / 4, (20.5 + 2 * 30 + 30) / 4));
  assert.ok(near((9 + 3 * 40 + 3 * 60 + 60) / 8, (30 + 3 * 30 + 3 * 90 + 120) / 8));
});
