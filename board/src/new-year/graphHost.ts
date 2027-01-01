// Which circle wears the hat, and where a snowman or Santa has room to stand in the columns and tiles. No canvas.
import type { Box } from '../task-graph/boxes.ts';

/** The first of the largest circles that are shown. */
export function largestOf<T extends { on: boolean; rTo: number }>(nodes: readonly T[]): T | null {
  let largest: T | null = null;
  for (const n of nodes) if (n.on && n.rTo > (largest?.rTo ?? 0)) largest = n;
  return largest;
}

/** A column or a layer; `members`: the number of its tasks. */
export interface Area { box: Box; members: number }

/** The height of an area under the lowest of the things that stand in it. */
function roomUnder({ x, y, w, h }: Box, things: readonly Box[]): number {
  let lowest = y;
  for (const t of things) {
    if (t.x < x + w && t.x + t.w > x && t.y < y + h && t.y + t.h > y) lowest = Math.max(lowest, t.y + t.h);
  }
  return Math.max(0, y + h - lowest);
}

/**
 * Where the figure stands: in the first column with at most one task, or in the layer with the most room under its tiles.
 * `things`: all that must stay in sight. `s`: the size of a pixel of the layout in the window.
 */
export function hostOf(kind: 'columns' | 'layers', areas: readonly Area[], things: readonly Box[], s: number): { box: Box; free: number } | null {
  let best: { box: Box; free: number } | null = null;
  for (const { box, members } of areas) {
    if (kind === 'columns') {
      // A thin column, or a row of a phone, has no room for a figure; in a column it takes the lower half at most.
      if (members > 1 || box.w <= 110 * s || box.h <= 360 * s) continue;
      const free = Math.min(box.h / 2, roomUnder(box, things));
      if (free > 110 * s) return { box, free };
    } else {
      const free = roomUnder(box, things);
      if (free > 110 * s && box.w > 130 * s && free * box.w > (best ? best.free * best.box.w : 0)) best = { box, free };
    }
  }
  return best;
}

/** The place of a figure of `size` at the bottom of `box`, in its `free` lower part; `most`: its largest scale. */
export function standIn(box: Box, free: number, size: { w: number; h: number }, s: number, most: number): Box | null {
  const k = Math.min((free - 24 * s) / size.h, (box.w - 14 * s) / size.w, most * s);
  if (k <= 0) return null;
  const w = size.w * k, h = size.h * k;
  return { x: box.x + (box.w - w) / 2, y: box.y + box.h - h - 8 * s, w, h };
}
