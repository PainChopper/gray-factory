import { isOpenTicket, type BoardTicket } from '../model';
import { TicketTable } from './TicketTable';

interface UnassignedTicketsProps {
  /** All the tickets without a task, closed ones included. */
  tickets: BoardTicket[];
  now: string;
  showClosed: boolean;
  onShowClosedChange: (showClosed: boolean) => void;
  onOpenTicket?: (ticket: BoardTicket) => void;
}

export function UnassignedTickets({ tickets, now, showClosed, onShowClosedChange, onOpenTicket }: UnassignedTicketsProps) {
  const shown = showClosed ? tickets : tickets.filter(isOpenTicket);
  return (
    <>
      <h3 className="sec">
        Tickets without a task <span className="cnt">{tickets.length}</span>
        <label className="chk">
          <input type="checkbox" checked={showClosed} onChange={(event) => onShowClosedChange(event.target.checked)} /> Show closed
        </label>
      </h3>
      <TicketTable tickets={shown} now={now} onOpen={onOpenTicket} />
    </>
  );
}
