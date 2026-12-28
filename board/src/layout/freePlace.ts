import { DEFAULT_GAP_X, type LayoutPositionedNode } from './ticketLayout.ts';

export interface Place {
  x: number;
  y: number;
}

/** The free room around a called card; the vertical one lets a short arrow be seen. */
export const GAP_X = DEFAULT_GAP_X;
export const GAP_Y = 36;
const EPSILON = 0.01;

export interface Search {
  /** Never above the wanted place. */
  down?: boolean;
}

/** On any side of the wanted place. */
export const NEAREST: Search = {};

/** How far aside a ticket may go to have its arrows in sight: so many pixels for a unit of harm. */
const HARM_COST = 1600;
/** The room beside a card in that search: lines that go round a card pass 22 px from it, and the place keeps clear of them. */
const OPEN_GAP_X = GAP_X + 8;
/** The steps up and down from the wanted height in the search of a place with its arrows in sight. */
const SEARCH_STEP = 48;
const SEARCH_STEPS = 15;
/** So many of the cheapest places are looked at. */
const MOST_PLACES = 400;

export interface OpenSearch {
  /** Beside any card, or at one of these x. */
  columns: readonly number[];
  /** The height the steps up and down start from. */
  y: number;
  /** Never above `y`. */
  down?: boolean;
  /** What the place costs in pixels: the ways to its neighbours and what the canvas grows by. */
  costOf: (place: Place) => number;
  /** What the place does to the arrows. Past `limit` it does not matter how much more. */
  harmAt: (place: Place, limit: number) => number;
}

/** The free place for a block with the least cost and harm, on any side of what already stands. */
export function findOpenPlace(width: number, height: number, taken: readonly LayoutPositionedNode[], { columns, y: from, down, costOf, harmAt }: OpenSearch): Place {
  const places: { place: Place; cost: number }[] = [];
  for (const x of new Set([...columns, ...taken.flatMap((n) => [n.x - OPEN_GAP_X - width, n.x + n.width + OPEN_GAP_X])])) {
    const inColumn = taken.filter((n) => n.x - GAP_X - width < x - EPSILON && n.x + n.width + GAP_X > x + EPSILON);
    for (let step = down ? 0 : -SEARCH_STEPS; step <= SEARCH_STEPS; step++) {
      const place = { x, y: from + step * SEARCH_STEP };
      if (!inColumn.some((n) => n.y - GAP_Y - height < place.y - EPSILON && n.y + n.height + GAP_Y > place.y + EPSILON)) places.push({ place, cost: costOf(place) });
    }
  }
  // The column right past everything that stands is always free.
  let best = places[0].place;
  let bestCost = Infinity;
  for (const { place, cost } of places.sort((a, b) => a.cost - b.cost).slice(0, MOST_PLACES)) {
    if (cost >= bestCost) break;
    const total = cost + HARM_COST * harmAt(place, (bestCost - cost) / HARM_COST);
    if (total < bestCost) [best, bestCost] = [place, total];
  }
  return best;
}

/** Going sideways, a place opens only at the wanted spot or right past a card. */
function columnsFor(ideal: Place, width: number, taken: readonly LayoutPositionedNode[]): number[] {
  const all = new Set([ideal.x, ...taken.flatMap((n) => [n.x - GAP_X - width, n.x + n.width + GAP_X])]);
  return [...all].sort((a, b) => Math.abs(a - ideal.x) - Math.abs(b - ideal.x));
}

/** The free place for a block of the given size nearest to `ideal`. */
export function findPlace(ideal: Place, width: number, height: number, taken: readonly LayoutPositionedNode[], { down: onlyDown }: Search): Place {
  let best = ideal;
  let bestCost = Infinity;
  for (const x of columnsFor(ideal, width, taken)) {
    const away = Math.abs(x - ideal.x);
    if (away >= bestCost) break;
    const inColumn = taken.filter((n) => n.x - GAP_X - width < x - EPSILON && n.x + n.width + GAP_X > x + EPSILON);
    for (const down of onlyDown ? [true] : [false, true]) {
      let y = ideal.y;
      for (;;) {
        const hit = inColumn.find((n) => n.y - GAP_Y - height < y - EPSILON && n.y + n.height + GAP_Y > y + EPSILON);
        if (!hit) break;
        y = down ? hit.y + hit.height + GAP_Y : hit.y - GAP_Y - height;
      }
      const cost = Math.hypot(away, y - ideal.y);
      if (cost < bestCost) {
        best = { x, y };
        bestCost = cost;
      }
    }
  }
  return best;
}

export function overlap(a: LayoutPositionedNode, b: LayoutPositionedNode): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
