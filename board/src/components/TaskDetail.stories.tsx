import type { Meta, StoryObj } from '@storybook/react-vite';
import type { TicketLink } from '../model';
import { HOUR, NOW, ago, task, ticket } from '../sample';
import { TaskDetail } from './TaskDetail';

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

const meta = {
  title: 'Board/TaskDetail',
  component: TaskDetail,
  parameters: { layout: 'fullscreen' },
  args: {
    task: task({ id: 10, externalId: 'GF-10', title: 'Full-text search index', state: 'IN_PROGRESS', updatedAt: ago(4 * HOUR) }),
    tickets,
    links,
    now: NOW,
    onOpenTicket: () => undefined,
  },
  decorators: [
    (Story) => (
      <div style={{ padding: 20 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TaskDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The panel in the page, with the new Full screen button next to Tree | Kanban. */
export const Normal: Story = {};

/** The panel over the whole window with the tree fitted whole; Esc or the button returns it. */
export const FullScreenTree: Story = { args: { initialFullScreen: true } };

/** The panel over the whole window with Kanban; the long DONE column scrolls inside itself. */
export const FullScreenKanban: Story = { args: { initialFullScreen: true, initialMode: 'kanban' } };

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
