// What of a graph goes over to the next one: to the graph of a new answer of the board, and to the next opening.
import { createGraph, FORCE_KEYS, light, placeNewcomers, warm, type Graph, type GraphNode, type GraphOptions } from './forces.ts';
import type { GraphData } from './graphData.ts';

/** The warmth of a graph that has got another set of circles or links: the neighbours of a newcomer give way a little. */
const JOIN_HEAT = .1;
/** The warmth of a layout that was left with other settings of the forces: the same as a slider gives. */
const SETTINGS_HEAT = .5;

/** Where the shown circles of one mode stood, which circles and links were shown and what the forces were set to. */
export interface Layout {
  shown: string;
  forces: string;
  places: Map<string, [number, number]>;
}
/** The layouts that outlive the graph, for as long as their owner keeps them. */
export type GraphMemory = Map<GraphOptions['mode'], Layout>;

const keyOf = (n: GraphNode) => (n.kind === 'task' ? `#${n.id}` : n.id);
const ends = (a: GraphNode, b: GraphNode) => [keyOf(a), keyOf(b)].sort().join(' ');

/** Names the shown circles and links, whatever their looks: the same words mean that the forces have nothing to do. */
const shownOf = (graph: Graph) => [...graph.liveNodes.map(keyOf).sort(), ...graph.liveEdges.map((e) => ends(e.a, e.b)).sort()].join('\n');

const forcesOf = ({ options }: Graph) => FORCE_KEYS.map((key) => options[key]).join();

export function layoutOf(graph: Graph): Layout {
  return { shown: shownOf(graph), forces: forcesOf(graph), places: new Map(graph.liveNodes.map((n) => [keyOf(n), [n.x, n.y]])) };
}

/**
 * Puts the circles where the layout has them; one that it does not know comes in beside its neighbours. False when it
 * knows none of the shown ones, and then nothing is changed.
 */
export function recall(graph: Graph, { shown, forces, places }: Layout): boolean {
  if (!graph.liveNodes.some((n) => places.has(keyOf(n)))) return false;
  for (const n of graph.liveNodes) {
    const place = places.get(keyOf(n));
    n.placed = place !== undefined;
    if (!place) continue;
    [n.x, n.y] = place;
    n.px = n.x; n.py = n.y; n.vx = n.vy = 0;
  }
  graph.heat = 0;
  placeNewcomers(graph);
  if (forcesOf(graph) !== forces) warm(graph, SETTINGS_HEAT);
  else if (shownOf(graph) !== shown) warm(graph, JOIN_HEAT);
  return true;
}

/**
 * The graph of other data that goes on from `from`: a circle or a link that was there keeps its place, motion and looks.
 * `find` gives the circle that stands for one of `from`. `isNew`: no shown circle was shown before, so there is no
 * layout to go on from.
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
  const isNew = !graph.liveNodes.some((n) => n.placed);
  if (!isNew) {
    placeNewcomers(graph);
    if (shownOf(graph) !== shownOf(from)) warm(graph, JOIN_HEAT);
  }
  // A circle may be there and hidden now: lighting it would leave everything shown dim.
  const focus = from.focus && find(from.focus);
  light(graph, focus?.on ? focus : null);
  return { graph, find, isNew };
}
