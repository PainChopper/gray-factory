import type { BoardSnapshot } from '../model';
import { graphData } from './graphData';
import { stubGraph } from './stubGraph';

const SIZE = 1000;
const RING = 420;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** A placeholder for the graph: the linked tasks around a circle, their links as straight lines. */
export function TaskGraph({ board }: { board: BoardSnapshot }) {
  const data = graphData(board);
  const { tasks, edges } = stubGraph(data);
  const places = new Map(
    tasks.map((task, i) => {
      const angle = (2 * Math.PI * i) / tasks.length - Math.PI / 2;
      return [task.id, { cos: Math.cos(angle), sin: Math.sin(angle) }];
    }),
  );
  const at = (id: number, radius: number) => {
    const { cos, sin } = places.get(id)!; // an edge is drawn only between tasks that have a place
    return { x: SIZE / 2 + radius * cos, y: SIZE / 2 + radius * sin };
  };

  return (
    <>
      <svg className="graph-picture" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Tasks and the links between them">
        {edges.map(({ kind, from, to }) => {
          const a = at(from, RING);
          const b = at(to, RING);
          return <line key={`${from}-${to}`} className="graph-edge" data-kind={kind} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
        {tasks.map(({ id, title, state }) => {
          const node = at(id, RING);
          const label = at(id, RING + 30);
          return (
            <g key={id} className="graph-task" data-st={state}>
              <title>{`#${id} ${title} (${state})`}</title>
              <circle cx={node.x} cy={node.y} r="10" />
              <text x={label.x} y={label.y}>
                #{id}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="graph-count">
        {tasks.length} of {plural(data.tasks.length, 'task')}, {plural(edges.length, 'link')}
      </div>
    </>
  );
}
