import assert from 'node:assert/strict';
import test from 'node:test';
import { cookieValue, formatChoice, parseChoice, type Choice } from './choice.ts';

const cases: [text: string | null, choice: Choice | null][] = [
  ['2027.off', { state: 'off', weather: null }],
  ['2027.closed', { state: 'closed', weather: null }],
  ['2027.on.snow', { state: 'on', weather: 'snow' }],
  ['2027.off.warm', { state: 'off', weather: 'warm' }],
  ['2027.on.rain', { state: 'on', weather: null }],
  ['2026.closed', null],
  ['2027.x', null],
  ['closed', null],
  ['', null],
  [null, null],
];

test('a kept choice holds for its season only, and a spoilt one is no choice', () => {
  for (const [text, choice] of cases) assert.deepStrictEqual(parseChoice(text, 2027), choice, String(text));
});

test('a choice is written as it is read', () => {
  assert.strictEqual(formatChoice(2027, { state: 'closed', weather: null }), '2027.closed');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: 'warm' }), '2027.on.warm');
});

test('the value of a cookie is found among the others by its whole name', () => {
  assert.strictEqual(cookieValue('a=1; x-gf-new-year=2027.off; gf-new-year=2027.closed; b=2', 'gf-new-year'), '2027.closed');
  assert.strictEqual(cookieValue('x-gf-new-year=2027.off', 'gf-new-year'), null);
  assert.strictEqual(cookieValue('', 'gf-new-year'), null);
});
