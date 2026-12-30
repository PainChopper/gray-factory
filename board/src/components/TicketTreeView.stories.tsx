import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import type { BoardTicket, TicketLink } from '../model';
import { DAY, HOUR, NOW, ago, sampleDocuments, task, ticket } from '../sample';
import { createDocumentMemory } from '../ticketTexts';
import { BalloonProvider } from './Balloon';
import { StoryTaskDetail } from './StoryTaskDetail';

const meta = {
  title: 'Board/TicketTreeView',
  component: StoryTaskDetail,
  parameters: { layout: 'fullscreen' },
  args: {
    task: task({ id: 4, externalId: 'GF-42', title: 'Task dependency tree & viewer links', state: 'IN_PROGRESS', updatedAt: ago(2 * HOUR) }),
    tickets: [],
    links: [],
    now: NOW,
  },
  decorators: [
    // A pointer resting on a line, a chip or a mark brings the balloon.
    (Story, { args }) => (
      <BalloonProvider
        ticketsByNumber={new Map([...args.tickets.map((t) => [t.ticketId, t] as const), ...(args.ticketsByNumber ?? [])])}
        links={args.links ?? []}
        texts={createDocumentMemory((ticketId) => sampleDocuments(ticketId, args.links))}
        onNavigateTicket={() => undefined}
        ticketWindow={null}
      >
        <div style={{ padding: 20, maxWidth: 1260, margin: '0 auto' }}>
          <Story />
        </div>
      </BalloonProvider>
    ),
  ],
} satisfies Meta<typeof StoryTaskDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

const link = (
  from: string,
  to: string,
  strength: 'strong' | 'weak' = 'strong',
  direction: 'back' | 'forward' = 'back',
  sections: string[] = ['RequiredReads'],
  mutual = false,
): TicketLink => ({ from, to, strength, direction, sections, mutual });

/** Pure downward tree with no cycles. */
export const CleanTree: Story = {
  args: {
    task: task({ id: 10, externalId: 'GF-10', title: 'Full-text search index (clean tree)', state: 'IN_PROGRESS', updatedAt: ago(4 * HOUR) }),
    tickets: [
      ticket({ ticketId: 'T0101', taskId: 10, role: 'ANALYST', name: 'search-spec', state: 'DONE', outcome: 'Compared FTS5 tokenizers and ranking weights.' }),
      ticket({ ticketId: 'T0102', taskId: 10, role: 'CODER', name: 'fts-schema', state: 'DONE', outcome: 'Added virtual FTS5 table and triggers.' }),
      ticket({ ticketId: 'T0103', taskId: 10, role: 'ANALYST', name: 'rank-weights', state: 'DONE', outcome: 'Selected BM25 weights for Russian and IDs.' }),
      ticket({ ticketId: 'T0104', taskId: 10, role: 'CODER', name: 'fts-query', state: 'DONE', outcome: 'Implemented search_tickets query handler.' }),
      ticket({ ticketId: 'T0105', taskId: 10, role: 'CODER', name: 'board-search-ui', state: 'IN_PROGRESS', updatedAt: ago(2 * DAY), outcome: null }),
      ticket({ ticketId: 'T0106', taskId: 10, role: 'TESTER', name: 'fts-smoke', state: 'DONE', outcome: 'Verified Cyrillic and Txxxx queries.' }),
      ticket({ ticketId: 'T0107', taskId: 10, role: 'TESTER', name: 'fts-perf', state: 'CANCELLED', outcome: 'Superseded by smoke suite.' }),
      ticket({ ticketId: 'T0108', taskId: 10, role: 'REVIEWER', name: 'fts-review', state: 'DONE', outcome: 'Approved SQL parameterization.' }),
      ticket({ ticketId: 'T0109', taskId: 10, role: 'TESTER', name: 'ui-search-e2e', state: 'NEW', updatedAt: ago(30), outcome: null }),
      ticket({ ticketId: 'T0110', taskId: 10, role: 'CODER', name: 'fts-docs', state: 'DONE', outcome: 'Documented search_tickets usage.' }),
      ticket({ ticketId: 'T0111', taskId: 10, role: 'REVIEWER', name: 'fts-docs-review', state: 'DONE', outcome: 'Approved README examples.' }),
    ],
    links: [
      link('T0101', 'T0102'),
      link('T0101', 'T0103'),
      link('T0102', 'T0104'),
      link('T0102', 'T0105'),
      link('T0103', 'T0110', 'weak'),
      link('T0110', 'T0111', 'strong'),
      link('T0104', 'T0106'),
      link('T0104', 'T0107', 'weak'),
      link('T0104', 'T0108'),
      link('T0105', 'T0109'),
      // Redundant shortcut: only `Show all links` draws it.
      link('T0101', 'T0104', 'weak'),
    ],
  },
};

const treeTickets: BoardTicket[] = [
  ticket({ ticketId: 'T0050', taskId: 4, role: 'ANALYST', name: 'board-links-research', state: 'DONE', outcome: 'Analyzed ticket mentions across projects.', hasOutOfScope: true }),
  ticket({ ticketId: 'T0051', taskId: 4, role: 'ANALYST', name: 'board-layout-algos', state: 'DONE', outcome: 'Recommended zero-dep layered layout + fan wrap.' }),
  ticket({ ticketId: 'T0052', taskId: 4, role: 'CODER', name: 'board-link-index', state: 'DONE', outcome: 'Added TicketLinkIndex and links in GET /api/board.' }),
  ticket({ ticketId: 'T0053', taskId: 4, role: 'CODER', name: 'board-tree-ui', state: 'IN_PROGRESS', updatedAt: ago(6 * HOUR), outcome: null }),
  ticket({ ticketId: 'T0054', taskId: 4, role: 'TESTER', name: 'board-tree-smoke', state: 'REJECTED', outcome: 'Found overlap on cycle label; returned for fix.', hasBlocked: true, hasOutOfScope: true }),
  ticket({ ticketId: 'T0055', taskId: 4, role: 'CODER', name: 'board-tree-fix', state: 'IN_PROGRESS', updatedAt: ago(4 * DAY), outcome: null }),
  ticket({ ticketId: 'T0056', taskId: 4, role: 'REVIEWER', name: 'board-tree-review', state: 'NEW', updatedAt: ago(20), outcome: null, hasBlocked: true, hasOutOfScope: true }),
];

/** T0076 is linked with the tree below; the others only count in the label of its folder. */
const externalTickets: BoardTicket[] = [
  ticket({ ticketId: 'T0075', taskId: 3, role: 'ANALYST', name: 'viewer-research', state: 'DONE', outcome: 'Compared Markdown renderers.' }),
  ticket({ ticketId: 'T0076', taskId: 3, role: 'CODER', name: 'board-ticket-viewer', state: 'DONE', outcome: 'Modal ticket and report viewer.' }),
  ticket({ ticketId: 'T0077', taskId: 3, role: 'TESTER', name: 'viewer-smoke', state: 'DONE', outcome: 'Checked long reports and tables.' }),
  ticket({ ticketId: 'T0078', taskId: 3, role: 'REVIEWER', name: 'viewer-review', state: 'IN_PROGRESS', updatedAt: ago(3 * HOUR), outcome: null }),
];

/** An open task: the folder of its ticket is outlined in grey all the same. */
const externalTask = task({ id: 3, externalId: null, title: 'Ticket and report viewer', state: 'IN_PROGRESS' });
const tasksById = new Map([[externalTask.id, externalTask]]);

const treeLinks = [
  link('T0050', 'T0051'),
  link('T0050', 'T0052'),
  link('T0051', 'T0053'),
  link('T0052', 'T0053'), // 2nd parent
  link('T0053', 'T0054'),
  link('T0054', 'T0055'),
  link('T0055', 'T0054', 'weak', 'forward', ['Inputs']), // mention of a later ticket -> calm forward arc
  link('T0056', 'T0055', 'strong', 'forward', ['RequiredReads'], true), // with the back link: a mutual dependency -> coral arc
  link('T0053', 'T0056'),
  link('T0055', 'T0056', 'strong', 'back', ['RequiredReads'], true), // 2nd parent
  link('T0076', 'T0053', 'weak'), // external task #3 mention -> chip on T0053
  link('T0075', 'T0076'),
  link('T0076', 'T0077'),
  link('T0076', 'T0078'),
];

/** Tree with two-parent tickets, a forward link (calm arc), a mutual dependency (coral arc), report badges, REJECTED ticket, and external task chip: a click on it calls T0076 and its folder, which says "1 of 4 tickets". */
export const LinksAndCycle: Story = {
  args: {
    task: task({ id: 4, externalId: 'GF-44', title: 'Task tree with cycle & cross-task ref', state: 'IN_PROGRESS', updatedAt: ago(6 * HOUR) }),
    tickets: treeTickets,
    ticketsByNumber: new Map<string, BoardTicket>([...treeTickets, ...externalTickets].map((t) => [t.ticketId, t])),
    tasksById,
    links: treeLinks,
  },
};

/** The same tree in a closed task: `OUT_OF_SCOPE` is grey, `BLOCKED` is not shown, also after Fit on the small cards. */
export const ClosedTaskMarks: Story = {
  args: {
    ...LinksAndCycle.args,
    task: task({ id: 4, externalId: 'GF-44', title: 'Closed task with report marks', state: 'DONE', updatedAt: ago(2 * DAY) }),
  },
};

const singleTask = task({ id: 5, title: 'Independent follow-up' });
const emptyTask = task({ id: 6, title: 'Fresh task without tickets', state: 'NEW' });
const singleTicket = ticket({ ticketId: 'T0061', taskId: 5, name: 'follow-up' });

function TaskSwitchingExample(args: ComponentProps<typeof StoryTaskDetail>) {
  const [selection, setSelection] = useState<'forest' | 'single' | 'empty'>('forest');
  const selectedTask = selection === 'forest' ? args.task : selection === 'single' ? singleTask : emptyTask;
  const selectedTickets = selection === 'forest' ? args.tickets : selection === 'single' ? [singleTicket] : [];
  return (
    <>
      <div className="d-tools" style={{ marginBottom: 12 }}>
        <button type="button" className="btn ghost" onClick={() => setSelection('forest')}>Forest task</button>
        <button type="button" className="btn ghost" onClick={() => setSelection('single')}>Single-ticket task</button>
        <button type="button" className="btn ghost" onClick={() => setSelection('empty')}>Empty task</button>
      </div>
      <StoryTaskDetail {...args} task={selectedTask} tickets={selectedTickets} />
    </>
  );
}

/** Three roots, an independent branch, and a task switch that clears graph filters. */
export const ForestAndTaskSwitch: Story = {
  args: {
    task: task({
      id: 4,
      title: 'Board ticket forest with independent branches and cross references',
      externalId: 'GF-44',
      updatedAt: ago(8 * DAY),
      createdByClient: 'claude-code',
      createdInSessionId: 'e9e5feb1924f1601',
      claimedByClient: 'codex',
      lastMovedByClient: 'antigravity',
      lastMovedInSessionId: '13b358a9f3ecd49f',
    }),
    tickets: [
      ...treeTickets,
      ticket({ ticketId: 'T0057', taskId: 4, name: 'docs', state: 'DONE' }),
      ticket({ ticketId: 'T0058', taskId: 4, name: 'review-docs', state: 'DONE' }),
      ticket({ ticketId: 'T0059', taskId: 4, name: 'follow-up', state: 'NEW' }),
    ],
    links: [...treeLinks, link('T0057', 'T0058'), link('T0050', 'T0053', 'weak')],
    ticketsByNumber: new Map(externalTickets.map((t) => [t.ticketId, t])),
    tasksById,
  },
  render: (args) => <TaskSwitchingExample {...args} />,
};

/** Wide fan of 7 single-parent children automatically packed into a 3-column grid with comb edges. */
export const WideFanWrapped: Story = {
  args: {
    task: task({ id: 12, externalId: 'GF-99', title: 'Wide fan (7 children wrapped into 3 columns)', state: 'IN_PROGRESS', updatedAt: ago(1 * DAY) }),
    tickets: [
      ticket({ ticketId: 'T0200', taskId: 12, role: 'ANALYST', name: 'platform-audit', state: 'DONE', outcome: 'Split migration into 7 parallel modules.' }),
      ticket({ ticketId: 'T0201', taskId: 12, role: 'CODER', name: 'mod-auth', state: 'DONE', outcome: 'Migrated auth token middleware.' }),
      ticket({ ticketId: 'T0202', taskId: 12, role: 'CODER', name: 'mod-cache', state: 'DONE', outcome: 'Switched to MemoryCache options.' }),
      ticket({ ticketId: 'T0203', taskId: 12, role: 'CODER', name: 'mod-logging', state: 'DONE', outcome: 'Unified structured log scopes.' }),
      ticket({ ticketId: 'T0204', taskId: 12, role: 'CODER', name: 'mod-metrics', state: 'DONE', outcome: 'Exported request counters.' }),
      ticket({ ticketId: 'T0205', taskId: 12, role: 'CODER', name: 'mod-storage', state: 'DONE', outcome: 'Updated SQLite busy timeout.' }),
      ticket({ ticketId: 'T0206', taskId: 12, role: 'CODER', name: 'mod-hooks', state: 'IN_PROGRESS', updatedAt: ago(3 * HOUR), outcome: null }),
      ticket({ ticketId: 'T0207', taskId: 12, role: 'CODER', name: 'mod-cli', state: 'NEW', updatedAt: ago(15 * DAY), outcome: null }),
      ticket({ ticketId: 'T0208', taskId: 12, role: 'TESTER', name: 'hooks-e2e', state: 'NEW', updatedAt: ago(45), outcome: null }),
      ticket({ ticketId: 'T0209', taskId: 12, role: 'REVIEWER', name: 'cli-review', state: 'NEW', updatedAt: ago(45), outcome: null }),
    ],
    links: [
      link('T0200', 'T0201'),
      link('T0200', 'T0202'),
      link('T0200', 'T0203'),
      link('T0200', 'T0204'),
      link('T0200', 'T0205'),
      link('T0200', 'T0206'),
      link('T0200', 'T0207'),
      link('T0206', 'T0208'),
      link('T0207', 'T0209'),
    ],
  },
};

const longChainTickets: BoardTicket[] = Array.from({ length: 20 }, (_, idx) => {
  const num = 301 + idx;
  const ticketId = `T${String(num).padStart(4, '0')}`;
  const roles = ['ANALYST', 'CODER', 'TESTER', 'REVIEWER'] as const;
  const role = roles[idx % roles.length];
  const state = idx < 18 ? 'DONE' : idx === 18 ? 'IN_PROGRESS' : 'NEW';
  return ticket({
    ticketId,
    taskId: 15,
    role,
    name: `step-${String(idx + 1).padStart(2, '0')}`,
    state,
    updatedAt: state === 'IN_PROGRESS' ? ago(2 * HOUR) : state === 'NEW' ? ago(20) : ago((20 - idx) * HOUR),
    outcome: state === 'DONE' ? `Completed pipeline stage ${idx + 1}.` : null,
  });
});

const longChainLinks: TicketLink[] = Array.from({ length: 19 }, (_, idx) =>
  link(`T${String(301 + idx).padStart(4, '0')}`, `T${String(302 + idx).padStart(4, '0')}`),
);

/** Linear chain of 20 tickets to visually verify Fit scaling below 25% without clipping bottom cards. */
export const LongChain: Story = {
  args: {
    task: task({ id: 15, externalId: 'GF-120', title: 'Long linear chain (20 levels for Fit)', state: 'IN_PROGRESS', updatedAt: ago(2 * HOUR) }),
    tickets: longChainTickets,
    links: longChainLinks,
  },
};

/** Task without tickets yet. */
export const EmptyTask: Story = {
  args: {
    task: task({ id: 20, externalId: null, title: 'Fresh task without tickets', state: 'NEW', updatedAt: ago(15) }),
    tickets: [],
    links: [],
  },
};
