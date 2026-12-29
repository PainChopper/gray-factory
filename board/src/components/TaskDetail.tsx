import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ageStep, formatAge, formatMoment } from '../age';
import { hasClientActivity, resolveTaskClientActivity } from '../clientActivity';
import { applyCardOffsets, computeLayoutStructuralKey, isShifted, layoutTicketGraph, type TicketLayoutResult } from '../layout/ticketLayout';
import { NO_DRAGS, regrowTree, type Drags } from '../layout/regrow';
import { enterTask, NO_WALK, shownNodes, stepAside, withoutStrays, type Walk } from '../layout/walk';
import { isOpenTicket, TICKET_STATES, type BoardTask, type BoardTicket, type TaskLink, type TicketLink } from '../model';
import { taskLinkGroups, type Pointed } from '../taskLinks';
import { readShowAllLinks, saveShowAllLinks } from '../showAllLinks';
import type { Reviews } from '../useReviews';
import { ClientTrail } from './ClientTrail';
import { ErrorBoundary } from './ErrorBoundary';
import type { DocumentTab } from './Markdown';
import { ReviewBar } from './ReviewBar';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';
import { TaskContent } from './TaskContent';
import { TicketKanban } from './TicketKanban';
import { TicketTreeView, type IsSeen, type SignalFilter } from './TicketTreeView';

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
  /** A double click on the folder of another task in the tree: its task is selected and the canvas stays. */
  onEnterTask?: (taskId: number) => void;
  /** Another number starts the tree from a clean canvas; without it every task has a canvas of its own. */
  canvas?: number;
  /** The task the back button returns to; null hides the button. */
  backTaskId?: number | null;
  onBack?: () => void;
  ticketsByNumber?: ReadonlyMap<string, BoardTicket>;
  now: string;
  onOpenTicket?: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  initialMode?: TaskViewMode;
  initialFullScreen?: boolean;
  /** A ticket window is open over the panel: `Esc` then belongs to it and does not collapse the panel. */
  ticketDialogOpen?: boolean;
  /** The owner's review drafts and requests; without them the header has no review row. */
  reviews?: Reviews;
  /** The ticket the address of the page has pointed at. */
  pointed?: Pointed;
  onCentred: () => void;
}

/** The selected task: its header with the owner's review row, Tree | Kanban switcher (Tree by default), and ticket view. */
export function TaskDetail({
  task,
  tickets,
  links = NO_LINKS,
  taskLinks = NO_TASK_LINKS,
  tasksById = NO_TASKS,
  onOpenTask,
  onEnterTask,
  canvas,
  backTaskId = null,
  onBack,
  ticketsByNumber,
  now,
  onOpenTicket,
  initialMode = 'tree',
  initialFullScreen = false,
  ticketDialogOpen = false,
  reviews,
  pointed,
  onCentred,
}: TaskDetailProps) {
  const [mode, setMode] = useState<TaskViewMode>(initialMode);
  // A ticket is pointed at in the tree.
  if (pointed?.centred === false && mode !== 'tree') setMode('tree');
  const [showAllLinks, setShowAllLinks] = useState(readShowAllLinks);
  const [fullScreenRequested, setFullScreenRequested] = useState(initialFullScreen);
  // The drags of the cards by task: kept while the page is open, a reload starts over.
  const [savedDrags] = useState(() => new Map<number, Drags>());
  const hasTask = task !== null;
  const fullScreen = fullScreenRequested && hasTask;

  // The expanded view is dropped when the selected task is gone from the board.
  useEffect(() => {
    if (!hasTask) setFullScreenRequested(false);
  }, [hasTask]);

  const draft = task === null ? undefined : reviews?.draftOf(task.id);
  const reviewOpen = task?.state === 'IN_REVIEW' && draft !== undefined && draft.view !== 'idle' && draft.sending === null;

  const updateDraft = reviews?.update;
  // `Esc` closes the confirmation or the note form, then collapses the panel; a ticket window open over it takes the key first.
  useEffect(() => {
    if ((!fullScreen && !reviewOpen) || ticketDialogOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if (reviewOpen) updateDraft?.(task.id, () => ({ view: 'idle', failure: null, notice: null }));
      else setFullScreenRequested(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullScreen, ticketDialogOpen, reviewOpen, updateDraft, task]);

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
      key={canvas ?? task.id}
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

interface SelectedTaskDetailProps extends Pick<TaskDetailProps, 'tickets' | 'ticketsByNumber' | 'now' | 'onOpenTicket' | 'onOpenTask' | 'onEnterTask' | 'onBack' | 'pointed' | 'onCentred'> {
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
  savedDrags: Map<number, Drags>;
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

  // `App` hands over other arrays when anything on the board changes, so the key is computed each render; the cache keeps the same layout object while the structure is the same.
  const layoutInputs = tickets.map((t) => ({ id: t.ticketId }));
  const layoutKey = computeLayoutStructuralKey(layoutInputs, links);
  const layoutCacheRef = useRef<{ key: string; result: TicketLayoutResult } | null>(null);
  let layout: TicketLayoutResult;
  if (layoutCacheRef.current?.key === layoutKey) {
    layout = layoutCacheRef.current.result;
  } else {
    layout = layoutTicketGraph(layoutInputs, links);
    layoutCacheRef.current = { key: layoutKey, result: layout };
  }

  // The tickets of other tasks called onto the canvas: kept until the canvas starts clean.
  const [walk, setWalk] = useState<Walk>(NO_WALK);
  // The tree on the canvas: `auto` is the layout it comes from, put where most of the cards have stayed after the last change.
  const [tree, setTree] = useState({ taskId: task.id, auto: layout, layout });
  const [drags, setDrags] = useState(() => savedDrags.get(task.id) ?? NO_DRAGS);
  useEffect(() => {
    savedDrags.set(task.id, drags);
  }, [savedDrags, task.id, drags]);
  const isSeenRef = useRef<IsSeen | null>(null);
  if (tree.taskId !== task.id) {
    // The folder of another task has been double-clicked.
    const saved = savedDrags.get(task.id) ?? NO_DRAGS;
    const former = { taskId: tree.taskId, own: applyCardOffsets(tree.layout, drags.offsets), walk };
    const entered = enterTask(former, task.id, { layout, offsets: saved.offsets }, links, (id) => ticketsByNumber?.get(id)?.taskId, isSeenRef.current ?? undefined);
    setTree({ taskId: task.id, auto: layout, layout: entered.layout });
    setDrags(saved);
    setWalk(entered.walk);
    setSignalFilter(null);
    setDescriptionOpen(false);
  } else if (tree.auto !== layout) {
    const called = shownNodes(walk);
    const before = [...applyCardOffsets(tree.layout, drags.offsets).nodes, ...called];
    const next = regrowTree({ layout: tree.layout, drags }, layout, called, (n) => isShifted(walk.offsets, n.id), isSeenRef.current ?? undefined);
    setTree({ taskId: task.id, auto: layout, layout: next.layout });
    setDrags(next.drags);
    setWalk(stepAside(walk, { own: applyCardOffsets(next.layout, next.drags.offsets), links }, before));
  }

  // Closing a called card or folder may leave cards with no line to the tree: they go along.
  const changeWalk = (next: Walk) => setWalk((cur) => withoutStrays(cur, next, layoutInputs.map((n) => n.id), links));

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
        {mode === 'tree' && tickets.length > 0 && (
          <label className="tree-toggle" title="Draw an arrow also for the links that repeat a path through other tickets">
            <input type="checkbox" checked={showAllLinks} onChange={(event) => onShowAllLinksChange(event.target.checked)} />
            Show all links
          </label>
        )}
        {reviews && (
          <ReviewBar key={`review-${task.id}`} task={task} openTickets={tickets.filter(isOpenTicket)} reviews={reviews} ticketDialogOpen={ticketDialogOpen} />
        )}
        {!fullScreen && (
          <TaskContent
            key={`content-${task.id}`}
            description={task.description}
            groups={taskLinkGroups(task, taskLinks, tasksById)}
            onOpenTask={onOpenTask}
            descriptionOpen={descriptionOpen}
            onDescriptionOpenChange={setDescriptionOpen}
          />
        )}
      </div>

      {/* Its own boundary: a card that fails leaves the header with the note of the owner. */}
      <ErrorBoundary part="the tickets of the task" resetKeys={[task, tickets, mode]}>
        {mode === 'tree' ? (
          tickets.length === 0 ? (
            <div className="empty">No tickets in task #{task.id} yet.</div>
          ) : (
            <TicketTreeView
              taskId={task.id}
              taskState={task.state}
              tickets={tickets}
              tasksById={tasksById}
              links={links}
              layout={tree.layout}
              drags={drags}
              onDragsChange={setDrags}
              walk={walk}
              onWalkChange={changeWalk}
              ticketsByNumber={ticketsByNumber}
              now={now}
              onOpenTicket={onOpenTicket}
              onEnterTask={onEnterTask}
              fullScreen={fullScreen}
              showAllLinks={showAllLinks}
              signalFilter={signalFilter}
              isSeenRef={isSeenRef}
              pointed={pointed}
              onCentred={onCentred}
            />
          )
        ) : (
          <TicketKanban tickets={tickets} taskState={task.state} now={now} onOpen={onOpenTicket} />
        )}
      </ErrorBoundary>
    </section>
  );
}
