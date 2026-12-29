import type { BoardTask, TaskLink, TaskState } from './model.ts';

/** `moot`: the blocker is still open, but the waiting task is already closed. */
export type BlockTone = 'open' | 'done' | 'cancelled' | 'moot';
export type ChipTone = BlockTone | 'related';

export interface TaskChip {
  /** The task at the other end of the link. */
  taskId: number;
  title: string;
  tone: ChipTone;
  /** The words after the title: a state of a task. */
  note: string;
  tooltip: string;
}

export interface TaskLinkGroup {
  label: 'waits for' | 'holds' | 'related';
  chips: TaskChip[];
}

type TasksById = ReadonlyMap<number, BoardTask>;

function isClosed(state: TaskState): boolean {
  return state === 'DONE' || state === 'CANCELLED';
}

export function blockTone(waiting: TaskState, blocker: TaskState): BlockTone {
  if (blocker === 'CANCELLED') return 'cancelled';
  if (blocker === 'DONE') return 'done';
  return isClosed(waiting) ? 'moot' : 'open';
}

/** `task` waits for `other`. */
function waitsForChip(task: BoardTask, other: BoardTask): TaskChip {
  const tone = blockTone(task.state, other.state);
  const note = tone === 'done' ? 'done' : tone === 'cancelled' ? 'cancelled, not done' : other.state;
  const why = {
    open: task.state === 'NEW' ? `#${task.id} cannot be started until it is closed.` : 'It is not closed yet.',
    done: 'It no longer blocks.',
    cancelled: 'It no longer blocks.',
    moot: `#${task.id} is closed, so it no longer waits.`,
  }[tone];
  return chip(other, tone, note, note, why);
}

/** `task` holds `other`. */
function holdsChip(task: BoardTask, other: BoardTask): TaskChip {
  const tone = blockTone(other.state, task.state);
  // The chip shows the waiting task, so the cancellation has to name the blocker.
  const note = tone === 'cancelled' ? `${other.state} \u00b7 #${task.id} cancelled, not done` : other.state;
  const why = {
    open: other.state === 'NEW' ? `It cannot be started until #${task.id} is closed.` : `#${task.id} is not closed yet.`,
    done: `#${task.id} is done, it no longer blocks.`,
    cancelled: `#${task.id} is cancelled, not done. It no longer blocks.`,
    moot: `It is closed, so #${task.id} no longer holds it.`,
  }[tone];
  return chip(other, tone, note, other.state, why);
}

function chip(other: BoardTask, tone: ChipTone, note: string, state: string, why: string): TaskChip {
  return { taskId: other.id, title: other.title, tone, note, tooltip: `#${other.id} ${other.title} \u2014 ${state}. ${why}` };
}

/** The links of one task as its header shows them; empty groups are left out, and so is a link to an unknown task. */
export function taskLinkGroups(task: BoardTask, links: readonly TaskLink[], tasksById: TasksById): TaskLinkGroup[] {
  const groups: TaskLinkGroup[] = [
    { label: 'waits for', chips: [] },
    { label: 'holds', chips: [] },
    { label: 'related', chips: [] },
  ];
  const [waits, holds, related] = groups;
  for (const link of links) {
    const isFrom = link.fromTaskId === task.id;
    if (!isFrom && link.toTaskId !== task.id) continue;
    const other = tasksById.get(isFrom ? link.toTaskId : link.fromTaskId);
    if (!other) continue;
    if (link.kind === 'RELATED') related.chips.push(chip(other, 'related', other.state, other.state, 'For context only.'));
    else if (isFrom) holds.chips.push(holdsChip(task, other));
    else waits.chips.push(waitsForChip(task, other));
  }
  for (const group of groups) group.chips.sort((a, b) => b.taskId - a.taskId);
  return groups.filter((group) => group.chips.length > 0);
}

/** The tasks to name on the card of `taskId`, smaller number first: none once that task is closed. */
export function openBlockers(taskId: number, links: readonly TaskLink[], tasksById: TasksById): number[] {
  const task = tasksById.get(taskId);
  if (!task) return [];
  return links
    .filter((link) => link.kind === 'BLOCKS' && link.toTaskId === taskId)
    .flatMap((link) => {
      const blocker = tasksById.get(link.fromTaskId);
      return blocker && blockTone(task.state, blocker.state) === 'open' ? [blocker.id] : [];
    })
    .sort((a, b) => a - b);
}

/** The ticket an address `#T0242` has pointed at. Its card is framed; `centred`: the tree has already brought it up. */
export interface Pointed {
  ticketId: string;
  centred: boolean;
}

/** The selected task and the tasks passed on the way to it by links. */
export interface TaskSelection {
  taskId: number | null;
  back: number[];
  /** Changes when the tree starts from a clean canvas; a double click on a folder keeps it. */
  canvas: number;
  /** A ticket of the selected task; another task selected drops it. */
  pointed?: Pointed;
}

export const NO_SELECTION: TaskSelection = { taskId: null, back: [], canvas: 0 };

export function pickTask(selection: TaskSelection, taskId: number): TaskSelection {
  if (selection.taskId === taskId) return { ...selection, back: [] };
  return { taskId, back: [], canvas: selection.canvas + 1 };
}

/** An address has been opened: its task is picked, and `pointedId` is the ticket it names. */
export function openLink(selection: TaskSelection, taskId: number, pointedId: string | null): TaskSelection {
  const { back, canvas } = pickTask(selection, taskId);
  const picked = { taskId, back, canvas };
  return pointedId === null ? picked : { ...picked, pointed: { ticketId: pointedId, centred: false } };
}

export function markCentred(selection: TaskSelection): TaskSelection {
  if (!selection.pointed || selection.pointed.centred) return selection;
  return { ...selection, pointed: { ...selection.pointed, centred: true } };
}

export function dropPointed(selection: TaskSelection): TaskSelection {
  if (!selection.pointed) return selection;
  const { taskId, back, canvas } = selection;
  return { taskId, back, canvas };
}

/** The folder of a task on the canvas has been double-clicked: what stands there stays. */
export function enterFolder(selection: TaskSelection, taskId: number): TaskSelection {
  return { taskId, back: [], canvas: selection.canvas };
}

export function followLink(selection: TaskSelection, taskId: number): TaskSelection {
  return { taskId, back: selection.taskId === null ? selection.back : [...selection.back, selection.taskId], canvas: selection.canvas + 1 };
}

export function goBack(selection: TaskSelection): TaskSelection {
  if (selection.back.length === 0) return selection;
  return { taskId: selection.back[selection.back.length - 1], back: selection.back.slice(0, -1), canvas: selection.canvas + 1 };
}

/** How far to scroll a box so that an item becomes visible along one axis; an item larger than the box shows its start. */
export function revealDelta(itemStart: number, itemEnd: number, viewStart: number, viewEnd: number): number {
  if (itemStart < viewStart) return itemStart - viewStart;
  if (itemEnd > viewEnd) return Math.min(itemEnd - viewEnd, itemStart - viewStart);
  return 0;
}
