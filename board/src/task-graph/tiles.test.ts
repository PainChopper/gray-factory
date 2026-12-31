import assert from 'node:assert/strict';
import test from 'node:test';
import type { TaskState } from '../model.ts';
import { kanbanBoxes, shareOut, type Box, type GridSize, type StateCounts } from './boxes.ts';
import { LAYERS, type Orders } from './memory.ts';
import { bestOrders, centerOf, orderNearest, tileBoxes, tilePlan } from './tiles.ts';

const wide: GridSize = { w: 1168, h: 786, narrow: false }, phone: GridSize = { w: 374, h: 558, narrow: true };
const counts: StateCounts = { NEW: 6, IN_PROGRESS: 7, PAUSED: 1, BLOCKED: 0, IN_REVIEW: 5, DONE: 66, CANCELLED: 4 };
const none: StateCounts = { NEW: 0, IN_PROGRESS: 0, PAUSED: 0, BLOCKED: 0, IN_REVIEW: 0, DONE: 0, CANCELLED: 0 };
const first: Orders = LAYERS.map((layer) => layer.states);

const overlap = (a: Box, b: Box) => a.x < b.x + b.w - .01 && b.x < a.x + a.w - .01 && a.y < b.y + b.h - .01 && b.y < a.y + a.h - .01;
function assertApart(boxes: Box[], { w, h }: GridSize) {
  for (const [i, b] of boxes.entries()) {
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w + .01 && b.y + b.h <= h + .01, `box ${i} is outside the window`);
    assert.ok(!boxes.slice(i + 1).some((o) => overlap(b, o)), `box ${i} lies on another one`);
  }
}
const boxOf = (boxes: Map<TaskState, Box>, state: TaskState) => {
  const box = boxes.get(state);
  assert.ok(box);
  return box;
};

test('a width is shared in proportion, but nobody gets less than its minimum', () => {
  assert.deepStrictEqual(shareOut([1, 3], [0, 0], 100), [25, 75]);
  assert.deepStrictEqual(shareOut([1, 9, 90], [20, 20, 20], 100), [20, 20, 60]);
  assert.deepStrictEqual(shareOut([0, 0], [10, 10], 100), [10, 10]);
});

test('the seven columns fill the window, DONE is the widest and an empty one is thin', () => {
  for (const size of [wide, phone]) {
    const { boxes } = kanbanBoxes(counts, size), along = size.narrow ? 'h' : 'w';
    assertApart([...boxes.values()], size);
    assert.equal(boxes.size, 7);
    assert.ok(boxOf(boxes, 'BLOCKED')[along] < boxOf(boxes, 'PAUSED')[along]);
    assert.ok([...boxes.values()].every((b) => b[along] <= boxOf(boxes, 'DONE')[along]));
  }
  // A board without tasks has columns too.
  assertApart([...kanbanBoxes(none, wide).boxes.values()], wide);
});

test('the tiles stand in their layers in every order, and "In work" gives an open task more room than a finished one has', () => {
  for (const size of [wide, phone]) for (const middle of [first[1], [...first[1]].reverse()]) {
    const { boxes, layers } = tileBoxes(counts, size, tilePlan(counts, size), [first[0], middle, first[2]]);
    assertApart([...boxes.values()], size);
    assert.ok(layers);
    assertApart(layers, size);
    LAYERS.forEach((layer, i) => layer.states.forEach((state) => {
      const b = boxOf(boxes, state), l = layers[i];
      assert.ok(b.x >= l.x && b.y >= l.y && b.x + b.w <= l.x + l.w + .01 && b.y + b.h <= l.y + l.h + .01, `${state} is outside its layer`);
    }));
    const room = (state: TaskState) => { const b = boxOf(boxes, state); return b.w * b.h / counts[state]; };
    assert.ok(room('IN_PROGRESS') > room('DONE'));
  }
  assertApart([...tileBoxes(none, wide, tilePlan(none, wide), first).boxes.values()], wide);
});

test('the order chosen for the tiles brings linked states together', () => {
  const plan = tilePlan(counts, wide);
  const far = (orders: Orders) => {
    const { boxes } = tileBoxes(counts, wide, plan, orders), a = centerOf(boxOf(boxes, 'PAUSED')), b = centerOf(boxOf(boxes, 'IN_REVIEW'));
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const best = bestOrders(counts, wide, plan, [{ a: 'PAUSED', b: 'IN_REVIEW', n: 5 }]);
  assert.ok(far(best) < far(first), `${far(best)} is not nearer than ${far(first)}`);
  assert.deepStrictEqual(best.map((order) => [...order].sort()), first.map((order) => [...order].sort()));
});

test('a dragged tile takes the place nearest to it, and the others keep their order', () => {
  const plan = tilePlan(counts, wide), { boxes } = tileBoxes(counts, wide, plan, first);
  const to = (at: { x: number; y: number }) => orderNearest(counts, wide, plan, first, 1, 'IN_REVIEW', at);
  assert.deepStrictEqual(to(centerOf(boxOf(boxes, 'IN_REVIEW'))), first[1]);
  assert.deepStrictEqual(to(centerOf(boxOf(boxes, 'IN_PROGRESS'))), ['IN_REVIEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED']);
});
