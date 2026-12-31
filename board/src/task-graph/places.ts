// Free places for circles: who stands where among the others. Numbers only: it knows neither the views nor their shapes.
import { clamp } from './numbers.ts';

export interface Place { x: number; y: number }
/** A place in a region as two parts of it, each from 0 to 1: it stays the same place while the region moves and grows. */
export interface Share { u: number; v: number }

/** Deals places in even rows over a region of `w` by `h`; who was to the left or above stays so. In the order of `list`. */
export function dealShares(list: readonly Place[], w: number, h: number): Share[] {
  const n = list.length, cols = clamp(Math.round(Math.sqrt(n * w / h)), 1, Math.max(1, n)), rows = Math.ceil(n / cols);
  const shares = list.map((): Share => ({ u: .5, v: .5 }));
  const down = list.map((p, i) => ({ ...p, i })).sort((a, b) => a.y - b.y);
  for (let row = 0; row < rows; row++) {
    const line = down.slice(row * cols, (row + 1) * cols).sort((a, b) => a.x - b.x);
    line.forEach((p, k) => { shares[p.i] = { u: (k + .5) / line.length, v: (row + .5) / rows }; });
  }
  return shares;
}

/** How many places to a side are tried for a newcomer. */
const TRIED = 16;

/** The place for one more circle of the radius `r` in a region of `w` by `h`: the farthest from those that stand there. */
export function freeShare(taken: readonly (Share & { r: number })[], w: number, h: number, r: number): Share {
  let best: Share = { u: .5, v: .5 }, most = -Infinity;
  if (!taken.length) return best;
  const mx = Math.min(.5, r / w), my = Math.min(.5, r / h);
  for (let i = 0; i <= TRIED; i++) for (let j = 0; j <= TRIED; j++) {
    const u = mx + (1 - 2 * mx) * i / TRIED, v = my + (1 - 2 * my) * j / TRIED;
    const free = Math.min(...taken.map((t) => Math.hypot((t.u - u) * w, (t.v - v) * h) - t.r));
    if (free > most) { most = free; best = { u, v }; }
  }
  return best;
}

/** Circles that lie on one another are moved apart; without such ones the same places come back. The given ones stay as they are. */
export function partPlaces<C extends Place & { r: number }>(given: readonly C[]): C[] {
  const list = given.map((c) => ({ ...c }));
  let again = true;
  for (let i = 0; again && i < 60; i++) {
    again = false;
    for (const [k, p] of list.entries()) for (const q of list.slice(k + 1)) {
      const dx = q.x - p.x || .01, dy = q.y - p.y, d = Math.hypot(dx, dy), over = p.r + q.r - d;
      if (over < .5) continue;
      const s = (over + 2) / d / 2;
      p.x -= dx * s; p.y -= dy * s; q.x += dx * s; q.y += dy * s;
      again = true;
    }
  }
  return list;
}
