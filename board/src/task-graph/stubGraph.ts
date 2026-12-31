import type { GraphData, GraphTask, TaskEdge } from './graphData.ts';

/** A pair of tasks with no link of their own is joined from this many links between their tickets. */
const LINKS_THROUGH_TICKETS_FROM = 4;

/** What the placeholder draws and counts: the edges above the threshold and the tasks that have one. */
export function stubGraph({ tasks, taskEdges }: GraphData): { tasks: GraphTask[]; edges: TaskEdge[] } {
  const edges = taskEdges.filter((edge) => edge.kind !== 'via' || edge.weight >= LINKS_THROUGH_TICKETS_FROM);
  const linked = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
  return { tasks: tasks.filter((task) => linked.has(task.id)), edges };
}
