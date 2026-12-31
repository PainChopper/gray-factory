// The rectangles of the view `kanban` and what they have in common with those of `tiles`. All sizes are in pixels of the
// window, from its top left corner.
import { TASK_STATES, type TaskState } from '../model.ts';

export interface Box { x: number; y: number; w: number; h: number }
/** How many tasks each state has. */
export type StateCounts = Readonly<Record<TaskState, number>>;
/** The space for the regions. `narrow`: a phone, where the columns lie down and the layers go from top to bottom. */
export interface GridSize { w: number; h: number; narrow: boolean }
/** `layers`: the frames around the tiles, in the order of `LAYERS`; the columns have none. */
export interface GridBoxes { boxes: Map<TaskState, Box>; layers: Box[] | null }

/** The height of the head of a region and the space between two regions. */
export const HEAD = 30, GAP = 10;

export const sum = <T>(list: readonly T[], value: (item: T) => number) => list.reduce((s, item) => s + value(item), 0);

/** Shares `width` in proportion to `parts`, none less than its minimum. */
export function shareOut(parts: readonly number[], mins: readonly number[], width: number): number[] {
  const small = new Set<number>();
  for (;;) {
    const rest = width - sum([...small], (i) => mins[i]), all = sum(parts.map((p, i) => (small.has(i) ? 0 : p)), (p) => p);
    const own = (p: number) => (all ? p / all * rest : 0);
    const next = parts.findIndex((p, i) => !small.has(i) && own(p) < mins[i]);
    if (next < 0) return parts.map((p, i) => (small.has(i) ? mins[i] : own(p)));
    small.add(next);
  }
}

/** One column for each state, as on the board; an empty one is thin. */
export function kanbanBoxes(counts: StateCounts, { w, h, narrow }: GridSize): GridBoxes {
  const thin = narrow ? HEAD : 44, least = narrow ? 74 : 124;
  // The square root keeps DONE wide and leaves the others a readable width.
  const parts = TASK_STATES.map((s) => {
    if (!counts[s]) return 0;
    return narrow ? counts[s] + 1.5 : Math.sqrt(counts[s]);
  });
  const sizes = shareOut(parts, TASK_STATES.map((s) => (counts[s] ? least : thin)), (narrow ? h : w) - GAP * (TASK_STATES.length - 1));
  const boxes = new Map<TaskState, Box>();
  let at = 0;
  TASK_STATES.forEach((s, i) => {
    boxes.set(s, narrow ? { x: 0, y: at, w, h: sizes[i] } : { x: at, y: 0, w: sizes[i], h });
    at += sizes[i] + GAP;
  });
  return { boxes, layers: null };
}
