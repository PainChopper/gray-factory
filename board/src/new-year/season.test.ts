import assert from 'node:assert/strict';
import test from 'node:test';
import { seasonOf } from './season.ts';

test('the season lasts from 1 December to 6 January and is named by the year of its January', () => {
  // Local time: the season goes by the clock of the reader.
  assert.strictEqual(seasonOf(new Date(2026, 10, 30, 23, 59)), null);
  assert.strictEqual(seasonOf(new Date(2026, 11, 1, 0, 0)), 2027);
  assert.strictEqual(seasonOf(new Date(2026, 11, 31, 23, 59)), 2027);
  assert.strictEqual(seasonOf(new Date(2027, 0, 1)), 2027);
  assert.strictEqual(seasonOf(new Date(2027, 0, 6, 23, 59)), 2027);
  assert.strictEqual(seasonOf(new Date(2027, 0, 7, 0, 0)), null);
  assert.strictEqual(seasonOf(new Date(2027, 5, 1)), null);
});
