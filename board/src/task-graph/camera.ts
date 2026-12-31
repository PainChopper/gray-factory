// The camera of the graph: window = graph * k + (x, y).
import type { Figure } from './figure.ts';
import { clamp } from './numbers.ts';

export interface Camera { x: number; y: number; k: number }
/** The part of the window that no panel covers. */
export interface View { x: number; y: number; w: number; h: number }

export const clampK = (k: number) => clamp(k, .15, 6);

/** Sets the scale to `k`; the point of the graph under (sx, sy) stays there. */
export function zoomAt(cam: Camera, k: number, sx: number, sy: number) {
  const next = clampK(k);
  cam.x = sx - (sx - cam.x) * next / cam.k; cam.y = sy - (sy - cam.y) * next / cam.k; cam.k = next;
}

export const worldAt = (cam: Camera, sx: number, sy: number): [number, number] => [(sx - cam.x) / cam.k, (sy - cam.y) / cam.k];

/**
 * The camera that shows all of `list` in `view`, or nothing for an empty list. `narrow`: a phone, with smaller margins.
 * `figure` tells how far each node reaches.
 */
export function frameOf<N extends { x: number; y: number }>(list: readonly N[], view: View, narrow: boolean, figure: (n: N) => Pick<Figure, 'top' | 'bottom' | 'side'>): Camera | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of list) {
    const { top, bottom, side } = figure(n);
    x0 = Math.min(x0, n.x - side); x1 = Math.max(x1, n.x + side); y0 = Math.min(y0, n.y - top); y1 = Math.max(y1, n.y + bottom);
  }
  if (x0 > x1) return null;
  // Above and below: room for a name of two lines beside the outermost circle, but in a low canvas not over 1/8 of it.
  const mx = narrow ? 20 : 84, my = Math.min(40, view.h / 8);
  const k = Math.min(1.5, (view.w - 2 * mx) / (x1 - x0), (view.h - 2 * my) / (y1 - y0));
  return { k, x: view.x + view.w / 2 - (x0 + x1) / 2 * k, y: view.y + view.h / 2 - (y0 + y1) / 2 * k };
}

/** Moves `o[key]` by the share `part` of the way to its goal, and onto it when closer than `near`; true while it is on the way. */
export function ease<K extends string>(o: Record<K, number>, key: K, goal: number, part: number, near = .004): boolean {
  const d = goal - o[key];
  if (d === 0) return false;
  if (Math.abs(d) < near) { o[key] = goal; return false; }
  o[key] += d * part;
  return true;
}
