import assert from 'node:assert/strict';
import test from 'node:test';
import { onCloseRequest, type CloseTarget } from './closeRequest.ts';

/** A page whose browser has `CloseWatcher`, with the watchers that are alive. */
function watchingPage() {
  const alive = new Set<FakeWatcher>();
  class FakeWatcher {
    onclose: (() => void) | null = null;
    constructor() {
      alive.add(this);
    }
    destroy() {
      alive.delete(this);
    }
  }
  const page: CloseTarget = Object.assign(new EventTarget(), { CloseWatcher: FakeWatcher });
  return { page, alive };
}

function press(page: EventTarget, key: string, isComposing = false): Event {
  const event = Object.assign(new Event('keydown', { cancelable: true }), { key, isComposing });
  page.dispatchEvent(event);
  return event;
}

test('a request to close without a key closes one level', () => {
  const { page, alive } = watchingPage();
  let closed = 0;
  onCloseRequest(page, () => closed++);
  for (const watcher of alive) watcher.onclose?.();
  assert.strictEqual(closed, 1);
});

test('`Esc` closes one level and is taken from the browser, which would ask the watcher to close as well', () => {
  // `Esc` of an input method closes nothing, and the browser must not turn it into a request to close either.
  for (const [key, composing, levels, taken] of [['Escape', false, 1, true], ['Escape', true, 0, true], ['Enter', false, 0, false]] as const) {
    let closed = 0;
    const { page } = watchingPage();
    onCloseRequest(page, () => closed++);
    assert.strictEqual(press(page, key, composing).defaultPrevented, taken);
    assert.strictEqual(closed, levels);
  }
});

test('without `CloseWatcher` `Esc` closes one level and is taken from the browser, which would close a dialog with it', () => {
  const page = new EventTarget();
  let closed = 0;
  onCloseRequest(page, () => closed++);
  assert.strictEqual(press(page, 'Escape').defaultPrevented, true);
  assert.strictEqual(closed, 1);
});

test('after the cleanup no watcher is left and `Esc` is free', () => {
  const { page, alive } = watchingPage();
  let closed = 0;
  onCloseRequest(page, () => closed++)();
  assert.strictEqual(alive.size, 0);
  assert.strictEqual(press(page, 'Escape').defaultPrevented, false);
  assert.strictEqual(closed, 0);
});
