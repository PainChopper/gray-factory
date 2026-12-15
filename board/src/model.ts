export const TASK_STATES = ['NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED'] as const;
export const TICKET_STATES = ['NEW', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED'] as const;
export const ALL_STATES = ['NEW', 'IN_PROGRESS', 'IN_REVIEW', 'PAUSED', 'BLOCKED', 'DONE', 'REJECTED', 'CANCELLED'] as const;
export const ROLES = ['ANALYST', 'CODER', 'TESTER', 'REVIEWER'] as const;

export type TaskState = (typeof TASK_STATES)[number];
export type TicketState = (typeof TICKET_STATES)[number];
export type ItemState = (typeof ALL_STATES)[number];
export type Role = (typeof ROLES)[number];
export type LinkStrength = 'strong' | 'weak';
export type LinkDirection = 'back' | 'forward';

/** A directed mention from a referenced ticket (`from`) to the ticket whose statement mentions it (`to`). */
export interface TicketLink {
  from: string;
  to: string;
  strength: LinkStrength;
  direction: LinkDirection;
  sections: string[];
}

/** A task as `/api/board` returns it. */
export interface BoardTask {
  id: number;
  externalId: string | null;
  title: string;
  claimedInSessionId: string | null;
  state: TaskState;
  createdAt: string;
  updatedAt: string;
  createdByClient: string | null;
  createdInSessionId: string | null;
  claimedByClient: string | null;
  lastMovedByClient: string | null;
  lastMovedInSessionId: string | null;
}

/** A ticket as `/api/board` returns it. */
export interface BoardTicket {
  ticketId: string;
  taskId: number | null;
  role: Role;
  name: string;
  state: TicketState;
  outcome: string | null;
  ticketPath: string | null;
  createdAt: string;
  updatedAt: string;
  createdByClient: string | null;
  createdInSessionId: string | null;
  lastMovedByClient: string | null;
  lastMovedInSessionId: string | null;
}

/** The answer of `GET /api/board`. */
export interface BoardSnapshot {
  databasePath: string;
  generatedAt: string;
  tasks: BoardTask[];
  tickets: BoardTicket[];
  ticketsByTask: Record<string, string[]>;
  links: TicketLink[];
}

export function isOpenTicket(ticket: BoardTicket): boolean {
  return ticket.state === 'NEW' || ticket.state === 'IN_PROGRESS';
}

/** Closed lanes show the latest first: newer `updatedAt` on top, and the larger number when the times are equal. Other lanes keep the incoming order. Returns a new array. */
export function orderLaneTasks(state: TaskState, tasks: BoardTask[]): BoardTask[] {
  if (state !== 'DONE' && state !== 'CANCELLED') return tasks.slice();
  return tasks.slice().sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
}

/** The answer of `GET /api/tickets/{ticketId}/documents`: the two files of a ticket; a missing file is `null` text and a false flag. */
export interface TicketDocuments {
  ticketId: string;
  role: Role;
  name: string;
  state: TicketState;
  hasTicket: boolean;
  ticketPath: string | null;
  ticketText: string | null;
  hasReport: boolean;
  reportPath: string | null;
  reportText: string | null;
}
