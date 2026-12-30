import type { Meta, StoryObj } from '@storybook/react-vite';
import { DAY, HOUR, NOW, ago, sampleDocuments, ticket } from '../sample';
import { createDocumentMemory } from '../ticketTexts';
import { BalloonProvider } from './Balloon';
import { KanbanCard } from './KanbanCard';
import { TicketKanban } from './TicketKanban';

const meta = {
  title: 'Board/TicketKanban',
  component: TicketKanban,
  args: { now: NOW, tickets: [], taskState: 'IN_PROGRESS', onOpen: () => undefined },
  decorators: [
    (Story, { args }) => (
      <BalloonProvider ticketsByNumber={new Map(args.tickets.map((t) => [t.ticketId, t]))} links={[]} texts={createDocumentMemory(sampleDocuments)} onNavigateTicket={() => undefined} ticketWindow={null}>
        <div style={{ width: 1100 }}>
          <Story />
        </div>
      </BalloonProvider>
    ),
  ],
} satisfies Meta<typeof TicketKanban>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tickets in all five states, open ones framed by age. */
export const AllStates: Story = {
  args: {
    tickets: [
      ticket({ ticketId: 'T0066', role: 'REVIEWER', name: 'board-review', state: 'NEW', updatedAt: ago(HOUR) }),
      ticket({ ticketId: 'T0065', role: 'TESTER', name: 'board-check', state: 'NEW', updatedAt: ago(3 * DAY) }),
      ticket({ ticketId: 'T0064', role: 'CODER', name: 'board-skeleton', state: 'IN_PROGRESS', updatedAt: ago(10 * DAY) }),
      ticket({ ticketId: 'T0063', role: 'ANALYST', name: 'board-wishes', state: 'DONE' }),
      ticket({ ticketId: 'T0062', role: 'CODER', name: 'board-host', state: 'DONE' }),
      ticket({ ticketId: 'T0061', role: 'TESTER', name: 'hook-run', state: 'REJECTED' }),
      ticket({ ticketId: 'T0060', role: 'CODER', name: 'hook-fix-3', state: 'CANCELLED' }),
    ],
  },
};

/** Report badges beside a long role name in a narrow column; a pointer resting on one shows its section of the report. */
export const ReportBadgesInNarrowColumns: Story = {
  args: {
    tickets: [
      ticket({ ticketId: 'T0068', role: 'REVIEWER', name: 'blocked-and-out-of-scope', state: 'IN_PROGRESS', hasBlocked: true, hasOutOfScope: true }),
      ticket({ ticketId: 'T0067', role: 'ANALYST', name: 'out-of-scope-only', state: 'DONE', hasOutOfScope: true }),
    ],
  },
  decorators: [(Story) => <div style={{ width: 900 }}><Story /></div>],
};

/** The same tickets in a closed task: `OUT_OF_SCOPE` is grey, `BLOCKED` is not shown. */
export const ReportBadgesInClosedTask: Story = {
  args: { ...ReportBadgesInNarrowColumns.args, taskState: 'DONE' },
};

/** The longest role name and both marks on a card 130 pixels wide. */
export const ReviewerCardAt130: Story = {
  render: () => (
    <div style={{ width: 130 }}>
      <KanbanCard ticket={ticket({ ticketId: 'T0068', role: 'REVIEWER', name: 'blocked-and-out-of-scope', hasBlocked: true, hasOutOfScope: true })} now={NOW} taskState="IN_PROGRESS" onOpen={() => undefined} />
    </div>
  ),
};

/** A task with only open tickets: the closed columns stay empty. */
export const WithEmptyColumns: Story = {
  args: { tickets: [ticket({ ticketId: 'T0070', name: 'board-task-kanban', state: 'IN_PROGRESS', updatedAt: ago(20) })] },
};

/** A task without tickets: five empty columns. */
export const NoTickets: Story = {};

/** A column with many cards scrolls inside. */
export const LongColumn: Story = {
  args: {
    tickets: Array.from({ length: 14 }, (_, index) =>
      ticket({ ticketId: `T${String(100 + index).padStart(4, '0')}`, name: `step-${index + 1}`, state: 'DONE' }),
    ),
  },
};
