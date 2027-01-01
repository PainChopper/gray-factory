import assert from 'node:assert/strict';
import test from 'node:test';
import { hostOf, largestOf, standIn } from './graphHost.ts';

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

test('the hat goes to the largest of the shown circles', () => {
  const small = { on: true, rTo: 9 }, large = { on: true, rTo: 20 }, hidden = { on: false, rTo: 40 }, equal = { on: true, rTo: 20 };
  assert.strictEqual(largestOf([small, large, hidden, equal]), large);
  assert.strictEqual(largestOf([hidden]), null);
});

test('a column with at most one task has room under its lowest task and name, up to half its height', () => {
  const columns = [
    { box: box(0, 0, 100, 800), members: 0 }, // too thin
    { box: box(110, 0, 130, 800), members: 2 }, // busy
    { box: box(250, 0, 130, 800), members: 1 },
    { box: box(390, 0, 130, 800), members: 0 },
  ];
  assert.deepStrictEqual(hostOf('columns', columns, [box(280, 100, 40, 40)], 1), { box: columns[2].box, free: 400 });
  // A name low in the column leaves less room, and too little of it sends the figure on to the next column.
  assert.deepStrictEqual(hostOf('columns', columns, [box(260, 600, 100, 40)], 1), { box: columns[2].box, free: 160 });
  assert.deepStrictEqual(hostOf('columns', columns, [box(260, 700, 100, 40)], 1), { box: columns[3].box, free: 400 });
  // The rows of a phone are too low.
  assert.strictEqual(hostOf('columns', [{ box: box(0, 0, 370, 90), members: 0 }], [], 1), null);
});

test('among the layers the widest room under the tiles is taken', () => {
  const layers = [{ box: box(0, 0, 150, 800), members: 6 }, { box: box(160, 0, 400, 800), members: 13 }, { box: box(570, 0, 500, 800), members: 70 }];
  const tiles = [box(10, 30, 130, 600), box(170, 30, 380, 500), box(580, 30, 480, 750)];
  assert.deepStrictEqual(hostOf('layers', layers, tiles, 1), { box: layers[1].box, free: 270 });
  assert.strictEqual(hostOf('layers', layers, layers.map((l) => l.box), 1), null);
});

test('the figure stands at the bottom in the middle, as large as its room and never larger than its own size', () => {
  assert.deepStrictEqual(standIn(box(100, 0, 300, 800), 400, { w: 120, h: 130 }, 1, 1), box(190, 662, 120, 130));
  assert.deepStrictEqual(standIn(box(100, 0, 300, 800), 89, { w: 120, h: 130 }, 1, 1), box(220, 727, 60, 65));
  assert.strictEqual(standIn(box(100, 0, 300, 800), 20, { w: 120, h: 130 }, 1, 1), null);
});
