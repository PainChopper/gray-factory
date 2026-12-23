import type { BoardTask, BoardTicket, Role, TaskState, TicketState } from './model';

/** Sample data for the stories only; the page itself shows the data of the host. */
export const NOW = '2026-12-14T21:30:00Z';

/** The moment `minutes` before `NOW`. */
export function ago(minutes: number): string {
  return new Date(Date.parse(NOW) - minutes * 60_000).toISOString();
}

export const HOUR = 60;
export const DAY = 24 * 60;

export function task(overrides: Partial<BoardTask> = {}): BoardTask {
  return {
    id: 2,
    externalId: 'GF-40',
    title: 'Task and ticket board',
    description: null,
    claimedInSessionId: 'b71e02d94c3a8f10e6d2',
    state: 'IN_PROGRESS',
    createdAt: ago(3 * HOUR),
    updatedAt: ago(3 * HOUR),
    createdByClient: null,
    createdInSessionId: null,
    claimedByClient: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
    ...overrides,
  };
}

export function ticket(overrides: Partial<BoardTicket> = {}): BoardTicket {
  return {
    ticketId: 'T0060',
    taskId: 2,
    role: 'CODER',
    name: 'board-skeleton',
    state: 'IN_PROGRESS',
    outcome: null,
    ticketPath: 'MAIL/CODER/IN/T0060_20261214-2000_CODER_board-skeleton.md',
    createdAt: ago(HOUR),
    updatedAt: ago(HOUR),
    createdByClient: null,
    createdInSessionId: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
    hasBlocked: false,
    hasOutOfScope: false,
    ...overrides,
  };
}

/** A task last updated `ageMinutes` ago, in `state`. */
export function taskAged(state: TaskState, ageMinutes: number): BoardTask {
  return task({ state, updatedAt: ago(ageMinutes) });
}

/** A ticket last updated `ageMinutes` ago, in `state`. */
export function ticketAged(state: TicketState, ageMinutes: number, role: Role = 'CODER'): BoardTicket {
  return ticket({ state, role, updatedAt: ago(ageMinutes) });
}

/** One age for every step of the scale, in minutes: today, 1-3, 3-7, 7-14, 14-30 and 30 or more days. */
export const STEP_AGES: readonly number[] = [10, 2 * DAY, 5 * DAY, 10 * DAY, 20 * DAY, 35 * DAY];
