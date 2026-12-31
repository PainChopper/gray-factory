import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TASK_GRAPH, useSwitch } from './useSwitch.ts';

/**
 * Renders the hook over the cookies `kept`, switching it to `change` once if given. The server renderer of React needs no
 * document and runs no effects: the rereading on a return to the tab is not covered here.
 */
function run(kept: string, change?: boolean) {
  const written: string[] = [];
  const cookie: PropertyDescriptor = { get: () => kept, set: (text: string) => written.push(text) };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: Object.defineProperty({}, 'cookie', cookie) });
  function Probe() {
    const [on, set] = useSwitch(TASK_GRAPH);
    const [changed, setChanged] = useState(false);
    if (change !== undefined && !changed) {
      setChanged(true);
      set(change);
    }
    return String(on);
  }
  try {
    return { on: renderToStaticMarkup(createElement(Probe)), written };
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
  }
}

test('a reader who has not touched the check box gets the default, and nothing is written', () => {
  assert.deepStrictEqual(run(''), { on: 'true', written: [] });
});

test('the choice kept in the cookie holds', () => {
  assert.deepStrictEqual(run('gf-task-graph=off'), { on: 'false', written: [] });
});

test('switching is shown at once and kept in the cookie', () => {
  const { on, written } = run('', false);
  assert.equal(on, 'false');
  assert.equal(written.length, 1);
  assert.match(written[0], /^gf-task-graph=off; path=\/; max-age=34560000;/);
});
