import type { Meta, StoryObj } from '@storybook/react-vite';
import { NOW, ago, task } from '../sample';
import { TaskLane } from './TaskLane';

const meta = {
  title: 'Board/TaskLane',
  component: TaskLane,
  args: {
    state: 'DONE',
    tasks: [],
    ticketsOf: () => [],
    blockersOf: () => [],
    now: NOW,
    selectedTaskId: null,
    onSelect: () => {},
    expandMode: null,
    compressed: false,
    onToggleExpand: () => {},
    onRestoreWidth: () => {},
  },
  decorators: [
    (Story) => (
      <div style={{ width: 230 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TaskLane>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 188 closed tasks: the column keeps its height and scrolls inside, the latest closed task is on top. */
export const LongDone: Story = {
  args: {
    tasks: Array.from({ length: 188 }, (_, index) =>
      task({ id: index + 1, externalId: null, title: `Closed task ${index + 1}`, state: 'DONE', updatedAt: ago(index < 100 ? 3 * 24 * 60 : (188 - index) * 60) }),
    ),
  },
};

export const ShortInProgress: Story = {
  args: { state: 'IN_PROGRESS', tasks: [task({ id: 1 }), task({ id: 2, title: 'Second task' })] },
};
