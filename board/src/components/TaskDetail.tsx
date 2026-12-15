import { formatAge, formatMoment } from '../age';
import type { BoardTask, BoardTicket } from '../model';
import { StatePill } from './StatePill';
import { TicketKanban } from './TicketKanban';

interface TaskDetailProps {
  task: BoardTask | null;
  tickets: BoardTicket[];
  now: string;
  onOpenTicket?: (ticket: BoardTicket) => void;
}

/** The selected task: its header and a kanban of its tickets, read only. */
export function TaskDetail({ task, tickets, now, onOpenTicket }: TaskDetailProps) {
  if (task === null) {
    return <div className="empty">Select a task above to see its tickets</div>;
  }
  return (
    <>
      <div className="d-head">
        <div>
          <div className="d-title">
            <span className="num">#{task.id}</span> {task.title}
          </div>
          <div className="d-sub">
            <StatePill state={task.state} />
            {task.externalId && <span className="ext">{task.externalId}</span>}
            <span className="age">
              in state {formatAge(task.updatedAt, now)} &middot; created {formatMoment(task.createdAt)}
            </span>
            {task.claimedInSessionId && <span className="age">taken by session {task.claimedInSessionId.slice(0, 8)}</span>}
          </div>
        </div>
      </div>
      <h3 className="sec">
        Tickets of task #{task.id} <span className="cnt">{tickets.length}</span>
      </h3>
      <TicketKanban tickets={tickets} now={now} onOpen={onOpenTicket} />
    </>
  );
}
