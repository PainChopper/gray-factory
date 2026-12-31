import assert from 'node:assert/strict';
import test from 'node:test';
import { guessWeather, type Weather } from './weather.ts';

const cases: [zone: string | undefined, weather: Weather][] = [
  ['Europe/Warsaw', 'snow'],
  ['America/Kentucky/Louisville', 'snow'],
  ['America/New_York', 'snow'],
  ['UTC', 'snow'],
  ['', 'snow'],
  [undefined, 'snow'],
  ['America/Argentina/Buenos_Aires', 'warm'],
  ['America/Buenos_Aires', 'warm'],
  ['America/Montevideo', 'warm'],
  ['America/Costa_Rica', 'warm'],
  ['Australia/Sydney', 'warm'],
  ['Asia/Calcutta', 'warm'],
  ['Atlantic/Canary', 'warm'],
];

test('the time zone picks snow or a warm New Year', () => {
  for (const [zone, weather] of cases) assert.strictEqual(guessWeather(zone), weather, String(zone));
});
