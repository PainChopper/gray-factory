import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestEdge } from './edgeHit.ts';

const line = { id: 'line', path: 'M 0 0 L 100 0 Q 120 0 120 20 L 120 100' };
const curve = { id: 'curve', path: 'M 0 100 C 0 150, 200 50, 200 100' };

test('the line under the pointer is found along straight runs, corners and curves, within the reach', () => {
  const at = (x: number, y: number, reach = 8) => nearestEdge([line, curve], { x, y }, reach)?.id;
  assert.equal(at(50, 7), 'line');
  assert.equal(at(50, 9), undefined);
  assert.equal(at(50, 9, 16), 'line');
  assert.equal(at(115, 6, 2), 'line');
  assert.equal(at(100, 101, 2), 'curve');
});

test('of two crossing lines the nearest one is taken', () => {
  const cross = [{ id: 'a', path: 'M 0 0 L 100 100' }, { id: 'b', path: 'M 0 100 L 100 0' }];
  assert.equal(nearestEdge(cross, { x: 46, y: 45 }, 20)?.id, 'a');
  assert.equal(nearestEdge(cross, { x: 46, y: 53 }, 20)?.id, 'b');
});
