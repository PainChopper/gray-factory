import { DEFAULT_GAP_X, type LayoutPositionedNode } from './ticketLayout.ts';
import type { Side } from './walk';

export interface Place {
  x: number;
  y: number;
}

/** The free room around a called card; the vertical one lets a short arrow be seen. */
export const GAP_X = DEFAULT_GAP_X;
export const GAP_Y = 36;
const EPSILON = 0.01;

export interface Search {
  /** Never back towards the caller; without it a place on either side will do. */
  side?: Side;
  /** How many steps up or down a step sideways is worth. */
  sideways: number;
  down?: boolean;
}

/** A new folder: beside a called card the arrow would run under it, so a place above or below is preferred. */
export const beside = (side: Side): Search => ({ side, sideways: 2 });
/** A ticket that joins a standing folder never goes above it, and rather stands beside its first ticket than under the folder of another task. */
export const joining = (side: Side): Search => ({ side, sideways: 1, down: true });
/** A whole tree. */
export const NEAREST: Search = { sideways: 1 };

/** How far aside a ticket may go to have its arrows in sight: so many pixels for a unit of harm. */
const HARM_COST = 400;
/** The room beside a card in that search: lines that go round a card pass 22 px from it, and the place keeps clear of them. */
const OPEN_GAP_X = GAP_X + 8;
/** The steps up and down from the wanted height in the search of a place with its arrows in sight. */
const SEARCH_STEP = 24;
const SEARCH_STEPS = 30;

/** The free place for a block with its arrows in sight: the nearest one, where `harmAt`, what the place does to the arrows, counts as a way to go. */
export function findOpenPlace(ideal: Place, width: number, height: number, taken: readonly LayoutPositionedNode[], search: Search, harmAt: (place: Place) => number): Place {
  const nearest = findPlace(ideal, width, height, taken, search);
  const costOf = ({ x, y }: Place) => Math.hypot((x - ideal.x) * search.sideways, y - ideal.y);
  let best = nearest;
  let bestCost = costOf(nearest) + HARM_COST * harmAt(nearest);
  const places: { place: Place; cost: number }[] = [];
  for (const x of columnsFor(ideal, width, taken, search, OPEN_GAP_X)) {
    const inColumn = taken.filter((n) => n.x - GAP_X - width < x - EPSILON && n.x + n.width + GAP_X > x + EPSILON);
    for (let step = search.down ? 0 : -SEARCH_STEPS; step <= SEARCH_STEPS; step++) {
      const place = { x, y: ideal.y + step * SEARCH_STEP };
      const cost = costOf(place);
      if (cost >= bestCost || inColumn.some((n) => n.y - GAP_Y - height < place.y - EPSILON && n.y + n.height + GAP_Y > place.y + EPSILON)) continue;
      places.push({ place, cost });
    }
  }
  for (const { place, cost } of places.sort((a, b) => a.cost - b.cost)) {
    if (cost >= bestCost) break;
    const total = cost + HARM_COST * harmAt(place);
    if (total < bestCost) [best, bestCost] = [place, total];
  }
  return best;
}

/** Going sideways, a place opens only at the wanted spot or right past a card. */
function columnsFor(ideal: Place, width: number, taken: readonly LayoutPositionedNode[], { side }: Search, gap = GAP_X): number[] {
  const all = new Set([ideal.x, ...taken.flatMap((n) => [n.x - gap - width, n.x + n.width + gap])]);
  return [...all].filter((x) => side === undefined || (side === 'left' ? x <= ideal.x : x >= ideal.x)).sort((a, b) => Math.abs(a - ideal.x) - Math.abs(b - ideal.x));
}

/** The free place for a block of the given size nearest to `ideal`. */
export function findPlace(ideal: Place, width: number, height: number, taken: readonly LayoutPositionedNode[], search: Search): Place {
  const { sideways, down: onlyDown } = search;
  let best = ideal;
  let bestCost = Infinity;
  for (const x of columnsFor(ideal, width, taken, search)) {
    const away = Math.abs(x - ideal.x) * sideways;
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
