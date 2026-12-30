import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestEdge } from './edgeHit.ts';
import { curveTo, polyline, straightTo, type LinePath } from './linePath.ts';

const line: { id: string; path: LinePath } = {
  id: 'line',
  path: { start: { x: 0, y: 0 }, pieces: [straightTo(100, 0), { bends: [{ x: 120, y: 0 }], to: { x: 120, y: 20 } }, straightTo(120, 100)] },
};
const curve = { id: 'curve', path: { start: { x: 0, y: 100 }, pieces: [curveTo({ x: 0, y: 150 }, { x: 200, y: 50 }, { x: 200, y: 100 })] } };

test('the line under the pointer is found along straight runs, corners and curves, within the reach', () => {
  const at = (x: number, y: number, reach = 8) => nearestEdge([line, curve], { x, y }, reach)?.id;
  assert.equal(at(50, 7), 'line');
  assert.equal(at(50, 9), undefined);
  assert.equal(at(50, 9, 16), 'line');
  assert.equal(at(115, 6, 2), 'line');
  assert.equal(at(100, 101, 2), 'curve');
});

test('of two crossing lines the nearest one is taken', () => {
  const cross = [{ id: 'a', path: polyline([{ x: 0, y: 0 }, { x: 100, y: 100 }]) }, { id: 'b', path: polyline([{ x: 0, y: 100 }, { x: 100, y: 0 }]) }];
  assert.equal(nearestEdge(cross, { x: 46, y: 45 }, 20)?.id, 'a');
  assert.equal(nearestEdge(cross, { x: 46, y: 53 }, 20)?.id, 'b');
});
