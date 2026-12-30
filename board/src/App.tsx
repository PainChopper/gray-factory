import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchDocuments, postReview } from './api';
import { addressOf, findOnBoard } from './boardAddress';
import { AddressMiss } from './components/AddressMiss';
import { AgeLegend } from './components/AgeLegend';
import { BalloonProvider } from './components/Balloon';
import { ErrorBoundary } from './components/ErrorBoundary';
import { partSelector } from './components/pageParts';
import { RoleBox } from './components/RoleBox';
import { ScrollButtons } from './components/ScrollButtons';
import { TaskDetail } from './components/TaskDetail';
import type { DocumentTab } from './components/Markdown';
import { TicketWindow } from './components/TicketWindow';
import { TaskLanes } from './components/TaskLanes';
import { formatMoment } from './age';
import type { Drags } from './layout/regrow';
import { isOpenTicket, ROLES, type BoardSnapshot, type BoardTicket } from './model';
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
  const { waiting, settle } = useBoardAddress(addressOf(selection.taskId, selection.pointed?.ticketId ?? null, openedTicket && currentNav), dropTicket);
  const found = snapshot && waiting ? findOnBoard(waiting, tasksById, ticketsByNumber) : null;
  // During the render, so that the board is not drawn without it first; `settle` makes the condition false.
  if (found) {
    const { taskId, ticket } = found;
    settle();
    setNav(ticket?.tab ? openAt(ticket.ticketId, ticket.tab) : NO_TICKET);
    if (taskId !== null) {
      setSelection((prev) => openLink(prev, taskId, ticket?.ticketId ?? null));
      setPicks((count) => count + 1);
      setMoves((count) => count + 1);
    }
  }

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
                ticketDialogOpen={openedTicket !== null}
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
