import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraph, setOptions } from './forces.ts';
import { easeLooks } from './paint.ts';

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
