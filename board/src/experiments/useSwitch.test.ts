import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSwitch } from './useSwitch.ts';

test('only `on` and `off` are a choice: anything else leaves the default', () => {
  for (const [kept, choice] of [['on', true], ['off', false], ['', null], ['yes', null], [null, null]] as const) {
    assert.strictEqual(parseSwitch(kept), choice);
  }
});
