import type { Weather } from './weather.ts';

export interface Choice {
  /** `off`: the look is taken off; `closed`: the balloon is closed too. */
  state: 'on' | 'off' | 'closed';
  /** The weather the reader has picked; `null` leaves it to the time zone. */
  weather: Weather | null;
  /** Whether the cards are decorated too; `null`: the reader has not touched this, and they are. */
  all: boolean | null;
}

/** The choice of a reader who has made none: the look is on. */
export const NO_CHOICE: Choice = { state: 'on', weather: null, all: null };

/** Whether `Decorate everything` is ticked: it is until the reader unticks it. */
export function decoratesAll({ all }: Choice): boolean {
  return all ?? true;
}

/** What the New Year look puts on the task graph, beside the hat, the sky and the figures that come with the weather. */
export interface GraphDress {
  weather: Weather;
  /** Snow lies on the panels, on the columns and tiles and on the circles of tasks. */
  capped: boolean;
  /** The largest circle wears a hat. */
  hat: boolean;
}

/**
 * `null`: the graph is as it is without the look. `setting` holds the choice with the weather of the page; `null` outside
 * the season.
 */
export function graphDressOf(setting: { choice: Choice; weather: Weather } | null): GraphDress | null {
  if (setting?.choice.state !== 'on') return null;
  const { choice, weather } = setting, all = decoratesAll(choice);
  return { weather, capped: all && weather === 'snow', hat: all };
}

/**
 * Reads what is kept: `2027.off`, where 2027 is the season, then `snow` or `warm` for a picked weather, then `all` or
 * `plain` for the decorations of the cards. Other words are passed over. A choice of another season, or a spoilt one, is
 * no choice: `null`.
 */
export function parseChoice(text: string | null, season: number): Choice | null {
  const [year, state, ...words] = (text ?? '').split('.');
  if (year !== String(season) || (state !== 'on' && state !== 'off' && state !== 'closed')) return null;
  const decorations = words.find((word) => word === 'all' || word === 'plain');
  return {
    state,
    weather: words.find((word) => word === 'snow' || word === 'warm') ?? null,
    all: decorations === undefined ? null : decorations === 'all',
  };
}

export function formatChoice(season: number, { state, weather, all }: Choice): string {
  const words: (string | number)[] = [season, state];
  if (weather !== null) words.push(weather);
  if (all !== null) words.push(all ? 'all' : 'plain');
  return words.join('.');
}
