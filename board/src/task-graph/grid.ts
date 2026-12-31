// The regions of the views `kanban` and `tiles`: a rectangle for each state. Where they are, how they move, what is inside
// and how a tile is dragged. In the graph the centre of the window is (0, 0), and `z` units are a pixel of the layout.
import { TASK_STATES, type TaskState } from '../model.ts';
import { HEAD, kanbanBoxes, sum, type Box, type GridBoxes, type GridSize, type StateCounts } from './boxes.ts';
import { ease, type Camera } from './camera.ts';
import { VIEW_TRIP_HEAT, type Field, type Region } from './field.ts';
import { shift } from './flight.ts';
import { familyOf, type Graph, type TaskNode } from './forces.ts';
import { drawGrid } from './gridPaint.ts';
import { clamp } from './numbers.ts';
import { dealShares, freeShare, type Place, type Share } from './places.ts';
import { LAYERS, type Arrangement, type Orders } from './memory.ts';
import { bestOrders, orderNearest, tileBoxes, tilePlan, type StateLink, type TilePlan } from './tiles.ts';

export interface GridRegion extends Region {
  state: TaskState;
  members: TaskNode[];
  /** The frame and the room for circles in it, as they are now and where they go to. */
  out: Box; outTo: Box; in: Box; inTo: Box;
}
/** A dragged tile. */
export interface Lift {
  state: TaskState;
  /** The pointer in the graph, and where it holds the tile: a part of the width, and the height from the top. */
  at: Place;
  part: number;
  down: number;
  /** The orders when the tile was taken. */
  first: Orders;
}

export interface Grid extends Field {
  regions: Map<TaskState, GridRegion>;
  layers: { name: string; states: readonly TaskState[]; out: Box; outTo: Box }[];
  /** How much of the layers around the tiles is seen, from 0 to 1. */
  layersAlpha: number;
  z: number;
  zTo: number;
  /** The tile under the hand of the reader, and the one whose head is under the mouse. */
  lift: Lift | null;
  hot: TaskState | null;
  /** The tile whose head is at the point of the graph. */
  tileAt: (at: Place) => TaskState | null;
  takeTile: (state: TaskState, at: Place) => void;
  /** Moves the taken tile with the pointer; true when that has changed the order of its layer. */
  dragTile: (graph: Graph, at: Place) => boolean;
  /** Whether the reader has moved a tile or a task in the tiles. */
  isArranged: () => boolean;
  /** Forgets what the reader has moved. */
  reset: () => void;
}

/** The frame around some boxes. */
function around(list: readonly Box[]): Box {
  const x = Math.min(...list.map((b) => b.x)), y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
}
const box = (): Box => ({ x: 0, y: 0, w: 0, h: 0 });
const SIDES = ['x', 'y', 'w', 'h'] as const;
/** `margin` and as much of `spare` as a wall of the length `size` can give: where more than three circles stand side by side. */
const wallMargin = (size: number, margin: number, spare: number) => Math.min(margin + clamp((size / margin - 6) * 2, 0, spare), size / 2);

const countStates = (tasks: readonly { state: TaskState }[]): StateCounts => {
  const counts = { NEW: 0, IN_PROGRESS: 0, PAUSED: 0, BLOCKED: 0, IN_REVIEW: 0, DONE: 0, CANCELLED: 0 };
  for (const t of tasks) counts[t.state]++;
  return counts;
};

/** Linked tasks of two states, by all links: the threshold of the settings does not move the tiles. */
function linksOfStates(graph: Graph): StateLink[] {
  const links = new Map<string, StateLink>();
  for (const e of graph.edges) {
    if (e.kind === 'member' || e.kind === 'ticket') continue;
    const [a, b] = [familyOf(e.a).state, familyOf(e.b).state].sort((p, q) => TASK_STATES.indexOf(p) - TASK_STATES.indexOf(q));
    if (a === b) continue;
    const link = links.get(a + b) ?? { a, b, n: 0 };
    link.n++;
    links.set(a + b, link);
  }
  return [...links.values()];
}

export function createGrid(arrangement: Arrangement): Grid {
  const regions = new Map(TASK_STATES.map((state): [TaskState, GridRegion] => [state, { state, members: [], out: box(), outTo: box(), in: box(), inTo: box(), cell: 80, wide: 150 }]));
  let size: GridSize = { w: 1, h: 1, narrow: false };
  /** How many times the regions are larger than the window, 1 when they fit it; and the middle of them all. */
  let fit = 1, middle: Place = { x: 0, y: 0 };
  /** The orders the view has chosen itself. They stay while the board changes: the tiles do not jump under the eyes. */
  let auto: Orders | null = null;
  let plan: { key: string; is: TilePlan } | null = null;

  const regionOf = (t: { state: TaskState }) => regions.get(t.state)!; // there is one for every state
  const spot = (r: Box, { u, v }: Share): Place => ({ x: r.x + u * r.w, y: r.y + v * r.h });

  const planOf = (counts: StateCounts): TilePlan => {
    const key = JSON.stringify([counts, size]);
    if (plan?.key !== key) plan = { key, is: tilePlan(counts, size) };
    return plan.is;
  };
  const ordersNow = (): Orders => LAYERS.map((layer, i) => arrangement.orders[i] ?? auto?.[i] ?? layer.states);

  function boxesOf(graph: Graph): GridBoxes {
    const counts = countStates(graph.tasks);
    if (graph.options.view === 'kanban') return kanbanBoxes(counts, size);
    auto ??= bestOrders(counts, size, planOf(counts), linksOfStates(graph));
    return tileBoxes(counts, size, planOf(counts), ordersNow());
  }

  /** Works out where the regions go. They move there by themselves, and the circles ride with them. */
  function layOut(graph: Graph) {
    const { boxes, layers } = boxesOf(graph), all = [...boxes.values(), ...layers ?? []];
    const w = Math.max(size.w, ...all.map((b) => b.x + b.w)), h = Math.max(size.h, ...all.map((b) => b.y + b.h));
    fit = Math.max(w / size.w, h / size.h);
    middle = { x: w / 2, y: h / 2 };
    let z = 1;
    const inner = new Map<TaskState, Box>();
    for (const [state, b] of boxes) {
      const { members } = regionOf({ state });
      const i = { x: b.x + 6, y: b.y + HEAD, w: b.w - 12, h: Math.max(4, b.h - HEAD - 6) };
      if (members.length) {
        // A short column is filled from the top, as cards are.
        if (!layers && !size.narrow) i.h = Math.min(i.h, Math.max(110, members.length * 12500 / i.w));
        z = Math.max(z, Math.sqrt(sum(members, (t) => (2 * t.room + 8) ** 2) / (i.w * i.h) / .74), (2 * Math.max(...members.map((t) => t.room)) + 8) / Math.min(i.w, i.h));
      }
      inner.set(state, i);
    }
    const place = (b: Box): Box => ({ x: (b.x - middle.x) * z, y: (b.y - middle.y) * z, w: b.w * z, h: b.h * z });
    for (const r of regions.values()) {
      r.outTo = place(boxes.get(r.state) ?? box()); r.inTo = place(inner.get(r.state) ?? box());
      r.cell = Math.sqrt(r.inTo.w * r.inTo.h / Math.max(1, r.members.length));
      r.wide = Math.round(clamp(r.inTo.w / z - 4, 84, 150));
    }
    grid.layers.forEach((layer, i) => { layer.outTo = layers ? place(layers[i]) : around(layer.states.map((state) => regionOf({ state }).outTo)); });
    grid.zTo = z;
    if (grid.alpha < .02) { // nothing is seen yet: no need to move
      grid.z = z;
      for (const r of regions.values()) { r.out = { ...r.outTo }; r.in = { ...r.inTo }; }
      for (const layer of grid.layers) layer.out = { ...layer.outTo };
    }
  }

  function shareAt(t: TaskNode): Share {
    const r = regionOf(t).in;
    return { u: (t.x - r.x) / (r.w || 1), v: (t.y - r.y) / (r.h || 1) };
  }

  /** The part of the window that the names of a region keep to. */
  function nameRoom(t: TaskNode, { x: cx, y: cy, k }: Camera) {
    const { x, y, w, h } = regionOf(t).out;
    return { left: x * k + cx, right: (x + w) * k + cx, top: (y + HEAD * .7 * grid.z) * k + cy, bottom: (y + h) * k + cy };
  }

  function giveGoals(r: GridRegion) {
    const { w, h } = r.inTo;
    const pinned = r.members.filter((t) => t.pin), free = r.members.filter((t) => !t.pin), lost = free.filter((t) => !t.goal);
    const leaves = new Set(lost);
    /** Where a task stands, or will stand when it has got there; a pinned one is no nearer to the walls than its size lets it. */
    const standsAt = (t: TaskNode): Share => {
      if (t.pin) {
        const mx = Math.min(.5, (t.room + 1) / w), my = Math.min(.5, (t.room + 1) / h);
        return { u: clamp(t.pin.u, mx, 1 - mx), v: clamp(t.pin.v, my, 1 - my) };
      }
      return t.goal && (leaves.has(t) || t.trip || !t.placed || t.held) ? t.goal : shareAt(t);
    };
    const freeFor = (t: TaskNode) => freeShare(r.members.flatMap((o) => (o !== t && o.goal ? [{ ...standsAt(o), r: o.room }] : [])), w, h, t.room);
    for (const t of pinned) t.goal = t.pin;
    if (lost.length === free.length) dealShares(free, w, h).forEach((share, i) => { free[i].goal = share; });
    else for (const t of lost) t.goal = freeFor(t);
    // A pinned circle does not give way, so it could hold another one against a wall: whoever is under it flies elsewhere.
    for (const t of free) {
      const at = standsAt(t);
      const under = pinned.some((p) => { const to = standsAt(p); return Math.hypot((to.u - at.u) * w, (to.v - at.v) * h) < p.rTo + t.rTo - .5; });
      if (t.held || !under) continue;
      t.goal = freeFor(t);
      t.trip ||= 1;
    }
  }

  const grid: Grid = {
    regions, alpha: 0, layersAlpha: 0, z: 1, zTo: 1, lift: null, hot: null,
    layers: LAYERS.map((layer) => ({ ...layer, out: box(), outTo: box() })),
    regionOf,
    regionsIn: () => regionOf,
    placeOf: (t, share) => spot(regionOf(t).in, share),
    inside(n, at, margin, spare) {
      const r = regionOf(familyOf(n)).in, mx = wallMargin(r.w, margin, spare), my = wallMargin(r.h, margin, spare);
      return { x: clamp(at.x, r.x + mx, r.x + r.w - mx), y: clamp(at.y, r.y + my, r.y + r.h - my) };
    },
    slow(n, from, to) {
      if (to.x !== from.x) n.vx = 0;
      if (to.y !== from.y) n.vy = 0;
    },
    nudgeName(t, box, cam) {
      const { left, right } = nameRoom(t, cam), from = left + 1, to = right - box[2] - 1;
      return to > from ? [clamp(box[0], from, to), box[1], box[2], box[3]] : box;
    },
    takesName(t, [x, y, w, h], cam) {
      const { left, right, top, bottom } = nameRoom(t, cam);
      return x >= left && x + w <= right && y >= top && y + h <= bottom + 1;
    },
    arrange(graph) {
      const byId = new Map(graph.tasks.map((t) => [t.id, t]));
      for (const [id, { state }] of arrangement.pins) if (byId.get(id)?.state !== state) arrangement.pins.delete(id);
      for (const t of graph.tasks) t.pin = graph.options.view === 'tiles' ? arrangement.pins.get(t.id)?.share ?? null : null;
      for (const r of regions.values()) r.members = graph.tasks.filter((t) => t.state === r.state);
      layOut(graph);
      for (const r of regions.values()) giveGoals(r);
    },
    frame: ({ w, h }) => ({ k: 1 / (grid.zTo * fit), x: w / 2, y: h / 2 }),
    resize({ w, h }, narrow) {
      size = { w: Math.max(1, w - (narrow ? 16 : 36)), h: Math.max(1, h - (narrow ? 8 : 12)), narrow };
      auto = null;
    },
    move(graph, part) {
      const { lift } = grid;
      let moving = ease(grid, 'z', grid.zTo, part, .001);
      for (const r of regions.values()) {
        const was = { ...r.in }, isLifted = lift?.state === r.state;
        let changed = false;
        for (const side of SIDES) {
          if (isLifted && (side === 'x' || side === 'y')) continue;
          changed = ease(r.out, side, r.outTo[side], part, .05) || changed;
          changed = ease(r.in, side, r.inTo[side], part, .05) || changed;
        }
        if (lift && isLifted) {
          // The frame goes with the pointer, and the room in it keeps its place in the frame.
          r.out.x = lift.at.x - lift.part * r.out.w; r.out.y = lift.at.y - lift.down;
          r.in.x = r.out.x + r.inTo.x - r.outTo.x; r.in.y = r.out.y + r.inTo.y - r.outTo.y;
        }
        // The last step ends the way and still takes the circles along.
        if (!changed && SIDES.every((side) => r.in[side] === was[side])) continue;
        moving = true;
        if (graph.field !== grid) continue;
        for (const t of r.members) {
          if (t.trip || t.held || !t.on) continue;
          const to = spot(r.in, t.pin ?? { u: (t.x - was.x) / (was.w || 1), v: (t.y - was.y) / (was.h || 1) });
          shift(t, to.x - t.x, to.y - t.y, true);
        }
      }
      for (const layer of grid.layers) for (const side of SIDES) moving = ease(layer.out, side, layer.outTo[side], part, .05) || moving;
      return moving;
    },
    shareAt,
    draw: (painter, cam) => drawGrid(painter, grid, cam),
    // In a tile the task stays right where it was put.
    putDown(graph, t, from) {
      const { out: o, in: r } = regionOf(t), m = t.room + 1;
      const isOut = t.x < o.x || t.x > o.x + o.w || t.y < o.y || t.y > o.y + o.h;
      if (isOut) {
        // It flies back to its pin or to `from`, which is outside too when the task was caught on its way. The walls hold it
        // at the goal as they will when it has come.
        const { x, y } = grid.inside(t, spot(r, t.pin ?? from), m, t.pin ? 0 : 5);
        t.goal = { u: (x - r.x) / r.w, v: (y - r.y) / r.h };
      } else {
        const { x, y } = grid.inside(t, t, m, 0);
        t.goal = { u: (x - r.x) / r.w, v: (y - r.y) / r.h };
        if (graph.options.view === 'tiles') {
          t.pin = t.goal;
          arrangement.pins.set(t.id, { state: t.state, share: t.goal });
          giveGoals(regionOf(t));
        }
      }
      t.trip = 1;
      t.byHand = !isOut;
      graph.tripHeat = VIEW_TRIP_HEAT;
    },
    tileAt({ x, y }) {
      const found = [...regions.values()].find(({ out: o }) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + Math.min(o.h, HEAD * grid.z));
      return found?.state ?? null;
    },
    takeTile(state, at) {
      const { out } = regionOf({ state });
      grid.lift = { state, at, part: (at.x - out.x) / out.w, down: at.y - out.y, first: ordersNow() };
    },
    dragTile(graph, at) {
      const { lift } = grid;
      if (!lift) return false;
      lift.at = at;
      const layer = LAYERS.findIndex((l) => l.states.includes(lift.state)), l = grid.layers[layer].outTo, { out } = regionOf(lift);
      // Outside its layer the tile has the place it was taken from.
      let order = lift.first[layer];
      if (at.x > l.x && at.x < l.x + l.w && at.y > l.y && at.y < l.y + l.h) {
        const counts = countStates(graph.tasks);
        order = orderNearest(counts, size, planOf(counts), lift.first, layer, lift.state, {
          x: (at.x - lift.part * out.w + out.w / 2) / grid.zTo + middle.x, y: (at.y - lift.down + out.h / 2) / grid.zTo + middle.y,
        });
      }
      if (order.join() === ordersNow()[layer].join()) return false;
      arrangement.orders[layer] = order;
      return true;
    },
    isArranged: () => arrangement.pins.size > 0 || arrangement.orders.some((order, i) => order !== null && order.join() !== auto?.[i].join()),
    reset() {
      arrangement.orders.fill(null);
      arrangement.pins.clear();
      auto = null;
    },
  };
  return grid;
}
