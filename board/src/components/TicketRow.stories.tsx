import type { Meta, StoryObj } from '@storybook/react-vite';
import { AGE_STEP_LABELS } from '../age';
import { HOUR, NOW, STEP_AGES, ago, ticket, ticketAged } from '../sample';
import { TicketRow } from './TicketRow';

const meta = {
  title: 'Board/TicketRow',
  component: TicketRow,
  args: { ticket: ticket(), now: NOW },
  decorators: [
    (Story) => (
      <table className="tt" style={{ width: 620 }}>
        <tbody>
          <Story />
        </tbody>
      </table>
    ),
  ],
} satisfies Meta<typeof TicketRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {};

export const New: Story = { args: { ticket: ticket({ ticketId: 'T0061', role: 'REVIEWER', name: 'board-review', state: 'NEW', updatedAt: ago(HOUR) }) } };

/** Done: a chequered flag next to the number, no frame. */
export const Done: Story = { args: { ticket: ticket({ ticketId: 'T0059', role: 'ANALYST', name: 'board-wishes', state: 'DONE' }) } };

/** Rejected: pale, the name struck through, no frame. */
export const Rejected: Story = { args: { ticket: ticket({ ticketId: 'T0042', role: 'TESTER', name: 'hook-run', state: 'REJECTED' }) } };

/** Cancelled: pale, the name struck through, no frame. */
export const Cancelled: Story = { args: { ticket: ticket({ ticketId: 'T0048', name: 'hook-fix-3', state: 'CANCELLED' }) } };

export const EveryAgeStep: Story = {
  render: (args) => (
    <>
      {STEP_AGES.map((age, step) => (
        <TicketRow key={step} {...args} ticket={ticket({ ...ticketAged('IN_PROGRESS', age), ticketId: `T00${60 + step}`, name: AGE_STEP_LABELS[step].replaceAll(' ', '-') })} />
      ))}
    </>
  ),
};
