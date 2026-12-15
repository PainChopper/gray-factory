import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchBoard, fetchDocuments } from './api';
import { AgeLegend } from './components/AgeLegend';
import { RoleBox } from './components/RoleBox';
import { TaskDetail } from './components/TaskDetail';
import { TicketDialog } from './components/TicketDialog';
import { TaskLane } from './components/TaskLane';
import { UnassignedTickets } from './components/UnassignedTickets';
import { formatMoment } from './age';
import { isOpenTicket, ROLES, TASK_STATES, type BoardSnapshot, type BoardTicket, type TicketDocuments } from './model';

export function App() {
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<TicketDocuments | null>(null);
  const [documentsError, setDocumentsError] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      setSnapshot(await fetchBoard(signal));
      setError(null);
    } catch (failure) {
      if (!signal?.aborted) {
        setError(failure instanceof Error ? failure.message : String(failure));
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const ticketsByNumber = useMemo(
    () => new Map<string, BoardTicket>((snapshot?.tickets ?? []).map((ticket) => [ticket.ticketId, ticket])),
    [snapshot],
  );
  const ticketsOf = useCallback(
    (taskId: number): BoardTicket[] =>
      (snapshot?.ticketsByTask[String(taskId)] ?? []).flatMap((id) => ticketsByNumber.get(id) ?? []),
    [snapshot, ticketsByNumber],
  );

  const openTicket = useCallback((ticket: BoardTicket) => setOpenTicketId(ticket.ticketId), []);
  const closeTicket = useCallback(() => setOpenTicketId(null), []);

  useEffect(() => {
    setDocuments(null);
    setDocumentsError(null);
    if (openTicketId === null) {
      return;
    }
    const controller = new AbortController();
    fetchDocuments(openTicketId, controller.signal).then(
      setDocuments,
      (failure: unknown) => {
        if (!controller.signal.aborted) {
          setDocumentsError(failure instanceof Error ? failure.message : String(failure));
        }
      },
    );
    return () => controller.abort();
  }, [openTicketId]);

  const openedTicket = openTicketId === null ? null : (ticketsByNumber.get(openTicketId) ?? null);

  const now = snapshot?.generatedAt ?? new Date().toISOString();
  const tickets = snapshot?.tickets ?? [];
  const selectedTask = snapshot?.tasks.find((task) => task.id === selectedTaskId) ?? null;

  return (
    <>
      <header className="top">
        <h1>Board</h1>
        <span className="source">
          {snapshot && (
            <>
              <b>Database:</b> <code>{snapshot.databasePath}</code> &middot; read {formatMoment(snapshot.generatedAt)}
            </>
          )}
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
                  <RoleBox key={role} role={role} tickets={tickets.filter((ticket) => ticket.role === role && isOpenTicket(ticket))} now={now} onOpen={openTicket} />
                ))}
              </div>
            </div>
            <div>
              <h2 className="h">Tasks by state</h2>
              <div id="lanes">
                {TASK_STATES.map((state) => (
                  <TaskLane
                    key={state}
                    state={state}
                    tasks={snapshot.tasks.filter((task) => task.state === state)}
                    ticketsOf={ticketsOf}
                    now={now}
                    selectedTaskId={selectedTaskId}
                    onSelect={setSelectedTaskId}
                  />
                ))}
              </div>
            </div>
            <div className="under">
              <section>
                <TaskDetail task={selectedTask} tickets={selectedTask ? ticketsOf(selectedTask.id) : []} now={now} onOpenTicket={openTicket} />
              </section>
              <section>
                <UnassignedTickets
                  tickets={tickets.filter((ticket) => ticket.taskId === null)}
                  now={now}
                  showClosed={showClosed}
                  onShowClosedChange={setShowClosed}
                  onOpenTicket={openTicket}
                />
              </section>
            </div>
          </>
        )}
      </main>
      {openedTicket && (
        <TicketDialog key={openedTicket.ticketId} ticket={openedTicket} documents={documents} error={documentsError} onClose={closeTicket} />
      )}
    </>
  );
}
