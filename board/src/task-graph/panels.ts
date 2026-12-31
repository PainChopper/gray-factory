// What the panels of the graph window are set to and what their table shows.
import type { TaskState } from '../model.ts';
import { DEFAULT_OPTIONS, hasWords, wordsOf, type GraphOptions } from './forces.ts';

/** The search, the sliders, the box, the colouring and the view: the settings of the graph but its mode, which has its own buttons. */
export type PanelValues = Omit<GraphOptions, 'mode'>;

export const DEFAULT_VALUES: PanelValues = {
  repulsion: DEFAULT_OPTIONS.repulsion, length: DEFAULT_OPTIONS.length, from: DEFAULT_OPTIONS.from, alone: DEFAULT_OPTIONS.alone, query: DEFAULT_OPTIONS.query, color: DEFAULT_OPTIONS.color, view: DEFAULT_OPTIONS.view,
};

export interface PanelMemory {
  read: () => PanelValues;
  write: (values: PanelValues) => void;
}

/** Keeps the values for as long as its owner lives: not on the disk. */
export function createPanelMemory(): PanelMemory {
  let kept = DEFAULT_VALUES;
  return { read: () => kept, write: (values) => { kept = values; } };
}

/** A task as the graph has it now. */
export interface TaskRow {
  id: number;
  title: string;
  state: TaskState;
  /** The shown links of the task. */
  links: number;
  /** Whether the task is drawn. */
  on: boolean;
  tickets: { id: string; title: string }[];
}

/**
 * The rows of the table: the drawn tasks that have the searched words, the ones with more links first. With the tickets
 * shown, the words of a ticket find its task. `hidden`: the tasks that have the words and are not drawn.
 */
export function tableOf(rows: readonly TaskRow[], query: string, mode: GraphOptions['mode']): { found: TaskRow[]; hidden: number } {
  const has = (id: number | string, title: string) => hasWords(wordsOf(id, title), query);
  const found = rows.filter((row) => row.on && (has(row.id, row.title) || (mode === 'tickets' && row.tickets.some((t) => has(t.id, t.title)))));
  found.sort((a, b) => b.links - a.links || a.id - b.id);
  const hidden = query.trim() ? rows.filter((row) => !row.on && has(row.id, row.title)).length : 0;
  return { found, hidden };
}

/**
 * How far the table is scrolled for a row to be in sight: as little as that takes. `head`: the height of the head of the
 * table, which lies over the rows.
 */
export function scrollToRow(row: { top: number; height: number }, list: { scrollTop: number; clientHeight: number }, head: number): number {
  if (row.top - head < list.scrollTop) return row.top - head;
  if (row.top + row.height > list.scrollTop + list.clientHeight) return row.top + row.height - list.clientHeight;
  return list.scrollTop;
}

export type PanelName = 'settings' | 'tasks';
export type OpenPanels = Record<PanelName, boolean>;

/** The panels after one has been opened or folded; a small window (`compact`) has one open at a time. */
export function togglePanel(open: OpenPanels, panel: PanelName, unfolded: boolean, compact: boolean): OpenPanels {
  return unfolded && compact ? { settings: false, tasks: false, [panel]: true } : { ...open, [panel]: unfolded };
}

export function foundLine(found: number, hidden: number): string {
  const line = `${found} ${found === 1 ? 'task' : 'tasks'} found`;
  return hidden ? `${line}, ${hidden} more without links ${hidden === 1 ? 'is' : 'are'} hidden` : line;
}
