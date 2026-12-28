import { TICKET_STATES, type BoardTicket, type TaskState } from '../model';
import { KanbanCard } from './KanbanCard';
import { StatePill } from './StatePill';

interface TicketKanbanProps {
  tickets: BoardTicket[];
  now: string;
  /** The state of the task whose tickets these are. */
  taskState?: TaskState;
  onOpen?: (ticket: BoardTicket) => void;
}

/** The tickets of a task in a column for each ticket state, newest first; a long column scrolls inside. */
export function TicketKanban({ tickets, now, taskState, onOpen }: TicketKanbanProps) {
  return (
    <div className="kanban">
      {TICKET_STATES.map((state) => {
        const inState = tickets.filter((ticket) => ticket.state === state).sort((a, b) => b.ticketId.localeCompare(a.ticketId));
        return (
          <section key={state} className="lane kcol" data-state={state}>
            <header className="lane-head">
              <StatePill state={state} />
              <span className="lane-count">{inState.length}</span>
            </header>
            <div className="kcol-body">
              {inState.length === 0 ? (
                <div className="empty">No tickets</div>
              ) : (
                inState.map((ticket) => <KanbanCard key={ticket.ticketId} ticket={ticket} now={now} taskState={taskState} onOpen={onOpen} />)
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
