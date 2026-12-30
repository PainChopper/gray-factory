import type { BoardTask, BoardTicket, Role, TaskState, TicketDocuments, TicketLink, TicketState } from './model';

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
    returns: [],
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

/** The texts of a ticket that names what it is linked with; they come after a moment, as from the host. */
export async function sampleDocuments(ticketId: string, links: readonly TicketLink[] = []): Promise<TicketDocuments> {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const named = links.filter((link) => link.to === ticketId);
  // A weak link is only a number in a list of folders.
  const reads = named.filter((link) => link.strength === 'strong').map((link) => `- \`MAIL/CODER/OUT/${link.from}_20261214-0100_CODER_sample_report.md\` \u2014 the measured numbers and the limits this ticket starts from.`);
  const folders = named.filter((link) => link.strength === 'weak').map((link) => `- \`BUILD/${link.from}/\``);
  return {
    ticketId,
    role: 'CODER',
    name: 'sample',
    state: 'DONE',
    hasTicket: true,
    ticketPath: null,
    ticketText: ['# Sample', '## RequiredReads', ...reads, '## ReadAllowlist', ...folders].join('\n'),
    hasReport: true,
    reportPath: null,
    reportText: [
      '## BLOCKED',
      '- The host does not answer on port `5180`: the last check waits for a restart.',
      '## OUT_OF_SCOPE',
      ...Array.from({ length: 14 }, (_, i) => `${i + 1}. **Finding ${i + 1}.** The label of \`Reset Layout\` is cut in a narrow window.`),
    ].join('\n'),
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
