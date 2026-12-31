import assert from 'node:assert/strict';
import test from 'node:test';
import { cookieValue, readCookie, writeCookie } from './cookies.ts';

/** Runs `run` with a `document` that has this `cookie` property. */
function onPage(cookie: PropertyDescriptor, run: () => void) {
  Object.defineProperty(globalThis, 'document', { configurable: true, value: Object.defineProperty({}, 'cookie', cookie) });
  try {
    run();
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
  }
}

test('the value of a cookie is found by its whole name', () => {
  assert.strictEqual(cookieValue('a=1; gf-x=on; b=2', 'gf-x'), 'on');
  assert.strictEqual(cookieValue('old-gf-x=on', 'gf-x'), null);
  assert.strictEqual(cookieValue('', 'gf-x'), null);
});

test('a cookie is written for the whole host with its life in days', () => {
  let written = '';
  onPage({ set: (text: string) => (written = text) }, () => writeCookie('gf-x', 'off', 400));
  assert.strictEqual(written, 'gf-x=off; path=/; max-age=34560000; samesite=lax');
});

test('a browser that forbids cookies breaks neither reading nor writing', () => {
  const refuse = () => {
    throw new Error('forbidden');
  };
  onPage({ get: refuse, set: refuse }, () => {
    assert.strictEqual(readCookie('gf-x'), null);
    writeCookie('gf-x', 'on', 1);
  });
});
