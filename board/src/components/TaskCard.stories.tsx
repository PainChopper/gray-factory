import type { Meta, StoryObj } from '@storybook/react-vite';
import { AGE_STEP_LABELS } from '../age';
import { DAY, HOUR, NOW, STEP_AGES, ago, task, taskAged } from '../sample';
import { TaskCard } from './TaskCard';

const meta = {
  title: 'Board/TaskCard',
  component: TaskCard,
  args: { task: task(), ticketCount: 3, openTicketCount: 2, blockedCount: 0, blockers: [], now: NOW, selected: false, onSelect: () => undefined },
  decorators: [
    (Story) => (
      <div style={{ width: 230 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TaskCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {};

export const Selected: Story = { args: { selected: true } };

/** An open task with tickets whose reports have a `BLOCKED` section. */
export const WithBlockedTickets: Story = { args: { blockedCount: 2 } };

/** An open task that waits for one open task. */
export const WithOneBlocker: Story = { args: { blockers: [23] } };

/** Several open blockers: the first number and how many more. */
export const WithSeveralBlockers: Story = { args: { blockers: [12, 14, 23] } };

/** The lock of a task link together with the yellow `BLOCKED` mark of reports. */
export const WaitingWithBlockedTickets: Story = { args: { blockers: [23], blockedCount: 2 } };

export const WithoutTickets: Story = {
  args: { task: task({ id: 6, externalId: null, title: 'Read tool for the change journal', state: 'NEW', updatedAt: ago(50) }), ticketCount: 0, openTicketCount: 0 },
};

export const Paused: Story = { args: { task: task({ id: 4, externalId: null, title: 'Rule wording experiments', state: 'PAUSED', updatedAt: ago(3 * DAY + 13 * HOUR) }) } };

export const Blocked: Story = {
  args: { task: task({ id: 5, externalId: 'GF-44', title: 'Windows app client support', state: 'BLOCKED', updatedAt: ago(22 * DAY + HOUR) }) },
};

export const InReview: Story = { args: { task: task({ id: 3, externalId: null, title: 'Import of the old ticket index', state: 'IN_REVIEW', updatedAt: ago(28 * HOUR) }) } };

/** Done: emerald-gold flag and lively emerald tone, no age frame. */
export const Done: Story = {
  args: { task: task({ id: 7, externalId: null, title: 'Probe trials in the CLI', state: 'DONE', updatedAt: ago(5 * DAY + 4 * HOUR) }), openTicketCount: 0 },
};

/** Cancelled: pale, the title struck through, no age frame. */
export const Cancelled: Story = {
  args: {
    task: task({ id: 8, externalId: 'GF-12', title: 'Daemon and proxy for the server', state: 'CANCELLED', updatedAt: ago(10 * DAY + 10 * HOUR) }),
    openTicketCount: 0,
  },
};

export const CancelledAndSelected: Story = { args: { ...Cancelled.args, selected: true } };

/** The age frame on a task card, step by step, then a closed task without a frame. */
export const AgeScale: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 230px)', gap: 12 }}>
      {STEP_AGES.map((age, step) => (
        <div key={step}>
          <div className="muted" style={{ marginBottom: 4 }}>
            Step {step}: {AGE_STEP_LABELS[step]}
          </div>
          <TaskCard {...args} task={taskAged('IN_PROGRESS', age)} />
        </div>
      ))}
      <div>
        <div className="muted" style={{ marginBottom: 4 }}>
          Closed: no frame
        </div>
        <TaskCard {...args} task={taskAged('DONE', 5 * DAY)} />
      </div>
    </div>
  ),
};
