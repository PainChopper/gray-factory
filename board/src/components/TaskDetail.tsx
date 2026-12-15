import { useState } from 'react';
import { formatAge, formatMoment } from '../age';
import type { BoardTask, BoardTicket, TicketLink } from '../model';
import type { DocumentTab } from './Markdown';
import { StatePill } from './StatePill';
import { TicketKanban } from './TicketKanban';
import { TicketTreeView } from './TicketTreeView';

export type TaskViewMode = 'tree' | 'kanban';

interface TaskDetailProps {
  task: BoardTask | null;
  tickets: BoardTicket[];
  links?: readonly TicketLink[];
  allTicketsById?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  initialMode?: TaskViewMode;
}

/** The selected task: its header, Tree | Kanban switcher (Tree by default), and ticket view, read only. */
export function TaskDetail({
  task,
  tickets,
  links = [],
  allTicketsById,
  now,
  onOpenTicket,
  initialMode = 'tree',
}: TaskDetailProps) {
  const [mode, setMode] = useState<TaskViewMode>(initialMode);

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
        <div className="mode-switch" role="group" aria-label="Task view mode">
          <button
            type="button"
            className={mode === 'tree' ? 'mode-btn active' : 'mode-btn'}
            aria-pressed={mode === 'tree'}
            onClick={() => setMode('tree')}
          >
            Tree
          </button>
          <button
            type="button"
            className={mode === 'kanban' ? 'mode-btn active' : 'mode-btn'}
            aria-pressed={mode === 'kanban'}
            onClick={() => setMode('kanban')}
          >
            Kanban
          </button>
        </div>
      </div>

      {mode === 'tree' ? (
        <TicketTreeView
          task={task}
          tickets={tickets}
          links={links}
          allTicketsById={allTicketsById}
          now={now}
          onOpenTicket={onOpenTicket}
        />
      ) : (
        <>
          <h3 className="sec">
            Tickets of task #{task.id} <span className="cnt">{tickets.length}</span>
          </h3>
          <TicketKanban tickets={tickets} now={now} onOpen={onOpenTicket} />
        </>
      )}
    </>
  );
}
