import assert from 'node:assert/strict';
import test from 'node:test';
import { createHold, followFingers, HOLD_TIME, isDoubleTap, startPinch, type Point } from './treeTouch.ts';
import { MAX_SCALE, MIN_SCALE, type ViewTransform } from './treeViewportMath.ts';

const view: ViewTransform = { x: 40, y: -30, scale: 1 };
/** Two fingers that go straight from one pair of places to another. */
const pinch = (from: ViewTransform, before: readonly Point[], after: readonly Point[]) => followFingers(from, before, after, startPinch(from.scale, before));
/** What of the canvas lies under a point of the viewport. */
const under = ({ x, y, scale }: ViewTransform, point: Point) => ({ x: (point.x - x) / scale, y: (point.y - y) / scale });

test('one finger moves the tree by its own way and keeps the zoom', () => {
  assert.deepStrictEqual(followFingers(view, [{ x: 100, y: 100 }], [{ x: 130, y: 80 }], null), { x: 70, y: -50, scale: 1 });
});

test('two fingers zoom around the point between them, and move the tree with it', () => {
  const next = pinch(view, [{ x: 100, y: 200 }, { x: 200, y: 200 }], [{ x: 90, y: 260 }, { x: 240, y: 260 }]);
  assert.strictEqual(next.scale, 1.5);
  assert.deepStrictEqual(under(next, { x: 165, y: 260 }), under(view, { x: 150, y: 200 }));
});

test('the zoom of two fingers has the limits of the buttons, and the tree still follows', () => {
  const near = [{ x: 145, y: 200 }, { x: 155, y: 200 }];
  const far = [{ x: 0, y: 200 }, { x: 300, y: 200 }];
  for (const [before, after, limit] of [[near, far, MAX_SCALE], [far, near, MIN_SCALE]] as const) {
    const next = pinch(view, before, after);
    assert.strictEqual(next.scale, limit);
    const [now, then] = [under(next, { x: 150, y: 200 }), under(view, { x: 150, y: 200 })];
    assert.ok(Math.hypot(now.x - then.x, now.y - then.y) < 1e-9);
  }
});

test('two fingers that go together keep any zoom, though each of them moves in its turn', () => {
  // At each limit the step-by-step count used to drift in one direction only, so both directions are walked.
  for (const scale of [0.15, MAX_SCALE]) {
    for (const stride of [5, -5]) {
      let next: ViewTransform = { ...view, scale };
      let fingers: Point[] = [{ x: 100, y: 200 }, { x: 250, y: 200 }];
      const start = startPinch(scale, fingers);
      for (let step = 0; step < 20; step++) {
        for (const moved of [0, 1]) {
          const after = fingers.map((finger, i) => (i === moved ? { ...finger, x: finger.x + stride } : finger));
          next = followFingers(next, fingers, after, start);
          fingers = after;
        }
      }
      assert.ok(Math.abs(next.scale - scale) < 1e-9, `${scale} has become ${next.scale}`);
      assert.ok(Math.abs(next.x - view.x - 20 * stride) < 1e-6 && Math.abs(next.y - view.y) < 1e-6);
    }
  }
});

test('fingers that meet in one point do not break the zoom', () => {
  const point = { x: 100, y: 100 };
  const far = [point, { x: 200, y: 100 }];
  const start = startPinch(view.scale, far);
  const next = followFingers(followFingers(view, far, [point, point], start), [point, point], far, start);
  assert.ok([next.x, next.y].every(Number.isFinite));
  assert.strictEqual(next.scale, view.scale);
});

test('two taps in a row on one card are a double tap', () => {
  const first = { cardId: 'T0001', time: 1000 };
  assert.ok(isDoubleTap(first, { cardId: 'T0001', time: 1300 }));
  assert.ok(!isDoubleTap(first, { cardId: 'T0001', time: 1600 }));
  assert.ok(!isDoubleTap(first, { cardId: 'T0002', time: 1300 }));
  assert.ok(!isDoubleTap(null, first));
});

test('a finger that stands still opens what is under it once: when it has stood long enough, or when it is lifted sooner', async () => {
  const opened: string[] = [];
  const [held, tapped, moved] = [createHold(), createHold(), createHold()];
  held.start(() => opened.push('held'));
  tapped.start(() => opened.push('tapped'));
  tapped.end();
  moved.start(() => opened.push('moved'));
  moved.drop();
  moved.end();
  assert.deepStrictEqual(opened, ['tapped']);
  await new Promise((resolve) => setTimeout(resolve, HOLD_TIME + 50));
  assert.deepStrictEqual(opened, ['tapped', 'held']);
  held.end();
  assert.deepStrictEqual(opened, ['tapped', 'held']);
});
