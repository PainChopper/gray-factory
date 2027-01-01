import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraph, dragTo, isHot, light, placeNewcomers, setOptions, tick, type Graph, lightRole } from './forces.ts';
import type { GraphData } from './graphData.ts';
import { createGrid } from './grid.ts';
import { createGraphMemory } from './memory.ts';

const size = { w: 1200, h: 800 };
/** A graph cools down in about 300 ticks. With a limit, a graph that does not fails the test instead of hanging it. */
const MOST_TICKS = 1000;

function settle(graph: Graph, window = size) {
  for (let i = 0; isHot(graph) && i < MOST_TICKS; i++) tick(graph, window);
  assert.equal(graph.heat, 0, 'the graph has not cooled down');
}

/** `startLayout` with the limit. */
function startLayout(graph: Graph, window = size) {
  placeNewcomers(graph);
  graph.heat = 1;
  settle(graph, window);
}

/** 30 tasks in a few hubs, three tickets each; the last task has no links. */
function sample(): GraphData {
  const ids = Array.from({ length: 30 }, (_, i) => i + 1);
  return {
    tasks: ids.map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: ids.flatMap((id) => [0, 1, 2].map((i) => ({ id: `T${id}-${i}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' }))),
    taskEdges: ids.slice(1, -1).map((id) => ({ kind: id % 3 ? 'related' : 'via', from: (id % 4) + 1 === id ? 1 : (id % 4) + 1, to: id, weight: 5 })),
    ticketEdges: ids.slice(1, -1).map((id) => ({ from: `T${id}-0`, to: `T${id - 1}-1` })),
  };
}

/** The pairs of shown circles of one kind that lie on each other by more than a point. */
function overlaps(graph: Graph, kind: 'task' | 'ticket') {
  const list = graph.liveNodes.filter((n) => n.kind === kind);
  return list.flatMap((a, i) => list.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.rTo + b.rTo - 1).map((b) => `${a.id}/${b.id}`));
}

test('the graph always cools down, with and without tickets and at the ends of the settings', () => {
  for (const options of [{}, { mode: 'tickets' }, { repulsion: 3, length: 200, from: 1, alone: true }, { repulsion: .2, length: 10, mode: 'tickets' }] as const) {
    const graph = createGraph(sample(), options);
    startLayout(graph);
    assert.ok(graph.liveNodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
  }
});

/** 60 tasks linked to one: the crowd around a hub. */
function star(): GraphData {
  const ids = Array.from({ length: 60 }, (_, i) => i + 1);
  return {
    tasks: ids.map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: [],
    taskEdges: ids.slice(1).map((id) => ({ kind: 'related', from: 1, to: id, weight: 0 })),
    ticketEdges: [],
  };
}

// The tightest settings: here the circles stay apart only because they collide.
test('the circles of a settled graph do not lie on each other', () => {
  const tight = { repulsion: .2, length: 10, alone: true };
  const hub = createGraph(star(), tight);
  startLayout(hub);
  assert.deepStrictEqual(overlaps(hub, 'task'), []);
  const crowd = createGraph(sample(), { ...tight, mode: 'tickets' });
  startLayout(crowd);
  assert.deepStrictEqual(overlaps(crowd, 'task'), []);
  assert.deepStrictEqual(overlaps(crowd, 'ticket'), []);
});

test('a ticket without its task is left out together with its links', () => {
  const data = sample();
  data.tickets.push({ id: 'T999', taskId: 999, role: 'TESTER', title: 'Lost', state: 'NEW' });
  data.ticketEdges.push({ from: 'T999', to: 'T1-0' });
  data.taskEdges.push({ kind: 'blocks', from: 999, to: 1, weight: 0 });
  const graph = createGraph(data, { mode: 'tickets' });
  startLayout(graph);
  assert.equal(graph.tickets.length, 90);
  assert.ok(graph.edges.every((e) => e.a.id !== 'T999' && e.a.id !== 999));
});

test('a task without links is shown only by the setting, and gets a place then', () => {
  const graph = createGraph(sample());
  startLayout(graph);
  const lonely = graph.tasks[29];
  assert.equal(lonely.on, false);
  setOptions(graph, { alone: true });
  settle(graph);
  assert.equal(lonely.on, true);
  assert.ok(lonely.placed && Math.hypot(lonely.x, lonely.y) > 0);
});

test('a link through tickets is shown from the threshold, and the same data gives the same places', () => {
  const places = () => {
    const graph = createGraph(sample());
    startLayout(graph);
    return graph.nodes.map((n) => [n.x, n.y]);
  };
  assert.deepStrictEqual(places(), places());
  const shown = (from: number) => createGraph(sample(), { from }).liveEdges.filter((e) => e.kind === 'via').length;
  assert.equal(shown(5), 9);
  assert.equal(shown(6), 0);
});

test('a circle under the pointer keeps its links and neighbours bright', () => {
  const graph = createGraph(sample());
  const neighbour = graph.tasks[1]; // task 2 is linked to task 5
  light(graph, graph.tasks[4]);
  assert.equal(neighbour.litTo, 1);
  assert.equal(graph.tasks[2].litTo, 0);
  light(graph, null);
  assert.ok(graph.nodes.every((n) => n.litTo === 1) && graph.edges.every((e) => e.hiTo === 0));
});

test('a window that is not shown yet, 0 by 0, gives places that are numbers', () => {
  for (const window of [{ w: 0, h: 0 }, { w: 0, h: 600 }, { w: 800, h: 0 }]) {
    const graph = createGraph(sample(), { mode: 'tickets' });
    startLayout(graph, window);
    assert.ok(graph.liveNodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
  }
});

test('the link of two tickets of different tasks goes with the link of their tasks under the threshold', () => {
  const two: GraphData = {
    tasks: [1, 2].map((id) => ({ id, title: 'Task', state: 'NEW' })),
    tickets: [1, 2].map((id) => ({ id: `T${id}`, taskId: id, role: 'CODER', title: 'Ticket', state: 'DONE' })),
    taskEdges: [{ kind: 'via', from: 1, to: 2, weight: 5 }],
    ticketEdges: [{ from: 'T1', to: 'T2' }],
  };
  const shown = (from: number) => createGraph(two, { mode: 'tickets', alone: true, from }).liveEdges.filter((e) => e.kind === 'ticket').length;
  assert.equal(shown(5), 1);
  assert.equal(shown(6), 0);
});

test('with the tickets shown, a task under the pointer lights its tickets, their links and the other ends', () => {
  const graph = createGraph(sample(), { mode: 'tickets' });
  const task = graph.tasks[4];
  light(graph, task);
  assert.ok(task.tickets.every((ticket) => ticket.litTo === 1 && ticket.edges.every((e) => !e.on || (e.hiTo === 1 && e.a.litTo === 1 && e.b.litTo === 1))));
  assert.equal(graph.tasks[2].tickets[2].litTo, 0);
});

test('a dragged circle stays where it is put while the others give way, and a task brings its tickets', () => {
  for (const pick of ['task', 'ticket'] as const) {
    const graph = createGraph({
      tasks: [1, 2, 3].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
      tickets: [{ id: 'T0001', taskId: 1, role: 'CODER', title: 'Ticket', state: 'DONE' }],
      taskEdges: [{ kind: 'blocks', from: 1, to: 2, weight: 0 }, { kind: 'via', from: 1, to: 3, weight: 5 }],
      ticketEdges: [],
    }, { mode: 'tickets' });
    startLayout(graph, { w: 800, h: 600 });
    const node = pick === 'task' ? graph.tasks[0] : graph.tickets[0];
    const offset = graph.tickets[0].x - graph.tasks[0].x;
    node.held = true;
    graph.heatTo = .3;
    dragTo(node, 400, -200);
    if (pick === 'task') assert.ok(Math.abs(graph.tickets[0].x - 400 - offset) < 1e-9);
    for (let i = 0; i < 30; i++) tick(graph, { w: 800, h: 600 });
    assert.deepStrictEqual([node.x, node.y], [400, -200]);
  }
});

test('the search lights what has the words and moves nothing; the pointer comes before it', () => {
  const graph = createGraph(sample());
  startLayout(graph);
  const places = graph.liveNodes.map((n) => [n.x, n.y]);
  setOptions(graph, { query: '  TASK 2 ' });
  assert.equal(isHot(graph), false);
  assert.deepStrictEqual(graph.liveNodes.map((n) => [n.x, n.y]), places);
  const lit = () => graph.tasks.filter((t) => t.on && t.litTo).map((t) => t.id);
  assert.deepStrictEqual(lit(), [2, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
  light(graph, graph.tasks[29 - 1]);
  assert.ok(lit().includes(29) && !lit().includes(20));
  light(graph, null);
  setOptions(graph, { query: '#3' });
  assert.deepStrictEqual(lit(), [3]);
  setOptions(graph, { query: '' });
  assert.ok(graph.nodes.every((n) => n.litTo === 1));
});

test('a setting changed in a graph with nothing to show asks for no motion', () => {
  const graph = createGraph({ tasks: [{ id: 1, title: 'Alone', state: 'NEW' }], tickets: [], taskEdges: [], ticketEdges: [] });
  setOptions(graph, { repulsion: 2 });
  assert.equal(isHot(graph), false);
});

test('a chosen role lights its tasks and tickets, with the search only those that have both; a circle under the pointer comes first', () => {
  const graph = createGraph({
    tasks: [1, 2, 3].map((id) => ({ id, title: `Task ${id}`, state: 'NEW' })),
    tickets: [
      { id: 'T1', taskId: 1, role: 'CODER', title: 'Ticket', state: 'DONE' },
      { id: 'T2', taskId: 2, role: 'CODER', title: 'Ticket', state: 'DONE' },
      { id: 'T3', taskId: 2, role: 'TESTER', title: 'Ticket', state: 'DONE' },
    ],
    taskEdges: [{ kind: 'blocks', from: 1, to: 2, weight: 0 }, { kind: 'blocks', from: 1, to: 3, weight: 0 }],
    ticketEdges: [],
  });
  const lit = () => graph.tasks.filter((t) => t.litTo === 1).map((t) => t.id);
  lightRole(graph, 'CODER');
  assert.deepStrictEqual(lit(), [1, 2]);
  assert.deepStrictEqual(graph.edges.filter((e) => e.kind === 'blocks').map((e) => e.litTo), [1, 0]);
  setOptions(graph, { query: '#2' });
  assert.deepStrictEqual(lit(), [2]);
  light(graph, graph.tasks[2]);
  assert.deepStrictEqual(lit(), [1, 3]);
  light(graph, null);
  lightRole(graph, null);
  assert.deepStrictEqual(lit(), [2]);
});

test('a graph in regions cools for longer while its tasks lie on each other', () => {
  // The heat falls by 3 % a tick from 1: below .004 after 182 ticks, below a twentieth of it after 280.
  for (const [apart, ticks] of [[0, 280], [.5, 182]]) {
    const graph = createGraph({ tasks: [1, 2].map((id) => ({ id, title: 'Task', state: 'NEW' })), tickets: [], taskEdges: [], ticketEdges: [] }, { view: 'tiles' });
    const grid = createGrid(createGraphMemory().tiles);
    grid.resize(size, false);
    graph.field = grid;
    grid.arrange(graph);
    for (const [i, t] of graph.tasks.entries()) t.pin = { u: .25 + apart * i, v: .5 };
    placeNewcomers(graph);
    graph.heat = 1;
    let passed = 0;
    while (isHot(graph) && passed < MOST_TICKS) { tick(graph, size); passed++; }
    assert.equal(passed, ticks);
  }
});

test('a task hidden on its way is not on its way any more', () => {
  const graph = createGraph({ tasks: [{ id: 1, title: 'Task', state: 'NEW' }], tickets: [], taskEdges: [], ticketEdges: [] }, { alone: true });
  const [task] = graph.tasks;
  task.trip = 5;
  setOptions(graph, { alone: false });
  assert.deepStrictEqual([task.on, task.trip], [false, 0]);
});
