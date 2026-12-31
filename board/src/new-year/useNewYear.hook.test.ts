import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Choice } from './choice.ts';
import { useNewYear } from './useNewYear.ts';

/**
 * Renders the hook on the day `today` over the cookies `kept`, changing the choice by `patch` once if given; `later` is
 * what the cookies hold by the time of the change. The server renderer of React needs no document and runs no effects.
 */
function run(today: string, kept: string, patch?: Partial<Choice>, later = kept) {
  const written: string[] = [];
  let cookies = kept;
  const cookie: PropertyDescriptor = { get: () => cookies, set: (text: string) => written.push(text) };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: Object.defineProperty({}, 'cookie', cookie) });
  const RealDate = Date;
  Reflect.set(
    globalThis,
    'Date',
    class extends RealDate {
      constructor() {
        super(`${today}T12:00:00`);
      }
    },
  );
  function Probe() {
    const newYear = useNewYear();
    const [changed, setChanged] = useState(false);
    if (patch !== undefined && !changed) {
      setChanged(true);
      cookies = later;
      newYear?.change(patch);
    }
    return newYear === null ? 'none' : `${newYear.choice.state} ${newYear.choice.weather} ${newYear.choice.all}`;
  }
  try {
    return { shown: renderToStaticMarkup(createElement(Probe)), written };
  } finally {
    Reflect.set(globalThis, 'Date', RealDate);
    Reflect.deleteProperty(globalThis, 'document');
  }
}

test('outside the season there is no choice to make, whatever is kept', () => {
  for (const day of ['2026-11-30', '2027-01-07']) assert.deepStrictEqual(run(day, 'gf-new-year=2027.on'), { shown: 'none', written: [] });
});

test('in the season the kept choice holds, the look is on without one, and nothing is written by itself', () => {
  assert.deepStrictEqual(run('2026-12-01', ''), { shown: 'on null null', written: [] });
  assert.deepStrictEqual(run('2027-01-06', 'gf-new-year=2027.off.warm'), { shown: 'off warm null', written: [] });
});

test('a change is shown at once and kept, over what another tab has kept meanwhile', () => {
  const { shown, written } = run('2026-12-31', '', { state: 'closed' }, 'gf-new-year=2027.on.warm.plain');
  assert.equal(shown, 'closed warm false');
  assert.equal(written.length, 1);
  assert.match(written[0], /^gf-new-year=2027\.closed\.warm\.plain; path=\/; max-age=5184000;/);
});
