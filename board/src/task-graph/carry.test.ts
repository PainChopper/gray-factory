import assert from 'node:assert/strict';
import test from 'node:test';
import { carryOver, layoutOf, recall } from './carry.ts';
import { createGraph, foldIn, isHot, light, startLayout, tick, type Graph, lightRole } from './forces.ts';
import type { GraphData } from './graphData.ts';

const size = { w: 1200, h: 800 };

/** Forty tasks in a few hubs, two tickets each. */
function data(count = 40): GraphData {
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  return {
    tasks: ids.map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: ids.flatMap((id) => [0, 1].map((i) => ({ id: `T${id}-${i}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' }))),
    taskEdges: ids.slice(1).map((id) => ({ kind: 'related', from: (id % 4) + 1 === id ? 1 : (id % 4) + 1, to: id, weight: 0 })),
    ticketEdges: [],
  };
}

/** A graph as it stands after its opening motion. */
function laidOut(of: GraphData, mode: 'tasks' | 'tickets' = 'tasks') {
  const graph = createGraph(of, { mode });
  startLayout(graph, size);
  foldIn(graph);
  rest(graph);
  return graph;
}

function rest(graph: Graph) {
  for (let i = 0; isHot(graph); i++) {
    assert.ok(i < 1000, 'the graph has not cooled down');
    tick(graph, size);
  }
}

const placesOf = (graph: Graph) => new Map(graph.liveNodes.map((n) => [String(n.id), [n.x, n.y]]));
/** How far the circles that were there before have gone. */
const shifts = (before: Map<string, number[]>, graph: Graph) =>
  graph.liveNodes.flatMap((n) => {
    const was = before.get(String(n.id));
    return was ? [Math.hypot(n.x - was[0], n.y - was[1])] : [];
  }).sort((a, b) => a - b);

test('other titles, states and line weights leave the forces asleep and the circles in place', () => {
  const graph = laidOut(data(), 'tickets');
  const next = data();
  next.tasks[3] = { id: 4, title: 'Renamed', state: 'DONE' };
  next.taskEdges[0].weight = 9;
  const carried = carryOver(graph, next).graph;
  assert.equal(isHot(carried), false);
  assert.deepStrictEqual(placesOf(carried), placesOf(graph));
  assert.equal(carried.tasks[3].title, 'Renamed');
});

test('a new linked task stands beside its neighbour and moves the others a little', () => {
  const graph = laidOut(data());
  const before = placesOf(graph);
  const carried = carryOver(graph, data(41)).graph;
  assert.equal(carried.heat, .1);
  rest(carried);
  const moved = shifts(before, carried);
  assert.equal(moved.length, 40);
  // A bound of this sample, far under what a layout anew would move; the recorded board is measured in the browser.
  assert.ok(moved[20] < 20, `the median shift is ${moved[20]}`);
  const fresh = carried.tasks[40], hub = carried.tasks[fresh.id % 4];
  assert.ok(Math.hypot(fresh.x - hub.x, fresh.y - hub.y) < 200);
});

test('a task that is gone takes nothing else away', () => {
  const graph = laidOut(data());
  const before = placesOf(graph);
  const { graph: carried, find } = carryOver(graph, data(39));
  rest(carried);
  assert.equal(find(graph.tasks[39]), null);
  const moved = shifts(before, carried);
  assert.equal(moved.length, 39);
  assert.ok(moved[19] < 20, `the median shift is ${moved[19]}`);
});

test('a new ticket comes out of its task in the view with the tickets, and moves nothing in the view without', () => {
  const next = data();
  next.tickets.push({ id: 'T9', taskId: 9, role: 'TESTER', title: 'New', state: 'NEW' });
  for (const mode of ['tasks', 'tickets'] as const) {
    const graph = laidOut(data(), mode);
    const carried = carryOver(graph, next).graph;
    assert.equal(isHot(carried), mode === 'tickets');
    rest(carried);
    if (mode === 'tasks') assert.deepStrictEqual(placesOf(carried), placesOf(graph));
  }
});

test('new data does not break off the run of a snowman', () => {
  const graph = laidOut(data());
  graph.tasks[4].run = { x: 1, y: 2, steps: 3, calm: 0, landed: null };
  assert.deepStrictEqual(carryOver(graph, data(41)).graph.tasks.map((t) => t.run?.steps ?? 0).filter(Boolean), [3]);
});

test('a graph with none of the former circles is not one to go on from', () => {
  assert.equal(carryOver(createGraph({ tasks: [], tickets: [], taskEdges: [], ticketEdges: [] }), data()).isNew, true);
});

test('a remembered layout puts the circles back, and warms the graph only when other circles are shown', () => {
  const graph = laidOut(data(), 'tickets');
  const layout = layoutOf(graph);
  const again = createGraph(data(), { mode: 'tickets' });
  assert.equal(recall(again, layout), true);
  assert.equal(isHot(again), false);
  assert.deepStrictEqual(placesOf(again), placesOf(graph));
  const grown = createGraph(data(41), { mode: 'tickets' });
  assert.equal(recall(grown, layout), true);
  assert.equal(grown.heat, .1);
  assert.equal(recall(createGraph({ tasks: [], tickets: [], taskEdges: [], ticketEdges: [] }), layout), false);
});

test('the light does not go over to a circle that is hidden now: nothing stays dim', () => {
  const two: GraphData = {
    tasks: [1, 2, 3].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: [1, 2, 3].map((id) => ({ id: `T${id}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' })),
    taskEdges: [{ kind: 'related', from: 1, to: 2, weight: 0 }, { kind: 'via', from: 3, to: 2, weight: 4 }],
    ticketEdges: [],
  };
  // The last link of task 1 goes; the link through tickets of task 3 falls under the threshold.
  const next: GraphData = { ...two, taskEdges: [{ kind: 'via', from: 3, to: 2, weight: 3 }] };
  const alone: GraphData = { ...two, taskEdges: [{ kind: 'via', from: 3, to: 2, weight: 4 }] };
  const cases = [
    { name: 'a task', mode: 'tasks', pick: (g: Graph) => g.tasks[0], then: alone },
    { name: 'a ticket', mode: 'tickets', pick: (g: Graph) => g.tickets[0], then: alone },
    { name: 'a task of a link through tickets', mode: 'tasks', pick: (g: Graph) => g.tasks[2], then: next },
  ] as const;
  for (const { name, mode, pick, then } of cases) {
    const graph = laidOut(two, mode);
    light(graph, pick(graph));
    const carried = carryOver(graph, then).graph;
    assert.equal(carried.focus, null, name);
    assert.ok(carried.nodes.every((n) => n.litTo === 1) && carried.edges.every((e) => e.litTo === 1 && e.hiTo === 0), name);
  }
});

test('a layout that was left with other settings of the forces is warmed', () => {
  const left = layoutOf(laidOut(data()));
  const same = createGraph(data(), { query: 'task' });
  recall(same, left);
  assert.equal(isHot(same), false);
  const other = createGraph(data(), { repulsion: 2 });
  recall(other, left);
  assert.equal(isHot(other), true);
});

test('new data keeps the chosen role and the colouring on its way', () => {
  const graph = createGraph(data(), { color: 'role' });
  graph.tint.role = .4;
  lightRole(graph, 'CODER');
  const carried = carryOver(graph, data()).graph;
  assert.deepStrictEqual([carried.tint, carried.role, carried.options.color], [{ role: .4, blend: 0 }, 'CODER', 'role']);
});
