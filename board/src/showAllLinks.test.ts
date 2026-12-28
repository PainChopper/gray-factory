import assert from 'node:assert/strict';
import test from 'node:test';
import { readShowAllLinks, saveShowAllLinks } from './showAllLinks.ts';

function withStorage(storage: PropertyDescriptor, run: () => void): void {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { ...storage, configurable: true });
  try {
    run();
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
}

test('the choice is off at first, is kept both ways, and a foreign value counts for off', () => {
  const values = new Map<string, string>();
  const value = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, text: string) => values.set(key, text) };
  withStorage({ value }, () => {
    assert.equal(readShowAllLinks(), false);
    saveShowAllLinks(true);
    assert.equal(readShowAllLinks(), true);
    saveShowAllLinks(false);
    assert.equal(readShowAllLinks(), false);
    for (const key of values.keys()) values.set(key, '{"a":1}');
    assert.equal(readShowAllLinks(), false);
  });
});

test('a closed storage breaks nothing', () => {
  const get = () => {
    throw new Error('denied');
  };
  withStorage({ get }, () => {
    saveShowAllLinks(true);
    assert.equal(readShowAllLinks(), false);
  });
});
