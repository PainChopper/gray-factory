import type { Meta, StoryObj } from '@storybook/react-vite';
import type { TicketDocuments } from '../model';
import { ticket } from '../sample';
import { TicketDialog } from './TicketDialog';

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

const meta = {
  title: 'Board/TicketDialog',
  component: TicketDialog,
  parameters: { layout: 'fullscreen' },
  args: { ticket: ticket({ state: 'DONE' }), documents: withReport, onClose: () => undefined },
} satisfies Meta<typeof TicketDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The ticket tab, with a table and a code block. */
export const TicketTab: Story = {};

/** The report tab with a table. */
export const ReportTab: Story = { args: { initialTab: 'report' } };

/** The same window filling the screen; the button in the header goes back. */
export const FullScreen: Story = { args: { initialTab: 'report', initialFullScreen: true } };

/** A ticket in work has no report yet. */
export const WithoutReport: Story = {
  args: {
    ticket: ticket({ state: 'IN_PROGRESS' }),
    documents: { ...withReport, state: 'IN_PROGRESS', hasReport: false, reportPath: null, reportText: null },
    initialTab: 'report',
  },
};

/** The ticket file is gone. */
export const WithoutTicketFile: Story = {
  args: { documents: { ...withReport, hasTicket: false, ticketPath: null, ticketText: null } },
};

export const Loading: Story = { args: { documents: null, loading: true } };

export const Failed: Story = { args: { documents: null, error: 'The host answered 500 Internal Server Error' } };
