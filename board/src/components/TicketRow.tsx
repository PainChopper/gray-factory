import { ageStep, formatAge } from '../age';
import { isOpenTicket, type BoardTicket } from '../model';
import { DoneFlag } from './DoneFlag';
import { RolePlate } from './RolePlate';
import { StatePill } from './StatePill';

interface TicketRowProps {
  ticket: BoardTicket;
  now: string;
  /** Called when the row is clicked or opened from the keyboard. */
  onOpen?: (ticket: BoardTicket) => void;
}

/** One ticket as a table row; it belongs in the body of a `TicketTable`. */
export function TicketRow({ ticket, now, onOpen }: TicketRowProps) {
  const open = () => onOpen?.(ticket);
  return (
    <tr
      className={onOpen ? 'trow row-click' : 'trow'}
      tabIndex={onOpen ? 0 : undefined}
      onClick={open}
      onKeyDown={(event) => {
        if (onOpen && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          open();
        }
      }}
      data-role={ticket.role}
      data-age={ageStep(ticket.state, ticket.updatedAt, now)}
      data-st={ticket.state}
    >
      <td className="num">
        {ticket.ticketId}
        {ticket.state === 'DONE' && <DoneFlag />}
      </td>
      <td className="role">
        <RolePlate role={ticket.role} />
      </td>
      <td className="nm">{ticket.name}</td>
      <td>
        <StatePill state={ticket.state} />
      </td>
      <td className="age">{isOpenTicket(ticket) ? formatAge(ticket.updatedAt, now) : ''}</td>
    </tr>
  );
}
