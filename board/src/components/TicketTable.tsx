import { isOpenTicket, type BoardTicket } from '../model';
import { TicketRow } from './TicketRow';

interface TicketTableProps {
  tickets: BoardTicket[];
  now: string;
  onOpen?: (ticket: BoardTicket) => void;
}

/** Tickets as a table: the open ones first, then by number, newest first. */
export function TicketTable({ tickets, now, onOpen }: TicketTableProps) {
  if (tickets.length === 0) {
    return <div className="empty">No tickets</div>;
  }
  const sorted = [...tickets].sort(
    (a, b) => Number(isOpenTicket(b)) - Number(isOpenTicket(a)) || b.ticketId.localeCompare(a.ticketId),
  );
  return (
    <table className="tt">
      <thead>
        <tr>
          <th>Ticket</th>
          <th>Role</th>
          <th>Name</th>
          <th>State</th>
          <th>In state</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((ticket) => (
          <TicketRow key={ticket.ticketId} ticket={ticket} now={now} onOpen={onOpen} />
        ))}
      </tbody>
    </table>
  );
}
