import { ageStep, formatAge } from '../age';
import type { BoardTicket } from '../model';
import { StatePill } from './StatePill';

interface TicketCardProps {
  ticket: BoardTicket;
  now: string;
}

/** An open ticket in its role's box: number, name, state, the task and the time in state. */
export function TicketCard({ ticket, now }: TicketCardProps) {
  return (
    <div className="role-item" data-role={ticket.role} data-age={ageStep(ticket.state, ticket.updatedAt, now)}>
      <span className="num">{ticket.ticketId}</span>
      <span className="nm">{ticket.name}</span>
      <StatePill state={ticket.state} />
      <span className="age">
        {ticket.taskId !== null && <>task #{ticket.taskId} &middot; </>}
        {formatAge(ticket.updatedAt, now)}
      </span>
    </div>
  );
}
