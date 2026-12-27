import { test } from 'node:test';
import assert from 'node:assert/strict';
import { downWorth, edgeAt, upWorth } from './scrollRules.ts';

test('the buttons are called from the top and bottom 32 px of the window', () => {
  const cases = [[0, 'up'], [31, 'up'], [32, null], [500, null], [767, null], [768, 'down'], [800, 'down']] as const;
  for (const [y, edge] of cases) assert.equal(edgeAt(y, 800), edge, `y ${y}`);
});

test('up is worth it only when the task cards are above the window', () => {
  assert.equal(upWorth(59), true);
  assert.equal(upWorth(60), false);
  assert.equal(upWorth(null), false);
});

test('down is worth it only when the header of the selected task is far below: a quarter of the window, 160 px at least', () => {
  const cases = [[null, 800, false], [200, 800, false], [201, 800, true], [160, 500, false], [161, 500, true], [-300, 800, false]] as const;
  for (const [headTop, height, worth] of cases) assert.equal(downWorth(headTop, height), worth, `head ${headTop}, window ${height}`);
});
