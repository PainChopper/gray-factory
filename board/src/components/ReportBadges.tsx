import { reportBadgeTone, showsBlockedMark, type BoardTicket, type TaskState } from '../model';
import { useBalloon } from './Balloon';

const BLOCKED_LABEL = 'The report has a BLOCKED section';
const OUT_OF_SCOPE_LABEL = 'The report has an OUT_OF_SCOPE section';
const BUBBLE = 'M3 1.5h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4.5 3.5v-3.5H3a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z';

/** A speech bubble with "!". */
export function BlockedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={BUBBLE} fill="currentColor" />
      <path d="M8 4v3.2" stroke="#14181a" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="8" cy="9.4" r="1.2" fill="#14181a" />
    </svg>
  );
}

/** An outlined speech bubble with an ellipsis. */
function OutOfScopeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={BUBBLE} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <g fill="currentColor">
        <circle cx="5" cy="6.5" r="1.1" />
        <circle cx="8" cy="6.5" r="1.1" />
        <circle cx="11" cy="6.5" r="1.1" />
      </g>
    </svg>
  );
}

/** Marks of the filled report sections. In a closed task `OUT_OF_SCOPE` is grey and `BLOCKED` is not shown. A balloon tells what the section says. */
export function ReportBadges({ ticket, taskState }: { ticket: BoardTicket; taskState: TaskState | undefined }) {
  const balloon = useBalloon();
  // An unknown task state counts as open.
  const knownTaskState = taskState ?? 'IN_PROGRESS';
  const blocked = showsBlockedMark(knownTaskState, ticket);
  if (!blocked && !ticket.hasOutOfScope) return null;
  const outOfScopeClosed = reportBadgeTone(knownTaskState) === 'closed';
  return (
    <span className="rep-badges">
      {blocked && (
        <span className="rep-badge" role="img" aria-label={BLOCKED_LABEL} {...balloon.mark({ kind: 'section', ticketId: ticket.ticketId, section: 'BLOCKED' })}>
          <BlockedIcon />
        </span>
      )}
      {ticket.hasOutOfScope && (
        <span
          className={outOfScopeClosed ? 'rep-badge pale closed' : 'rep-badge pale'}
          role="img"
          aria-label={OUT_OF_SCOPE_LABEL}
          {...balloon.mark({ kind: 'section', ticketId: ticket.ticketId, section: 'OUT_OF_SCOPE' })}
        >
          <OutOfScopeIcon />
        </span>
      )}
    </span>
  );
}
