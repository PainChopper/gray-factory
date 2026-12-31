import assert from 'node:assert/strict';
import test from 'node:test';
import { createHold, createTaps, dropRestOfTap, followFingers, HOLD_TIME, startPinch, type Point } from './treeTouch.ts';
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

/**
 * What opens after these events: `[time, card]` is a tap whose finger is lifted 60 ms later, or at the third number;
 * `dblclick` comes from the browser, `drag` is when a finger that has moved the tree, or was not alone, is lifted.
 */
function opened(events: readonly (readonly [time: number, cardId: string | null, lifted?: number] | 'dblclick' | { drag: number })[]): string[] {
  const taps = createTaps();
  return events.flatMap((event) => {
    if (event === 'dblclick') return taps.doubleClick() ?? [];
    if (!('drag' in event)) return taps.tap({ time: event[0], cardId: event[1], lifted: event[2] ?? event[0] + 60 }) ?? [];
    taps.forget(event.drag);
    return [];
  });
}

for (const [name, events, expected] of [
  ['two taps on one card open it', [[1000, 'A'], [1300, 'A']], ['A']],
  ['two slow taps open nothing', [[1000, 'A'], [1600, 'A']], []],
  // Chromium counts the pause for its `dblclick` from the lift of the first finger.
  ['nor do they after a long first press, with the `dblclick` of Chromium', [[1000, 'A', 1300], [1550, 'A'], 'dblclick'], []],
  ['nor does a card beside it open by one tap after a long press', [[1000, 'A', 1300], [1550, 'B'], 'dblclick'], []],
  ['two taps with a drag between them open nothing', [[1000, 'A'], { drag: 1200 }, [1300, 'A']], []],
  ['nor do a tap, a drag and a `dblclick`', [[1000, 'A'], { drag: 1200 }, 'dblclick'], []],
  // Chromium counts a short drag as the first tap of a pair and sends a `dblclick` after the next one.
  ['nor do a drag and one tap soon after it, with the `dblclick` of Chromium', [{ drag: 1000 }, [1200, 'A'], 'dblclick'], []],
  ['two taps soon after a drag open the card', [{ drag: 1000 }, [1100, 'A'], [1300, 'A']], ['A']],
  ['a `dblclick` after one tap opens the card long after a drag', [{ drag: 1000 }, [1600, 'A'], 'dblclick'], ['A']],
  // Safari on an iPhone: the page gets the first touch, and the second one only as a `dblclick`.
  ['a `dblclick` after one tap opens the card', [[530, 'A'], 'dblclick'], ['A']],
  ['a tap long before it changes nothing', [[0, 'B'], [600, 'A'], 'dblclick'], ['A']],
  ['a browser that gives both taps and a `dblclick` opens the card once', [[1000, 'A'], [1300, 'A'], 'dblclick'], ['A']],
  ['nor does a second `dblclick` open it again', [[530, 'A'], 'dblclick', 'dblclick'], ['A']],
  ['nor does a quick tap after it', [[530, 'A'], 'dblclick', [900, 'A']], ['A']],
  ['a third tap opens nothing more', [[1000, 'A'], [1200, 'A'], [1400, 'A'], 'dblclick'], ['A']],
  ['taps on two cards open nothing', [[1000, 'A'], [1300, 'B'], 'dblclick'], []],
  ['one more tap on the second of them opens it', [[1000, 'A'], [1300, 'B'], 'dblclick', [1600, 'B']], ['B']],
  ['nor do a tap on a button and one on a card', [[1000, null], [1300, 'A'], 'dblclick'], []],
  ['nor do two taps on a button', [[1000, null], [1300, null], 'dblclick'], []],
] as const) {
  test(name, () => assert.deepStrictEqual(opened(events), expected));
}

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

test('after a tap that has opened something, a click and a dblclick are dropped until the next press', () => {
  for (const press of ['pointerdown', 'keydown']) {
    const page = new EventTarget();
    /** What happens to an event: whether it goes on to what is under it, and whether the browser then does its own part. */
    const send = (type: string) => {
      const event = new Event(type, { cancelable: true });
      let goesOn = true;
      event.stopPropagation = () => {
        goesOn = false;
      };
      const byBrowser = page.dispatchEvent(event);
      return { goesOn, byBrowser };
    };
    dropRestOfTap(page);
    for (const type of ['click', 'dblclick']) assert.deepStrictEqual(send(type), { goesOn: false, byBrowser: false });
    send(press);
    for (const type of ['click', 'dblclick']) assert.deepStrictEqual(send(type), { goesOn: true, byBrowser: true });
  }
});
