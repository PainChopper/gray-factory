import { ageStep, formatAge } from '../age';
import { resolveTicketClientActivity } from '../clientActivity';
import { isOpenTicket, type BoardTicket, type TaskState } from '../model';
import { ClientIndicator } from './ClientIndicator';
import { ReportBadges } from './ReportBadges';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';

interface KanbanCardProps {
  ticket: BoardTicket;
  now: string;
  /** The state of the ticket's task: in a closed one `OUT_OF_SCOPE` is grey and `BLOCKED` is not shown. */
  taskState?: TaskState;
  /** Called when the card is clicked or opened from the keyboard. */
  onOpen?: (ticket: BoardTicket) => void;
}

/** A ticket as a card of the task's kanban: number, name, role plate and the time in state. */
export function KanbanCard({ ticket, now, taskState, onOpen }: KanbanCardProps) {
  const open = () => onOpen?.(ticket);
  const clientActivity = resolveTicketClientActivity(ticket);
  const isOpen = isOpenTicket(ticket);
  const hasClient = clientActivity.leadClient !== null;

  return (
    <div
      className={onOpen ? 'card row-click' : 'card'}
      data-role={ticket.role}
      data-age={ageStep(ticket.state, ticket.updatedAt, now)}
      data-st={ticket.state}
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
      <div className="card-top">
        <StateIcon state={ticket.state} size={15} title={ticket.state} />
        <span className="num">{ticket.ticketId}</span>
        <ReportBadges ticket={ticket} taskState={taskState} />
        <span className="card-role">
          <RolePlate role={ticket.role} />
        </span>
      </div>
      <div className="card-title">{ticket.name}</div>
      {(isOpen || hasClient) && (
        <div className={isOpen ? 'card-meta' : 'card-meta card-meta-compact'}>
          {isOpen && (
            <span className="age" title="Time since the last change of state">
              in state {formatAge(ticket.updatedAt, now)}
            </span>
          )}
          <ClientIndicator
            activity={clientActivity}
            size={13}
            title={`Ticket ${ticket.ticketId}`}
            subtitle={ticket.role}
            className="card-cli-meta"
          />
        </div>
      )}
    </div>
  );
}
