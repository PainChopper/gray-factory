// The places of the view `graph` while the reader looks at another view: what is kept of them, and the way back to them.
import { debtOf, keyOf, layoutOf } from './carry.ts';
import type { Field } from './field.ts';
import { besideLinked, createGraph, familyOf, FORCE_KEYS, setOptions, startLayout, type Graph, type GraphNode, type GraphOptions, type TaskNode } from './forces.ts';
import { fly, shift } from './flight.ts';
import type { GraphData } from './graphData.ts';
import type { GraphMemory } from './memory.ts';
import { partPlaces, type Place } from './places.ts';

/** The warmth of a mode that has no places of its own yet: the same as its button gives. */
const MODE_HEAT = .9;
/** So near to its place a circle is put onto it. */
const THERE = .05;

export interface Home {
  /** Where the circles go. A ticket without a place stays beside its task. */
  goals: Map<GraphNode, Place>;
  /** The warmth of the graph when all have come: 0 when nothing has changed since the places were kept. */
  heat: number;
}

/**
 * Remembers where the circles of `graph` stand. Not while a change is worked in: the reader may take it back in another
 * view, and then the former places count. Circles moved by hand alone stay as they stand now.
 */
export function keepPlaces(graph: Graph, memory: GraphMemory) {
  if (graph.options.view !== 'graph' || graph.home || graph.unsettled || !graph.liveNodes.length) return;
  memory.layouts.set(graph.options.mode, layoutOf(graph));
}

/** Remembers the place of a circle the reader has let go of, whatever the others are doing. */
export function keepMoved(graph: Graph, memory: GraphMemory, n: GraphNode) {
  let layout = memory.layouts.get(graph.options.mode);
  if (!layout) {
    // A mode that has not come to rest yet has no places: they are made of where the circles are or, on the way back, are
    // going; a ticket that has no goal then stays beside its task. No shown circles are named in them, so the graph still
    // warms a little when it comes back to them.
    layout = { ...layoutOf(graph), shown: '' };
    if (graph.home) layout.places = new Map([...graph.home.goals].map(([other, { x, y }]) => [keyOf(other), [x, y]]));
    memory.layouts.set(graph.options.mode, layout);
  }
  for (const moved of n.kind === 'task' ? [n, ...n.tickets] : [n]) {
    if (!moved.on) continue;
    layout.places.set(keyOf(moved), [moved.x, moved.y]);
    graph.home?.goals.set(moved, { x: moved.x, y: moved.y });
  }
  // The others are to give way to it when they have come.
  if (graph.home) graph.home.heat = Math.max(graph.home.heat, .1);
}

/**
 * Sends the shown circles to the places they had in `graph`; one without a place goes beside its neighbours. The kept
 * places are not changed, even where circles would lie on one another. False when nothing is known of the shown ones.
 */
function goHome(graph: Graph, memory: GraphMemory): boolean {
  const { mode } = graph.options, shown = graph.tasks.filter((t) => t.on);
  const own = memory.layouts.get(mode), layout = own ?? memory.layouts.get(mode === 'tasks' ? 'tickets' : 'tasks');
  graph.home = null;
  if (!shown.length) return true;
  if (!layout || !shown.some((t) => layout.places.has(keyOf(t)))) return false;

  const known = new Map<GraphNode, Place>();
  for (const n of graph.liveNodes) {
    const place = layout.places.get(keyOf(n));
    if (place) known.set(n, { x: place[0], y: place[1] });
  }
  for (const t of shown) if (!known.has(t)) known.set(t, besideLinked(graph, t, (n) => known.get(n)));

  const goals = new Map<GraphNode, Place>();
  for (const { t, x, y, from } of partPlaces(shown.map((t) => { const from = known.get(t) ?? t; return { t, from, x: from.x, y: from.y, r: t.rTo }; }))) {
    goals.set(t, { x, y });
    for (const k of t.tickets) {
      const place = known.get(k);
      if (place) goals.set(k, { x: place.x + (x - from.x), y: place.y + (y - from.y) });
    }
    sendTask(t, { x, y });
  }
  const heat = own ? debtOf(graph, own) : MODE_HEAT;
  graph.home = { goals, heat };
  graph.heat = 0;
  graph.unsettled = heat > 0;
  return true;
}

/** The circles go back to the places they had in `graph`, or to a new layout when none of them had one. */
export function flyBack(graph: Graph, memory: GraphMemory, data: GraphData, size: { w: number; h: number }) {
  if (goHome(graph, memory)) return;
  const fresh = createGraph(data, graph.options);
  startLayout(fresh, size);
  keepPlaces(fresh, memory);
  goHome(graph, memory);
}

/** What the change of the view needs beside the graph itself. */
export interface Surroundings {
  memory: GraphMemory;
  /** The regions of the view that is to be shown; not looked at in `graph`. */
  field: Field | null;
  data: GraphData;
  size: { w: number; h: number };
}

/** Changes the options in the view there is, or goes to another one: the same circles fly to their places in it. */
export function changeOptions(graph: Graph, next: Partial<GraphOptions>, { memory, field, data, size }: Surroundings) {
  const was = graph.options, { view } = { ...was, ...next };
  keepPlaces(graph, memory);
  // A way back to the places of `graph` ends with the view. Only now: `keepPlaces` has seen that they were not reached.
  if (view !== was.view) graph.home = null;
  graph.field = view === 'graph' ? null : field;
  setOptions(graph, next);
  const moves = ([...FORCE_KEYS, 'mode', 'view'] as const).some((key) => graph.options[key] !== was[key]);
  if (view === 'graph' && moves && (graph.home || was.view !== 'graph')) flyBack(graph, memory, data, size);
}

/** A task that is seen flies; one that only comes in does so at its goal. */
function sendTask(t: TaskNode, goal: Place) {
  if (t.held) return;
  t.trip = Math.max(1, t.trip);
  t.byHand = false;
  if (t.placed && t.vis > .02) return;
  shift(t, goal.x - t.x, goal.y - t.y, true);
  t.vx = t.vy = 0; t.trip = 0; t.placed = true;
}

/** One tick of the way back. No forces act: the circles pass each other and stop exactly at their places. */
export function flyHome(graph: Graph) {
  const { home } = graph;
  if (!home) return;
  let onTheWay = false;
  for (const n of graph.liveNodes) { n.px = n.x; n.py = n.y; }
  for (const n of [...graph.tasks, ...graph.tickets]) {
    const goal = home.goals.get(n), t = familyOf(n);
    if (!n.on || !goal || t.held || n.held) continue;
    if (t.trip) {
      // The tickets fly with their task and find their own places after it has come.
      if (n === t) fly(t, goal);
      onTheWay = true;
      continue;
    }
    const dx = goal.x - n.x, dy = goal.y - n.y;
    n.vx = n.vy = 0;
    if (!dx && !dy) continue;
    onTheWay = true;
    const part = Math.hypot(dx, dy) < THERE ? 1 : .1;
    if (n.kind === 'task') shift(n, dx * part, dy * part);
    else { n.x += dx * part; n.y += dy * part; }
    if (part === 1) { n.x = goal.x; n.y = goal.y; }
  }
  if (onTheWay) return;
  graph.home = null;
  graph.heat = home.heat;
}

/** Where a circle is or will be when it has come back: what the camera is to show. */
export const homeOf = (graph: Graph, n: GraphNode): Place => graph.home?.goals.get(n) ?? graph.home?.goals.get(familyOf(n)) ?? n;
