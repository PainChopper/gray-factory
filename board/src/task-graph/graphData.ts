import type { BoardSnapshot, Role, TaskState, TicketState } from '../model.ts';

export interface GraphTask {
  id: number;
  title: string;
  state: TaskState;
}

export interface GraphTicket {
  id: string;
  taskId: number;
  role: Role;
  title: string;
  state: TicketState;
}

/** `weight`: the number of links between the tickets of the two tasks. */
export interface TaskEdge {
  kind: 'blocks' | 'related' | 'via';
  from: number;
  to: number;
  weight: number;
}

export interface TicketEdge {
  from: string;
  to: string;
}

/** What the graph is drawn from. Everything is in the order of the board. */
export interface GraphData {
  tasks: GraphTask[];
  tickets: GraphTicket[];
  /** One edge for a pair of tasks: their own link, or else `via` for the links of their tickets. */
  taskEdges: TaskEdge[];
  ticketEdges: TicketEdge[];
}

const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** A ticket whose task is not on the board is left out, and so is every link with an end that is left out. */
export function graphData({ tasks, tickets, links, taskLinks }: Pick<BoardSnapshot, 'tasks' | 'tickets' | 'links' | 'taskLinks'>): GraphData {
  const taskIds = new Set(tasks.map((task) => task.id));
  const shown = tickets.filter((ticket) => taskIds.has(ticket.taskId));
  const taskOfTicket = new Map(shown.map((ticket) => [ticket.ticketId, ticket.taskId]));

  const pairs = new Map<string, TaskEdge>();
  for (const { kind, fromTaskId, toTaskId } of taskLinks) {
    if (!taskIds.has(fromTaskId) || !taskIds.has(toTaskId)) continue;
    pairs.set(pairKey(fromTaskId, toTaskId), { kind: kind === 'BLOCKS' ? 'blocks' : 'related', from: fromTaskId, to: toTaskId, weight: 0 });
  }

  const ticketEdges: TicketEdge[] = [];
  for (const { from, to } of links) {
    const fromTask = taskOfTicket.get(from);
    const toTask = taskOfTicket.get(to);
    if (fromTask === undefined || toTask === undefined) continue;
    ticketEdges.push({ from, to });
    if (fromTask === toTask) continue;
    const key = pairKey(fromTask, toTask);
    const edge = pairs.get(key) ?? { kind: 'via' as const, from: fromTask, to: toTask, weight: 0 };
    edge.weight++;
    pairs.set(key, edge);
  }

  return {
    tasks: tasks.map(({ id, title, state }) => ({ id, title, state })),
    tickets: shown.map(({ ticketId, taskId, role, name, state }) => ({ id: ticketId, taskId, role, title: name, state })),
    taskEdges: [...pairs.values()],
    ticketEdges,
  };
}
