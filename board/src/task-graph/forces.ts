// The graph itself: its circles and links, what of them is shown and lit, and the forces that place them.
// Coordinates are those of the graph; camera.ts turns them into points of the window.
import type { Role, TaskState, TicketState } from '../model.ts';
import type { GraphData, TaskEdge } from './graphData.ts';
import type { ColorMode } from './roles.ts';
import { moveInField, pullInField, pushApart, VIEW_TRIP_HEAT, type Field } from './field.ts';
import { shift } from './flight.ts';
import type { Home } from './home.ts';
import { clamp } from './numbers.ts';
import type { Place, Share } from './places.ts';
import type { Run } from './run.ts';

/**
 * `graph`: the forces alone place the circles; `kanban`, `tiles` and `states`: each task stands in the region of its state;
 * `roles`: in that of its main role.
 */
export type ViewName = 'graph' | 'kanban' | 'tiles' | 'states' | 'roles';

export interface GraphOptions {
  mode: 'tasks' | 'tickets';
  repulsion: number;
  /** The wanted length of a link. */
  length: number;
  /** A link through tickets is shown from this number of ticket links. */
  from: number;
  /** Show the tasks without links too. */
  alone: boolean;
  /** Words to search for in numbers and titles; what has them is bright. Moves nothing. */
  query: string;
  /** What the circles are coloured by. Moves nothing. */
  color: ColorMode;
  /** Every view but `graph` needs its `field` in the graph before it is set. */
  view: ViewName;
}

/** The part of each colouring by role in the picture, from 0 to 1: it follows `options.color`. */
export interface Tint { role: number; blend: number }

/** The settings of the forces that a slider gives. */
export const SLIDER_KEYS = ['repulsion', 'length', 'from'] as const;
/** All settings of the forces: a layout made with others of them is not at rest. */
export const FORCE_KEYS = [...SLIDER_KEYS, 'alone'] as const;

export const DEFAULT_OPTIONS: GraphOptions = { mode: 'tasks', repulsion: 1, length: 50, from: 4, alone: false, query: '', color: 'state', view: 'graph' };

interface NodeBase {
  title: string;
  // Place, place one tick ago (for drawing between ticks) and speed.
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  /** The place in the window, set when the picture is drawn. */
  sx: number; sy: number;
  /** The radius now and the one it goes to; `room` is what it keeps for itself; `q` is how hard it pushes. */
  r: number; rTo: number; room: number; q: number;
  on: boolean; placed: boolean; held: boolean;
  /** How visible and how bright it is; `lit` follows `litTo`. */
  vis: number; lit: number; litTo: number;
  edges: GraphEdge[];
  /** Shown links; `direct` counts those that are not through tickets. */
  degree: number; direct: number;
  // The name: its opacity and where it goes, its place around the circle and the one it moves to.
  labelA: number; labelTo: number; side: number; next: { side: number; strength: number } | null;
}
export interface TaskNode extends NodeBase {
  kind: 'task'; id: number; state: TaskState; tickets: TicketNode[];
  /** The ticks on the way to its place in another view; 0: not on the way. */
  trip: number;
  /** Its flight is only the end of a move by hand within its region: it does not run. */
  byHand: boolean;
  /** How its snowman waddles there and sits down; nothing: it stands. Only what is drawn. */
  run: Run | null;
  /** Its place in its region: where it flies to, or where it has come to. Nothing: `Field.arrange` is to give one. */
  goal: Share | null;
  /** Its place in a tile, where the reader has put it. */
  pin: Share | null;
}
export interface TicketNode extends NodeBase { kind: 'ticket'; id: string; state: TicketState; task: TaskNode; role: Role }
export type GraphNode = TaskNode | TicketNode;

export interface GraphEdge {
  /** `member`: a ticket and its task; `ticket`: two tickets. The rest join two tasks. */
  kind: TaskEdge['kind'] | 'member' | 'ticket';
  a: GraphNode;
  b: GraphNode;
  weight: number;
  on: boolean;
  vis: number; lit: number; litTo: number; hi: number; hiTo: number;
  /** The strength of the spring, the share of the move that `a` takes and the length at rest. */
  pull: number; share: number; rest: number;
  /** For a `ticket` edge between two tasks: the link of those tasks. */
  pair: GraphEdge | null;
}

export interface Graph {
  options: GraphOptions;
  /** Tickets first, then tasks: the order decides where the circles end up. */
  nodes: GraphNode[];
  tasks: TaskNode[];
  tickets: TicketNode[];
  edges: GraphEdge[];
  liveNodes: GraphNode[];
  liveEdges: GraphEdge[];
  /** The circle under the pointer. */
  focus: GraphNode | null;
  /** The role whose tasks and tickets are lit: chosen or pointed at in the legend. */
  role: Role | null;
  /** The state whose tile the reader drags: its tasks are lit. */
  lifted: TaskState | null;
  tint: Tint;
  /** The regions of the view; nothing in `graph`. */
  field: Field | null;
  /** The way back to the places of `graph`, while the circles fly there. */
  home: Home | null;
  /** 1 is a fresh start; below COLD everything stands still. `heatTo` is above 0 while a circle is dragged. */
  heat: number;
  heatTo: number;
  /** The warmth kept up while tasks fly to their regions. */
  tripHeat: number;
  /** A change of what is shown or of the settings is not worked in yet: the circles do not stand where they belong. */
  unsettled: boolean;
  seed: number;
  // Work arrays of a tick, one place per node.
  buffers: { x: Float64Array; y: Float64Array; r: Float64Array; fx: Float64Array; fy: Float64Array };
}

const COLD = .004;
/** Circles farther apart than this do not push each other. */
const REPEL_REACH = 800;
/** The strength of the springs that do not depend on the number of links: a ticket to its task, a ticket to a ticket of its own task and of another one. */
const MEMBER_PULL = .4, OWN_TICKET_PULL = .03, FOREIGN_TICKET_PULL = .01;
/** The start of the random numbers: any would do, this one gives the layout that was approved. */
const SEED = 7;
export const familyOf = (n: GraphNode): TaskNode => (n.kind === 'ticket' ? n.task : n);
export const otherEnd = (e: GraphEdge, n: GraphNode): GraphNode => (e.a === n ? e.b : e.a);
const pairKey = (a: TaskNode, b: TaskNode) => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);

const newNode = (title: string): NodeBase => ({
  title, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, sx: 0, sy: 0,
  r: 4, rTo: 4, room: 4, q: 1, on: false, placed: false, held: false,
  vis: 0, lit: 1, litTo: 1, edges: [], degree: 0, direct: 0,
  labelA: 0, labelTo: 0, side: 0, next: null,
});

/** All circles and links exist from the start: `on` says what is shown. A ticket or link with a missing end is left out. */
export function createGraph(data: GraphData, options: Partial<GraphOptions> = {}): Graph {
  const tasks = data.tasks.map(({ id, title, state }): TaskNode => ({ ...newNode(title), kind: 'task', id, state, tickets: [], trip: 0, byHand: false, run: null, goal: null, pin: null }));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const tickets: TicketNode[] = [];
  for (const { id, taskId, role, title, state } of data.tickets) {
    const task = taskById.get(taskId);
    if (!task) continue;
    const ticket: TicketNode = { ...newNode(title), kind: 'ticket', id, state, role, task };
    task.tickets.push(ticket);
    tickets.push(ticket);
  }
  const ticketById = new Map(tickets.map((t) => [t.id, t]));

  const edges: GraphEdge[] = [];
  const addEdge = (kind: GraphEdge['kind'], a: GraphNode, b: GraphNode, weight = 1, pair: GraphEdge | null = null): GraphEdge => {
    const e: GraphEdge = { kind, a, b, weight, pair, on: false, vis: 0, lit: 1, litTo: 1, hi: 0, hiTo: 0, pull: 0, share: .5, rest: 0 };
    edges.push(e); a.edges.push(e); b.edges.push(e);
    return e;
  };
  const pairs = new Map<string, GraphEdge>(); // two tasks -> their edge
  for (const { kind, from, to, weight } of data.taskEdges) {
    const a = taskById.get(from), b = taskById.get(to);
    if (a && b) pairs.set(pairKey(a, b), addEdge(kind, a, b, weight));
  }
  for (const t of tickets) addEdge('member', t, t.task);
  for (const { from, to } of data.ticketEdges) {
    const a = ticketById.get(from), b = ticketById.get(to);
    if (a && b) addEdge('ticket', a, b, 1, a.task === b.task ? null : pairs.get(pairKey(a.task, b.task)) ?? null);
  }

  const nodes: GraphNode[] = [...tickets, ...tasks];
  const work = () => new Float64Array(nodes.length);
  const all = { ...DEFAULT_OPTIONS, ...options };
  const graph: Graph = {
    options: all, nodes, tasks, tickets, edges, liveNodes: [], liveEdges: [], focus: null,
    role: null, lifted: null, field: null, home: null, tint: { role: all.color === 'role' ? 1 : 0, blend: all.color === 'blend' ? 1 : 0 },
    heat: 0, heatTo: 0, tripHeat: 0, unsettled: false, seed: SEED, buffers: { x: work(), y: work(), r: work(), fx: work(), fy: work() },
  };
  applyOptions(graph);
  return graph;
}

/** Works out what is shown, how large it is and how its links pull. */
function applyOptions(graph: Graph) {
  const { options, nodes, tasks, tickets, edges } = graph;
  const withTickets = options.mode === 'tickets';
  for (const n of nodes) { n.degree = 0; n.direct = 0; }
  for (const e of edges) {
    if (e.kind === 'member' || e.kind === 'ticket') continue;
    e.on = e.kind !== 'via' || e.weight >= options.from;
    if (!e.on) continue;
    for (const n of [e.a, e.b]) { n.degree++; if (e.kind !== 'via') n.direct++; }
  }
  for (const t of tasks) {
    t.on = t.degree > 0 || options.alone || options.view !== 'graph';
    // A hidden task is going nowhere: left on the way, it would come back running and never sit down.
    if (!t.on) t.trip = 0;
  }
  for (const t of tickets) t.on = withTickets && t.task.on;
  for (const n of nodes) if (n.on && n.vis < .02) n.placed = false;
  for (const e of edges) {
    if (e.kind === 'member') e.on = e.a.on;
    if (e.kind === 'ticket') {
      e.on = e.a.on && e.b.on && (!e.pair || e.pair.weight >= options.from);
      if (e.on) { e.a.degree++; e.b.degree++; }
    }
  }
  for (const t of tasks) sizeTask(t, withTickets);
  graph.liveNodes = nodes.filter((n) => n.on);
  graph.liveEdges = edges.filter((e) => e.on);
  for (const e of graph.liveEdges) setSpring(e, options.length);
  graph.field?.arrange(graph);
  if (graph.focus && !graph.focus.on) graph.focus = null;
  light(graph, graph.focus);
}

/**
 * Sets how large a task and its tickets are, by the number of their links. `fit`: the part of that size which the region of
 * the task has room for.
 */
export function sizeTask(t: TaskNode, withTickets: boolean, fit = 1) {
  const r = 9 + 3.1 * Math.sqrt(t.degree);
  // The tickets of a task stand around it: the task keeps that much room for itself.
  const room = withTickets && t.tickets.length ? Math.sqrt((r + 4) ** 2 + t.tickets.length * 44) + 5 : r;
  t.rTo = r * fit; t.room = room * fit;
  // The push goes by the square: it is to balance the springs at a distance that is as many times shorter.
  t.q = (1 + room / 16) * fit ** 2;
  for (const n of t.tickets) {
    n.rTo = n.room = Math.min(5.5, 2.9 + .35 * Math.sqrt(n.degree)) * fit;
    n.q = .12 * fit ** 2;
  }
  for (const e of t.edges) if (e.kind === 'member') setSpring(e, 0);
}

function setSpring(e: GraphEdge, length: number) {
  const da = Math.max(1, e.a.degree), db = Math.max(1, e.b.degree);
  e.share = db / (da + db); // the end with fewer links moves more
  e.rest = length + e.a.room + e.b.room;
  if (e.kind === 'member') { e.pull = MEMBER_PULL; e.share = 1; e.rest = (e.b.rTo + e.b.room) / 2 + 2; }
  else if (e.kind === 'ticket') { e.pull = e.pair ? FOREIGN_TICKET_PULL : OWN_TICKET_PULL; e.share = .5; e.rest = e.pair ? familyOf(e.a).room + familyOf(e.b).room : 14; }
  else if (e.kind === 'via') { e.pull = e.weight / (e.weight + 6) / Math.min(da, db); e.rest += length * 1.6 / Math.sqrt(e.weight); }
  else e.pull = 1 / Math.min(da, db);
}

/**
 * Changes what is shown or how the forces act, and warms the graph. A circle that is not yet visible (`vis`)
 * gets a new place, so the circles already on the screen must have been eased in by the caller.
 */
export function setOptions(graph: Graph, change: Partial<GraphOptions>) {
  const was = graph.options;
  graph.options = { ...was, ...change };
  const differs = (key: keyof GraphOptions) => graph.options[key] !== was[key];
  let heat = 0;
  if (SLIDER_KEYS.some(differs)) heat = .5;
  if (differs('alone')) heat = .6;
  if (differs('mode')) heat = graph.field ? .6 : .9;
  if (differs('view')) {
    heat = Math.max(heat, .5);
    for (const t of graph.tasks) t.goal = t.pin = null;
  }
  if (!heat) {
    if (differs('query')) light(graph, graph.focus);
    return;
  }
  applyOptions(graph);
  if (differs('view') && graph.field) sendOff(graph, VIEW_TRIP_HEAT);
  placeNewcomers(graph);
  // A graph with nothing shown has nothing to move: warming it would only ask for empty frames.
  if (graph.liveNodes.length) warm(graph, heat);
}

/** The tasks fly from where they stand to their goals in the field; the others are kept at the warmth `heat` meanwhile. */
export function sendOff(graph: Graph, heat: number) {
  for (const t of graph.tasks) {
    t.trip = t.on && t.placed && !t.held ? 1 : 0;
    t.byHand = false;
  }
  graph.tripHeat = heat;
}

/** Whether `text` has the searched words; every text has no words. */
export const hasWords = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase());
/** The words a circle is searched by: its number and its title. */
export const wordsOf = (id: number | string, title: string) => `${typeof id === 'number' ? `#${id}` : id} ${title}`;

/** Lights the tasks and tickets of a role, or nothing of it again; a circle under the pointer comes first. */
export function lightRole(graph: Graph, role: Role | null) {
  graph.role = role;
  light(graph, graph.focus);
}

/**
 * Sets what is bright: the tasks of a dragged tile with their links to the other tiles, or the circle under the pointer
 * with its links and neighbours, or else what is searched for and has the chosen role, or everything.
 */
export function light(graph: Graph, focus: GraphNode | null) {
  graph.focus = focus;
  let litNodes: Set<GraphNode> | null = null, litEdges: Set<GraphEdge> | null = null;
  const { lifted } = graph;
  let origins: GraphNode[] = focus ? [focus] : [];
  if (lifted) origins = graph.tasks.filter((t) => t.state === lifted);
  if (focus || lifted) {
    const from = origins.flatMap((n) => (n.kind === 'task' && graph.options.mode === 'tickets' ? [n, ...n.tickets] : [n]));
    litNodes = new Set(from); litEdges = new Set();
    for (const n of from) for (const e of n.edges) {
      if (!e.on || (lifted && familyOf(e.a).state === familyOf(e.b).state)) continue;
      litEdges.add(e); litNodes.add(e.a); litNodes.add(e.b);
    }
  } else if (graph.role || graph.options.query.trim()) {
    const { role } = graph;
    const ofRole = (n: GraphNode) => !role || (n.kind === 'task' ? n.tickets.some((t) => t.role === role) : n.role === role);
    const found = new Set(graph.liveNodes.filter((n) => ofRole(n) && hasWords(wordsOf(n.id, n.title), graph.options.query)));
    litNodes = found;
    litEdges = new Set(graph.liveEdges.filter((e) => found.has(e.a) && found.has(e.b)));
  }
  for (const n of graph.nodes) n.litTo = !litNodes || litNodes.has(n) ? 1 : 0;
  for (const e of graph.edges) { e.litTo = !litEdges || litEdges.has(e) ? 1 : 0; e.hiTo = (focus || lifted) && litEdges?.has(e) ? 1 : 0; }
}

/** The same numbers on every run, so the same board gives the same picture. */
function random(graph: Graph): number {
  graph.seed = (graph.seed * 16807) % 2147483647;
  return graph.seed / 2147483647;
}

/** A place for a task that has none: beside the linked ones that have; `placeOf` tells where those stand. */
export function besideLinked(graph: Graph, t: TaskNode, placeOf: (n: GraphNode) => Place | null | undefined): Place {
  const near = t.edges.filter((e) => e.on && otherEnd(e, t).kind === 'task').map((e) => placeOf(otherEnd(e, t))).filter((p) => p !== null && p !== undefined);
  const away = near.length ? 40 : 60 + 300 * random(graph), angle = random(graph) * Math.PI * 2;
  const mean = (values: number[]) => values.reduce((s, v) => s + v / near.length, 0);
  return { x: mean(near.map((n) => n.x)) + Math.cos(angle) * away, y: mean(near.map((n) => n.y)) + Math.sin(angle) * away };
}

/** A task comes in beside the ones it is linked to, or at its goal in its region; a ticket comes out of its task. */
export function placeNewcomers(graph: Graph) {
  for (const n of [...graph.tasks, ...graph.tickets]) {
    if (!n.on || n.placed) continue;
    let x: number, y: number;
    if (n.kind === 'ticket') {
      const away = n.task.rTo * (.5 + .5 * random(graph)), angle = random(graph) * Math.PI * 2;
      x = n.task.x + Math.cos(angle) * away; y = n.task.y + Math.sin(angle) * away;
    } else if (graph.field && n.goal) ({ x, y } = graph.field.placeOf(n, n.goal));
    else ({ x, y } = besideLinked(graph, n, (o) => (o.placed ? o : null)));
    n.x = n.px = x; n.y = n.py = y;
    n.vx = n.vy = 0; n.placed = true;
  }
}

export const isHot = (graph: Graph) => graph.heat > 0 || graph.heatTo > 0 || graph.home !== null;
/** Something has changed: the forces are to work it in. */
export function warm(graph: Graph, heat: number) {
  graph.heat = Math.max(graph.heat, heat);
  graph.unsettled = true;
}

/** Whether a circle stays where it is whatever pushes it. */
const isFixed = (n: GraphNode) => n.held || (n.kind === 'task' && n.pin !== null && !n.trip);

/** Puts a dragged circle at (x, y); a task brings its tickets. */
export function dragTo(n: GraphNode, x: number, y: number) {
  const dx = x - n.x, dy = y - n.y;
  for (const moved of n.kind === 'task' ? [n, ...n.tickets] : [n]) {
    moved.x += dx; moved.y += dy; moved.px = moved.x; moved.py = moved.y;
  }
}

/** One step of the forces. `size` is the free part of the window: the graph takes its shape. */
export function tick(graph: Graph, size: { w: number; h: number }) {
  const { liveNodes: list, options, field } = graph, n = list.length;
  const { x: X, y: Y, r: R, fx: FX, fy: FY } = graph.buffers;
  graph.heat += (graph.heatTo - graph.heat) * (field ? .03 : .02);
  const heat = graph.heat;
  for (const e of graph.liveEdges) {
    const fa = familyOf(e.a), fb = familyOf(e.b);
    if (field && fa !== fb) pullInField(field, e, fa, fb, options.length, heat);
    else pullTogether(e, heat);
  }
  const taskGap = field ? 3 : 5;
  const regions = field && list.map((p) => field.regionOf(familyOf(p)));
  for (let i = 0; i < n; i++) {
    const p = list[i];
    X[i] = p.x + p.vx; Y[i] = p.y + p.vy; FX[i] = FY[i] = 0;
    R[i] = p.room + (p.kind === 'task' ? taskGap : .8);
  }
  const push = 230 * options.repulsion * heat;
  let pressed = false;
  for (let i = 0; i < n; i++) {
    const a = list[i], xi = X[i], yi = Y[i], ri = R[i], fa = familyOf(a);
    for (let j = i + 1; j < n; j++) {
      let dx = X[j] - xi, dy = Y[j] - yi, d2 = dx * dx + dy * dy;
      if (d2 > REPEL_REACH ** 2) continue;
      const b = list[j], fb = familyOf(b);
      // Tasks of different regions, and those on the way, pass each other.
      if (regions && fa !== fb && (fa.trip || fb.trip || regions[i] !== regions[j])) continue;
      if (d2 < 1) { dx = (i % 7) - 3 || 1; dy = (j % 5) - 2 || 1; d2 = dx * dx + dy * dy; }
      let fi = 0, fj = 0, gap = ri + R[j];
      if (regions && a.kind === 'task' && b.kind === 'task') fi = fj = pushApart(a, b, Math.sqrt(d2), regions[i].cell, options.repulsion, heat);
      else if (fa === fb || (a.kind === 'task' && b.kind === 'task')) { // tickets push only those of their own task
        const f = push / Math.max(d2, 60);
        fi = f * b.q; fj = f * a.q;
      }
      if (a.kind === 'ticket' && a.task === b) { gap = b.rTo + a.rTo + 3; fi *= .3; fj = 0; } // a ticket stands in the room of its own task, not on its circle
      if (d2 < gap * gap) {
        const d = Math.sqrt(d2), over = (gap - d) / d * .45;
        if (a.kind === 'task' && d < a.rTo + b.rTo - .5) pressed = true;
        // Of a ticket and a task only the ticket, which is first in the list, gives way; a held or a pinned circle never does.
        let part = .5;
        if (a.kind !== b.kind || isFixed(b)) part = 1;
        else if (isFixed(a)) part = 0;
        fi += over * part; fj += over * (1 - part);
      }
      FX[i] -= dx * fi; FY[i] -= dy * fi; FX[j] += dx * fj; FY[j] += dy * fj;
    }
  }
  // The pull to the centre is weaker along the longer side of the window.
  // A window that is not shown yet measures 0 by 0.
  const aspect = Math.sqrt(clamp(Math.max(1, size.w) / Math.max(1, size.h), .45, 2.2));
  const pullX = .055 * heat / aspect, pullY = .055 * heat * aspect;
  for (let i = 0; i < n; i++) {
    const p = list[i];
    p.px = p.x; p.py = p.y;
    if (p.held) { p.vx = p.vy = 0; continue; }
    if (field) { moveInField(field, p, FX[i], FY[i]); continue; }
    if (p.kind === 'ticket') {
      p.vx = (p.vx + FX[i]) * .6; p.vy = (p.vy + FY[i]) * .6;
      p.x += p.vx; p.y += p.vy;
      continue;
    }
    p.vx = (p.vx + FX[i] - p.x * pullX) * .6;
    p.vy = (p.vy + FY[i] - p.y * pullY) * .6;
    shift(p, p.x + p.vx - p.x, p.y + p.vy - p.y);
  }
  if (field && graph.tasks.some((t) => t.trip > 0)) { graph.heat = Math.max(graph.heat, graph.tripHeat); return; }
  graph.tripHeat = 0;
  // Links press a crowd together as long as there is warmth: circles that still lie on each other get time to part without it.
  if (graph.heatTo !== 0 || graph.heat >= (field && pressed ? COLD / 20 : COLD)) return;
  graph.heat = 0; graph.unsettled = false;
}

function pullTogether(e: GraphEdge, heat: number) {
  const { a, b, share, rest, pull } = e;
  const dx = b.x + b.vx - a.x - a.vx, dy = b.y + b.vy - a.y - a.vy, d = Math.sqrt(dx * dx + dy * dy) || 1;
  const f = (d - rest) / d * pull * heat;
  a.vx += dx * f * share; a.vy += dy * f * share;
  b.vx -= dx * f * (1 - share); b.vy -= dy * f * (1 - share);
}

/** Ticks until everything stands still. */
export function settle(graph: Graph, size: { w: number; h: number }) {
  while (isHot(graph)) tick(graph, size);
}

/** The layout of a graph that is opened for the first time, worked out in advance. */
export function startLayout(graph: Graph, size: { w: number; h: number }) {
  placeNewcomers(graph);
  graph.heat = 1;
  settle(graph, size);
}

/** The opening motion: the worked out layout is folded to the centre and let go. */
export function foldIn(graph: Graph) {
  for (const n of graph.liveNodes) { n.x = n.px = n.x * .06; n.y = n.py = n.y * .06; n.vx = n.vy = 0; }
  graph.heat = 1;
  graph.unsettled = true;
}
