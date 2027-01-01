// Which circle wears the hat, where a snowman or Santa has room to stand in the columns and tiles, and which flakes a
// name hides. No canvas.
import type { Box } from '../task-graph/boxes.ts';

/** The first of the largest circles that are shown. */
export function largestOf<T extends { on: boolean; rTo: number }>(nodes: readonly T[]): T | null {
  let largest: T | null = null;
  for (const n of nodes) if (n.on && n.rTo > (largest?.rTo ?? 0)) largest = n;
  return largest;
}

/** A column or a layer; `members`: the number of tasks of a column; `tiles`: the tiles of a layer. */
export interface Area { box: Box; members: number; tiles: readonly Box[] }

/**
 * Where the figure stands: in the lower half of the first column with at most one task, or in the layer with the most room
 * under its tiles. Only the frames tell, as they will stand: the figure stays where it is while circles fly or are
 * dragged, and it is drawn under them. `s`: the size of a pixel of the layout in the window.
 */
export function hostOf(kind: 'columns' | 'layers', areas: readonly Area[], s: number): { box: Box; free: number } | null {
  let best: { box: Box; free: number } | null = null;
  for (const { box, members, tiles } of areas) {
    if (kind === 'columns') {
      // A thin column, or a row of a phone, has no room for a figure.
      if (members <= 1 && box.w > 110 * s && box.h > 360 * s) return { box, free: box.h / 2 };
    } else {
      const free = box.y + box.h - Math.max(box.y, ...tiles.map((t) => t.y + t.h));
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

/**
 * Whether the flake at (x, y) of the window with the radius r touches a name. `names`: boxes in pixels of the canvas, whose
 * corner stands at (left, top) of the window.
 */
export function underName(names: readonly (readonly [x: number, y: number, w: number, h: number])[], { left, top }: { left: number; top: number }, x: number, y: number, r: number): boolean {
  const cx = x - left, cy = y - top;
  return names.some(([a, b, w, h]) => cx > a - r && cx < a + w + r && cy > b - r && cy < b + h + r);
}
