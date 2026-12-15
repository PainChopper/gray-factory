import type { Meta, StoryObj } from '@storybook/react-vite';
import { DAY, NOW, STEP_AGES, taskAged, ticketAged } from '../sample';
import { AgeLegend } from './AgeLegend';
import { TaskCard } from './TaskCard';
import { TicketCard } from './TicketCard';
import { TicketRow } from './TicketRow';

const meta = {
  title: 'Board/AgeFrame',
  component: AgeLegend,
} satisfies Meta<typeof AgeLegend>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The scale: lime for today, one step darker towards red up to a month or more. */
export const Scale: Story = {};

/** The one frame on every element that has it, at all six steps of the scale and for a closed item (no frame). */
export const OnEveryElement: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 14, width: 700 }}>
      {[...STEP_AGES, 'closed'].map((age, step) => {
        const closed = age === 'closed';
        const minutes = closed ? 5 * DAY : (age as number);
        return (
          <div key={step} style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12, alignItems: 'center' }}>
            <TaskCard
              task={taskAged(closed ? 'DONE' : 'IN_PROGRESS', minutes)}
              ticketCount={2}
              openTicketCount={closed ? 0 : 1}
              now={NOW}
            />
            <div>
              <TicketCard ticket={ticketAged(closed ? 'DONE' : 'IN_PROGRESS', minutes)} now={NOW} />
              <table className="tt">
                <tbody>
                  <TicketRow ticket={ticketAged(closed ? 'DONE' : 'IN_PROGRESS', minutes)} now={NOW} />
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  ),
};
