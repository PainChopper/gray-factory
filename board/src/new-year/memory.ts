import { cookieValue, formatChoice, parseChoice, type Choice } from './choice.ts';

// A cookie, so that the choice holds on every port of one host.
const NAME = 'gf-new-year';
const DAYS = 60;

/** `null`: nothing is kept for this season. */
export function readChoice(season: number): Choice | null {
  let text: string | null = null;
  try {
    text = cookieValue(document.cookie, NAME);
  } catch {
    // The browser forbids cookies: nothing is kept.
  }
  return parseChoice(text, season);
}

export function saveChoice(season: number, choice: Choice): void {
  try {
    document.cookie = `${NAME}=${formatChoice(season, choice)}; path=/; max-age=${DAYS * 86_400}; samesite=lax`;
  } catch {
    // The browser forbids cookies: the choice lasts while the page is open.
  }
}
