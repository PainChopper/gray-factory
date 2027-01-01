import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchDocuments, postReview } from './api';
import { addressOf, findOnBoard, type BoardAddress, type FoundOnBoard } from './boardAddress';
import { AddressMiss } from './components/AddressMiss';
import { AgeLegend } from './components/AgeLegend';
import { BalloonProvider } from './components/Balloon';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GraphWindow } from './components/GraphWindow';
import { partSelector } from './components/pageParts';
import { RoleBox } from './components/RoleBox';
import { ScrollButtons } from './components/ScrollButtons';
import { TaskDetail } from './components/TaskDetail';
import type { DocumentTab } from './components/Markdown';
import { TicketWindow } from './components/TicketWindow';
import { TaskLanes } from './components/TaskLanes';
import { TASK_GRAPH, useSwitch } from './experiments/useSwitch';
import { VisualSettings } from './experiments/VisualSettings';
import { formatMoment } from './age';
import { createGraphMemory } from './task-graph/memory';
import { createPanelMemory } from './task-graph/panels';
import type { Drags } from './layout/regrow';
import { isOpenTicket, ROLES, type BoardSnapshot, type BoardTicket } from './model';
import { graphDressOf, graphLookOf } from './new-year/choice';
import { NewYear } from './new-year/NewYear';
import { useNewYear } from './new-year/useNewYear';
import { NO_SELECTION, dropPointed, enterFolder, followLink, goBack, markCentred, openBlockers, openLink, pickTask, type TaskSelection } from './taskLinks';
import { followTicket, jumpBack, NO_TICKET, openAt, shownEntry, stepBack, switchTab, trailOf } from './ticketNav';
import { createDocumentMemory } from './ticketTexts';
import { useBoardAddress } from './useBoardAddress';
import { useBoardPolling } from './useBoardPolling';
import { useReviews } from './useReviews';

/** What the board holds before the first answer. */
const NOTHING: Pick<BoardSnapshot, 'tasks' | 'tickets' | 'ticketsByTask' | 'links' | 'taskLinks'> = { tasks: [], tickets: [], ticketsByTask: {}, links: [], taskLinks: [] };

export function App() {
  const { snapshot, error, loading, refresh } = useBoardPolling();
  const [selection, setSelection] = useState<TaskSelection>(NO_SELECTION);
  // Counts the moves made by links and by the back button: after each one the selected card is scrolled into its lane's view.
  const [moves, setMoves] = useState(0);
  // Counts the clicks on task cards, a repeated one too: after each one the page is scrolled to the header of the selected task.
  const [picks, setPicks] = useState(0);
  const [nav, setNav] = useState(NO_TICKET);
  // The element of the open ticket window. The browser keeps it above all others, so what lies over it has to be inside.
  const [ticketWindow, setTicketWindow] = useState<HTMLDialogElement | null>(null);
  // The drags of the cards by task: kept here while the page is open, so that they outlive a failure of the task panel.
  const [savedDrags] = useState(() => new Map<number, Drags>());
  const [texts] = useState(() => createDocumentMemory(fetchDocuments));

  const [taskGraph, setTaskGraph] = useSwitch(TASK_GRAPH);
  // The window of the board's own that is open, one at a time.
  const [panel, setPanel] = useState<'settings' | 'graph' | null>(null);
  const closePanel = useCallback(() => setPanel(null), []);
  // Where the circles of the graph were left: its next opening shows them there.
  const [graphMemory] = useState(createGraphMemory);
  // The search and the sliders of the graph, kept beside the places for the same reason.
  const [graphPanels] = useState(createPanelMemory);
  // Switched off in another tab while open.
  if (panel === 'graph' && !taskGraph) setPanel(null);

  const newYear = useNewYear();
  const gear = useRef<HTMLButtonElement>(null);
  // The settings were opened by the link of the New Year balloon: the focus goes back to it.
  const fromBalloon = useRef(false);
  const openSettingsFromBalloon = () => {
    fromBalloon.current = true;
    setPanel('settings');
  };
  // After the window has gone. Not left to the browser: the balloon may have left and come back while the window was open,
  // and then it has a new link; without a balloon the focus goes to the gear.
  useLayoutEffect(() => {
    if (panel !== null || !fromBalloon.current) return;
    fromBalloon.current = false;
    (document.querySelector<HTMLElement>('header .ny-link') ?? gear.current)?.focus({ preventScroll: true });
  }, [panel]);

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
    if (picks > 0) document.querySelector(partSelector('task-header'))?.scrollIntoView();
  }, [picks]);

  const currentNav = shownEntry(nav);

  const openTicket = (ticket: BoardTicket, initialTab: DocumentTab = 'ticket') => setNav(openAt(ticket.ticketId, initialTab));

  const navigateToTicket = useCallback(
    (ticketId: string, tab: DocumentTab = 'ticket') => {
      if (ticketsByNumber.has(ticketId)) setNav((prev) => followTicket(prev, ticketId, tab));
    },
    [ticketsByNumber],
  );

  const goBackInDialog = useCallback(() => setNav(stepBack), []);

  const closeTicket = useCallback(() => setNav(NO_TICKET), []);

  const openedTicket = currentNav && (ticketsByNumber.get(currentNav.ticketId) ?? null);
  const { waiting, settle } = useBoardAddress(addressOf(selection.taskId, selection.pointed?.ticketId ?? null, openedTicket && currentNav), dropTicket, closePanel);
  const found = snapshot && waiting ? findOnBoard(waiting, tasksById, ticketsByNumber) : null;
  /** Shows what an address names: the task with its tree, the ticket in it or in its window. */
  const show = ({ taskId, ticket }: FoundOnBoard) => {
    setNav(ticket?.tab ? openAt(ticket.ticketId, ticket.tab) : NO_TICKET);
    if (taskId !== null) {
      setSelection((prev) => openLink(prev, taskId, ticket?.ticketId ?? null));
      setPicks((count) => count + 1);
      setMoves((count) => count + 1);
    }
  };
  // During the render, so that the board is not drawn without it first; `settle` makes the condition false.
  if (found) {
    settle();
    show(found);
  }

  /** A double click in the graph: the window goes, and the board shows what was clicked as by its address. */
  const openFromGraph = (address: BoardAddress) => {
    closePanel();
    const asked = findOnBoard(address, tasksById, ticketsByNumber); // it may have left the board since the graph was made
    if (asked) show(asked);
  };

  const now = snapshot?.generatedAt ?? new Date().toISOString();
  const selectedTask = selection.taskId === null ? null : (tasksById.get(selection.taskId) ?? null);

  const addressMiss = snapshot && waiting && !found && <AddressMiss address={waiting} onDismiss={settle} />;

  return (
    <BalloonProvider ticketsByNumber={ticketsByNumber} links={links} texts={texts} onNavigateTicket={navigateToTicket} ticketWindow={ticketWindow}>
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
        <button ref={gear} type="button" className="btn ghost icon-btn" aria-label="Visual settings" title="Visual settings" onClick={() => setPanel('settings')}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.9 10.1L21.3 10.5V13.5L18.9 13.9L18.3 15.5L19.6 17.5L17.5 19.6L15.5 18.3L13.9 18.9L13.5 21.3H10.5L10.1 18.9L8.5 18.3L6.5 19.6L4.4 17.5L5.7 15.5L5.1 13.9L2.7 13.5V10.5L5.1 10.1L5.7 8.5L4.4 6.5L6.5 4.4L8.5 5.7L10.1 5.1L10.5 2.7H13.5L13.9 5.1L15.5 5.7L17.5 4.4L19.6 6.5L18.3 8.5Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
        <AgeLegend />
        {newYear && <NewYear {...newYear} onSettings={openSettingsFromBalloon} covered={panel === 'graph'} />}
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
              <div className="h-row">
                <h2 className="h">Tasks by state</h2>
                {taskGraph && (
                  <button type="button" className="btn ghost icon-btn" onClick={() => setPanel('graph')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M7 8L10.5 15.5M8.5 6L15.5 7M17 10L13.5 15.5" />
                      <circle cx="6" cy="5.5" r="2.8" />
                      <circle cx="18" cy="7.5" r="2.8" />
                      <circle cx="12" cy="18" r="2.8" />
                    </svg>
                    Graph
                  </button>
                )}
              </div>
              <TaskLanes snapshot={snapshot} ticketsOf={ticketsOf} blockersOf={blockersOf} selectedTaskId={selection.taskId} onSelect={selectTask} moves={moves} />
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
                windowOpen={openedTicket !== null || panel !== null}
                savedDrags={savedDrags}
                reviews={reviews}
                pointed={selection.pointed}
                onCentred={onCentred}
              />
            </ErrorBoundary>
          </>
        )}
      </main>
      <ScrollButtons />
      {panel === 'settings' && (
        <ErrorBoundary part="the settings" resetKeys={[snapshot]} onClose={closePanel}>
          <VisualSettings taskGraph={taskGraph} onTaskGraph={setTaskGraph} newYear={newYear} onClose={closePanel} />
        </ErrorBoundary>
      )}
      {panel === 'graph' && snapshot && (
        <ErrorBoundary part="the graph window" resetKeys={[snapshot]} onClose={closePanel}>
          <GraphWindow board={snapshot} memory={graphMemory} panels={graphPanels} look={graphLookOf(newYear)} dress={graphDressOf(newYear)} onOpen={openFromGraph} onClose={closePanel} />
        </ErrorBoundary>
      )}
      {ticketWindow ? createPortal(addressMiss, ticketWindow) : addressMiss}
      {openedTicket && currentNav && (
        <ErrorBoundary part="the ticket window" resetKeys={[snapshot, currentNav]} onClose={closeTicket}>
          <TicketWindow
            ref={setTicketWindow}
            ticket={openedTicket}
            texts={texts}
            tab={currentNav.tab}
            onTabChange={(tab) => setNav((prev) => switchTab(prev, tab))}
            history={trailOf(nav)}
            canGoBack={nav.index > 0}
            onGoBack={goBackInDialog}
            onSelectHistory={(index) => setNav((prev) => jumpBack(prev, index))}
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
