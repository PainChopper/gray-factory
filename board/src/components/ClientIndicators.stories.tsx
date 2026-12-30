import type { Meta, StoryObj } from '@storybook/react-vite';
import { resolveTaskClientActivity } from '../clientActivity';
import type { BoardTask, BoardTicket, TicketDocuments, TicketLink } from '../model';
import { HOUR, NOW, ago, task, ticket } from '../sample';
import { ClientIcon } from './ClientIcon';
import { ClientIndicator } from './ClientIndicator';
import { KanbanCard } from './KanbanCard';
import { RoleBox } from './RoleBox';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';
import { TaskCard } from './TaskCard';
import { StoryTaskDetail } from './StoryTaskDetail';
import { TicketDialog } from './TicketDialog';

const GALLERY_ITEMS = [
  { slug: 'claude-code', label: 'Claude Code', desc: '8-ray terracotta sunburst (#e68867 / #f8b89f)' },
  { slug: 'antigravity', label: 'Antigravity', desc: 'Cornflower delta arch with sphere (#7aa8ff / #bfd6ff)' },
  { slug: 'codex', label: 'Codex', desc: '6-petal platinum node (#dce6f0)' },
  { slug: 'cursor', label: 'Unknown slug (cursor)', desc: 'Dashed terminal >_ fallback (#94a3b8 / #cbd5e1)' },
  { slug: null, label: 'Legacy / imported (null)', desc: 'Renders nothing (0px visual noise)' },
] as const;

const meta = {
  title: 'Board/ClientIndicators',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Gallery of all 4 SVG client icons + null in Quiet Monochrome and Color Accent, across sizes and card surfaces. */
export const IconGallery: Story = {
  render: () => (
    <div style={{ padding: 24, display: 'grid', gap: 20, maxWidth: 1180 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: 12 }}>
        {GALLERY_ITEMS.map((item) => (
          <div
            key={item.label}
            style={{
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: 11,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: '.92em' }}>{item.label}</span>
              <code style={{ fontSize: '.76em', color: item.slug ? 'var(--accent)' : 'var(--muted)' }}>
                {item.slug ?? 'null'}
              </code>
            </div>

            {item.slug ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 10px',
                    background: '#1a2024',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="cli-hit cli-monochrome">
                      <ClientIcon client={item.slug} size={13} />
                    </span>
                    <span className="cli-hit cli-monochrome">
                      <ClientIcon client={item.slug} size={14} />
                    </span>
                    <span className="cli-hit cli-monochrome">
                      <ClientIcon client={item.slug} size={16} />
                    </span>
                    <span className="muted" style={{ fontSize: '.75em' }}>
                      mono
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ClientIcon client={item.slug} size={13} />
                    <ClientIcon client={item.slug} size={14} />
                    <ClientIcon client={item.slug} size={22} />
                    <span className="muted" style={{ fontSize: '.75em' }}>
                      color
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <div className="card" style={{ flex: 1, marginBottom: 0, padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="muted" style={{ fontSize: '.74em' }}>card</span>
                    <ClientIndicator
                      activity={resolveTaskClientActivity(
                        task({ createdByClient: item.slug, createdInSessionId: 'c4a4fd7a0000' }),
                      )}
                      size={14}
                      title={item.label}
                      subtitle={item.slug}
                    />
                  </div>
                  <div className="card" data-st="DONE" style={{ flex: 1, marginBottom: 0, padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="muted" style={{ fontSize: '.74em' }}>DONE</span>
                    <ClientIndicator
                      activity={resolveTaskClientActivity(
                        task({ createdByClient: item.slug, createdInSessionId: 'c4a4fd7a0000' }),
                      )}
                      size={14}
                      title={item.label}
                      subtitle={item.slug}
                    />
                  </div>
                  <div className="card sel" style={{ flex: 1, marginBottom: 0, padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '.74em' }}>sel</span>
                    <ClientIndicator
                      activity={resolveTaskClientActivity(
                        task({ createdByClient: item.slug, createdInSessionId: 'c4a4fd7a0000' }),
                      )}
                      size={14}
                      title={item.label}
                      subtitle={item.slug}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div
                style={{
                  minHeight: 82,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#1a2024',
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  fontSize: '.82em',
                  color: 'var(--muted)',
                  fontStyle: 'italic',
                }}
              >
                0px rendered
              </div>
            )}

            <div className="muted" style={{ fontSize: '.8em' }}>
              {item.desc}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
          padding: '10px 14px',
          background: 'var(--panel)',
          border: '1px solid var(--line)',
          borderRadius: 10,
          fontSize: '.84em',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <b>Clients (14px):</b>
          <ClientIcon client="claude-code" size={14} />
          <ClientIcon client="antigravity" size={14} />
          <ClientIcon client="codex" size={14} />
          <ClientIcon client="cursor" size={14} />
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <b>States:</b>
          {(['NEW', 'IN_PROGRESS', 'IN_REVIEW', 'PAUSED', 'BLOCKED', 'DONE', 'REJECTED', 'CANCELLED'] as const).map((s) => (
            <StateIcon key={s} state={s} size={15} />
          ))}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <b>Roles:</b>
          <RolePlate role="ANALYST" />
          <RolePlate role="CODER" />
          <RolePlate role="TESTER" />
          <RolePlate role="REVIEWER" />
        </span>
      </div>
    </div>
  ),
};

const SAMPLE_TASKS: Array<{ label: string; item: BoardTask; selected?: boolean }> = [
  {
    label: 'Single client (Claude Code)',
    item: task({
      id: 14,
      externalId: 'SEC-41',
      title: 'auth-token-rotation',
      state: 'IN_PROGRESS',
      createdByClient: 'claude-code',
      createdInSessionId: 'c4a4fd7a00112233',
      claimedByClient: 'claude-code',
      claimedInSessionId: 'c4a4fd7a00112233',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: 'c4a4fd7a00112233',
    }),
  },
  {
    label: 'Client handoff (AG -> CC) on selected .card.sel',
    selected: true,
    item: task({
      id: 6,
      externalId: 'GF-6',
      title: 'Ticket creator session tracking',
      state: 'IN_PROGRESS',
      createdByClient: 'antigravity',
      createdInSessionId: 'd597a04600112233',
      claimedByClient: 'claude-code',
      claimedInSessionId: 'c4a4fd7a44556677',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: '488532a18899aabb',
    }),
  },
  {
    label: 'Two sessions of Claude Code (white pip)',
    item: task({
      id: 11,
      externalId: null,
      title: 'board-fullscreen-fix',
      state: 'IN_REVIEW',
      createdByClient: 'claude-code',
      createdInSessionId: '88a1c30f00112233',
      claimedByClient: 'claude-code',
      claimedInSessionId: '88a1c30f00112233',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: '488532a144556677',
    }),
  },
  {
    label: 'DONE with handoff (AG -> CC)',
    item: task({
      id: 8,
      externalId: null,
      title: 'board-task-links-tree',
      state: 'DONE',
      createdByClient: 'antigravity',
      createdInSessionId: '7f3b91a200112233',
      claimedByClient: 'claude-code',
      claimedInSessionId: 'c4a4fd7a44556677',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: 'c4a4fd7a44556677',
    }),
  },
  {
    label: 'Three-way chain (AG -> CC -> Codex)',
    item: task({
      id: 15,
      externalId: null,
      title: 'codex-mcp-adapter',
      state: 'IN_PROGRESS',
      createdByClient: 'antigravity',
      createdInSessionId: '11111111aaaa',
      claimedByClient: 'claude-code',
      claimedInSessionId: '22222222bbbb',
      lastMovedByClient: 'codex',
      lastMovedInSessionId: '33333333cccc',
    }),
  },
  {
    label: 'Unknown future slug (gemini-cli)',
    item: task({
      id: 16,
      externalId: null,
      title: 'gemini-cli-spike',
      state: 'NEW',
      claimedInSessionId: null,
      createdByClient: 'gemini-cli',
      createdInSessionId: '3c90e112abcd',
    }),
  },
  {
    label: 'Legacy task (null clients, claimedInSessionId only)',
    item: task({
      id: 3,
      externalId: null,
      title: 'legacy-queue-cleanup',
      state: 'IN_PROGRESS',
      claimedInSessionId: 'b71e02d94c3a8f10e6d2',
    }),
  },
  {
    label: 'Fully null legacy DONE (0px badge)',
    item: task({
      id: 2,
      externalId: null,
      title: 'import-index-legacy',
      state: 'DONE',
      claimedInSessionId: null,
    }),
  },
];

/** Task cards showing Quiet Monochrome resting state, hover color reveal, pips, .card.sel contrast, DONE, and null. */
export const TaskCards: Story = {
  render: () => (
    <div style={{ padding: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14, maxWidth: 1040 }}>
      {SAMPLE_TASKS.map((entry) => (
        <div key={entry.item.id}>
          <div className="muted" style={{ fontSize: '.78em', marginBottom: 6 }}>
            {entry.label}
          </div>
          <TaskCard
            task={entry.item}
            ticketCount={entry.item.id === 2 ? 68 : 4}
            openTicketCount={entry.item.state === 'DONE' ? 0 : 2}
            blockedCount={0}
            blockers={[]}
            now={NOW}
            selected={entry.selected === true}
            onSelect={() => undefined}
          />
        </div>
      ))}
    </div>
  ),
};

const TREE_TICKETS: BoardTicket[] = [
  ticket({
    ticketId: 'T0098',
    taskId: 6,
    role: 'ANALYST',
    name: 'ticket-creator-session',
    state: 'DONE',
    outcome: 'Approved 0002 + C# hooks',
    createdByClient: 'antigravity',
    createdInSessionId: '7f3b91a200112233',
    lastMovedByClient: 'antigravity',
    lastMovedInSessionId: '7f3b91a200112233',
  }),
  ticket({
    ticketId: 'T0101',
    taskId: 6,
    role: 'CODER',
    name: 'creator-session-impl',
    state: 'DONE',
    outcome: '505 .NET + 29 JS tests pass',
    createdByClient: 'claude-code',
    createdInSessionId: 'c4a4fd7a00112233',
    lastMovedByClient: 'claude-code',
    lastMovedInSessionId: '488532a144556677',
  }),
  ticket({
    ticketId: 'T0104',
    taskId: 6,
    role: 'ANALYST',
    name: 'board-client-indicators',
    state: 'IN_PROGRESS',
    updatedAt: ago(1 * HOUR),
    createdByClient: 'antigravity',
    createdInSessionId: 'd597a04600112233',
    lastMovedByClient: 'claude-code',
    lastMovedInSessionId: '488532a144556677',
  }),
  ticket({
    ticketId: 'T0107',
    taskId: 6,
    role: 'CODER',
    name: 'board-client-badges-ui',
    state: 'NEW',
    updatedAt: ago(15),
    createdByClient: 'codex',
    createdInSessionId: '91e4a02b00112233',
    lastMovedByClient: 'codex',
    lastMovedInSessionId: '91e4a02b00112233',
  }),
  ticket({
    ticketId: 'T0042',
    taskId: 6,
    role: 'TESTER',
    name: 'legacy-imported-step',
    state: 'DONE',
    outcome: 'Imported prior to 0002',
  }),
];

const TREE_LINKS: TicketLink[] = [
  { from: 'T0098', to: 'T0101', strength: 'strong', direction: 'back', sections: ['Scope'], mutual: false },
  { from: 'T0098', to: 'T0104', strength: 'strong', direction: 'back', sections: ['Scope'], mutual: false },
  { from: 'T0101', to: 'T0104', strength: 'strong', direction: 'back', sections: ['Context'], mutual: false },
  { from: 'T0104', to: 'T0107', strength: 'strong', direction: 'back', sections: ['Context'], mutual: false },
];

/** Task header, tree nodes, RoleBox rows, and Kanban cards with client indicators. */
export const TreeAndRoleAndKanban: Story = {
  render: () => (
    <div style={{ padding: 24, display: 'grid', gap: 24, maxWidth: 1200 }}>
      <StoryTaskDetail task={SAMPLE_TASKS[1].item} tickets={TREE_TICKETS} links={TREE_LINKS} now={NOW} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(240px, 1fr)', gap: 16 }}>
        <RoleBox
          role="CODER"
          tickets={[
            TREE_TICKETS[3],
            ticket({
              ticketId: 'T0108',
              taskId: 6,
              role: 'CODER',
              name: 'handoff-role-item',
              state: 'IN_PROGRESS',
              updatedAt: ago(2 * HOUR),
              createdByClient: 'antigravity',
              createdInSessionId: '7f3b91a200112233',
              lastMovedByClient: 'claude-code',
              lastMovedInSessionId: 'c4a4fd7a44556677',
            }),
            ticket({
              ticketId: 'T0041',
              taskId: 3,
              role: 'CODER',
              name: 'legacy-role-item',
              state: 'IN_PROGRESS',
              updatedAt: ago(24 * HOUR),
            }),
          ]}
          now={NOW}
          taskStates={new Map()}
          onOpen={() => undefined}
        />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(160px, 1fr))', gap: 10 }}>
          <KanbanCard ticket={TREE_TICKETS[2]} now={NOW} taskState="IN_PROGRESS" onOpen={() => undefined} />
          <KanbanCard ticket={TREE_TICKETS[1]} now={NOW} taskState="IN_PROGRESS" onOpen={() => undefined} />
          <KanbanCard ticket={TREE_TICKETS[4]} now={NOW} taskState="IN_PROGRESS" onOpen={() => undefined} />
        </div>
      </div>
    </div>
  ),
};

/** TaskDetail header showing the colorful 3-step ClientTrail vs legacy claimedInSessionId fallback. */
export const TaskDetailChain: Story = {
  render: () => (
    <div style={{ padding: 24, display: 'grid', gap: 20 }}>
      <StoryTaskDetail task={SAMPLE_TASKS[4].item} tickets={TREE_TICKETS} links={TREE_LINKS} now={NOW} />
      <StoryTaskDetail task={SAMPLE_TASKS[6].item} tickets={[]} now={NOW} />
    </div>
  ),
};

const DIALOG_TICKET = TREE_TICKETS[2];
const DIALOG_DOCS: TicketDocuments = {
  ticketId: DIALOG_TICKET.ticketId,
  role: DIALOG_TICKET.role,
  name: DIALOG_TICKET.name,
  state: DIALOG_TICKET.state,
  hasTicket: true,
  ticketPath: 'MAIL/ANALYST/IN/T0104_20261215-1756_ANALYST_board-client-indicators.md',
  ticketText: '# `T0104` — Client indicators\n\nClient & session strip appears right below the dialog header.',
  hasReport: false,
  reportPath: null,
  reportText: null,
};

/** TicketDialog header showing the ClientTrail strip right above the relation strip and tabs. */
export const TicketDialogHeader: Story = {
  render: () => (
    <TicketDialog
      ticket={DIALOG_TICKET}
      documents={DIALOG_DOCS}
      error={undefined}
      tab="ticket"
      onTabChange={() => undefined}
      history={[]}
      canGoBack={false}
      onGoBack={() => undefined}
      onSelectHistory={() => undefined}
      onNavigateTicket={() => undefined}
      links={TREE_LINKS}
      ticketsByNumber={new Map(TREE_TICKETS.map((t) => [t.ticketId, t]))}
      onClose={() => undefined}
      ref={null}
    />
  ),
};
