import type { Meta, StoryObj } from '@storybook/react-vite';
import { DAY, NOW, STEP_AGES, taskAged } from '../sample';
import { AgeLegend } from './AgeLegend';
import { TaskCard } from './TaskCard';

const meta = {
  title: 'Board/AgeFrame',
  component: AgeLegend,
} satisfies Meta<typeof AgeLegend>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The scale: lime for today, one step darker towards red up to a month or more. */
export const Scale: Story = {};

/** The frame of a task card at all six steps of the scale and for a closed task (no frame). */
export const OnTaskCards: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 14, width: 260 }}>
      {[...STEP_AGES, 'closed'].map((age, step) => {
        const closed = age === 'closed';
        const minutes = closed ? 5 * DAY : (age as number);
        return (
          <TaskCard
            key={step}
            task={taskAged(closed ? 'DONE' : 'IN_PROGRESS', minutes)}
            ticketCount={2}
            openTicketCount={closed ? 0 : 1}
            blockedCount={0}
            blockers={[]}
            now={NOW}
            selected={false}
            onSelect={() => undefined}
          />
        );
      })}
    </div>
  ),
};
