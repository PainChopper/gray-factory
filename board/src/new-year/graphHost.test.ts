import assert from 'node:assert/strict';
import test from 'node:test';
import { hostOf, largestOf, standIn, underName } from './graphHost.ts';

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

test('the hat goes to the largest of the shown circles', () => {
  const small = { on: true, rTo: 9 }, large = { on: true, rTo: 20 }, hidden = { on: false, rTo: 40 }, equal = { on: true, rTo: 20 };
  assert.strictEqual(largestOf([small, large, hidden, equal]), large);
  assert.strictEqual(largestOf([hidden]), null);
});

test('the first wide and high column with at most one task gives its lower half', () => {
  const column = (x: number, w: number, members: number) => ({ box: box(x, 0, w, 800), members, tiles: [] });
  const columns = [column(0, 100, 0), column(110, 130, 2), column(250, 130, 1), column(390, 130, 0)];
  assert.deepStrictEqual(hostOf('columns', columns, 1), { box: columns[2].box, free: 400 });
  // The rows of a phone are too low.
  assert.strictEqual(hostOf('columns', [{ box: box(0, 0, 370, 90), members: 0, tiles: [] }], 1), null);
});

test('among the layers the widest room under the tiles is taken', () => {
  const layer = (x: number, w: number, bottom: number) => ({ box: box(x, 0, w, 800), members: 0, tiles: [box(x + 10, 30, w - 20, bottom - 30), box(x + 10, 30, 40, 100)] });
  const layers = [layer(0, 150, 630), layer(160, 400, 530), layer(570, 500, 780)];
  assert.deepStrictEqual(hostOf('layers', layers, 1), { box: layers[1].box, free: 270 });
  assert.strictEqual(hostOf('layers', [layer(0, 400, 700)], 1), null);
});

test('the figure stands at the bottom in the middle, as large as its room and never larger than its own size', () => {
  assert.deepStrictEqual(standIn(box(100, 0, 300, 800), 400, { w: 120, h: 130 }, 1, 1), box(190, 662, 120, 130));
  assert.deepStrictEqual(standIn(box(100, 0, 300, 800), 89, { w: 120, h: 130 }, 1, 1), box(220, 727, 60, 65));
  assert.strictEqual(standIn(box(100, 0, 300, 800), 20, { w: 120, h: 130 }, 1, 1), null);
});

test('a name hides the flake that touches it, by its place on the canvas', () => {
  // The canvas stands aside from the corner of the window: the name is at (130, 70)-(170, 80) of the window.
  const names = [[100, 50, 40, 10]] as const, canvas = { left: 30, top: 20 };
  const table: [x: number, y: number, hidden: boolean][] = [
    [150, 75, true],
    [127, 75, true], // by its radius only
    [125, 75, false],
    [150, 83, true],
    [150, 85, false],
    [110, 55, false], // where the name would be, were the canvas in the corner
  ];
  for (const [x, y, hidden] of table) assert.strictEqual(underName(names, canvas, x, y, 4), hidden, `${x} ${y}`);
});
