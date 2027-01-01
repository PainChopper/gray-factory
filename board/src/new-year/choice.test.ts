import assert from 'node:assert/strict';
import test from 'node:test';
import { decoratesAll, formatChoice, graphDressOf, NO_CHOICE, parseChoice, type Choice } from './choice.ts';

const cases: [text: string | null, choice: Choice | null][] = [
  ['2027.off', { state: 'off', weather: null, all: null }],
  ['2027.closed', { state: 'closed', weather: null, all: null }],
  ['2027.on.snow', { state: 'on', weather: 'snow', all: null }],
  ['2027.off.warm', { state: 'off', weather: 'warm', all: null }],
  ['2027.on.rain', { state: 'on', weather: null, all: null }],
  ['2027.on.plain', { state: 'on', weather: null, all: false }],
  ['2027.closed.warm.all', { state: 'closed', weather: 'warm', all: true }],
  // The words for the graph that choices kept before still have.
  ['2027.on.snow.plain.circles', { state: 'on', weather: 'snow', all: false }],
  ['2027.on.warm.all.snowmen', { state: 'on', weather: 'warm', all: true }],
  ['2027.off.snowmen', { state: 'off', weather: null, all: null }],
  ['2026.closed', null],
  ['2027.x', null],
  ['closed', null],
  ['', null],
  [null, null],
];

test('a kept choice holds for its season only, and a spoilt one is no choice', () => {
  for (const [text, choice] of cases) assert.deepStrictEqual(parseChoice(text, 2027), choice, String(text));
});

test('a choice is written as it is read, with a word for the decorations only once they have been switched', () => {
  assert.strictEqual(formatChoice(2027, { state: 'closed', weather: null, all: null }), '2027.closed');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: 'warm', all: null }), '2027.on.warm');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: null, all: false }), '2027.on.plain');
  assert.strictEqual(formatChoice(2027, { state: 'off', weather: 'snow', all: true }), '2027.off.snow.all');
});

test('the cards are decorated until the reader switches it off', () => {
  assert.strictEqual(decoratesAll(NO_CHOICE), true);
  assert.strictEqual(decoratesAll({ ...NO_CHOICE, all: true }), true);
  assert.strictEqual(decoratesAll({ ...NO_CHOICE, all: false }), false);
});

test('the task graph is dressed while the look is on, and its box and the weather choose what lies there', () => {
  // weather, Decorate everything; snow on panels, regions and circles; the hat
  const table: [weather: 'snow' | 'warm', all: boolean, capped: boolean, hat: boolean][] = [
    ['snow', true, true, true],
    ['snow', false, false, false],
    ['warm', true, false, true],
    ['warm', false, false, false],
  ];
  for (const [weather, all, capped, hat] of table) {
    assert.deepStrictEqual(graphDressOf({ choice: { ...NO_CHOICE, all }, weather }), { weather, capped, hat }, `${weather} ${all}`);
  }
  assert.strictEqual(graphDressOf({ choice: { ...NO_CHOICE, state: 'off' }, weather: 'snow' }), null);
  assert.strictEqual(graphDressOf({ choice: { ...NO_CHOICE, state: 'closed' }, weather: 'warm' }), null);
  assert.strictEqual(graphDressOf(null), null);
});
