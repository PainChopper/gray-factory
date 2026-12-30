import type { BoardTask, BoardTicket, TaskLink, TaskState, TicketLink } from '../src/model';

/** `<data>/<number>/task.json`: a task with its tickets; `links` are those that lead to its tickets. Holds nothing to translate. */
export interface DemoTask {
  task: Omit<BoardTask, 'title' | 'description' | 'returns'>;
  tickets: (Omit<BoardTicket, 'name' | 'outcome'> & { reportPath: string | null })[];
  links: TicketLink[];
  taskLinks: TaskLink[];
}

/** `<data>/<number>/text.json`: the translated words of the same task. */
export interface DemoText {
  title: string;
  description: string | null;
  tickets: Record<string, { name: string; outcome: string | null }>;
}

/** `<data>/meta.json`. */
export interface DemoMeta {
  language: 'ru' | 'en';
  /** The moment the board was read: every date in the data is on it or before it. */
  writtenFor: string;
}

/** `stage.json` beside the data folder: states and ages staged over the real data. */
export interface DemoStage {
  tasks: { task: number; state: TaskState; /** `5h` or `34d` in this state. */ age: string; openTickets?: string[] }[];
}

/**
 * The folder as the demo shows it at `now`. The task takes the staged state and has been in it for `age`;
 * an open ticket is in work again, without report and outcome. The data itself stays as it is.
 */
export function applyStage(folder: DemoTask, stage: DemoStage | undefined, now: string) {
  const staged = stage?.tasks.find((item) => item.task === folder.task.id);
  const open = new Set(staged?.openTickets ?? []);
  if (!staged) return { ...folder, open };
  const age = /^(\d+)([hd])$/.exec(staged.age);
  if (!age) throw new Error(`stage: #${staged.task} has the age ${staged.age}`);
  for (const id of open) {
    if (!folder.tickets.some((ticket) => ticket.ticketId === id)) throw new Error(`stage: #${staged.task} has no ticket ${id}`);
  }
  const since = new Date(Date.parse(now) - Number(age[1]) * (age[2] === 'd' ? 86_400_000 : 3_600_000)).toISOString();
  // Nothing is created after it has come to its state.
  const born = (createdAt: string) => (Date.parse(createdAt) > Date.parse(since) ? since : createdAt);
  return {
    ...folder,
    open,
    task: { ...folder.task, state: staged.state, createdAt: born(folder.task.createdAt), updatedAt: since },
    tickets: folder.tickets.map((ticket) =>
      open.has(ticket.ticketId)
        ? { ...ticket, state: 'IN_PROGRESS' as const, createdAt: born(ticket.createdAt), updatedAt: since, reportPath: null, hasBlocked: false, hasOutOfScope: false }
        : ticket,
    ),
  };
}
