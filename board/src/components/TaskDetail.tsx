import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ageStep, formatAge, formatMoment } from '../age';
import { hasClientActivity, resolveTaskClientActivity } from '../clientActivity';
import { computeLayoutStructuralKey, layoutTicketGraph, type TicketLayoutResult } from '../layout/ticketLayout';
import { isOpenTicket, TICKET_STATES, type BoardTask, type BoardTicket, type TaskLink, type TicketLink } from '../model';
import { taskLinkGroups } from '../taskLinks';
import type { Reviews } from '../useReviews';
import { ClientTrail } from './ClientTrail';
import type { DocumentTab } from './Markdown';
import { ReviewBar } from './ReviewBar';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';
import { TaskContent } from './TaskContent';
import { TicketKanban } from './TicketKanban';
import { TicketTreeView, type SignalFilter } from './TicketTreeView';

export type TaskViewMode = 'tree' | 'kanban';

const NO_LINKS: readonly TicketLink[] = [];
const NO_TASK_LINKS: readonly TaskLink[] = [];
const NO_TASKS: ReadonlyMap<number, BoardTask> = new Map();

interface TaskDetailProps {
  task: BoardTask | null;
  tickets: BoardTicket[];
  links?: readonly TicketLink[];
  taskLinks?: readonly TaskLink[];
  /** Every task of the board, for the other ends of the task links. */
  tasksById?: ReadonlyMap<number, BoardTask>;
  /** A click on a task link. */
  onOpenTask?: (taskId: number) => void;
  /** The task the back button returns to; null hides the button. */
  backTaskId?: number | null;
  onBack?: () => void;
  allTicketsById?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  initialMode?: TaskViewMode;
  initialFullScreen?: boolean;
  /** A ticket window is open over the panel: `Esc` then belongs to it and does not collapse the panel. */
  ticketDialogOpen?: boolean;
  /** The owner's review drafts and requests; without them the header has no review row. */
  reviews?: Reviews;
}

/** The selected task: its header with the owner's review row, Tree | Kanban switcher (Tree by default), and ticket view. */
export function TaskDetail({
  task,
  tickets,
  links = NO_LINKS,
  taskLinks = NO_TASK_LINKS,
  tasksById = NO_TASKS,
  onOpenTask,
  backTaskId = null,
  onBack,
  allTicketsById,
  now,
  onOpenTicket,
  initialMode = 'tree',
  initialFullScreen = false,
  ticketDialogOpen = false,
  reviews,
}: TaskDetailProps) {
  const [mode, setMode] = useState<TaskViewMode>(initialMode);
  const [fullScreenRequested, setFullScreenRequested] = useState(initialFullScreen);
  const [showTransitive, setShowTransitive] = useState(false);
  const hasTask = task !== null;
  const fullScreen = fullScreenRequested && hasTask;

  // The expanded view is dropped when the selected task is gone from the board.
  useEffect(() => {
    if (!hasTask) setFullScreenRequested(false);
  }, [hasTask]);

  const draft = task === null ? undefined : reviews?.draftOf(task.id);
  const reviewOpen = task?.state === 'IN_REVIEW' && draft !== undefined && draft.view !== 'idle' && draft.sending === null;

  // `Esc` closes the confirmation or the note form, then collapses the panel; a ticket window open over it takes the key first.
  useEffect(() => {
    if ((!fullScreen && !reviewOpen) || ticketDialogOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if (reviewOpen) reviews?.update(task.id, () => ({ view: 'idle', failure: null, notice: null }));
      else setFullScreenRequested(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullScreen, ticketDialogOpen, reviewOpen, reviews, task]);

  // The expanded panel leaves the flow, the page gets shorter and the browser clamps its scroll: the position is put back on the way out.
  const savedScrollRef = useRef<number | null>(null);
  const wasFullScreenRef = useRef(fullScreen);
  useLayoutEffect(() => {
    if (wasFullScreenRef.current && !fullScreen && savedScrollRef.current !== null) {
      window.scrollTo(0, savedScrollRef.current);
    }
    wasFullScreenRef.current = fullScreen;
  }, [fullScreen]);

  // The page under the expanded panel does not scroll. A layout effect: on the way out the scroll is back before the position is restored.
  useLayoutEffect(() => {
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

  return (
    <SelectedTaskDetail
      key={task.id}
      task={task}
      tickets={tickets}
      links={links}
      taskLinks={taskLinks}
      tasksById={tasksById}
      onOpenTask={onOpenTask}
      backTaskId={backTaskId}
      onBack={onBack}
      allTicketsById={allTicketsById}
      now={now}
      onOpenTicket={onOpenTicket}
      mode={mode}
      onModeChange={setMode}
      fullScreen={fullScreen}
      onToggleFullScreen={() => {
        if (!fullScreen) savedScrollRef.current = window.scrollY;
        setFullScreenRequested(!fullScreen);
      }}
      showTransitive={showTransitive}
      onShowTransitiveChange={setShowTransitive}
      reviews={reviews}
      ticketDialogOpen={ticketDialogOpen}
    />
  );
}

interface SelectedTaskDetailProps extends Pick<TaskDetailProps, 'tickets' | 'allTicketsById' | 'now' | 'onOpenTicket' | 'onOpenTask' | 'onBack'> {
  taskLinks: readonly TaskLink[];
  tasksById: ReadonlyMap<number, BoardTask>;
  backTaskId: number | null;
  task: BoardTask;
  links: readonly TicketLink[];
  mode: TaskViewMode;
  onModeChange: (mode: TaskViewMode) => void;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  showTransitive: boolean;
  onShowTransitiveChange: (show: boolean) => void;
  reviews?: Reviews;
  ticketDialogOpen: boolean;
}

function SelectedTaskDetail({
  task,
  tickets,
  links,
  taskLinks,
  tasksById,
  onOpenTask,
  backTaskId,
  onBack,
  allTicketsById,
  now,
  onOpenTicket,
  mode,
  onModeChange,
  fullScreen,
  onToggleFullScreen,
  showTransitive,
  onShowTransitiveChange,
  reviews,
  ticketDialogOpen,
}: SelectedTaskDetailProps) {
  const [collapsedRoots, setCollapsedRoots] = useState<Set<string>>(() => new Set());
  const [signalFilter, setSignalFilter] = useState<SignalFilter>(null);

  // `App` hands over fresh arrays on every poll, so the key is computed each render; the cache keeps the same layout object while the structure is the same.
  const layoutInputs = tickets.map((t) => ({ id: t.ticketId, state: t.state }));
  const layoutKey = computeLayoutStructuralKey(layoutInputs, links, { showTransitive, collapsedBranchRoots: collapsedRoots });
  const layoutCacheRef = useRef<{ key: string; result: TicketLayoutResult } | null>(null);
  let layout: TicketLayoutResult;
  if (layoutCacheRef.current?.key === layoutKey) {
    layout = layoutCacheRef.current.result;
  } else {
    layout = layoutTicketGraph(layoutInputs, links, { showTransitive, collapsedBranchRoots: collapsedRoots });
    layoutCacheRef.current = { key: layoutKey, result: layout };
  }

  const stateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tickets) counts.set(t.state, (counts.get(t.state) ?? 0) + 1);
    return counts;
  }, [tickets]);
  const taskActivity = resolveTaskClientActivity(task);

  const selectSignal = (signal: Exclude<SignalFilter, null>) => {
    setSignalFilter(mode === 'tree' && signalFilter === signal ? null : signal);
    onModeChange('tree');
  };

  return (
    <section className={fullScreen ? 'under full' : 'under'}>
      <div className="d-head" data-age={ageStep(task.state, task.updatedAt, now)} data-st={task.state}>
        <div className="d-info">
          <div className="d-title">
            {backTaskId !== null && (
              <button type="button" className="d-back" title={`Back to task #${backTaskId}`} onClick={onBack}>
                &larr; #{backTaskId}
              </button>
            )}
            <span className="num">#{task.id}</span> {task.title}
          </div>
          <div className="d-sub">
            <StatePill state={task.state} />
            {task.externalId && <span className="ext">{task.externalId}</span>}
            <span className="age">
              in state {formatAge(task.updatedAt, now)} &middot; created {formatMoment(task.createdAt)}
            </span>
            {hasClientActivity(taskActivity) && <ClientTrail activity={taskActivity} />}
          </div>
        </div>
        <div className="d-tools">
          <div className="mode-switch" role="group" aria-label="Task view mode">
            <button
              type="button"
              className={mode === 'tree' ? 'mode-btn active' : 'mode-btn'}
              aria-pressed={mode === 'tree'}
              onClick={() => onModeChange('tree')}
            >
              Tree
            </button>
            <button
              type="button"
              className={mode === 'kanban' ? 'mode-btn active' : 'mode-btn'}
              aria-pressed={mode === 'kanban'}
              onClick={() => onModeChange('kanban')}
            >
              Kanban
            </button>
          </div>
          <button
            type="button"
            className="btn ghost dlg-btn"
            aria-pressed={fullScreen}
            title={fullScreen ? 'Back to the page (Esc)' : 'Expand the task to the whole window'}
            onClick={onToggleFullScreen}
          >
            {fullScreen ? 'Exit full screen' : 'Full screen'}
          </button>
        </div>
        <div className="d-stats">
          <span className="stat-pill">
            {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
          </span>
          {TICKET_STATES.map((state) => {
            const count = stateCounts.get(state);
            return count ? (
              <span key={state} className="stat-pill">
                <StateIcon state={state} size={12} />
                <span>{state} {count}</span>
              </span>
            ) : null;
          })}
          {layout.stats.mergeNodeCount > 0 && (
            <button
              type="button"
              className="stat-pill sig-warn"
              aria-pressed={mode === 'tree' && signalFilter === 'merges'}
              title="Highlight cross-merged tickets (2+ direct parents)"
              onClick={() => selectSignal('merges')}
            >
              &#x2442; {layout.stats.mergeNodeCount} {layout.stats.mergeNodeCount === 1 ? 'merge' : 'merges'}
            </button>
          )}
          {layout.stats.forwardEdgeCount > 0 && (
            <button
              type="button"
              className="stat-pill sig-fwd"
              aria-pressed={mode === 'tree' && signalFilter === 'forward'}
              title="Highlight tickets joined by a mention of a later ticket"
              onClick={() => selectSignal('forward')}
            >
              {layout.stats.forwardEdgeCount} {layout.stats.forwardEdgeCount === 1 ? 'forward link' : 'forward links'}
            </button>
          )}
          {layout.stats.cycleEdgeCount > 0 && (
            <button
              type="button"
              className="stat-pill sig-cyc"
              aria-pressed={mode === 'tree' && signalFilter === 'cycles'}
              title="Highlight tickets that depend on each other"
              onClick={() => selectSignal('cycles')}
            >
              &#x21BB; {layout.stats.cycleEdgeCount} {layout.stats.cycleEdgeCount === 1 ? 'cycle' : 'cycles'}
            </button>
          )}
        </div>
        {reviews && (
          <ReviewBar task={task} openTickets={tickets.filter(isOpenTicket)} reviews={reviews} ticketDialogOpen={ticketDialogOpen} />
        )}
        <TaskContent description={task.description} groups={taskLinkGroups(task, taskLinks, tasksById)} onOpenTask={onOpenTask} />
      </div>

      {mode === 'tree' ? (
        tickets.length === 0 ? (
          <div className="empty">No tickets in task #{task.id} yet.</div>
        ) : (
          <TicketTreeView
            taskState={task.state}
            tickets={tickets}
            links={links}
            layout={layout}
            allTicketsById={allTicketsById}
            now={now}
            onOpenTicket={onOpenTicket}
            fullScreen={fullScreen}
            showTransitive={showTransitive}
            onShowTransitiveChange={onShowTransitiveChange}
            collapsedRoots={collapsedRoots}
            onCollapseChange={setCollapsedRoots}
            signalFilter={signalFilter}
          />
        )
      ) : (
        <TicketKanban tickets={tickets} taskState={task.state} now={now} onOpen={onOpenTicket} />
      )}
    </section>
  );
}
