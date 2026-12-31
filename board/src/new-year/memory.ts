import { readCookie, writeCookie } from '../cookies.ts';
import { formatChoice, parseChoice, type Choice } from './choice.ts';

const NAME = 'gf-new-year';
const DAYS = 60;

/** `null`: nothing is kept for this season. */
export function readChoice(season: number): Choice | null {
  return parseChoice(readCookie(NAME), season);
}

export function saveChoice(season: number, choice: Choice): void {
  writeCookie(NAME, formatChoice(season, choice), DAYS);
}
