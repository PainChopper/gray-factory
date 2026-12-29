import type { DocumentTab } from './components/Markdown';
import type { BoardTicket } from './model.ts';

/** What the part of the page address after `#` asks for: `#40`, `#T0242`, `#T0242/ticket` or `#T0242/report`. */
export type BoardAddress =
  | { kind: 'task'; taskId: number }
  /** Without a tab the ticket is shown in the tree of its task, with one its window is opened. */
  | { kind: 'ticket'; ticketId: string; tab: DocumentTab | null };

/** An address found on the board. */
export interface FoundOnBoard {
  /** `null`: the task of the ticket is not on the board. */
  taskId: number | null;
  ticket: { ticketId: string; tab: DocumentTab | null } | null;
}

/** Forgives a small letter and missing zeros; `null` for anything that is not an address of the board. */
export function parseAddress(hash: string): BoardAddress | null {
  const task = /^#(\d{1,9})$/.exec(hash);
  if (task) return { kind: 'task', taskId: Number(task[1]) };
  const ticket = /^#t(\d{1,4})(\/ticket|\/report)?$/i.exec(hash);
  if (!ticket) return null;
  const document = ticket[2]?.toLowerCase();
  let tab: DocumentTab | null = null;
  if (document === '/ticket') tab = 'ticket';
  else if (document === '/report') tab = 'report';
  return { kind: 'ticket', ticketId: `T${ticket[1].padStart(4, '0')}`, tab };
}

/** A `#` with nothing after it: the reader has deleted what the address named. */
export function isBareHash(url: string): boolean {
  return url.endsWith('#');
}

export function taskAddress(taskId: number): string {
  return `#${taskId}`;
}

export function ticketAddress(ticketId: string, tab: DocumentTab | null): string {
  return tab === null ? `#${ticketId}` : `#${ticketId}/${tab}`;
}

/** The address of what is open: the ticket window, or else the ticket a link has named, or else the task. */
export function addressOf(taskId: number | null, pointedId: string | null, inWindow: { ticketId: string; tab: DocumentTab } | null): string {
  if (inWindow) return ticketAddress(inWindow.ticketId, inWindow.tab);
  if (pointedId !== null) return ticketAddress(pointedId, null);
  return taskId === null ? '' : taskAddress(taskId);
}

/** `null` when the board has no such number. */
export function findOnBoard(
  address: BoardAddress,
  tasksById: ReadonlyMap<number, unknown>,
  ticketsByNumber: ReadonlyMap<string, Pick<BoardTicket, 'taskId'>>,
): FoundOnBoard | null {
  if (address.kind === 'task') return tasksById.has(address.taskId) ? { taskId: address.taskId, ticket: null } : null;
  const ticket = ticketsByNumber.get(address.ticketId);
  if (!ticket) return null;
  const { ticketId, tab } = address;
  if (tasksById.has(ticket.taskId)) return { taskId: ticket.taskId, ticket: { ticketId, tab } };
  // No tree to show it in: its window opens instead.
  return { taskId: null, ticket: { ticketId, tab: tab ?? 'ticket' } };
}
