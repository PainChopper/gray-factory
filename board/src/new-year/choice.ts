import type { Weather } from './weather.ts';

export interface Choice {
  /** `off`: the look is taken off; `closed`: the balloon is closed too. */
  state: 'on' | 'off' | 'closed';
  /** The weather the reader has picked; `null` leaves it to the time zone. */
  weather: Weather | null;
}

/** The choice of a reader who has made none: the look is on. */
export const NO_CHOICE: Choice = { state: 'on', weather: null };

/**
 * Reads what is kept: `2027.off`, or `2027.on.snow` with a picked weather, where 2027 is the season. A choice of another
 * season, or a spoilt one, is no choice: `null`.
 */
export function parseChoice(text: string | null, season: number): Choice | null {
  const [year, state, weather] = (text ?? '').split('.');
  if (year !== String(season) || (state !== 'on' && state !== 'off' && state !== 'closed')) return null;
  return { state, weather: weather === 'snow' || weather === 'warm' ? weather : null };
}

export function formatChoice(season: number, { state, weather }: Choice): string {
  return weather === null ? `${season}.${state}` : `${season}.${state}.${weather}`;
}

/** The value of the cookie `name` in the text of `document.cookie`. */
export function cookieValue(cookies: string, name: string): string | null {
  const prefix = `${name}=`;
  return cookies.split('; ').find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length) ?? null;
}
