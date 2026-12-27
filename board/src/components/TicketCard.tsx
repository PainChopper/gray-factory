import { ageStep, formatAge } from '../age';
import { resolveTicketClientActivity } from '../clientActivity';
import type { BoardTicket, TaskState } from '../model';
import { ClientIndicator } from './ClientIndicator';
import { ReportBadges } from './ReportBadges';
import { StatePill } from './StatePill';

interface TicketCardProps {
  ticket: BoardTicket;
  now: string;
  /** The state of the ticket's task: in a closed one `OUT_OF_SCOPE` is grey and `BLOCKED` is not shown. */
  taskState?: TaskState;
  /** Called when the ticket is clicked or opened from the keyboard. */
  onOpen?: (ticket: BoardTicket) => void;
}

/** An open ticket in its role's box: number, name, state, the task and the time in state. */
export function TicketCard({ ticket, now, taskState, onOpen }: TicketCardProps) {
  const open = () => onOpen?.(ticket);
  const clientActivity = resolveTicketClientActivity(ticket);
  return (
    <div
      className={onOpen ? 'role-item row-click' : 'role-item'}
      data-role={ticket.role}
      data-age={ageStep(ticket.state, ticket.updatedAt, now)}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={open}
      onKeyDown={(event) => {
        if (onOpen && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          open();
        }
      }}
    >
      <span className="num">{ticket.ticketId}</span>
      <span className="nm">{ticket.name}</span>
      <StatePill state={ticket.state} />
      <ReportBadges ticket={ticket} taskState={taskState} />
      <ClientIndicator
        activity={clientActivity}
        size={13}
        title={`Ticket ${ticket.ticketId}`}
        subtitle={ticket.role}
      />
      <span className="age">
        <>task #{ticket.taskId} &middot; </>
        {formatAge(ticket.updatedAt, now)}
      </span>
    </div>
  );
}
