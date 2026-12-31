import assert from 'node:assert/strict';
import test from 'node:test';
import { findOpenPlace } from './freePlace.ts';
import { pathHeights, polyline } from './linePath.ts';
import { CARD_HARM, crosses, drawnLine, openWay, runsUnder, TREE_PORT } from './openWay.ts';
import type { LayoutPositionedNode } from './picture.ts';

const card = (id: string, x: number, y: number): LayoutPositionedNode => ({ id, x, y, width: 220, height: 132, primaryParentId: null, hasCycle: false });
const [u, v] = [card('T0001', 0, 0), card('T0002', 800, 0)];
const at = u.y + u.height * TREE_PORT;
/** A straight line from one point to another. */
const straight = (x1: number, y1: number, x2: number, y2: number) => polyline([{ x: x1, y: y1 }, { x: x2, y: y2 }]);

test('an arrow that merges with a drawn line does harm, unless the two begin or end at the same card', () => {
  const along = straight(400, at + 3, 500, at + 3);
  const cases: [ReturnType<typeof drawnLine>[], number][] = [
    [[], 0],
    [[drawnLine('T0003', 'T0004', along)], 1],
    [[drawnLine('T0001', 'T0004', along)], 0],
    [[drawnLine('T0003', 'T0002', along)], 0],
    [[drawnLine('T0003', 'T0004', straight(400, at + 12, 500, at + 12))], 0],
    [[drawnLine('T0003', 'T0004', straight(450, at - 50, 450, at + 50))], 0],
  ];
  for (const [lines, harm] of cases) assert.equal(openWay(u, v, TREE_PORT, [u, v], lines).harm, harm);
});

test('an arrow along the very edge of a card does as much harm as one under it', () => {
  for (const [gap, harm] of [[-20, CARD_HARM], [3, CARD_HARM], [12, 0]]) {
    assert.equal(openWay(u, v, TREE_PORT, [u, v, card('T0003', 400, at + gap)], []).harm, harm, `${gap} px`);
  }
});

test('an arrow between two cards one over the other goes from edge to edge, down as well as up', () => {
  const [over, under] = [card('T0001', 0, 0), card('T0002', 30, 300)];
  for (const [a, b, from, to] of [[over, under, 132, 300], [under, over, 300, 132]] as const) {
    const heights = pathHeights(openWay(a, b, TREE_PORT, [a, b], []).path);
    assert.deepStrictEqual([heights[0], heights.at(-1)], [from, to]);
    assert.ok(heights.every((y) => y >= 132 && y <= 300), `${a.id}->${b.id} stays between the cards`);
  }
});

test('two lines cross only where one goes through the other', () => {
  const line = drawnLine('T0001', 'T0002', straight(0, 0, 100, 100));
  const cases: [Parameters<typeof straight>, boolean][] = [
    [[0, 100, 100, 0], true],
    [[0, 100, 40, 60], false],
    [[20, 0, 120, 100], false],
    [[0, 0, 100, 0], false],
    [[300, 0, 300, 100], false],
  ];
  for (const [ends, crossing] of cases) assert.equal(crosses(line, drawnLine('T0003', 'T0004', straight(...ends))), crossing, ends.join());
  // Of a line with many pieces any one may cross, the first and the last as well.
  const steps = drawnLine('T0001', 'T0002', polyline([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 200 }]));
  const through: [Parameters<typeof straight>, boolean][] = [
    [[-10, 50, 10, 50], true],
    [[50, 90, 50, 110], true],
    [[90, 150, 110, 150], true],
    [[50, 0, 50, 90], false],
  ];
  for (const [ends, crossing] of through) {
    const other = drawnLine('T0003', 'T0004', straight(...ends));
    assert.deepStrictEqual([crosses(steps, other), crosses(other, steps)], [crossing, crossing], ends.join());
  }
});

test('the nearest place beside a card is clear of a line that goes round the card', () => {
  const line = drawnLine('T0003', 'T0004', polyline([{ x: 0, y: -400 }, { x: u.width + 22, y: -400 }, { x: u.width + 22, y: 600 }, { x: 0, y: 600 }]));
  const harmAt = (place: { x: number; y: number }) => (runsUnder(line.points, card('T0005', place.x, place.y)) ? CARD_HARM : 0);
  const costOf = ({ x, y }: { x: number; y: number }) => Math.hypot(x - 200, y);
  const place = findOpenPlace(u.width, u.height, [u], { columns: [200], y: 0, costOf, harmAt });
  assert.equal(harmAt(place), 0);
  assert.ok(place.x > u.width && place.y === 0, JSON.stringify(place));
});
