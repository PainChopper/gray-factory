import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { keepUnchanged } from './answers';
import { fetchBoard, fetchDocuments, postReview } from './api';
import { addressOf, findOnBoard } from './boardAddress';
import { AddressMiss } from './components/AddressMiss';
import { AgeLegend } from './components/AgeLegend';
import { BalloonProvider } from './components/Balloon';
import { ErrorBoundary } from './components/ErrorBoundary';
import { computeLaneGridTemplate, toggleLaneExpand, type ExpandedLane, type LaneExpandMode } from './components/laneWidth';
import { revealSelectedCard } from './components/revealCard';
import { RoleBox } from './components/RoleBox';
import { ScrollButtons } from './components/ScrollButtons';
import { TaskDetail } from './components/TaskDetail';
import type { DocumentTab } from './components/Markdown';
import type { TicketHistoryEntry } from './components/TicketDialog';
import { TicketWindow } from './components/TicketWindow';
import { TaskLane } from './components/TaskLane';
import { formatMoment } from './age';
import { isOpenTicket, ROLES, TASK_STATES, type BoardSnapshot, type BoardTask, type BoardTicket, type TaskState } from './model';
import { NO_SELECTION, dropPointed, enterFolder, followLink, goBack, markCentred, openBlockers, openLink, pickTask, type TaskSelection } from './taskLinks';
import { createDocumentMemory } from './ticketTexts';
import { useBoardAddress } from './useBoardAddress';
import { useReviews } from './useReviews';

/** What the board holds before the first answer. */
const NOTHING: Pick<BoardSnapshot, 'tasks' | 'tickets' | 'ticketsByTask' | 'links' | 'taskLinks'> = { tasks: [], tickets: [], ticketsByTask: {}, links: [], taskLinks: [] };

export function App() {
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selection, setSelection] = useState<TaskSelection>(NO_SELECTION);
  // Counts the moves made by links and by the back button: after each one the selected card is scrolled into its lane's view.
  const [moves, setMoves] = useState(0);
  // Counts the clicks on task cards, a repeated one too: after each one the page is scrolled to the header of the selected task.
  const [picks, setPicks] = useState(0);
  const lanesRef = useRef<HTMLDivElement>(null);
  const [expandedLane, setExpandedLane] = useState<ExpandedLane>(null);
  const [nav, setNav] = useState<{ stack: TicketHistoryEntry[]; index: number }>({ stack: [], index: -1 });
  const [texts] = useState(() => createDocumentMemory(fetchDocuments));

  const requestsInFlight = useRef(0);
  const lastRequest = useRef(0);

  // Reads the board; a new request is not started while another is still running, unless `atOnce` is set.
  // Only the answer to the latest request is shown: an older one may hold the board as it was before a write.
  const refresh = useCallback(async (atOnce = false) => {
    if (requestsInFlight.current > 0 && !atOnce) {
      return;
    }
    const request = ++lastRequest.current;
    requestsInFlight.current++;
    setLoading(true);
    try {
      const board = await fetchBoard();
      if (request === lastRequest.current) {
        setSnapshot((before) => keepUnchanged(before, board));
        setError(null);
      }
    } catch (failure) {
      if (request === lastRequest.current) {
        setError(failure instanceof Error ? failure.message : String(failure));
      }
    } finally {
      requestsInFlight.current--;
      setLoading(requestsInFlight.current > 0);
    }
  }, []);

  const reviews = useReviews(postReview, () => void refresh(true));
  const { leave } = reviews;
  useEffect(() => leave(), [selection.taskId, leave]);

  // A file dropped past the note form must not replace the board: the browser would open it and the draft would be lost.
  useEffect(() => {
    const refuse = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', refuse);
    window.addEventListener('drop', refuse);
    return () => {
      window.removeEventListener('dragover', refuse);
      window.removeEventListener('drop', refuse);
    };
  }, []);

  // Polls the board every 5 s while the tab is visible, and reads it at once when the tab becomes visible again.
  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    poll();
    const timer = window.setInterval(poll, 5000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [refresh]);

  // Each of them stays the same object until a poll brings a change: the tree is computed from them.
  const { tasks, tickets, ticketsByTask, links, taskLinks } = snapshot ?? NOTHING;
  const ticketsByNumber = useMemo(() => new Map(tickets.map((ticket) => [ticket.ticketId, ticket])), [tickets]);
  const ticketsOf = useCallback(
    (taskId: number): BoardTicket[] => (ticketsByTask[String(taskId)] ?? []).flatMap((id) => ticketsByNumber.get(id) ?? []),
    [ticketsByTask, ticketsByNumber],
  );
  const selectedTickets = useMemo(() => (selection.taskId === null ? [] : ticketsOf(selection.taskId)), [selection.taskId, ticketsOf]);
  const taskStates = useMemo(() => new Map(tasks.map((task) => [task.id, task.state])), [tasks]);
  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const blockersOf = (taskId: number) => openBlockers(taskId, taskLinks, tasksById);

  const selectTask = (taskId: number) => {
    setSelection((prev) => pickTask(prev, taskId));
    setPicks((count) => count + 1);
  };

  const enterTask = (taskId: number) => {
    setSelection((prev) => enterFolder(prev, taskId));
    setPicks((count) => count + 1);
  };

  const openTask = (taskId: number) => {
    setSelection((prev) => followLink(prev, taskId));
    setMoves((count) => count + 1);
  };

  const backToTask = () => {
    setSelection(goBack);
    setMoves((count) => count + 1);
  };

  const onCentred = useCallback(() => setSelection(markCentred), []);

  const dropTicket = useCallback(() => setSelection(dropPointed), []);

  useLayoutEffect(() => {
    if (moves > 0 && lanesRef.current) revealSelectedCard(lanesRef.current);
  }, [moves]);

  useLayoutEffect(() => {
    if (picks > 0) document.querySelector('.d-head')?.scrollIntoView();
  }, [picks]);

  const currentNav = nav.index >= 0 && nav.index < nav.stack.length ? nav.stack[nav.index] : null;

  const openTicket = (ticket: BoardTicket, initialTab: DocumentTab = 'ticket') => {
    setNav({ stack: [{ ticketId: ticket.ticketId, tab: initialTab }], index: 0 });
  };

  const navigateToTicket = useCallback(
    (ticketId: string, tab: DocumentTab = 'ticket') => {
      if (!ticketsByNumber.has(ticketId)) return;
      setNav((prev) => {
        const base = prev.index >= 0 ? prev.stack.slice(0, prev.index + 1) : [];
        return { stack: [...base, { ticketId, tab }], index: base.length };
      });
    },
    [ticketsByNumber],
  );

  const goBackInDialog = useCallback(() => {
    setNav((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev));
  }, []);

  const selectHistoryIndex = (index: number) => {
    setNav((prev) => (index >= 0 && index <= prev.index ? { ...prev, index } : prev));
  };

  const changeDialogTab = (tab: DocumentTab) => {
    setNav((prev) =>
      prev.index >= 0 && prev.index < prev.stack.length
        ? { ...prev, stack: prev.stack.map((entry, idx) => (idx === prev.index ? { ...entry, tab } : entry)) }
        : prev,
    );
  };

  const closeTicket = useCallback(() => {
    setNav({ stack: [], index: -1 });
  }, []);

  const openedTicket = currentNav && (ticketsByNumber.get(currentNav.ticketId) ?? null);
  const { waiting, settle } = useBoardAddress(addressOf(selection.taskId, selection.pointed?.ticketId ?? null, openedTicket && currentNav), dropTicket);
  const found = snapshot && waiting ? findOnBoard(waiting, tasksById, ticketsByNumber) : null;
  // During the render, so that the board is not drawn without it first; `settle` makes the condition false.
  if (found) {
    const { taskId, ticket } = found;
    settle();
    setNav(ticket?.tab ? { stack: [{ ticketId: ticket.ticketId, tab: ticket.tab }], index: 0 } : { stack: [], index: -1 });
    if (taskId !== null) {
      setSelection((prev) => openLink(prev, taskId, ticket?.ticketId ?? null));
      setPicks((count) => count + 1);
      setMoves((count) => count + 1);
    }
  }
  const dialogHistory = nav.index >= 0 ? nav.stack.slice(0, nav.index + 1) : [];

  const toggleExpandLane = (state: TaskState, mode: LaneExpandMode) => setExpandedLane((prev) => toggleLaneExpand(prev, state, mode));
  const restoreLaneWidth = () => setExpandedLane(null);

  const tasksByState = useMemo(() => {
    const grouped: Record<TaskState, BoardTask[]> = {
      NEW: [],
      IN_PROGRESS: [],
      PAUSED: [],
      BLOCKED: [],
      IN_REVIEW: [],
      DONE: [],
      CANCELLED: [],
    };
    for (const task of tasks) {
      grouped[task.state].push(task);
    }
    return grouped;
  }, [tasks]);

  const laneLayout = useMemo(
    () =>
      computeLaneGridTemplate(
        TASK_STATES.map((state) => ({ state, count: tasksByState[state].length })),
        expandedLane,
      ),
    [tasksByState, expandedLane],
  );

  const now = snapshot?.generatedAt ?? new Date().toISOString();
  const selectedTask = selection.taskId === null ? null : (tasksById.get(selection.taskId) ?? null);

  return (
    <BalloonProvider ticketsByNumber={ticketsByNumber} links={links} texts={texts} onNavigateTicket={navigateToTicket}>
      <header className="top">
        <h1>Board</h1>
        <span className="source">
          {snapshot && (
            <>
              <b>Database:</b> <code>{snapshot.databasePath}</code> &middot; read {formatMoment(snapshot.generatedAt)}
            </>
          )}
          {error !== null && <span className="stale-mark"> &middot; last update failed, data may be out of date</span>}
        </span>
        <button type="button" className="btn ghost" disabled={loading} onClick={() => void refresh()}>
          {loading ? 'Loading\u2026' : 'Refresh'}
        </button>
        <AgeLegend />
      </header>
      <main>
        {error !== null && <div className="error">Cannot read the board: {error}</div>}
        {snapshot && (
          <>
            <div>
              <h2 className="h">Open tickets by role</h2>
              <div id="roles">
                {ROLES.map((role) => (
                  <ErrorBoundary key={role} part={`the tickets of ${role}`} resetKeys={[snapshot]}>
                    <RoleBox role={role} tickets={tickets.filter((ticket) => ticket.role === role && isOpenTicket(ticket))} now={now} taskStates={taskStates} onOpen={openTicket} />
                  </ErrorBoundary>
                ))}
              </div>
            </div>
            <div>
              <h2 className="h">Tasks by state</h2>
              <div id="lanes" ref={lanesRef} style={{ gridTemplateColumns: laneLayout.gridTemplateColumns }}>
                {TASK_STATES.map((state) => {
                  const layout = laneLayout.byState[state];
                  return (
                    <ErrorBoundary key={state} part={`the column ${state}`} resetKeys={[snapshot]}>
                      <TaskLane
                        state={state}
                        tasks={tasksByState[state]}
                        ticketsOf={ticketsOf}
                        blockersOf={blockersOf}
                        now={now}
                        selectedTaskId={selection.taskId}
                        onSelect={selectTask}
                        expandMode={layout?.isExpanded ? expandedLane?.mode ?? null : null}
                        compressed={layout?.compressed ?? false}
                        onToggleExpand={toggleExpandLane}
                        onRestoreWidth={restoreLaneWidth}
                      />
                    </ErrorBoundary>
                  );
                })}
              </div>
            </div>
            <ErrorBoundary part="the task" resetKeys={[snapshot, selection.taskId]}>
              <TaskDetail
                task={selectedTask}
                tickets={selectedTickets}
                links={links}
                taskLinks={taskLinks}
                tasksById={tasksById}
                onOpenTask={openTask}
                onEnterTask={enterTask}
                canvas={selection.canvas}
                backTaskId={selection.back.at(-1) ?? null}
                onBack={backToTask}
                ticketsByNumber={ticketsByNumber}
                now={now}
                onOpenTicket={openTicket}
                ticketDialogOpen={openedTicket !== null}
                reviews={reviews}
                pointed={selection.pointed}
                onCentred={onCentred}
              />
            </ErrorBoundary>
          </>
        )}
      </main>
      <ScrollButtons />
      {snapshot && waiting && !found && <AddressMiss address={waiting} onDismiss={settle} />}
      {openedTicket && currentNav && (
        <ErrorBoundary part="the ticket window" resetKeys={[snapshot, currentNav]} onClose={closeTicket}>
          <TicketWindow
            ticket={openedTicket}
            texts={texts}
            tab={currentNav.tab}
            onTabChange={changeDialogTab}
            history={dialogHistory}
            canGoBack={nav.index > 0}
            onGoBack={goBackInDialog}
            onSelectHistory={selectHistoryIndex}
            onNavigateTicket={navigateToTicket}
            ticketsByNumber={ticketsByNumber}
            links={links}
            onClose={closeTicket}
          />
        </ErrorBoundary>
      )}
    </BalloonProvider>
  );
}
