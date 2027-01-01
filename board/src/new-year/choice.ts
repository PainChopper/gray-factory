import type { Weather } from './weather.ts';

export interface Choice {
  /** `off`: the look is taken off; `closed`: the balloon is closed too. */
  state: 'on' | 'off' | 'closed';
  /** The weather the reader has picked; `null` leaves it to the time zone. */
  weather: Weather | null;
  /** Whether the cards are decorated too; `null`: the reader has not touched this, and they are. */
  all: boolean | null;
  /** Whether the tasks of the graph are snowmen; `null`: the reader has not touched this, and they are. */
  snowmen: boolean | null;
}

/** The choice of a reader who has made none: the look is on. */
export const NO_CHOICE: Choice = { state: 'on', weather: null, all: null, snowmen: null };

/** Whether `Decorate everything` is ticked: it is until the reader unticks it. */
export function decoratesAll({ all }: Choice): boolean {
  return all ?? true;
}

/** Whether `Snowmen in the graph` is ticked: it is until the reader unticks it. */
export function drawsSnowmen({ snowmen }: Choice): boolean {
  return snowmen ?? true;
}

/**
 * What the tasks of the graph are drawn as: snowmen of the weather of the page, or `null`: circles. `setting` holds the
 * choice with the weather of the page; `null` outside the season.
 */
export function graphLookOf(setting: { choice: Choice; weather: Weather } | null): Weather | null {
  return setting?.choice.state === 'on' && drawsSnowmen(setting.choice) ? setting.weather : null;
}

/** What the New Year look puts on the task graph, beside the hat, the sky and the figures that come with the weather. */
export interface GraphDress {
  weather: Weather;
  /** Snow lies on the panels and on the columns and tiles. */
  capped: boolean;
  /** The largest circle wears a hat. */
  hat: boolean;
  /** Snow lies on the circles of tasks. */
  snowBalls: boolean;
}

/** `null`: the graph is as it is without the look. `setting` is that of `graphLookOf`. */
export function graphDressOf(setting: { choice: Choice; weather: Weather } | null): GraphDress | null {
  if (setting?.choice.state !== 'on') return null;
  const { choice, weather } = setting, all = decoratesAll(choice);
  // Snowmen have hats of their own and no snow on them.
  const circles = all && !drawsSnowmen(choice);
  return { weather, capped: all && weather === 'snow', hat: circles, snowBalls: circles && weather === 'snow' };
}

/**
 * Reads what is kept: `2027.off`, where 2027 is the season, then `snow` or `warm` for a picked weather, then `all` or
 * `plain` for the decorations of the cards, then `snowmen` or `circles` for the graph. A choice of another season, or a spoilt one, is no choice: `null`.
 */
export function parseChoice(text: string | null, season: number): Choice | null {
  const [year, state, ...words] = (text ?? '').split('.');
  if (year !== String(season) || (state !== 'on' && state !== 'off' && state !== 'closed')) return null;
  const decorations = words.find((word) => word === 'all' || word === 'plain');
  const figures = words.find((word) => word === 'snowmen' || word === 'circles');
  return {
    state,
    weather: words.find((word) => word === 'snow' || word === 'warm') ?? null,
    all: decorations === undefined ? null : decorations === 'all',
    snowmen: figures === undefined ? null : figures === 'snowmen',
  };
}

export function formatChoice(season: number, { state, weather, all, snowmen }: Choice): string {
  const words: (string | number)[] = [season, state];
  if (weather !== null) words.push(weather);
  if (all !== null) words.push(all ? 'all' : 'plain');
  if (snowmen !== null) words.push(snowmen ? 'snowmen' : 'circles');
  return words.join('.');
}
