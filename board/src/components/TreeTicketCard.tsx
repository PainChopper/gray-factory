import { memo, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { formatAge } from '../age';
import { resolveTicketClientActivity } from '../clientActivity';
import type { LayoutPositionedNode } from '../layout/ticketLayout';
import { isLit, type Walk } from '../layout/walk';
import { isOpenTicket, shortTicketNumber, showsBlockedMark, type BoardTicket, type TaskState } from '../model';
import { useBalloon } from './Balloon';
import { ClientIndicator } from './ClientIndicator';
import { ReportBadges } from './ReportBadges';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';

/** A ticket of another task that a card names or is named by. */
export interface ExternalRef {
  ticketId: string;
  direction: 'in' | 'out';
  target?: BoardTicket;
}

// How many cross-task chips a collapsed card shows before the button that shows the rest.
const SHOWN_REFS = 4;

/** Every value and function is to stay the same while nothing of the card changes: `memo` compares them. */
interface TreeTicketCardProps {
  node: LayoutPositionedNode;
  ticket: BoardTicket;
  /** The state of the task of this ticket. */
  taskState: TaskState;
  now: string;
  mini: boolean;
  /** A ticket of another task. */
  foreign: boolean;
  dimmed: boolean;
  inBranch: boolean;
  dragged: boolean;
  /** The address of the page has pointed at the ticket and still names it. */
  pointed: boolean;
  /** The owner has asked for all the chips of the card. */
  expanded: boolean;
  refs: readonly ExternalRef[];
  /** The tickets of the tree, and the called tickets and pressed chips of the walk, for the chips that are lit. */
  treeIds: ReadonlySet<string>;
  called: Walk['tickets'];
  lit: Walk['lit'];
  /** A double click and the keyboard open the ticket. */
  canOpen: boolean;
  clicksRef: RefObject<{ onButton: boolean }>;
  isStrayPress: (event: ReactMouseEvent, button: Element | null) => boolean;
  onEnter: (cardId: string) => void;
  onLeave: (cardId: string) => void;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>, cardId: string) => void;
  onOpen: (ticket: BoardTicket) => void;
  onPressRef: (ref: ExternalRef, cardId: string) => void;
  onToggleExpanded: (cardId: string) => void;
}

export const TreeTicketCard = memo(function TreeTicketCard({
  node,
  ticket,
  taskState,
  now,
  mini,
  foreign,
  dimmed,
  inBranch,
  dragged,
  pointed,
  expanded: asked,
  refs,
  treeIds,
  called,
  lit,
  canOpen,
  clicksRef,
  isStrayPress,
  onEnter,
  onLeave,
  onPointerDown,
  onOpen,
  onPressRef,
  onToggleExpanded,
}: TreeTicketCardProps) {
  const balloon = useBalloon();
  const ticketActivity = resolveTicketClientActivity(ticket);
  const hasBadges = node.hasCycle || refs.length > 0;
  const hasClient = ticketActivity.leadClient !== null;
  const hiddenRefs = Math.max(0, refs.length - SHOWN_REFS);
  const expanded = !mini && hiddenRefs > 0 && asked;
  const moreLabel = expanded ? `Hide ${hiddenRefs} more` : `Show ${hiddenRefs} more`;
  const refChip = (ref: ExternalRef) => {
    const targetTaskLabel = ref.target?.taskId !== null && ref.target?.taskId !== undefined ? `#${ref.target.taskId}: ` : '';
    const arrow = ref.direction === 'out' ? '\u2197' : '\u2199';
    const label = `${arrow} ${targetTaskLabel}${ref.ticketId}`;
    return (
      <button
        key={ref.ticketId}
        type="button"
        className="chip ext-link"
        disabled={!ref.target}
        aria-pressed={isLit({ tickets: called, lit }, treeIds, node.id, ref.ticketId)}
        title={ref.target ? undefined : `External ticket ${ref.ticketId}`}
        aria-label={ref.target && `${label} \u00b7 ${ref.target.role} \u00b7 ${ref.target.name} (${ref.target.state})`}
        {...(ref.target &&
          balloon.mark({
            kind: 'link',
            from: ref.direction === 'in' ? ref.ticketId : node.id,
            to: ref.direction === 'in' ? node.id : ref.ticketId,
            about: ref.ticketId,
          }))}
        onClick={(event) => {
          if (!isStrayPress(event, event.currentTarget)) onPressRef(ref, node.id);
        }}
      >
        {label}
      </button>
    );
  };
  const classNames = ['tree-node', mini ? 'node-mini' : 'node-card'];
  if (foreign) classNames.push('foreign');
  if (node.hasCycle) classNames.push('warn-cycle');
  if (dimmed) classNames.push('dimmed');
  if (inBranch) classNames.push('in-branch');
  if (dragged) classNames.push('dragged');
  if (expanded) classNames.push('expanded');
  if (pointed) classNames.push('pointed');

  return (
    <div
      className={classNames.join(' ')}
      data-role={ticket.role}
      data-st={ticket.state}
      title={mini ? `${ticket.ticketId} \u00b7 ${ticket.state} \u00b7 ${ticket.role} \u00b7 ${ticket.name}` : undefined}
      role={canOpen ? 'button' : undefined}
      tabIndex={canOpen ? 0 : undefined}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        // An expanded card grows down over its neighbours, never below its own size.
        ...(expanded ? { minHeight: node.height } : { height: node.height }),
      }}
      onMouseEnter={() => onEnter(node.id)}
      onMouseLeave={() => onLeave(node.id)}
      onPointerDown={(event) => onPointerDown(event, node.id)}
      onDoubleClick={(event) => {
        if (!event.shiftKey && !clicksRef.current.onButton) onOpen(ticket);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (canOpen && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onOpen(ticket);
        }
      }}
    >
      {mini ? (
        <>
          <span className="mini-num">{shortTicketNumber(ticket.ticketId)}</span>
          {showsBlockedMark(taskState, ticket) && (
            // The empty title keeps the tooltip of the card from coming up over the balloon.
            <span className="mini-blocked" title="" {...balloon.mark({ kind: 'section', ticketId: ticket.ticketId, section: 'BLOCKED' })}>
              <svg viewBox="0 0 60 60" aria-hidden="true">
                <path d="M0 0H41a19 19 0 0 1 19 19V60Z" />
              </svg>
            </span>
          )}
        </>
      ) : (
        <>
          <div className="n-top">
            <StateIcon state={ticket.state} size={15} title={ticket.state} />
            <span className="n-id">{ticket.ticketId}</span>
            <ReportBadges ticket={ticket} taskState={taskState} />
            <span className="card-role">
              <RolePlate role={ticket.role} />
            </span>
          </div>
          <div className="n-title" title={ticket.name}>
            {ticket.name}
          </div>
          <div className="n-out-box">
            {ticket.outcome ? (
              <div className="n-out" title={ticket.outcome}>
                {ticket.outcome}
              </div>
            ) : (
              isOpenTicket(ticket) && <div className="n-out">in state {formatAge(ticket.updatedAt, now)}</div>
            )}
          </div>
          {(hasBadges || hasClient) && (
            <div className="n-foot">
              {hasBadges ? (
                <div className="n-badges">
                  {node.hasCycle && (
                    <span className="chip cyc" title="Mutual dependency: the tickets name each other in RequiredReads">
                      &#x21BB; cycle
                    </span>
                  )}
                  {(expanded ? refs : refs.slice(0, SHOWN_REFS)).map(refChip)}
                  {hiddenRefs > 0 && (
                    <button
                      type="button"
                      className="chip more"
                      aria-expanded={expanded}
                      aria-label={moreLabel}
                      title={moreLabel}
                      onClick={(event) => {
                        if (!isStrayPress(event, event.currentTarget)) onToggleExpanded(node.id);
                      }}
                    >
                      <span>{expanded ? '\u2212' : '+'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <span />
              )}
              <ClientIndicator activity={ticketActivity} size={13} title={`Ticket ${ticket.ticketId}`} subtitle={ticket.role} className="n-cli" />
            </div>
          )}
        </>
      )}
    </div>
  );
});
