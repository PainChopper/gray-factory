import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { BoardTicket, TicketDocuments, TicketLink } from '../model';
import { ticket } from '../sample';
import type { DocumentTab } from './Markdown';
import { TicketDialog, type TicketHistoryEntry } from './TicketDialog';

const TICKET_TEXT = `# \`T0060\` — Board skeleton

Role: \`CODER\`

## Steps

- Read the **requirements**.
- Build the host and the page.

## Checks

| Check | Expected |
|---|---|
| \`dotnet build\` | 0 errors, 0 warnings |
| \`npm run build\` | no errors |

\`\`\`
dotnet test GrayFactory.Mcp.slnx -c Release
\`\`\`

<script>alert('raw HTML is not run')</script>
`;

const REPORT_TEXT = `# \`T0060\` — report

## Summary

The host and the page are done.

| Suite | Tests |
|---|---|
| hook | 21 |
| server | 80 |
| core | 158 |
| host | 34 |

> All pass.
`;

const withReport: TicketDocuments = {
  ticketId: 'T0060',
  role: 'CODER',
  name: 'board-skeleton',
  state: 'DONE',
  hasTicket: true,
  ticketPath: 'MAIL/CODER/IN/T0060_20261214-2000_CODER_board-skeleton.md',
  ticketText: TICKET_TEXT,
  hasReport: true,
  reportPath: 'MAIL/CODER/OUT/T0060_20261214-2100_CODER_board-skeleton_report.md',
  reportText: REPORT_TEXT,
};

/** The window with the tab held as the page holds it; the story names the tab it opens at. */
function TabbedDialog(props: ComponentProps<typeof TicketDialog>) {
  const [tab, setTab] = useState(props.tab);
  return <TicketDialog {...props} tab={tab} onTabChange={setTab} />;
}

const meta = {
  title: 'Board/TicketDialog',
  component: TicketDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    ticket: ticket({ state: 'DONE' }),
    documents: withReport,
    error: undefined,
    onClose: () => undefined,
    tab: 'ticket',
    onTabChange: () => undefined,
    history: [],
    canGoBack: false,
    onGoBack: () => undefined,
    onSelectHistory: () => undefined,
    onNavigateTicket: () => undefined,
    ticketsByNumber: new Map(),
    links: [],
  },
  render: (args) => <TabbedDialog key={args.tab} {...args} />,
} satisfies Meta<typeof TicketDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The ticket tab, with a table and a code block. */
export const TicketTab: Story = {};

/** The report tab with a table. */
export const ReportTab: Story = { args: { tab: 'report' } };

/** The same window filling the screen; the button in the header goes back. */
export const FullScreen: Story = {
  args: { tab: 'report' },
  play: ({ canvasElement }) => canvasElement.querySelector<HTMLButtonElement>('button[title="Full screen"]')!.click(),
};

/** A ticket in work has no report yet. */
export const WithoutReport: Story = {
  args: {
    ticket: ticket({ state: 'IN_PROGRESS' }),
    documents: { ...withReport, state: 'IN_PROGRESS', hasReport: false, reportPath: null, reportText: null },
    tab: 'report',
  },
};

/** The ticket file is gone. */
export const WithoutTicketFile: Story = {
  args: { documents: { ...withReport, hasTicket: false, ticketPath: null, ticketText: null } },
};

export const Loading: Story = { args: { documents: null } };

export const Failed: Story = { args: { documents: null, error: 'The host answered 500 Internal Server Error' } };

const LINKED_TICKETS: BoardTicket[] = [
  ticket({ ticketId: 'T0082', taskId: 4, role: 'ANALYST', name: 'board-task-links', state: 'DONE', outcome: 'Designed TicketLinkIndex and 8 icons.' }),
  ticket({ ticketId: 'T0084', taskId: 4, role: 'CODER', name: 'board-link-index', state: 'DONE', outcome: 'Added links to GET /api/board.' }),
  ticket({ ticketId: 'T0085', taskId: 4, role: 'CODER', name: 'board-task-tree-ui', state: 'IN_PROGRESS', outcome: null }),
];

const LINKED_DOCS: Record<string, TicketDocuments> = {
  T0085: {
    ticketId: 'T0085',
    role: 'CODER',
    name: 'board-task-tree-ui',
    state: 'IN_PROGRESS',
    hasTicket: true,
    ticketPath: 'MAIL/CODER/IN/T0085_20261215-0128_CODER_board-task-tree-ui.md',
    ticketText: `# \`T0085\` — Task tree UI and clickable links

## RequiredReads

- Research: \`MAIL/ANALYST/OUT/T0082_20261215-0034_ANALYST_board-task-links_report.md\` (clicking opens **Report** tab)
- Backend contract: \`MAIL/CODER/OUT/T0084_20261215-0117_CODER_board-link-index_report.md\`
- Direct ticket mention in text: T0082 and \`T0084\`.

## Edge cases that stay plain text

- Self-reference \`T0085\` is not turned into a link.
- Unknown ticket \`T9999\` is not turned into a dead link.
- Regular markdown link stays intact: [GFM Spec](https://github.github.com/gfm/).

\`\`\`
# Fenced code blocks are never linkified:
git log --grep="T0082" --grep="T0084"
\`\`\`
`,
    hasReport: false,
    reportPath: null,
    reportText: null,
  },
  T0084: {
    ticketId: 'T0084',
    role: 'CODER',
    name: 'board-link-index',
    state: 'DONE',
    hasTicket: true,
    ticketPath: 'MAIL/CODER/IN/T0084_20261215-0117_CODER_board-link-index.md',
    ticketText: `# \`T0084\` — TicketLinkIndex in GrayFactory.Board\n\nFollows the rules analyzed in T0082.`,
    hasReport: true,
    reportPath: 'MAIL/CODER/OUT/T0084_20261215-0117_CODER_board-link-index_report.md',
    reportText: `# \`T0084\` — Report\n\nImplemented \`TicketLinkIndex\` based on T0082. Next UI step: \`T0085\`.`,
  },
  T0082: {
    ticketId: 'T0082',
    role: 'ANALYST',
    name: 'board-task-links',
    state: 'DONE',
    hasTicket: true,
    ticketPath: 'MAIL/ANALYST/IN/T0082_20261215-0034_ANALYST_board-task-links.md',
    ticketText: `# \`T0082\` — Task links analysis\n\nRoot analysis ticket with no earlier dependencies.`,
    hasReport: true,
    reportPath: 'MAIL/ANALYST/OUT/T0082_20261215-0034_ANALYST_board-task-links_report.md',
    reportText: `# \`T0082\` — Report\n\nRecommended downward tree + 8 canonical state icons. Implemented in T0084 and T0085.`,
  },
};

const LINKED_EDGES: TicketLink[] = [
  { from: 'T0082', to: 'T0084', strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false },
  { from: 'T0082', to: 'T0085', strength: 'strong', direction: 'back', sections: ['RequiredReads'], mutual: false },
  { from: 'T0084', to: 'T0085', strength: 'strong', direction: 'back', sections: ['RequiredReads', 'Inputs'], mutual: false },
];

/** Interactive clickable `Txxxx` links (with report-path detection), relation strip, breadcrumbs, Back / Alt+←, and preserved Full screen. */
export const InteractiveLinksAndHistory: Story = {
  render: () => {
    const ticketsMap = new Map<string, BoardTicket>(LINKED_TICKETS.map((t) => [t.ticketId, t]));
    const [nav, setNav] = useState<{ stack: TicketHistoryEntry[]; index: number }>({
      stack: [{ ticketId: 'T0085', tab: 'ticket' }],
      index: 0,
    });
    const current = nav.stack[nav.index];
    const currentTicket = ticketsMap.get(current.ticketId)!;

    return (
      <TicketDialog
        ticket={currentTicket}
        documents={LINKED_DOCS[current.ticketId]}
        error={undefined}
        tab={current.tab}
        onTabChange={(nextTab: DocumentTab) =>
          setNav((prev) => ({
            ...prev,
            stack: prev.stack.map((e, i) => (i === prev.index ? { ...e, tab: nextTab } : e)),
          }))
        }
        history={nav.stack.slice(0, nav.index + 1)}
        canGoBack={nav.index > 0}
        onGoBack={() => setNav((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev))}
        onSelectHistory={(idx) => setNav((prev) => ({ ...prev, index: idx }))}
        onNavigateTicket={(ticketId, tab) =>
          setNav((prev) => {
            const base = prev.stack.slice(0, prev.index + 1);
            return { stack: [...base, { ticketId, tab }], index: base.length };
          })
        }
        ticketsByNumber={ticketsMap}
        links={LINKED_EDGES}
        onClose={() => undefined}
      />
    );
  },
};
