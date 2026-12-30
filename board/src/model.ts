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
  /** Each of the two tickets names the other in `RequiredReads`: a real dependency cycle. */
  mutual: boolean;
}

/** One return of a task by the owner: the moment in UTC, the remark and below it the paths of the attached files, one per line. */
export interface TaskReturn {
  at: string;
  note: string;
}

/** A task as `/api/board` returns it. */
export interface BoardTask {
  id: number;
  externalId: string | null;
  title: string;
  /** Plain text with line breaks. */
  description: string | null;
  claimedInSessionId: string | null;
  state: TaskState;
  createdAt: string;
  updatedAt: string;
  createdByClient: string | null;
  createdInSessionId: string | null;
  claimedByClient: string | null;
  lastMovedByClient: string | null;
  lastMovedInSessionId: string | null;
  /** The newest first; empty also when the host is older than the returns. */
  returns: TaskReturn[];
}

/** A link between two tasks, not to be mixed with the links between tickets. For `BLOCKS`, `fromTaskId` blocks `toTaskId`. */
export interface TaskLink {
  kind: 'BLOCKS' | 'RELATED';
  fromTaskId: number;
  toTaskId: number;
}

/** A ticket as `/api/board` returns it. */
export interface BoardTicket {
  ticketId: string;
  taskId: number;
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
  /** The `BLOCKED` section of the report is filled. */
  hasBlocked: boolean;
  /** The `OUT_OF_SCOPE` section of the report is filled. */
  hasOutOfScope: boolean;
}

/** The answer of `GET /api/board`. */
export interface BoardSnapshot {
  databasePath: string;
  generatedAt: string;
  tasks: BoardTask[];
  tickets: BoardTicket[];
  ticketsByTask: Record<string, string[]>;
  links: TicketLink[];
  taskLinks: TaskLink[];
}

export function isOpenTicket(ticket: Pick<BoardTicket, 'state'>): boolean {
  return ticket.state === 'NEW' || ticket.state === 'IN_PROGRESS';
}

export type ReportBadgeTone = 'open' | 'closed';

/** A task's say in the report marks: `closed` in a `DONE` or `CANCELLED` task, where `OUT_OF_SCOPE` is grey and `BLOCKED` is not shown. */
export function reportBadgeTone(taskState: TaskState): ReportBadgeTone {
  return taskState === 'DONE' || taskState === 'CANCELLED' ? 'closed' : 'open';
}

/** The `BLOCKED` mark is shown only while both the task and the ticket itself are open. */
export function showsBlockedMark(taskState: TaskState, ticket: Pick<BoardTicket, 'state' | 'hasBlocked'>): boolean {
  return ticket.hasBlocked && isOpenTicket(ticket) && reportBadgeTone(taskState) === 'open';
}

/** The number on the task card: its tickets that show the `BLOCKED` mark. */
export function taskBlockedCount(taskState: TaskState, tickets: ReadonlyArray<Pick<BoardTicket, 'state' | 'hasBlocked'>>): number {
  return tickets.filter((ticket) => showsBlockedMark(taskState, ticket)).length;
}

/** `T0321` as `321`, for the small cards of the tree. */
export function shortTicketNumber(ticketId: string): string {
  return ticketId.replace(/^T0?/, '');
}

/** Every lane shows tasks by number, the larger on top. Returns a new array. */
export function orderLaneTasks(tasks: BoardTask[]): BoardTask[] {
  return tasks.slice().sort((a, b) => b.id - a.id);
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
