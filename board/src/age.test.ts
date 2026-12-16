import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMoment } from './age.ts';

test('formatMoment shows Montevideo time (UTC-3) without a zone mark', () => {
  assert.strictEqual(formatMoment('2026-12-16T21:14:05Z'), '2026-12-16 18:14');
});

test('formatMoment steps back to the previous day when Montevideo is still behind UTC midnight', () => {
  assert.strictEqual(formatMoment('2026-12-17T01:30:00Z'), '2026-12-16 22:30');
  assert.strictEqual(formatMoment('2027-01-01T02:00:00Z'), '2026-12-31 23:00');
});

test('formatMoment reads timestamps with an offset and without a zone suffix as UTC', () => {
  assert.strictEqual(formatMoment('2026-12-16T21:14:05+00:00'), '2026-12-16 18:14');
  assert.strictEqual(formatMoment('2026-12-16T21:14:05.123456'), '2026-12-16 18:14');
});
