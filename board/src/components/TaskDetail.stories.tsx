import type { Meta, StoryObj } from '@storybook/react-vite';
import type { TaskLink, TaskState, TicketLink } from '../model';
import { HOUR, NOW, ago, task, ticket } from '../sample';
import { StoryTaskDetail } from './StoryTaskDetail';

const tickets = [
  ticket({ ticketId: 'T0101', taskId: 10, role: 'ANALYST', name: 'search-spec', state: 'DONE', outcome: 'Compared FTS5 tokenizers and ranking weights.' }),
  ticket({ ticketId: 'T0102', taskId: 10, role: 'CODER', name: 'fts-schema', state: 'DONE', outcome: 'Added virtual FTS5 table and triggers.' }),
  ticket({ ticketId: 'T0103', taskId: 10, role: 'CODER', name: 'fts-query', state: 'DONE', outcome: 'Implemented search_tickets query handler.' }),
  ticket({ ticketId: 'T0104', taskId: 10, role: 'CODER', name: 'board-search-ui', state: 'IN_PROGRESS', updatedAt: ago(2 * HOUR), outcome: null }),
  ticket({ ticketId: 'T0105', taskId: 10, role: 'TESTER', name: 'fts-smoke', state: 'DONE', outcome: 'Verified Cyrillic and Txxxx queries.' }),
  ticket({ ticketId: 'T0106', taskId: 10, role: 'REVIEWER', name: 'fts-review', state: 'DONE', outcome: 'Approved SQL parameterization.' }),
  ticket({ ticketId: 'T0107', taskId: 10, role: 'TESTER', name: 'ui-search-e2e', state: 'NEW', updatedAt: ago(30), outcome: null }),
  // Enough tickets in one state to make a Kanban column scroll inside itself.
  ...Array.from({ length: 14 }, (_, index) =>
    ticket({ ticketId: `T02${String(index).padStart(2, '0')}`, taskId: 10, role: 'CODER', name: `extra-${index + 1}`, state: 'DONE', outcome: 'Finished.' }),
  ),
];

const links: TicketLink[] = [
  ['T0101', 'T0102'],
  ['T0101', 'T0103'],
  ['T0102', 'T0104'],
  ['T0103', 'T0104'],
  ['T0104', 'T0105'],
  ['T0105', 'T0106'],
  ['T0106', 'T0107'],
].map(([from, to]) => ({ from, to, strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false }));

const described = task({
  id: 24,
  externalId: null,
  title: 'Task description and links on the board',
  state: 'NEW',
  description: [
    'Why: the owner sees on the board what the task is for and what it waits for, without opening the chat.',
    'Done when: the description and the links are visible in the open task, a block turns from red to grey with the state of the blocking task, and a link opens that task.',
    'Do not touch: the board stays read only; the links between tickets and their colours do not change.',
    'Added 22.12: no description on the task card.',
    'Added 22.12: an older task leaves no empty space instead of a description.',
  ].join('\n'),
});

const other = (id: number, state: TaskState, title: string) => task({ id, externalId: null, title, state });
const tasksById = new Map(
  [
    described,
    other(17, 'DONE', 'Links between tickets in the tree'),
    other(18, 'CANCELLED', 'A separate service for links'),
    other(19, 'DONE', 'The look of the task card'),
    other(23, 'IN_PROGRESS', 'Descriptions and links in the database'),
    other(25, 'NEW', 'Lead rules for links'),
  ].map((item) => [item.id, item]),
);
const taskLinks: TaskLink[] = [
  { kind: 'BLOCKS', fromTaskId: 23, toTaskId: 24 },
  { kind: 'BLOCKS', fromTaskId: 19, toTaskId: 24 },
  { kind: 'BLOCKS', fromTaskId: 18, toTaskId: 24 },
  { kind: 'BLOCKS', fromTaskId: 24, toTaskId: 25 },
  { kind: 'RELATED', fromTaskId: 17, toTaskId: 24 },
];

const meta = {
  title: 'Board/TaskDetail',
  component: StoryTaskDetail,
  parameters: { layout: 'fullscreen' },
  args: {
    task: task({ id: 10, externalId: 'GF-10', title: 'Full-text search index', state: 'IN_PROGRESS', updatedAt: ago(4 * HOUR) }),
    tickets,
    links,
    now: NOW,
  },
  decorators: [
    (Story) => (
      <div style={{ padding: 20 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StoryTaskDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Presses the button of the panel with this text, as the owner does. */
const press = (canvas: HTMLElement, text: string) => [...canvas.querySelectorAll('button')].find((button) => button.textContent === text)!.click();

/** The panel in the page, with the new Full screen button next to Tree | Kanban. */
export const Normal: Story = {};

/** The panel over the whole window with the tree fitted whole; Esc or the button returns it. */
export const FullScreenTree: Story = { play: ({ canvasElement }) => press(canvasElement, 'Full screen') };

/** The panel over the whole window with Kanban; the long DONE column scrolls inside itself. */
export const FullScreenKanban: Story = {
  play: ({ canvasElement }) => {
    press(canvasElement, 'Kanban');
    press(canvasElement, 'Full screen');
  },
};

/** A description longer than three lines and five links of every look. */
export const DescriptionAndLinks: Story = { args: { task: described, taskLinks, tasksById, backTaskId: 17 } };

/** The owner has returned the task twice: the newest note comes first, then the older one, then the description. */
export const TwoReturns: Story = {
  args: {
    task: {
      ...described,
      state: 'IN_PROGRESS',
      returns: [
        { at: ago(2 * HOUR), note: 'The links are there, but a cancelled blocker still looks like an open one.' },
        { at: ago(26 * HOUR), note: 'The description hides the links in a narrow window. Put the links first.' },
      ],
    },
    tasksById,
  },
};

/** A task with neither a description nor links: the header has no extra block. */
export const NoDescriptionNoLinks: Story = { args: { task: other(12, 'NEW', 'An older task'), tasksById } };

/** The blocker was cancelled: grey, dashed, "cancelled, not done". */
export const CancelledBlocker: Story = {
  args: { task: other(26, 'NEW', 'Links in Storybook'), taskLinks: [{ kind: 'BLOCKS', fromTaskId: 18, toTaskId: 26 }], tasksById },
};

/** The waiting task is closed while its blocker is still open: grey, nothing to wait for. */
export const ClosedWaitingTask: Story = {
  args: { task: other(27, 'DONE', 'Closed before its blocker'), taskLinks: [{ kind: 'BLOCKS', fromTaskId: 23, toTaskId: 27 }], tasksById },
};

/** Full screen keeps one header line: no description, dates or links; they are back after Esc. */
export const FullScreenLongHeader: Story = {
  args: {
    task: { ...described, title: `${described.title}: a title that is too long for one line and ends with an ellipsis` },
    taskLinks,
    tasksById,
    backTaskId: 17,
  },
  play: FullScreenTree.play,
};

/** A page taller than the window with the panel at its end: scroll down, expand and collapse; the page must come back to the same place. */
export const InTallPage: Story = {
  decorators: [
    (Story) => (
      <>
        <div style={{ height: 600 }} />
        <Story />
      </>
    ),
  ],
};
