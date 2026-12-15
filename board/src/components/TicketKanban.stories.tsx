import type { Meta, StoryObj } from '@storybook/react-vite';
import { DAY, HOUR, NOW, ago, ticket } from '../sample';
import { TicketKanban } from './TicketKanban';

const meta = {
  title: 'Board/TicketKanban',
  component: TicketKanban,
  args: { now: NOW, tickets: [] },
  decorators: [
    (Story) => (
      <div style={{ width: 1100 }}>
        <Story />
      </div>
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
