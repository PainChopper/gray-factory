import assert from 'node:assert/strict';
import test from 'node:test';
import { decoratesAll, formatChoice, graphDressOf, graphLookOf, NO_CHOICE, parseChoice, type Choice } from './choice.ts';

const cases: [text: string | null, choice: Choice | null][] = [
  ['2027.off', { state: 'off', weather: null, all: null, snowmen: null }],
  ['2027.closed', { state: 'closed', weather: null, all: null, snowmen: null }],
  ['2027.on.snow', { state: 'on', weather: 'snow', all: null, snowmen: null }],
  ['2027.off.warm', { state: 'off', weather: 'warm', all: null, snowmen: null }],
  ['2027.on.rain', { state: 'on', weather: null, all: null, snowmen: null }],
  ['2027.on.plain', { state: 'on', weather: null, all: false, snowmen: null }],
  ['2027.closed.warm.all', { state: 'closed', weather: 'warm', all: true, snowmen: null }],
  ['2027.on.snowmen', { state: 'on', weather: null, all: null, snowmen: true }],
  ['2027.on.snow.plain.circles', { state: 'on', weather: 'snow', all: false, snowmen: false }],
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
  assert.strictEqual(formatChoice(2027, { state: 'closed', weather: null, all: null, snowmen: null }), '2027.closed');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: 'warm', all: null, snowmen: null }), '2027.on.warm');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: null, all: false, snowmen: null }), '2027.on.plain');
  assert.strictEqual(formatChoice(2027, { state: 'off', weather: 'snow', all: true, snowmen: null }), '2027.off.snow.all');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: null, all: null, snowmen: false }), '2027.on.circles');
  assert.strictEqual(formatChoice(2027, { state: 'on', weather: 'warm', all: true, snowmen: true }), '2027.on.warm.all.snowmen');
});

test('the cards are decorated until the reader switches it off', () => {
  assert.strictEqual(decoratesAll(NO_CHOICE), true);
  assert.strictEqual(decoratesAll({ ...NO_CHOICE, all: true }), true);
  assert.strictEqual(decoratesAll({ ...NO_CHOICE, all: false }), false);
});

test('the graph has snowmen while the look is on and the box is ticked, in the weather of the page', () => {
  assert.strictEqual(graphLookOf({ choice: NO_CHOICE, weather: 'snow' }), 'snow');
  assert.strictEqual(graphLookOf({ choice: { ...NO_CHOICE, all: false }, weather: 'warm' }), 'warm');
  assert.strictEqual(graphLookOf({ choice: { ...NO_CHOICE, snowmen: false }, weather: 'snow' }), null);
  assert.strictEqual(graphLookOf({ choice: { ...NO_CHOICE, state: 'off' }, weather: 'snow' }), null);
  assert.strictEqual(graphLookOf({ choice: { ...NO_CHOICE, state: 'closed' }, weather: 'snow' }), null);
  assert.strictEqual(graphLookOf(null), null);
});

test('the task graph is dressed while the look is on, and each box and the weather choose what lies there', () => {
  // weather, Decorate everything, Snowmen in the graph; snow on panels and regions, hat and snow on the circles
  const table: [weather: 'snow' | 'warm', all: boolean, snowmen: boolean, capped: boolean, hat: boolean, snowBalls: boolean][] = [
    ['snow', true, true, true, false, false],
    ['snow', true, false, true, true, true],
    ['snow', false, true, false, false, false],
    ['snow', false, false, false, false, false],
    ['warm', true, true, false, false, false],
    ['warm', true, false, false, true, false],
    ['warm', false, true, false, false, false],
    ['warm', false, false, false, false, false],
  ];
  for (const [weather, all, snowmen, capped, hat, snowBalls] of table) {
    assert.deepStrictEqual(graphDressOf({ choice: { ...NO_CHOICE, all, snowmen }, weather }), { weather, capped, hat, snowBalls }, `${weather} ${all} ${snowmen}`);
  }
  assert.strictEqual(graphDressOf({ choice: { ...NO_CHOICE, state: 'off' }, weather: 'snow' }), null);
  assert.strictEqual(graphDressOf({ choice: { ...NO_CHOICE, state: 'closed' }, weather: 'warm' }), null);
  assert.strictEqual(graphDressOf(null), null);
});
