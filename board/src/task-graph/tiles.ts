// The view `tiles`: three layers, in each the tiles of its states. How large the tiles are, in what order they stand and
// what the reader has moved. All sizes are in pixels of the window, from its top left corner.
import type { TaskState } from '../model.ts';
import { GAP, HEAD, shareOut, sum, type Box, type GridBoxes, type GridSize, type StateCounts } from './boxes.ts';
import { clamp } from './numbers.ts';
import { LAYERS, type Orders } from './memory.ts';

const LAYER_HEAD = 30, LAYER_PAD = 9;
const TILE_MIN = { w: 126, h: 92 }, TILE_EMPTY = { w: 118, h: HEAD };
/** A task that is not finished has this many times more room: DONE alone would leave the others no place for names. */
const openRoom = (narrow: boolean) => (narrow ? 1.3 : 2.2);
const isFinished = (state: TaskState) => LAYERS[2].states.includes(state);

/** Lays the tiles of a layer in rows, as words in a text. `each` is the area of one finished task. */
function flow(states: readonly TaskState[], counts: StateCounts, width: number, each: number, narrow: boolean) {
  const tiles = states.map((state) => {
    const n = counts[state];
    if (!n) return { state, area: 0, x: 0, y: 0, w: TILE_EMPTY.w, h: TILE_EMPTY.h };
    const area = Math.max(TILE_MIN.w * TILE_MIN.h, HEAD * TILE_MIN.w + n * each * (isFinished(state) ? 1 : openRoom(narrow)));
    return { state, area, x: 0, y: 0, w: clamp(Math.sqrt(area * 1.3), TILE_MIN.w, width), h: 0 };
  });
  const rows: (typeof tiles)[] = [];
  for (const t of tiles) {
    const row = rows.at(-1);
    if (row && sum(row, (o) => o.w + GAP) + t.w <= width) row.push(t); else rows.push([t]);
  }
  let y = 0;
  for (const row of rows) {
    const full = row.filter((t) => t.area), free = width - GAP * (row.length - 1) - sum(row, (t) => (t.area ? 0 : t.w));
    if (full.length) {
      // A row is stretched to the width of the layer, its height keeps the areas; but a small tile does not become a long strip.
      const across = Math.min(free, sum(full, (t) => t.w) * 1.5);
      const widths = shareOut(full.map((t) => t.area), full.map(() => TILE_MIN.w), across);
      const high = Math.max(TILE_MIN.h, sum(full, (t) => t.area) / across);
      full.forEach((t, i) => { t.w = widths[i]; t.h = high; });
    }
    let x = 0;
    for (const t of row) { t.x = x; t.y = y; x += t.w + GAP; }
    y += Math.max(...row.map((t) => t.h)) + GAP;
  }
  return { tiles, h: y - GAP };
}

const permutations = <T>(list: readonly T[]): T[][] =>
  (list.length < 2 ? [[...list]] : list.flatMap((x, i) => permutations(list.filter((_, k) => k !== i)).map((rest) => [x, ...rest])));
const ORDERS = LAYERS.map((layer) => permutations(layer.states));

/** The widths of the layers and the area of one task. */
export interface TilePlan { widths: number[]; each: number }

/** The plan with the largest tiles that fit the window in every order, so that nothing grows or shrinks while a tile is moved. */
export function tilePlan(counts: StateCounts, { w, h, narrow }: GridSize): TilePlan {
  const tall = (layer: number, width: number, each: number) =>
    Math.max(...ORDERS[layer].map((order) => flow(order, counts, width - 2 * LAYER_PAD, each, narrow).h)) + LAYER_HEAD + LAYER_PAD;
  const largest = (fits: (each: number) => boolean) => {
    let [a, b] = [0, 40000];
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (fits(m)) a = m; else b = m; }
    return a;
  };
  if (narrow) return { widths: LAYERS.map(() => w), each: largest((each) => sum(LAYERS.map((_, i) => tall(i, w, each)), (v) => v) + 2 * GAP <= h) };
  const free = w - 2 * GAP, start = Math.max(TILE_MIN.w + 2 * LAYER_PAD, free * .13);
  let best: TilePlan | null = null;
  // "In work" is never narrower than a third of the window, though DONE alone would take almost all of it.
  for (let share = .36; share < .5; share += .02) {
    const widths = [start, free * share, free * (1 - share) - start];
    const each = Math.min(...widths.map((width, i) => largest((area) => tall(i, width, area) <= h)));
    if (!best || each > best.each * 1.02) best = { widths, each };
  }
  return best ?? { widths: [start, free / 2, free / 2 - start], each: 0 };
}

export function tileBoxes(counts: StateCounts, { h, narrow }: GridSize, { widths, each }: TilePlan, orders: Orders): GridBoxes {
  const boxes = new Map<TaskState, Box>(), layers: Box[] = [];
  let at = 0;
  LAYERS.forEach((_, i) => {
    const { tiles, h: used } = flow(orders[i], counts, widths[i] - 2 * LAYER_PAD, each, narrow);
    const high = narrow ? used + LAYER_HEAD + LAYER_PAD : h, x = narrow ? 0 : at, y = narrow ? at : 0;
    layers.push({ x, y, w: widths[i], h: high });
    for (const t of tiles) boxes.set(t.state, { x: x + LAYER_PAD + t.x, y: y + LAYER_HEAD + t.y, w: t.w, h: t.h });
    at += (narrow ? high : widths[i]) + GAP;
  });
  return { boxes, layers };
}

export const centerOf = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** `n` pairs of linked tasks have one end in each of the two states. */
export interface StateLink { a: TaskState; b: TaskState; n: number }

/** The orders that bring the tiles with linked tasks the closest: the least sum of links by the distance of their tiles. */
export function bestOrders(counts: StateCounts, size: GridSize, plan: TilePlan, links: readonly StateLink[]): Orders {
  let best: Orders = LAYERS.map((layer) => layer.states), least = Infinity;
  for (const a of ORDERS[0]) for (const b of ORDERS[1]) for (const c of ORDERS[2]) {
    const { boxes } = tileBoxes(counts, size, plan, [a, b, c]);
    const cost = sum(links, (link) => {
      const from = boxes.get(link.a), to = boxes.get(link.b);
      if (!from || !to) return 0;
      const p = centerOf(from), q = centerOf(to);
      return link.n * Math.hypot(p.x - q.x, p.y - q.y);
    });
    if (cost < least - .5) { least = cost; best = [a, b, c]; }
  }
  return best;
}

/**
 * The order of the layer `at` that puts the tile of `state` the nearest to `middle`. The other tiles keep the order they
 * have in `orders`.
 */
export function orderNearest(counts: StateCounts, size: GridSize, plan: TilePlan, orders: Orders, at: number, state: TaskState, middle: { x: number; y: number }): readonly TaskState[] {
  const far = (order: readonly TaskState[]) => {
    const box = tileBoxes(counts, size, plan, orders.map((o, k) => (k === at ? order : o))).boxes.get(state);
    if (!box) return Infinity;
    const c = centerOf(box);
    return Math.hypot(c.x - middle.x, c.y - middle.y);
  };
  const rest = orders[at].filter((s) => s !== state);
  // Another order must be nearer: the tile may stand in the same place in two of them.
  let best = orders[at], least = far(best);
  for (let i = 0; i <= rest.length; i++) {
    const order = [...rest.slice(0, i), state, ...rest.slice(i)], d = far(order);
    if (d < least - 1) { least = d; best = order; }
  }
  return best;
}
