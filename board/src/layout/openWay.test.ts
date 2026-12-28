import assert from 'node:assert/strict';
import test from 'node:test';
import { findOpenPlace } from './freePlace.ts';
import { CARD_HARM, crosses, drawnLine, openWay, runsUnder, TREE_PORT } from './openWay.ts';
import type { LayoutPositionedNode } from './ticketLayout.ts';

const card = (id: string, x: number, y: number): LayoutPositionedNode => ({ id, x, y, width: 220, height: 132, rank: 0, primaryParentId: null, hasCycle: false });
const [u, v] = [card('T0001', 0, 0), card('T0002', 800, 0)];
const at = u.y + u.height * TREE_PORT;

test('an arrow that merges with a drawn line does harm, unless the two begin or end at the same card', () => {
  const along = `M 400 ${at + 3} L 500 ${at + 3}`;
  const cases: [ReturnType<typeof drawnLine>[], number][] = [
    [[], 0],
    [[drawnLine('T0003', 'T0004', along)], 1],
    [[drawnLine('T0001', 'T0004', along)], 0],
    [[drawnLine('T0003', 'T0002', along)], 0],
    [[drawnLine('T0003', 'T0004', `M 400 ${at + 12} L 500 ${at + 12}`)], 0],
    [[drawnLine('T0003', 'T0004', `M 450 ${at - 50} L 450 ${at + 50}`)], 0],
  ];
  for (const [lines, harm] of cases) assert.equal(openWay(u, v, TREE_PORT, [u, v], lines).harm, harm);
});

test('an arrow along the very edge of a card does as much harm as one under it', () => {
  for (const [gap, harm] of [[-20, CARD_HARM], [3, CARD_HARM], [12, 0]]) {
    assert.equal(openWay(u, v, TREE_PORT, [u, v, card('T0003', 400, at + gap)], []).harm, harm, `${gap} px`);
  }
});

test('two lines cross only where one goes through the other', () => {
  const line = drawnLine('T0001', 'T0002', 'M 0 0 L 100 100');
  const cases: [string, boolean][] = [
    ['M 0 100 L 100 0', true],
    ['M 0 100 L 40 60', false],
    ['M 20 0 L 120 100', false],
    ['M 0 0 L 100 0', false],
    ['M 300 0 L 300 100', false],
  ];
  for (const [path, crossing] of cases) assert.equal(crosses(line, drawnLine('T0003', 'T0004', path)), crossing, path);
});

test('the nearest place beside a card is clear of a line that goes round the card', () => {
  const line = drawnLine('T0003', 'T0004', `M 0 -400 L ${u.width + 22} -400 L ${u.width + 22} 600 L 0 600`);
  const harmAt = (place: { x: number; y: number }) => (runsUnder(line.points, card('T0005', place.x, place.y)) ? CARD_HARM : 0);
  const costOf = ({ x, y }: { x: number; y: number }) => Math.hypot(x - 200, y);
  const place = findOpenPlace(u.width, u.height, [u], { columns: [200], y: 0, costOf, harmAt });
  assert.equal(harmAt(place), 0);
  assert.ok(place.x > u.width && place.y === 0, JSON.stringify(place));
});
