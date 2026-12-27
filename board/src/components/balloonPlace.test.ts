import assert from 'node:assert/strict';
import test from 'node:test';
import { placeBalloon } from './balloonPlace.ts';

const page = { width: 1000, height: 700 };

test('the balloon stands under its mark, above it when there is more room, and leaves the mark free', () => {
  assert.deepStrictEqual(placeBalloon({ left: 300, right: 320, top: 100, bottom: 116 }, page), { left: 276, width: 440, top: 124, maxHeight: 380 });
  assert.deepStrictEqual(placeBalloon({ left: 300, right: 320, top: 600, bottom: 616 }, page), { left: 276, width: 440, bottom: 108, maxHeight: 380 });
  assert.deepStrictEqual(placeBalloon({ left: 300, right: 320, top: 290, bottom: 306 }, page), { left: 276, width: 440, top: 314, maxHeight: 378 });
});

test('it never leaves the window, a narrow one gets a narrow balloon', () => {
  assert.equal(placeBalloon({ left: 990, right: 996, top: 100, bottom: 116 }, page).left, 552);
  assert.equal(placeBalloon({ left: 0, right: 10, top: 100, bottom: 116 }, page).left, 8);
  const { left, width } = placeBalloon({ left: 200, right: 210, top: 100, bottom: 116 }, { width: 300, height: 700 });
  assert.deepStrictEqual({ left, width }, { left: 8, width: 284 });
});
