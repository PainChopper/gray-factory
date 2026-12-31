import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraph } from './forces.ts';
import { countLine, tipOf, tipPlace } from './tip.ts';

const graphOfThree = () =>
  createGraph({
    tasks: [1, 2, 3].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: [{ id: 'T0001', taskId: 1, role: 'CODER', title: 'Ticket', state: 'DONE' }],
    taskEdges: [{ kind: 'blocks', from: 1, to: 2, weight: 0 }, { kind: 'via', from: 1, to: 3, weight: 5 }],
    ticketEdges: [],
  }, { mode: 'tickets' });

test('the tooltip of a task counts its links by kind, that of a ticket names its task', () => {
  const graph = graphOfThree();
  const [first, second, third] = graph.tasks;
  assert.deepStrictEqual(tipOf(first).lines, ['2 links · 1 direct, 1 through tickets', '1 ticket']);
  assert.deepStrictEqual(tipOf(second).lines, ['1 link · all direct', '0 tickets']);
  assert.deepStrictEqual(tipOf(third).lines, ['1 link · all through tickets', '0 tickets']);
  assert.deepStrictEqual(tipOf(graph.tickets[0]), { number: 'T0001', role: 'CODER', state: 'DONE', title: 'Ticket', lines: ['0 links', '#1 Task 1'], shares: [] });
  assert.deepStrictEqual(tipOf(first).shares, [{ role: 'CODER', count: 1 }]);
});

test('the line of counts names the tickets only when they are shown', () => {
  const counts = { tasks: 89, visible: 60, links: 82, tickets: 374 };
  assert.equal(countLine({ ...counts, mode: 'tasks' }), '60 of 89 tasks, 82 links');
  assert.equal(countLine({ ...counts, mode: 'tickets' }), '60 of 89 tasks, 82 links, 374 tickets');
});

test('the tooltip stands beside its circle and stays inside the window', () => {
  const tip = { w: 200, h: 100 }, stage = { w: 1000, h: 600 };
  const base = { x: 500, y: 300, r: 10, tip, stage, narrow: false, aside: false };
  assert.deepStrictEqual(tipPlace(base), { left: 522, top: 250 });
  assert.deepStrictEqual(tipPlace({ ...base, aside: true }), { left: 278, top: 250 });
  assert.deepStrictEqual(tipPlace({ ...base, x: 950 }), { left: 728, top: 250 });
  assert.deepStrictEqual(tipPlace({ ...base, narrow: true }), { left: 400, top: 178 });
  assert.deepStrictEqual(tipPlace({ ...base, narrow: true, y: 20 }), { left: 400, top: 42 });
});
