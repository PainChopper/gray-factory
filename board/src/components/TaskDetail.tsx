import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ageStep, formatAge, formatMoment } from '../age';
import { hasClientActivity, resolveTaskClientActivity } from '../clientActivity';
import type { Drags } from '../layout/regrow';
import { countCycles } from '../layout/taskTree';
import { isOpenTicket, TICKET_STATES, type BoardTask, type BoardTicket, type TaskLink, type TicketLink } from '../model';
import { taskLinkGroups, type Pointed } from '../taskLinks';
import { readShowAllLinks, saveShowAllLinks } from '../showAllLinks';
import type { Reviews } from '../useReviews';
import { ClientTrail } from './ClientTrail';
import { useBalloon } from './Balloon';
import { onCloseRequest } from './closeRequest';
import { ErrorBoundary } from './ErrorBoundary';
import type { DocumentTab } from './Markdown';
import { partMark } from './pageParts';
import { ReviewBar } from './ReviewBar';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';
import { TaskContent } from './TaskContent';
import { TaskTickets, type TaskViewMode } from './TaskTickets';
import type { SignalFilter } from './TicketTreeView';

interface TaskDetailProps {
  task: BoardTask | null;
  tickets: BoardTicket[];
  links: readonly TicketLink[];
  taskLinks: readonly TaskLink[];
  /** Every task of the board, for the other ends of the task links. */
  tasksById: ReadonlyMap<number, BoardTask>;
  /** A click on a task link. */
  onOpenTask: (taskId: number) => void;
  /** A double click on the folder of another task in the tree: its task is selected and the canvas stays. */
  onEnterTask: (taskId: number) => void;
  /** Another number starts the tree from a clean canvas. */
  canvas: number;
  /** The task the back button returns to; null hides the button. */
  backTaskId: number | null;
  onBack: () => void;
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  /** A ticket window is open over the panel: `Esc` then belongs to it and does not collapse the panel. */
  ticketDialogOpen: boolean;
  /** The drags of the cards by task. */
  savedDrags: Map<number, Drags>;
  /** The owner's review drafts and requests. */
  reviews: Reviews;
  /** The ticket the address of the page has pointed at, if any. */
  pointed: Pointed | undefined;
  onCentred: () => void;
}

/** The selected task: its header with the owner's review row, Tree | Kanban switcher (Tree by default), and ticket view. */
export function TaskDetail({
  task,
  tickets,
  links,
  taskLinks,
  tasksById,
  onOpenTask,
  onEnterTask,
  canvas,
  backTaskId,
  onBack,
  ticketsByNumber,
  now,
  onOpenTicket,
  ticketDialogOpen,
  savedDrags,
  reviews,
  pointed,
  onCentred,
}: TaskDetailProps) {
  const [mode, setMode] = useState<TaskViewMode>('tree');
  // A ticket is pointed at in the tree.
  if (pointed?.centred === false && mode !== 'tree') setMode('tree');
  const [showAllLinks, setShowAllLinks] = useState(readShowAllLinks);
  const [fullScreenRequested, setFullScreenRequested] = useState(false);
  const hasTask = task !== null;
  const fullScreen = fullScreenRequested && hasTask;

  // The expanded view is dropped when the selected task is gone from the board.
  useEffect(() => {
    if (!hasTask) setFullScreenRequested(false);
  }, [hasTask]);

  const draft = task === null ? undefined : reviews.draftOf(task.id);
  const reviewOpen = task?.state === 'IN_REVIEW' && draft !== undefined && draft.view !== 'idle' && draft.sending === null;

  const updateDraft = reviews.update;
  // Not the task itself: a poll that changes it must not renew the watcher below, which would then stand above the one of
  // a balloon and take "back" first.
  const taskId = task?.id;
  // `Esc` or "back" on Android closes the confirmation or the note form, then collapses the panel; a ticket window open over
  // it takes the request first.
  useEffect(() => {
    if ((!fullScreen && !reviewOpen) || ticketDialogOpen) return;
    return onCloseRequest(window, () => {
      if (reviewOpen && taskId !== undefined) updateDraft(taskId, () => ({ view: 'idle', failure: null, notice: null }));
      else setFullScreenRequested(false);
    });
  }, [fullScreen, ticketDialogOpen, reviewOpen, updateDraft, taskId]);

  // A balloon tells about what is on the screen: it goes with the full screen, with the task and when the confirmation or
  // the note form opens or closes.
  const { hide: hideBalloon } = useBalloon();
  useEffect(() => hideBalloon, [hideBalloon, fullScreen, taskId, reviewOpen]);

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
      key={canvas}
      task={task}
      tickets={tickets}
      links={links}
      taskLinks={taskLinks}
      tasksById={tasksById}
      onOpenTask={onOpenTask}
      onEnterTask={onEnterTask}
      backTaskId={backTaskId}
      onBack={onBack}
      ticketsByNumber={ticketsByNumber}
      now={now}
      onOpenTicket={onOpenTicket}
      mode={mode}
      onModeChange={setMode}
      showAllLinks={showAllLinks}
      onShowAllLinksChange={(on) => {
        setShowAllLinks(on);
        saveShowAllLinks(on);
      }}
      fullScreen={fullScreen}
      onToggleFullScreen={() => {
        if (!fullScreen) savedScrollRef.current = window.scrollY;
        setFullScreenRequested(!fullScreen);
      }}
      savedDrags={savedDrags}
      reviews={reviews}
      ticketDialogOpen={ticketDialogOpen}
      pointed={pointed}
      onCentred={onCentred}
    />
  );
}

interface SelectedTaskDetailProps extends Pick<TaskDetailProps, 'tickets' | 'ticketsByNumber' | 'now' | 'onOpenTicket' | 'onOpenTask' | 'onEnterTask' | 'onBack' | 'savedDrags' | 'pointed' | 'onCentred'> {
  taskLinks: readonly TaskLink[];
  tasksById: ReadonlyMap<number, BoardTask>;
  backTaskId: number | null;
  task: BoardTask;
  links: readonly TicketLink[];
  mode: TaskViewMode;
  onModeChange: (mode: TaskViewMode) => void;
  showAllLinks: boolean;
  onShowAllLinksChange: (on: boolean) => void;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  reviews: Reviews;
  ticketDialogOpen: boolean;
}

function SelectedTaskDetail({
  task,
  tickets,
  links,
  taskLinks,
  tasksById,
  onOpenTask,
  onEnterTask,
  backTaskId,
  onBack,
  ticketsByNumber,
  now,
  onOpenTicket,
  mode,
  onModeChange,
  showAllLinks,
  onShowAllLinksChange,
  fullScreen,
  onToggleFullScreen,
  savedDrags,
  reviews,
  ticketDialogOpen,
  pointed,
  onCentred,
}: SelectedTaskDetailProps) {
  const [signalFilter, setSignalFilter] = useState<SignalFilter>(null);
  // Kept here: full screen does not draw the description, and an unfolded one has to come back unfolded.
  const [descriptionOpen, setDescriptionOpen] = useState(false);

  const cycleCount = countCycles(tickets.map((ticket) => ticket.ticketId), links);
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
    <section className={fullScreen ? 'under full' : 'under'} {...(fullScreen && partMark('cover'))}>
      <div className="d-head" {...partMark('task-header')} data-age={ageStep(task.state, task.updatedAt, now)} data-st={task.state}>
        <div className="d-info">
          <div className="d-title">
            {backTaskId !== null && (
              <button type="button" className="d-back" title={`Back to task #${backTaskId}`} onClick={onBack}>
                &larr; #{backTaskId}
              </button>
            )}
            {fullScreen ? (
              <>
                <span className="d-state" role="img" aria-label={task.state} title={task.state}>
                  <StateIcon state={task.state} size={18} />
                </span>
                <span className="d-name" title={`#${task.id} ${task.title}`}>
                  <span className="num">#{task.id}</span> {task.title}
                </span>
              </>
            ) : (
              <>
                <span className="num">#{task.id}</span> {task.title}
              </>
            )}
          </div>
          {!fullScreen && (
            <div className="d-sub">
              <StatePill state={task.state} />
              {task.externalId && <span className="ext">{task.externalId}</span>}
              <span className="age">
                in state {formatAge(task.updatedAt, now)} &middot; created {formatMoment(task.createdAt)}
              </span>
              {hasClientActivity(taskActivity) && <ClientTrail activity={taskActivity} />}
            </div>
          )}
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
              <span key={state} className="stat-pill" title={fullScreen ? `${state} ${count}` : undefined}>
                <StateIcon state={state} size={12} />
                {fullScreen ? (
                  // A narrower window leaves the icon and the number only, so that the title keeps its room.
                  <span>
                    <span className="stat-name">{state} </span>
                    {count}
                  </span>
                ) : (
                  <span>{state} {count}</span>
                )}
              </span>
            ) : null;
          })}
          {cycleCount > 0 && (
            <button
              type="button"
              className="stat-pill sig-cyc"
              aria-pressed={mode === 'tree' && signalFilter === 'cycles'}
              title="Highlight tickets that depend on each other"
              onClick={() => selectSignal('cycles')}
            >
              &#x21BB; {cycleCount} {cycleCount === 1 ? 'cycle' : 'cycles'}
            </button>
          )}
        </div>
        {mode === 'tree' && tickets.length > 0 && (
          <label className="tree-toggle" title="Draw an arrow also for the links that repeat a path through other tickets">
            <input type="checkbox" checked={showAllLinks} onChange={(event) => onShowAllLinksChange(event.target.checked)} />
            Show all links
          </label>
        )}
        <ReviewBar key={`review-${task.id}`} task={task} openTickets={tickets.filter(isOpenTicket)} reviews={reviews} ticketDialogOpen={ticketDialogOpen} />
        {!fullScreen && (
          <TaskContent
            key={`content-${task.id}`}
            returns={task.returns}
            description={task.description}
            groups={taskLinkGroups(task, taskLinks, tasksById)}
            onOpenTask={onOpenTask}
            descriptionOpen={descriptionOpen}
            onDescriptionOpenChange={setDescriptionOpen}
          />
        )}
      </div>

      {/* Its own boundary: a tree that cannot be laid out leaves the header with the note of the owner. Every reading of
          the board tries it again: the failure may be in the change of the tree, and a tree opened anew has none. */}
      <ErrorBoundary part="the tickets of the task" resetKeys={[task, tickets, links, now]}>
        <TaskTickets
          task={task}
          tickets={tickets}
          links={links}
          tasksById={tasksById}
          ticketsByNumber={ticketsByNumber}
          now={now}
          mode={mode}
          fullScreen={fullScreen}
          showAllLinks={showAllLinks}
          signalFilter={signalFilter}
          savedDrags={savedDrags}
          onOpenTicket={onOpenTicket}
          onEnterTask={(taskId) => {
            // The canvas stays, and this component with it: what the header has open belongs to the former task.
            setSignalFilter(null);
            setDescriptionOpen(false);
            onEnterTask(taskId);
          }}
          pointed={pointed}
          onCentred={onCentred}
        />
      </ErrorBoundary>
    </section>
  );
}
