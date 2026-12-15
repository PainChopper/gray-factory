import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatAge, formatMoment } from '../age';
import { hasClientActivity, resolveTaskClientActivity } from '../clientActivity';
import type { BoardTask, BoardTicket, TicketLink } from '../model';
import { ClientTrail } from './ClientTrail';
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
  initialFullScreen?: boolean;
  /** A ticket window is open over the panel: `Esc` then belongs to it and does not collapse the panel. */
  ticketDialogOpen?: boolean;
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
  initialFullScreen = false,
  ticketDialogOpen = false,
}: TaskDetailProps) {
  const [mode, setMode] = useState<TaskViewMode>(initialMode);
  const [fullScreenRequested, setFullScreenRequested] = useState(initialFullScreen);
  const hasTask = task !== null;
  const fullScreen = fullScreenRequested && hasTask;

  // The expanded view is dropped when the selected task is gone from the board.
  useEffect(() => {
    if (!hasTask) setFullScreenRequested(false);
  }, [hasTask]);

  // `Esc` collapses the panel, unless a ticket window is open over it: that window takes the key first.
  useEffect(() => {
    if (!fullScreen || ticketDialogOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullScreenRequested(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullScreen, ticketDialogOpen]);

  // The expanded panel leaves the flow, the page gets shorter and the browser clamps its scroll: the position is put back on the way out.
  const savedScrollRef = useRef<number | null>(null);
  const wasFullScreenRef = useRef(fullScreen);
  useLayoutEffect(() => {
    if (wasFullScreenRef.current && !fullScreen && savedScrollRef.current !== null) {
      window.scrollTo(0, savedScrollRef.current);
    }
    wasFullScreenRef.current = fullScreen;
  }, [fullScreen]);

  // The page under the expanded panel does not scroll.
  useEffect(() => {
    if (!fullScreen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [fullScreen]);

  if (task === null) {
    return (
      <section className="under">
        <div className="empty">Select a task above to see its tickets</div>
      </section>
    );
  }

  const taskActivity = resolveTaskClientActivity(task);

  return (
    <section className={fullScreen ? 'under full' : 'under'}>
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
          </div>
          {hasClientActivity(taskActivity) && (
            <div className="d-sub">
              <ClientTrail activity={taskActivity} />
            </div>
          )}
        </div>
        <div className="d-tools">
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
          <button
            type="button"
            className="btn ghost dlg-btn"
            aria-pressed={fullScreen}
            title={fullScreen ? 'Back to the page (Esc)' : 'Expand the task to the whole window'}
            onClick={() => {
              if (!fullScreen) savedScrollRef.current = window.scrollY;
              setFullScreenRequested(!fullScreen);
            }}
          >
            {fullScreen ? 'Exit full screen' : 'Full screen'}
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
          fullScreen={fullScreen}
        />
      ) : (
        <>
          <h3 className="sec">
            Tickets of task #{task.id} <span className="cnt">{tickets.length}</span>
          </h3>
          <TicketKanban tickets={tickets} now={now} onOpen={onOpenTicket} />
        </>
      )}
    </section>
  );
}
