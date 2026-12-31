import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceTo, figureOf, nearnessOf, reachOf } from './figure.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('a circle reaches its radius to every side, and so does a ticket among snowmen', () => {
  for (const figure of [figureOf('task', 10, null), figureOf('ticket', 10, 'snow')]) {
    assert.deepStrictEqual([figure.r, figure.top, figure.bottom, figure.side], [10, 10, 10, 10]);
    near(reachOf(figure, .6, .8), 10);
    near(distanceTo(figure, 0, 13), 3);
  }
});

test('a snowman is taller than wide, grows towards the bottom of the screen, and its hat adds to its height', () => {
  const [far, close] = [figureOf('task', 10, 'snow', 0), figureOf('task', 10, 'snow', 1)];
  near(far.r, 8.4);
  near(close.r, 12.2);
  near(close.top, 12.2 * 1.35);
  near(close.bottom, 12.2 * 1.134);
  near(close.side, 12.2 * .864);
  assert.ok(figureOf('task', 10, 'warm', 1).top > close.top);
  assert.deepStrictEqual(figureOf('task', 10, 'snow'), close);
  assert.deepStrictEqual([-5, 300, 900].map((y) => nearnessOf(y, 600)), [0, .5, 1]);
});

test('the pointer is on a snowman over its head and over its body, and beside it past them', () => {
  const figure = figureOf('task', 10, 'snow', 0);
  assert.ok(distanceTo(figure, 0, -figure.top + .5) < 0);
  assert.ok(distanceTo(figure, figure.side - .5, figure.parts[0].y) < 0);
  // Beside the head there is nothing: the head is narrower than the body.
  assert.ok(distanceTo(figure, figure.side, figure.parts[1].y) > 0);
});

test('an arrow ends at the edge of the figure, whatever side it comes from', () => {
  const figure = figureOf('task', 10, 'snow', 0);
  near(reachOf(figure, 0, -1), figure.top);
  near(reachOf(figure, 0, 1), figure.bottom);
  near(distanceTo(figure, reachOf(figure, 1, 0), 0), 0);
});

test('the hat of the sand snowman is a part of it, its crown and its brim', () => {
  const figure = figureOf('task', 10, 'warm', 0), unit = figure.r * .027;
  near(figure.top, 55 * unit);
  for (const x of [0, 24, -24]) assert.ok(distanceTo(figure, x * unit, -43 * unit) <= 0, `${x}`);
  assert.ok(distanceTo(figureOf('task', 10, 'snow', 0), 24 * unit, -43 * unit) > 0);
});
