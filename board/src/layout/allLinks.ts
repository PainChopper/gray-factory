import { CLEARANCE, comesNear, drawnLine, merge, MERGE_GAP, openWay, roundCorners, runsUnder, TREE_PORT, type DrawnLine } from './openWay.ts';
import type { Place } from './freePlace.ts';
import { movePath, type LinePath } from './linePath.ts';
import { PAD_X, PAD_Y, type LayoutPositionedNode, type LayoutRoutedEdge, type TicketLayoutResult } from './picture.ts';
import { TIP } from './straightTips.ts';
import { undrawnLinks, type LayoutTicketEdgeInput } from './ticketLinks.ts';

/** The lanes beside a card: the nearest one, the step to the next ones and their number. */
const LANE = 8;
const LANES = 5;
/** Lanes nearer than this to another one are left out. */
const LANE_STEP = 4;
/** The straight way into a card, long enough for the arrow and the corner before it. */
const ENTRY = 26;
const RADIUS = ENTRY - TIP;
/** The places at the edge of a card where lines begin and end: how far apart, and how far from its corners. */
const PORT_STEP = 14;
const PORT_EDGE = 12;
/** How far a line may go out of the space between its cards while there is a way in there. */
const ROOM = 260;
/** What a turn, and a pixel along another line, cost in pixels of way. */
const TURN = 40;
const ALONG = 100;
/** The same for the way over the head of an arrow, and half the width of that head. */
const OVER_HEAD = 200;
const HEAD = 6;

/** Right, down, left, up. */
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

/** An end of a line at a card, and the point straight before the card from which the way is looked for. */
interface Port {
  at: Place;
  off: Place;
  /** The direction of the line there. */
  dir: number;
}

const inOrder = (values: Iterable<number>) => [...values].sort((a, b) => a - b);

/** The places along an edge of a card, from its middle to both sides. */
function placesAlong(start: number, size: number): number[] {
  const count = Math.floor((size / 2 - PORT_EDGE) / PORT_STEP);
  return Array.from({ length: 2 * count + 1 }, (_, i) => start + size / 2 + (i - count) * PORT_STEP);
}

/**
 * The free ports of the card `n`: lines leave at the bottom and come in at the top, as all links of a tree do, or use the
 * sides. The places of the `other` end count too: a line between two such places is straight.
 */
function portsOf(n: LayoutPositionedNode, other: LayoutPositionedNode, way: 'out' | 'in', cards: readonly LayoutPositionedNode[], lines: readonly DrawnLine[]): Port[] {
  const out = way === 'out';
  const stub = out ? LANE : ENTRY;
  const ends = lines.flatMap(({ points }) => [{ x: points[0], y: points[1] }, { x: points.at(-2)!, y: points.at(-1)! }]);
  const places = (start: number, size: number, from: number, length: number) =>
    new Set([...placesAlong(start, size), ...placesAlong(from, length).filter((at) => at >= start + PORT_EDGE && at <= start + size - PORT_EDGE)]);
  const ports: Port[] = [];
  for (const x of places(n.x, n.width, other.x, other.width)) {
    const y = out ? n.y + n.height : n.y;
    ports.push({ at: { x, y }, off: { x, y: y + (out ? stub : -stub) }, dir: 1 });
  }
  for (const y of places(n.y, n.height, other.y, other.height)) {
    ports.push({ at: { x: n.x + n.width, y }, off: { x: n.x + n.width + stub, y }, dir: out ? 0 : 2 });
    ports.push({ at: { x: n.x, y }, off: { x: n.x - stub, y }, dir: out ? 2 : 0 });
  }
  return ports.filter(
    ({ at, off }) =>
      ends.every((end) => Math.hypot(end.x - at.x, end.y - at.y) >= PORT_STEP - 1) &&
      !cards.some((card) => card.id !== n.id && runsUnder([at.x, at.y, off.x, off.y], card)),
  );
}

/** The lanes past the given edges of the cards, together with those that the ports need. */
function lanesOf(ports: Iterable<number>, sides: readonly (readonly [number, number])[], from: number, to: number): number[] {
  const lanes = new Set(ports);
  const beside = sides.flatMap(([a, b]) => Array.from({ length: LANES }, (_, i) => [a - LANE * (i + 1), b + LANE * (i + 1)]).flat());
  const taken = inOrder(lanes);
  for (const lane of inOrder(new Set(beside))) {
    if (lane < from || lane > to || taken.some((other) => Math.abs(other - lane) < LANE_STEP)) continue;
    taken.push(lane);
    lanes.add(lane);
  }
  return inOrder(lanes);
}

/** The first index whose value is not below `value`. */
function firstFrom(values: readonly number[], value: number): number {
  let [low, high] = [0, values.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (values[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The cheapest way from `u` to `v` along the lanes that goes under no card and along no line, or nothing. */
function wayRound(u: LayoutPositionedNode, v: LayoutPositionedNode, all: readonly LayoutPositionedNode[], lines: readonly DrawnLine[], room: number): LinePath | undefined {
  const [left, right] = [Math.min(u.x, v.x) - room, Math.max(u.x + u.width, v.x + v.width) + room];
  const [top, bottom] = [Math.min(u.y, v.y) - room, Math.max(u.y + u.height, v.y + v.height) + room];
  const cards = all.filter((n) => n.x < right && n.x + n.width > left && n.y < bottom && n.y + n.height > top);
  const starts = portsOf(u, v, 'out', cards, lines);
  const goals = portsOf(v, u, 'in', cards, lines);
  // Without goals nothing steers the search, and it would go over the whole field.
  if (starts.length === 0 || goals.length === 0) return undefined;
  const offs = [...starts, ...goals].map(({ off }) => off);
  const xs = lanesOf(offs.map(({ x }) => x), cards.map((n) => [n.x, n.x + n.width]), left, right);
  const ys = lanesOf(offs.map(({ y }) => y), cards.map((n) => [n.y, n.y + n.height]), top, bottom);
  const [w, h] = [xs.length, ys.length];

  // What the step from a crossing of two lanes to the next one, to the right and down, costs over its length.
  const across = new Float64Array(w * h);
  const down = new Float64Array(w * h);
  const charge = (x0: number, y0: number, x1: number, y1: number, cost: number) => {
    const [i0, i1, j0, j1] = [firstFrom(xs, x0), firstFrom(xs, x1), firstFrom(ys, y0), firstFrom(ys, y1)];
    for (let j = j0; j < j1; j++) for (let i = Math.max(0, i0 - 1); i < i1; i++) across[j * w + i] += cost;
    for (let j = Math.max(0, j0 - 1); j < j1; j++) for (let i = i0; i < i1; i++) down[j * w + i] += cost;
  };
  for (const n of cards) charge(n.x - CLEARANCE, n.y - CLEARANCE, n.x + n.width + CLEARANCE, n.y + n.height + CLEARANCE, Infinity);
  for (const { box, points, runs } of lines) {
    if (box[0] > right || box[2] < left || box[1] > bottom || box[3] < top) continue;
    const [ex, ey, x, y] = points.slice(-4);
    const length = Math.hypot(x - ex, y - ey) || 1;
    const [hx, hy] = [x - ((x - ex) / length) * TIP, y - ((y - ey) / length) * TIP];
    charge(Math.min(x, hx) - HEAD, Math.min(y, hy) - HEAD, Math.max(x, hx) + HEAD, Math.max(y, hy) + HEAD, OVER_HEAD);
    for (const { upright, at, start, end } of runs) {
      const [lanes, stops] = upright ? [xs, ys] : [ys, xs];
      // A lane right at the gap goes for a merged one: a curve is measured by its pieces.
      for (let lane = firstFrom(lanes, at - MERGE_GAP - 0.1); lane < lanes.length && lanes[lane] < at + MERGE_GAP + 0.1; lane++) {
        for (let i = Math.max(0, firstFrom(stops, start) - 1); i + 1 < stops.length && stops[i] < end; i++) {
          const along = Math.min(end, stops[i + 1]) - Math.max(start, stops[i]);
          if (upright) down[i * w + lane] += ALONG * along;
          else across[lane * w + i] += ALONG * along;
        }
      }
    }
  }

  // The shortest way over the crossings, each taken in every direction apart.
  const best = new Float64Array(4 * w * h).fill(Infinity);
  const before = new Int32Array(4 * w * h).fill(-1);
  const stateAt = ({ off, dir }: Port) => 4 * (firstFrom(ys, off.y) * w + firstFrom(xs, off.x)) + dir;
  const ends = new Map(goals.map((goal) => [stateAt(goal), goal]));
  const aim = [0, 1].map((odd) => goals.map(({ off }) => (odd ? off.y : off.x)));
  const [ax, bx, ay, by] = [Math.min(...aim[0]), Math.max(...aim[0]), Math.min(...aim[1]), Math.max(...aim[1])];
  const queue = new Queue();
  const reach = (state: number, cost: number, from: number) => {
    if (cost >= best[state]) return;
    best[state] = cost;
    before[state] = from;
    const dir = state & 3;
    const x = xs[(state >> 2) % w];
    const y = ys[Math.floor((state >> 2) / w)];
    // What is left at the least: the way, a turn to it, and two to come back.
    const dx = x < ax ? ax - x : Math.min(bx - x, 0);
    const dy = y < ay ? ay - y : Math.min(by - y, 0);
    const ahead = DX[dir] ? dx * DX[dir] : dy * DY[dir];
    const turns = ahead < 0 ? 2 : (DX[dir] ? dy : dx) === 0 ? 0 : 1;
    // Of two equal ways the one nearer to its end goes on.
    queue.add(state, cost + (Math.abs(dx) + Math.abs(dy) + turns * TURN) * 1.0001);
  };
  const first = new Map(starts.map((start) => [stateAt(start), start]));
  for (const state of first.keys()) reach(state, 0, -1);
  for (let state = queue.next(); state !== undefined; state = queue.next()) {
    const goal = ends.get(state);
    if (goal) {
      const points: Place[] = [goal.at];
      let [cur, dir] = [state, -1];
      for (;;) {
        const [cell, turned] = [cur >> 2, (cur & 3) !== dir];
        // Only the turns are kept, and the first point of the way is that of its port.
        if (turned && dir !== -1) points.push({ x: xs[cell % w], y: ys[Math.floor(cell / w)] });
        dir = cur & 3;
        if (before[cur] === -1) break;
        cur = before[cur];
      }
      points.push(first.get(cur)!.at);
      return roundCorners(points.reverse(), RADIUS);
    }
    const dir = state & 3;
    const cost = best[state];
    const x = (state >> 2) % w;
    const y = Math.floor((state >> 2) / w);
    for (let turn = -1; turn <= 1; turn++) {
      const next = (dir + turn) & 3;
      const nx = x + DX[next];
      const ny = y + DY[next];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const extra = DX[next] ? across[y * w + Math.min(x, nx)] : down[Math.min(y, ny) * w + x];
      if (extra === Infinity) continue;
      reach(4 * (ny * w + nx) + next, cost + Math.abs(xs[nx] - xs[x]) + Math.abs(ys[ny] - ys[y]) + extra + (turn === 0 ? 0 : TURN), state);
    }
  }
  return undefined;
}

/** Numbers by their cost, the least first. */
class Queue {
  private readonly items: number[] = [];
  private readonly costs: number[] = [];

  add(item: number, cost: number): void {
    const { items, costs } = this;
    let i = items.length;
    for (; i > 0; ) {
      const up = (i - 1) >> 1;
      if (costs[up] <= cost) break;
      items[i] = items[up];
      costs[i] = costs[up];
      i = up;
    }
    items[i] = item;
    costs[i] = cost;
  }

  next(): number | undefined {
    const { items, costs } = this;
    const least = items[0];
    const item = items.pop();
    const cost = costs.pop();
    if (item === undefined || cost === undefined || items.length === 0) return item;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child + 1 < items.length && costs[child + 1] < costs[child]) child++;
      if (child >= items.length || costs[child] >= cost) break;
      items[i] = items[child];
      costs[i] = costs[child];
      i = child;
    }
    items[i] = item;
    costs[i] = cost;
    return least;
  }
}

/** The cheapest free way from `u` to `v`, as a path and as a line on the canvas. */
function routeLink(u: LayoutPositionedNode, v: LayoutPositionedNode, nodes: readonly LayoutPositionedNode[], lines: readonly DrawnLine[]): { path: LinePath; line: DrawnLine } {
  let found: { path: LinePath; line: DrawnLine } | undefined;
  // Where all lanes near by are taken, the line goes farther out.
  for (const room of [ROOM, Infinity]) {
    const path = wayRound(u, v, nodes, lines, room);
    if (path === undefined) continue;
    const line = drawnLine(u.id, v.id, path);
    found = { path, line };
    if (!lines.some((other) => merge(line, other))) break;
  }
  // With a card laid over one of the two there may be no way round.
  return found ?? openWay(u, v, TREE_PORT, nodes, lines);
}

/** The arrows added to the last picture: while nothing has changed they are not looked for again. */
export interface AddedLinks {
  key: string;
  nodes: ReadonlyMap<string, LayoutPositionedNode>;
  edges: readonly LayoutRoutedEdge[];
  /** Found in the middle of a drag, some of them kept from before. */
  kept: boolean;
}

/**
 * The picture with an arrow of its own for every link between its cards. The cards and the arrows there keep their places;
 * the new ones go round the cards. The short ones come first and take the nearer lanes. In a drag only the arrows that
 * the drag concerns are looked for: the others stay, and the picture follows the pointer. `last` is what was `added` to
 * the picture before; while nothing has changed since, `added` is the same object.
 */
export function drawAllLinks(
  layout: TicketLayoutResult,
  links: readonly LayoutTicketEdgeInput[],
  dragging = false,
  last: AddedLinks | null = null,
): { picture: TicketLayoutResult; added: AddedLinks | null } {
  const { nodes } = layout;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const undrawn = undrawnLinks(layout, links);
  if (undrawn.length === 0) return { picture: layout, added: last };
  const key = JSON.stringify([nodes.map(({ id, x, y }) => [id, x, y]), layout.edges.map(({ path }) => path), undrawn.map(({ from, to }) => [from, to])]);
  let added = last;
  if (added?.key !== key || (added.kept && !dragging)) {
    const before = new Map(dragging ? last?.edges.map((edge) => [edge.id, edge]) : []);
    const lines = layout.edges.map((edge) => drawnLine(edge.from, edge.to, edge.path));
    const paths = new Map<string, LinePath>();
    const missing = undrawn.map((link) => ({ ...link, id: `${link.from}->${link.to}:${link.kind}`, u: byId.get(link.from)!, v: byId.get(link.to)! }));
    for (const { id, u, v } of missing) {
      const edge = before.get(id);
      const [a, b] = [last?.nodes.get(u.id), last?.nodes.get(v.id)];
      if (!edge || !a || !b) continue;
      const by = { dx: u.x - a.x, dy: u.y - a.y };
      // The ends of the line have to have moved alike.
      if (Math.hypot(v.x - b.x - by.dx, v.y - b.y - by.dy) > 0.01) continue;
      const path = by.dx === 0 && by.dy === 0 ? edge.path : movePath(edge.path, by.dx, by.dy);
      const line = drawnLine(u.id, v.id, path);
      // Only a card that has moved against the arrow can have got into its way: a corner passes others closely.
      const moved = (n: LayoutPositionedNode) => {
        const was = last!.nodes.get(n.id);
        return !was || Math.hypot(n.x - was.x - by.dx, n.y - was.y - by.dy) > 0.01;
      };
      if (nodes.some((n) => moved(n) && comesNear(line, n) && runsUnder(line.points, n))) continue;
      paths.set(id, path);
      lines.push(line);
    }
    const far = ({ u, v }: (typeof missing)[number]) => Math.abs(u.x - v.x) + Math.abs(u.y - v.y);
    for (const { id, u, v } of missing.filter((link) => !paths.has(link.id)).sort((a, b) => far(a) - far(b))) {
      const { path, line } = routeLink(u, v, nodes, lines);
      paths.set(id, path);
      lines.push(line);
    }
    added = { key, nodes: byId, edges: missing.map(({ id, from, to, kind }) => ({ id, from, to, kind, path: paths.get(id)! })), kept: dragging };
  }
  const { edges } = added;
  const boxes = edges.map(({ from, to, path }) => drawnLine(from, to, path).box);
  const left = Math.min(layout.left, ...boxes.map((box) => box[0] - PAD_X));
  const top = Math.min(layout.top, ...boxes.map((box) => box[1] - PAD_Y));
  const picture = {
    ...layout,
    edges: [...layout.edges, ...edges],
    left,
    top,
    width: Math.max(layout.left + layout.width, ...boxes.map((box) => box[2] + PAD_X)) - left,
    height: Math.max(layout.top + layout.height, ...boxes.map((box) => box[3] + PAD_Y)) - top,
  };
  return { picture, added };
}
