// What of a graph goes over to the next one: to the graph of a new answer of the board, and to the next opening.
import { createGraph, FORCE_KEYS, light, placeNewcomers, warm, type Graph, type GraphNode } from './forces.ts';
import type { GraphData } from './graphData.ts';
import type { Layout } from './memory.ts';

/** The warmth of a graph that has got another set of circles or links: the neighbours of a newcomer give way a little. */
const JOIN_HEAT = .1;
/** Less of it in the columns and the tiles: the newcomer flies to a free place, and nobody else has a reason to move. */
const FIELD_JOIN_HEAT = .008;
/** The warmth of a layout that was left with other settings of the forces: the same as a slider gives. */
const SETTINGS_HEAT = .5;

export const keyOf = (n: GraphNode) => (n.kind === 'task' ? `#${n.id}` : n.id);
const ends = (a: GraphNode, b: GraphNode) => [keyOf(a), keyOf(b)].sort().join(' ');

/** Names the shown circles and links, whatever their looks: the same words mean that the forces have nothing to do. */
const shownOf = (graph: Graph) => [...graph.liveNodes.map(keyOf).sort(), ...graph.liveEdges.map((e) => ends(e.a, e.b)).sort()].join('\n');

const forcesOf = ({ options }: Graph) => FORCE_KEYS.map((key) => options[key]).join();

export function layoutOf(graph: Graph): Layout {
  return { shown: shownOf(graph), forces: forcesOf(graph), places: new Map(graph.liveNodes.map((n) => [keyOf(n), [n.x, n.y]])) };
}

/** The warmth that a graph standing as `layout` has it still needs: 0 with the same circles, links and settings. */
export function debtOf(graph: Graph, { forces, shown }: Layout): number {
  if (forcesOf(graph) !== forces) return SETTINGS_HEAT;
  return shownOf(graph) === shown ? 0 : JOIN_HEAT;
}

/**
 * Puts the circles where the layout has them; one that it does not know comes in beside its neighbours. False when it
 * knows none of the shown ones, and then nothing is changed.
 */
export function recall(graph: Graph, layout: Layout): boolean {
  const { places } = layout;
  if (!graph.liveNodes.some((n) => places.has(keyOf(n)))) return false;
  for (const n of graph.liveNodes) {
    const place = places.get(keyOf(n));
    n.placed = place !== undefined;
    if (!place) continue;
    [n.x, n.y] = place;
    n.px = n.x; n.py = n.y; n.vx = n.vy = 0;
  }
  graph.heat = 0;
  graph.unsettled = false;
  placeNewcomers(graph);
  const debt = debtOf(graph, layout);
  if (debt) warm(graph, debt);
  return true;
}

/**
 * The graph of other data that goes on from `from`: a circle or a link that was there keeps its place, motion and looks.
 * `find` gives the circle that stands for one of `from`. `isNew`: no shown circle was shown before, so there is no
 * layout to go on from. In a field a task with another state flies to its other region. A way back to the places of
 * `graph` is not carried: the caller starts it again, for the circles there are now.
 */
export function carryOver(from: Graph, data: GraphData): { graph: Graph; find: (n: GraphNode) => GraphNode | null; isNew: boolean } {
  const graph = createGraph(data, from.options);
  const before = new Map(from.nodes.map((n) => [keyOf(n), n]));
  const after = new Map(graph.nodes.map((n) => [keyOf(n), n]));
  const find = (n: GraphNode) => after.get(keyOf(n)) ?? null;
  for (const n of graph.nodes) {
    const was = before.get(keyOf(n));
    if (!was) continue;
    const { x, y, px, py, vx, vy, sx, sy, r, held, vis, lit, labelA, labelTo, side, next } = was;
    Object.assign(n, { x, y, px, py, vx, vy, sx, sy, r, held, vis, lit, labelA, labelTo, side, next });
    // A circle that was hidden has no place worth keeping.
    n.placed = was.on && was.placed;
    if (n.kind === 'ticket' || was.kind === 'ticket') continue;
    n.trip = n.on ? was.trip : 0;
    // In a field, no goal: it is given one in its new region, and flies there.
    if (n.state === was.state) { n.goal = was.goal; n.pin = was.pin; }
    else if (from.field && n.placed && !n.held) n.trip = 1;
  }
  const edges = new Map(from.edges.map((e) => [ends(e.a, e.b), e]));
  for (const e of graph.edges) {
    const was = edges.get(ends(e.a, e.b));
    if (was) Object.assign(e, { vis: was.vis, lit: was.lit, hi: was.hi });
  }
  graph.seed = from.seed;
  graph.heat = from.heat;
  graph.heatTo = from.heatTo;
  graph.tint = { ...from.tint };
  graph.role = from.role;
  graph.lifted = from.lifted;
  graph.tripHeat = from.tripHeat;
  graph.unsettled = from.unsettled;
  graph.field = from.field;
  graph.field?.arrange(graph);
  const isNew = !graph.liveNodes.some((n) => n.placed);
  if (!isNew || graph.field) {
    placeNewcomers(graph);
    const flies = graph.field !== null && graph.tasks.some((t) => t.trip > 0), heat = graph.field ? FIELD_JOIN_HEAT : JOIN_HEAT;
    if (flies) graph.tripHeat = Math.max(graph.tripHeat, heat);
    if (graph.liveNodes.length && (flies || shownOf(graph) !== shownOf(from))) warm(graph, heat);
  }
  // A circle may be there and hidden now: lighting it would leave everything shown dim.
  const focus = from.focus && find(from.focus);
  light(graph, focus?.on ? focus : null);
  return { graph, find, isNew };
}
