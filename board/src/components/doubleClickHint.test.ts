import assert from 'node:assert/strict';
import test from 'node:test';
import { placeHint } from './doubleClickHint.ts';

const PAGE = { width: 1000, height: 800 };
const FIELD = { left: 0, top: 200, right: 1000, bottom: 800 };
const SIZE = { width: 140, height: 26 };

const cases = [
  { name: 'over the middle of the card', card: { left: 400, top: 300, right: 620, bottom: 432 }, field: FIELD, want: { left: 440, top: 258 } },
  { name: 'under it where there is no room above', card: { left: 400, top: 20, right: 620, bottom: 152 }, field: { ...FIELD, top: 0 }, want: { left: 440, top: 168 } },
  { name: 'by the part of the card the field shows', card: { left: 900, top: 100, right: 1120, bottom: 320 }, field: FIELD, want: { left: 852, top: 158 } },
  { name: 'inside the window at its left edge', card: { left: -200, top: 300, right: 20, bottom: 432 }, field: FIELD, want: { left: 8, top: 258 } },
  { name: 'inside the window at its bottom edge', card: { left: 400, top: 30, right: 620, bottom: 795 }, field: { ...FIELD, top: 0 }, want: { left: 440, top: 766 } },
];

for (const { name, card, field, want } of cases) {
  test(`the hint stands ${name}`, () => assert.deepStrictEqual(placeHint(card, field, PAGE, SIZE), want));
}
