import type { BoardTicket, Role } from '../model';
import { TicketCard } from './TicketCard';

interface RoleBoxProps {
  role: Role;
  /** The open tickets of this role. */
  tickets: BoardTicket[];
  now: string;
  onOpen?: (ticket: BoardTicket) => void;
}

export function RoleBox({ role, tickets, now, onOpen }: RoleBoxProps) {
  // New tickets first, then the ones in work; the newest first within a state.
  const sorted = [...tickets].sort((a, b) => b.state.localeCompare(a.state) || b.ticketId.localeCompare(a.ticketId));
  return (
    <div className="role-box" data-role={role}>
      <div className="role-head">
        <span className="role-name">{role}</span>
        <span className="role-count">{tickets.length > 0 ? `${tickets.length} open` : 'idle'}</span>
      </div>
      {sorted.length === 0 ? (
        <div className="empty">No open tickets</div>
      ) : (
        sorted.map((ticket) => <TicketCard key={ticket.ticketId} ticket={ticket} now={now} onOpen={onOpen} />)
      )}
    </div>
  );
}

