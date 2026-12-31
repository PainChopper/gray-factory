import assert from 'node:assert/strict';
import test from 'node:test';
import { dealShares, freeShare, partPlaces } from './places.ts';

test('places are dealt in rows, and who was to the left or above stays so', () => {
  const list = [{ x: 90, y: 80 }, { x: 10, y: 10 }, { x: 80, y: 5 }, { x: 5, y: 95 }];
  assert.deepStrictEqual(dealShares(list, 100, 100), [{ u: .75, v: .75 }, { u: .25, v: .25 }, { u: .75, v: .25 }, { u: .25, v: .75 }]);
  // A low region gets one row, and a circle alone in the last row stands in its middle.
  assert.deepStrictEqual(dealShares(list, 1000, 50).map((s) => s.v), [.5, .5, .5, .5]);
  assert.deepStrictEqual(dealShares([...list, { x: 50, y: 200 }], 100, 100).at(-1), { u: .5, v: 5 / 6 });
});

test('a newcomer gets the middle of an empty region and the emptiest place of a filled one', () => {
  assert.deepStrictEqual(freeShare([], 100, 100, 10), { u: .5, v: .5 });
  const { u, v } = freeShare([{ u: .1, v: .1, r: 10 }, { u: .9, v: .1, r: 10 }, { u: .1, v: .9, r: 10 }], 100, 100, 10);
  // The whole circle is inside.
  assert.deepStrictEqual({ u, v }, { u: .9, v: .9 });
});

test('circles on one another are moved apart, those that do not touch stay to the point', () => {
  const given = [{ x: 0, y: 0, r: 10 }, { x: 5, y: 0, r: 10 }, { x: 100.123, y: 50, r: 10 }];
  const parted = partPlaces(given);
  assert.ok(Math.hypot(parted[0].x - parted[1].x, parted[0].y - parted[1].y) >= 19.5);
  assert.deepStrictEqual(parted[2], given[2]);
  // What was given is the memory of the graph: it is not changed.
  assert.deepStrictEqual(given[1], { x: 5, y: 0, r: 10 });
});
