import assert from 'node:assert/strict';
import test from 'node:test';
import { fingerMark, lineInSight, placeBalloon, type BalloonPlace } from './balloonPlace.ts';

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

const screen = { width: 1600, height: 900 };
const everywhere = { left: 0, top: 0, right: screen.width, bottom: screen.height };
const lineOf = (...corners: number[]) => lineInSight(corners, { x: 0, y: 0, scale: 1 }, everywhere);
const markAt = (x: number, y: number) => ({ left: x, right: x, top: y - 8, bottom: y + 8 });

/** How many points of the line lie under the balloon at its fullest. */
function covered({ left, width, top, bottom, maxHeight }: BalloonPlace, line: readonly number[], page = screen): number {
  const y0 = top ?? page.height - bottom! - maxHeight;
  return line.filter((x, i) => i % 2 === 0 && x > left && x < left + width && line[i + 1] > y0 && line[i + 1] < y0 + maxHeight).length;
}

test('a line is sampled along its length in the window, and only what is in sight counts', () => {
  const points = lineInSight([0, 0, 0, 100], { x: 10, y: 20, scale: 2 }, { left: 0, top: 0, right: 100, bottom: 120 });
  assert.deepStrictEqual([points.slice(0, 4), points.slice(-2), points.length], [[10, 20, 10, 24], [10, 120], 52]);
});

for (const [shape, line, x, y] of [
  ['a line going down', lineOf(800, 100, 800, 700), 800, 300],
  ['a line going right', lineOf(200, 450, 1400, 450), 700, 450],
  ['a slanting line', lineOf(500, 150, 1100, 750), 800, 450],
  ['a fork: down, across and down', lineOf(800, 200, 800, 300, 500, 340, 500, 600), 800, 260],
  ['a line by the right edge of the window', lineOf(1580, 100, 1580, 800), 1580, 450],
  ['a line by the bottom edge of the window', lineOf(100, 885, 1500, 885), 800, 885],
  ['a line by the top left corner', lineOf(10, 10, 300, 200), 40, 30],
] as const) {
  test(`the balloon of ${shape} leaves it in sight, stays in the window and by the pointer`, () => {
    const place = placeBalloon(markAt(x, y), screen, line);
    assert.equal(covered(place, line), 0);
    assert.ok(place.left >= 8 && place.left + place.width <= screen.width - 8);
    const top = place.top ?? screen.height - place.bottom! - place.maxHeight;
    assert.ok(top >= 8 && top + place.maxHeight <= screen.height - 8 && place.maxHeight >= 180);
    assert.ok(Math.hypot(Math.max(place.left - x, 0, x - place.left - place.width), Math.max(top - y, 0, y - top - place.maxHeight)) < 400);
  });
}

test('where the line cannot be left free, the place that covers the least of it is taken', () => {
  const small = { width: 500, height: 420 };
  const line = lineInSight([20, 200, 480, 200], { x: 0, y: 0, scale: 1 }, { left: 0, top: 0, right: 500, bottom: 420 });
  const cross = [...line, ...lineInSight([250, 10, 250, 410], { x: 0, y: 0, scale: 1 }, { left: 0, top: 0, right: 500, bottom: 420 })];
  const place = placeBalloon(markAt(250, 200), small, cross);
  assert.ok(covered(place, cross, small) <= covered(placeBalloon(markAt(250, 200), small), cross, small));
  assert.ok(place.left >= 8 && place.left + place.width <= small.width - 8);
});

test('a balloon of a known size stands by the pointer with that size', () => {
  const line = lineOf(800, 100, 800, 700);
  const place = placeBalloon(markAt(800, 300), screen, line, { width: 260, height: 70 });
  assert.deepStrictEqual([place.width, place.maxHeight, covered(place, line)], [260, 70, 0]);
  const top = place.top ?? screen.height - place.bottom! - place.maxHeight;
  assert.ok(Math.hypot(Math.max(place.left - 800, 0, 800 - place.left - place.width), Math.max(top - 300, 0, 300 - top - place.maxHeight)) <= 16);
});

test('without a line in sight it stands as the balloon of a mark', () => {
  assert.deepStrictEqual(placeBalloon(markAt(300, 108), screen, []), placeBalloon(markAt(300, 108), screen));
});

for (const phone of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`on a phone of ${phone.width}x${phone.height} the balloon stays in the window and never lies under the finger`, () => {
    const seen = { left: 0, top: 0, right: phone.width, bottom: phone.height };
    for (const size of [{ width: 374, height: 90 }, { width: 440, height: 380 }]) {
      for (let x = 10; x < phone.width; x += 20) {
        for (let y = 10; y < phone.height; y += 20) {
          const { left, width, top: from, bottom, maxHeight } = placeBalloon(fingerMark({ x, y }), phone, lineInSight([x, 0, x, phone.height], { x: 0, y: 0, scale: 1 }, seen), size);
          const top = from ?? phone.height - bottom! - maxHeight;
          assert.ok(left >= 8 && left + width <= phone.width - 8 && top >= 8 && top + maxHeight <= phone.height - 8, `out of the window at ${x},${y}`);
          assert.ok(maxHeight >= 90, `only ${maxHeight} high at ${x},${y}`);
          const away = Math.hypot(Math.max(left - x, 0, x - left - width), Math.max(top - y, 0, y - top - maxHeight));
          assert.ok(away >= 24, `${away} from the finger at ${x},${y}`);
        }
      }
    }
  });
}
