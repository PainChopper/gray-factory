import { useEffect, useMemo, useState } from 'react';
import { NO_DRAGS, type Drags } from '../layout/regrow';
import { changeWalk, followBoard, openTree, readSource } from '../layout/taskTree';
import type { BoardTask, BoardTicket, TicketLink } from '../model';
import type { Pointed } from '../taskLinks';
import { ErrorBoundary } from './ErrorBoundary';
import type { DocumentTab } from './Markdown';
import { TicketKanban } from './TicketKanban';
import { TicketTreeView, type SignalFilter } from './TicketTreeView';
import { isInSight, type ViewportSize, type ViewTransform } from './treeViewportMath';

export type TaskViewMode = 'tree' | 'kanban';

interface TaskTicketsProps {
  task: BoardTask;
  tickets: BoardTicket[];
  links: readonly TicketLink[];
  tasksById: ReadonlyMap<number, BoardTask>;
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  now: string;
  mode: TaskViewMode;
  fullScreen: boolean;
  showAllLinks: boolean;
  signalFilter: SignalFilter;
  /** The drags of the cards by task. */
  savedDrags: Map<number, Drags>;
  onOpenTicket: (ticket: BoardTicket, initialTab?: DocumentTab) => void;
  onEnterTask: (taskId: number) => void;
  pointed: Pointed | undefined;
  onCentred: () => void;
}

/** The tickets of the selected task as a tree or as a kanban. The tree follows the board in both modes. */
export function TaskTickets({
  task,
  tickets,
  links,
  tasksById,
  ticketsByNumber,
  now,
  mode,
  fullScreen,
  showAllLinks,
  signalFilter,
  savedDrags,
  onOpenTicket,
  onEnterTask,
  pointed,
  onCentred,
}: TaskTicketsProps) {
  // The view is kept here, not in the tree that draws it: which cards are in sight decides where a changed tree is put.
  const [view, setView] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const [viewport, setViewport] = useState<ViewportSize | null>(null);

  const source = useMemo(() => readSource(task.id, tickets.map((ticket) => ticket.ticketId), links), [task.id, tickets, links]);
  const drags = savedDrags.get(task.id) ?? NO_DRAGS;
  const [tree, setTree] = useState(() => openTree(source, drags));
  const followed = followBoard(tree, source, {
    savedDrags: drags,
    taskOf: (id) => ticketsByNumber.get(id)?.taskId,
    isSeen: viewport === null ? undefined : (card) => isInSight(view, viewport, card),
  });
  // During the render, so that new tickets are never drawn with the old tree; a tree that has followed stays the same.
  if (followed !== tree) setTree(followed);

  useEffect(() => {
    savedDrags.set(tree.taskId, tree.drags);
  }, [savedDrags, tree.taskId, tree.drags]);

  // A boundary of its own: a card that fails leaves the dragged cards and the called tickets.
  return (
    <ErrorBoundary part="the tickets of the task" resetKeys={[task, tickets, links, mode, showAllLinks]}>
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
            drags={tree.drags}
            onDragsChange={(next) => setTree((cur) => ({ ...cur, drags: next }))}
            walk={tree.walk}
            onWalkChange={(next) => setTree((cur) => changeWalk(cur, next, source))}
            ticketsByNumber={ticketsByNumber}
            now={now}
            onOpenTicket={onOpenTicket}
            onEnterTask={onEnterTask}
            fullScreen={fullScreen}
            showAllLinks={showAllLinks}
            signalFilter={signalFilter}
            view={view}
            onViewChange={setView}
            onViewportChange={setViewport}
            pointed={pointed}
            onCentred={onCentred}
          />
        )
      ) : (
        <TicketKanban tickets={tickets} taskState={task.state} now={now} onOpen={onOpenTicket} />
      )}
    </ErrorBoundary>
  );
}
