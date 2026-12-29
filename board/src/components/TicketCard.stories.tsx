import type { Meta, StoryObj } from '@storybook/react-vite';
import { HOUR, NOW, STEP_AGES, ago, ticket, ticketAged } from '../sample';
import { ROLES } from '../model';
import { TicketCard } from './TicketCard';

const meta = {
  title: 'Board/TicketCard',
  component: TicketCard,
  args: { ticket: ticket(), now: NOW, taskState: undefined, onOpen: () => undefined },
  decorators: [
    (Story) => (
      <div style={{ width: 340 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TicketCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgressWithTask: Story = {};

export const NewTicket: Story = {
  args: { ticket: ticket({ ticketId: 'T0064', taskId: 1, role: 'REVIEWER', name: 'readme-check', state: 'NEW', updatedAt: ago(45) }) },
};

export const Forgotten: Story = {
  args: { ticket: ticket({ ticketId: 'T0057', taskId: 1, name: 'agent-id-server', updatedAt: ago(34 * 24 * HOUR + 15 * HOUR) }) },
};

export const WithReportSections: Story = {
  args: { ticket: ticket({ hasBlocked: true, hasOutOfScope: true }) },
};

/** The time in state at different ages, without an age frame; the roles alternate. */
export const EveryAge: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gap: 4 }}>
      {STEP_AGES.map((age, step) => (
        <TicketCard key={step} {...args} ticket={ticketAged('IN_PROGRESS', age, ROLES[step % ROLES.length])} />
      ))}
    </div>
  ),
};
