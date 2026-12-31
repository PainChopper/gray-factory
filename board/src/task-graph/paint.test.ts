import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraph, setOptions } from './forces.ts';
import { createPainter, drawGraph, easeLooks } from './paint.ts';

const graphOfTwo = () =>
  createGraph({
    tasks: [1, 2].map((id) => ({ id, title: 'Task', state: 'NEW' })),
    tickets: [1, 2].map((id) => ({ id: `T${id}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' })),
    taskEdges: [{ kind: 'via', from: 1, to: 2, weight: 5 }],
    ticketEdges: [{ from: 'T1', to: 'T2' }],
  });

test('what is shown comes in step by step and ends exactly at its goal', () => {
  const graph = graphOfTwo();
  const [task] = graph.tasks;
  assert.equal(easeLooks(graph, .5, .5), true);
  assert.equal(task.vis, .5);
  for (let i = 0; i < 40 && easeLooks(graph, .5, .5); i++);
  assert.equal(easeLooks(graph, .5, .5), false);
  assert.equal(task.vis, 1);
  assert.equal(task.r, task.rTo);
});

test('with the tickets shown, the link through tickets fades out and theirs comes in', () => {
  const graph = graphOfTwo();
  easeLooks(graph, 1, 1);
  const edge = (kind: 'via' | 'ticket') => graph.edges.find((e) => e.kind === kind)!;
  assert.deepStrictEqual([edge('via').vis, edge('ticket').vis], [1, 0]);
  setOptions(graph, { mode: 'tickets' });
  easeLooks(graph, 1, 1);
  assert.deepStrictEqual([edge('via').vis, edge('ticket').vis], [0, 1]);
});

test('a name fades out at its place and then comes in at the next one', () => {
  const graph = graphOfTwo();
  const [task] = graph.tasks;
  task.labelTo = 1;
  easeLooks(graph, 1, 1);
  task.labelTo = 0;
  task.next = { side: 2, strength: .8 };
  easeLooks(graph, 1, 1);
  assert.deepStrictEqual([task.side, task.labelA], [0, 0]);
  easeLooks(graph, 1, 1);
  assert.deepStrictEqual([task.side, task.labelTo, task.next], [2, .8, null]);
});

test('a change of the colouring comes in step by step and moves no circle', () => {
  const graph = graphOfTwo();
  easeLooks(graph, 1, 1);
  const places = () => graph.nodes.map((n) => [n.x, n.y, n.rTo]);
  const before = places();
  setOptions(graph, { color: 'role' });
  assert.equal(easeLooks(graph, .5, .5), true);
  assert.deepStrictEqual(graph.tint, { role: .5, blend: 0 });
  setOptions(graph, { color: 'blend' });
  easeLooks(graph, 1, 1);
  assert.deepStrictEqual(graph.tint, { role: 0, blend: 1 });
  assert.deepStrictEqual(places(), before);
  assert.equal(graph.heat, 0);
  assert.deepStrictEqual(createGraph({ tasks: [], tickets: [], taskEdges: [], ticketEdges: [] }, { color: 'role' }).tint, { role: 1, blend: 0 });
});

const standsFor = <T>(value: object, part: string): value is T & object => part in value;

/** A 2d context that draws nothing and, like that of a browser, refuses a negative radius. */
function strictContext() {
  const own: Record<string | symbol, unknown> = {
    arc: (_x: number, _y: number, r: number) => { if (r < 0) throw new Error(`negative radius ${r}`); },
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    ellipse: (_x: number, _y: number, rx: number, ry: number) => { if (rx < 0 || ry < 0) throw new Error('negative radius'); },
  };
  const context = new Proxy(own, { get: (o, key) => (key in o ? o[key] : () => {}) });
  assert.ok(standsFor<CanvasRenderingContext2D>(context, 'arc'));
  return context;
}

test('a circle that only begins to show is drawn under the pointer in every colouring', () => {
  const canvas = { width: 0, height: 0, getContext: strictContext };
  assert.ok(standsFor<HTMLCanvasElement>(canvas, 'getContext'));
  for (const color of ['state', 'role', 'blend'] as const) {
    for (const mode of ['tasks', 'tickets'] as const) {
      const graph = createGraph({
        tasks: [{ id: 1, title: 'Task', state: 'NEW' }],
        tickets: [{ id: 'T1', taskId: 1, role: 'CODER', title: 'Ticket', state: 'NEW' }],
        taskEdges: [], ticketEdges: [],
      }, { color, mode, alone: true });
      // Every size from the smallest that is drawn: the radius in the window is `r * vis * k`.
      for (const node of graph.liveNodes) {
        graph.focus = node;
        node.x = node.px = node.y = node.py = 100;
        for (let r = .3; r < 3; r += .1) {
          node.r = r; node.vis = 1;
          for (const look of [null, 'snow', 'warm'] as const) drawGraph(createPainter(strictContext(), 1, () => canvas), graph, { cam: { x: 0, y: 0, k: 1 }, width: 200, height: 200, part: 1, still: true, look, grid: null });
        }
      }
    }
  }
});
