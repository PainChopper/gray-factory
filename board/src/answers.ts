import { ROLES, TASK_STATES, TICKET_STATES, type BoardSnapshot, type BoardTask, type BoardTicket, type TaskLink, type TaskReturn, type TicketDocuments, type TicketLink } from './model.ts';

/** Gives a part of an answer back with its type, or throws an error that names the place and what stands there. */
type Read<T> = (value: unknown, path: string) => T;

function refuse(path: string, value: unknown): never {
  const what = value === undefined ? 'missing' : `${JSON.stringify(value).slice(0, 60)}, which this page does not understand`;
  throw new Error(`${path} is ${what}. If the host has been updated, copy an unsent note and reload the page.`);
}

const text: Read<string> = (value, path) => (typeof value === 'string' ? value : refuse(path, value));
const number: Read<number> = (value, path) => (typeof value === 'number' ? value : refuse(path, value));
const flag: Read<boolean> = (value, path) => (typeof value === 'boolean' ? value : refuse(path, value));
const moment: Read<string> = (value, path) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : refuse(path, value));

const oneOf =
  <T>(known: readonly T[]): Read<T> =>
  (value, path) =>
    known.find((item) => item === value) ?? refuse(path, value);

const orNull =
  <T>(read: Read<T>): Read<T | null> =>
  (value, path) =>
    value === null ? null : read(value, path);

const listOf =
  <T>(read: Read<T>): Read<T[]> =>
  (value, path) =>
    Array.isArray(value) ? value.map((item, i) => read(item, `${path}[${i}]`)) : refuse(path, value);

/** An object with any names in it. */
const recordOf =
  <T>(read: Read<T>): Read<Record<string, T>> =>
  (value, path) =>
    typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).map(([name, item]) => [name, read(item, `${path}.${name}`)]))
      : refuse(path, value);

/** A field that an older host does not send. */
const orAbsent =
  <T>(read: Read<T>, absent: T): Read<T> =>
  (value, path) =>
    value === undefined ? absent : read(value, path);

const anything: Read<unknown> = (value) => value;

/** An object with the fields of `T`. Others are left out: a tab may be older than the host. */
const objectOf =
  <T>(fields: { [Name in keyof T]: Read<T[Name]> }): Read<T> =>
  (value, path) => {
    const given = recordOf(anything)(value, path);
    const taken = Object.entries<Read<unknown>>(fields).map(([name, read]) => [name, read(given[name], `${path}.${name}`)]);
    // The type of `fields` asks for a reader of every field of `T`, and all of them have just run.
    return Object.fromEntries(taken) as T;
  };

const taskReturn = objectOf<TaskReturn>({ at: moment, note: text });

const task = objectOf<BoardTask>({
  id: number,
  externalId: orNull(text),
  title: text,
  description: orNull(text),
  claimedInSessionId: orNull(text),
  state: oneOf(TASK_STATES),
  createdAt: moment,
  updatedAt: moment,
  createdByClient: orNull(text),
  createdInSessionId: orNull(text),
  claimedByClient: orNull(text),
  lastMovedByClient: orNull(text),
  lastMovedInSessionId: orNull(text),
  returns: orAbsent(listOf(taskReturn), []),
});

const ticket = objectOf<BoardTicket>({
  ticketId: text,
  taskId: number,
  role: oneOf(ROLES),
  name: text,
  state: oneOf(TICKET_STATES),
  outcome: orNull(text),
  ticketPath: orNull(text),
  createdAt: moment,
  updatedAt: moment,
  createdByClient: orNull(text),
  createdInSessionId: orNull(text),
  lastMovedByClient: orNull(text),
  lastMovedInSessionId: orNull(text),
  hasBlocked: flag,
  hasOutOfScope: flag,
});

const ticketLink = objectOf<TicketLink>({
  from: text,
  to: text,
  strength: oneOf(['strong', 'weak']),
  direction: oneOf(['back', 'forward']),
  sections: listOf(text),
  mutual: flag,
});

const taskLink = objectOf<TaskLink>({ kind: oneOf(['BLOCKS', 'RELATED']), fromTaskId: number, toTaskId: number });

const snapshot = objectOf<BoardSnapshot>({
  databasePath: text,
  generatedAt: moment,
  tasks: listOf(task),
  tickets: listOf(ticket),
  ticketsByTask: recordOf(listOf(text)),
  links: listOf(ticketLink),
  taskLinks: listOf(taskLink),
});

const documents = objectOf<TicketDocuments>({
  ticketId: text,
  role: oneOf(ROLES),
  name: text,
  state: oneOf(TICKET_STATES),
  hasTicket: flag,
  ticketPath: orNull(text),
  ticketText: orNull(text),
  hasReport: flag,
  reportPath: orNull(text),
  reportText: orNull(text),
});

/** Checks the answer of `GET /api/board`. */
export const parseSnapshot = (answer: unknown): BoardSnapshot => snapshot(answer, 'board');

/** Checks the answer of `GET /api/tickets/{ticketId}/documents`. */
export const parseDocuments = (answer: unknown): TicketDocuments => documents(answer, 'documents');

/**
 * The new snapshot with the lists of the one before where they say the same. What is computed from a list is computed
 * again only for another list, so a poll without changes leaves the tree and its arrows alone.
 */
export function keepUnchanged(before: BoardSnapshot | null, now: BoardSnapshot): BoardSnapshot {
  if (before === null) return now;
  const pick = <T>(old: T, fresh: T): T => (JSON.stringify(old) === JSON.stringify(fresh) ? old : fresh);
  return {
    ...now,
    tasks: pick(before.tasks, now.tasks),
    tickets: pick(before.tickets, now.tickets),
    ticketsByTask: pick(before.ticketsByTask, now.ticketsByTask),
    links: pick(before.links, now.links),
    taskLinks: pick(before.taskLinks, now.taskLinks),
  };
}
