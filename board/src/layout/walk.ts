import {
  CARD_H,
  CARD_W,
  DEFAULT_GAP_X,
  DIRECT_GAP,
  isShifted,
  linkCurve,
  PAD_X,
  PAD_Y,
  pathRepeatTest,
  splitLinks,
  ticketNumber,
  type CanvasLink,
  type CardOffsets,
  type LayoutPositionedNode,
  type LayoutRoutedEdge,
  type LayoutTicketEdgeInput,
  type TicketLayoutResult,
} from './ticketLayout.ts';

/** Where a called card stands: left of its caller when the caller relies on it, right when it relies on the caller. */
export type Side = 'left' | 'right';

interface Place {
  x: number;
  y: number;
}

/** A ticket of another task that a chip has called onto the canvas, at the place the board chose for it. */
export interface CalledTicket extends Place {
  id: string;
  taskId: number;
  callerId: string;
  side: Side;
}

/** The walk through the tickets of other tasks: what stands on the canvas next to the tree of the selected task. */
export interface Walk {
  /** In the order of the calls. */
  tickets: readonly CalledTicket[];
  /** The folder of every task with a called ticket. */
  folders: ReadonlyMap<number, Place & { side: Side }>;
  /** The drags of these cards and folders; the drags of the task's own cards are kept apart. */
  offsets: CardOffsets;
}

export const NO_WALK: Walk = { tickets: [], folders: new Map(), offsets: new Map() };

/** A folder is as wide as a ticket card; its height takes in the tab. */
const FOLDER_H = 96;
const FOLDER_GAP = 44;
/** The free room around a called card; the vertical one lets a short arrow be seen. */
const GAP_X = DEFAULT_GAP_X;
const GAP_Y = 36;
/** For a new folder a step sideways costs as much as two up or down: beside a called card the arrow would run under it. */
const SIDEWAYS_COST = 2;
const EPSILON = 0.01;
/** Cards at least this far apart sideways are tied from side to side. */
const SIDE_GAP = 20;
/** The heights at which links leave and enter the sides of cards, clear of the arcs of the tree. */
const TREE_PORT = 0.55;
const ARC_PORT = 0.75;

export function folderIdOf(taskId: number): string {
  return `folder:${taskId}`;
}

function nodeAt(id: string, { x, y }: Place, height: number, offsets: CardOffsets): LayoutPositionedNode {
  const offset = offsets.get(id);
  return { id, x: x + (offset?.dx ?? 0), y: y + (offset?.dy ?? 0), width: CARD_W, height, rank: 0, primaryParentId: null, hasCycle: false };
}

/** The called cards and folders where they are shown. */
function shownNodes({ tickets, folders, offsets }: Walk): LayoutPositionedNode[] {
  return [
    ...[...folders].map(([taskId, folder]) => nodeAt(folderIdOf(taskId), folder, FOLDER_H, offsets)),
    ...tickets.map((ticket) => nodeAt(ticket.id, ticket, CARD_H, offsets)),
  ];
}

/**
 * The free place for a card of the given height nearest to `ideal`, never back towards the caller. A ticket that joins
 * a standing folder never goes above it, and rather stands beside its first ticket than under the folder of another task.
 */
function findPlace(ideal: Place, height: number, side: Side, taken: readonly LayoutPositionedNode[], joins = false): Place {
  const outward = side === 'left' ? -1 : 1;
  // Going outward, a place opens only at the wanted spot or right past a card.
  const columns = [ideal.x, ...taken.map((n) => (side === 'left' ? n.x - GAP_X - CARD_W : n.x + n.width + GAP_X))]
    .filter((x) => (x - ideal.x) * outward >= 0)
    .sort((a, b) => (a - b) * outward);
  let best = ideal;
  let bestCost = Infinity;
  for (const x of columns) {
    const sideways = Math.abs(x - ideal.x) * (joins ? 1 : SIDEWAYS_COST);
    if (sideways >= bestCost) break;
    const inColumn = taken.filter((n) => n.x - GAP_X - CARD_W < x - EPSILON && n.x + n.width + GAP_X > x + EPSILON);
    for (const down of joins ? [true] : [false, true]) {
      let y = ideal.y;
      for (;;) {
        const hit = inColumn.find((n) => n.y - GAP_Y - height < y - EPSILON && n.y + n.height + GAP_Y > y + EPSILON);
        if (!hit) break;
        y = down ? hit.y + hit.height + GAP_Y : hit.y - GAP_Y - height;
      }
      const cost = Math.hypot(sideways, y - ideal.y);
      if (cost < bestCost) {
        best = { x, y };
        bestCost = cost;
      }
    }
  }
  return best;
}

/** The wanted x of a folder with its first ticket at the height of the caller: beside it, or past the edge of the tree when a card of the tree is in the way. */
function besideCaller(caller: LayoutPositionedNode, side: Side, top: number, own: readonly LayoutPositionedNode[]): number {
  const beside = side === 'left' ? caller.x - DIRECT_GAP - CARD_W : caller.x + caller.width + DIRECT_GAP;
  if (!own.includes(caller)) return beside;
  const row = own.filter((n) => n.y < caller.y + caller.height + GAP_Y && n.y + n.height + GAP_Y > top);
  if (!row.some((n) => n.x < beside + CARD_W + GAP_X && n.x + n.width + GAP_X > beside)) return beside;
  return side === 'left'
    ? Math.min(...row.map((n) => n.x)) - DIRECT_GAP - CARD_W
    : Math.max(...row.map((n) => n.x + n.width)) + DIRECT_GAP;
}

type Call = Pick<CalledTicket, 'id' | 'taskId' | 'callerId' | 'side'>;

/**
 * Puts a ticket of another task on the canvas, under the folder of its task; the first one brings the folder with it.
 * `own` is the tree of the selected task as it is shown. Nothing already standing moves. `fallback` is the wanted place
 * when the caller is not on the canvas.
 */
export function callTicket(walk: Walk, own: readonly LayoutPositionedNode[], call: Call, fallback: Place = { x: 0, y: 0 }): Walk {
  const taken = [...own, ...shownNodes(walk)];
  const standing = walk.folders.get(call.taskId);
  if (standing) {
    const folder = taken.find((n) => n.id === folderIdOf(call.taskId))!;
    const place = findPlace({ x: folder.x, y: folder.y + FOLDER_H + FOLDER_GAP }, CARD_H, standing.side, taken, true);
    return { ...walk, tickets: [...walk.tickets, { ...call, ...place }] };
  }
  const above = FOLDER_H + FOLDER_GAP;
  const caller = taken.find((n) => n.id === call.callerId);
  const y = (caller ?? fallback).y - above;
  const x = caller ? besideCaller(caller, call.side, y, own) : fallback.x;
  const place = findPlace({ x, y }, above + CARD_H, call.side, taken);
  return {
    ...walk,
    tickets: [...walk.tickets, { ...call, x: place.x, y: place.y + above }],
    folders: new Map(walk.folders).set(call.taskId, { ...place, side: call.side }),
  };
}

/** Takes the given tickets off the canvas, and every folder left without a ticket. Their drags are forgotten. */
function closeWhere(walk: Walk, closes: (ticket: CalledTicket) => boolean): Walk {
  const tickets = walk.tickets.filter((ticket) => !closes(ticket));
  const folders = new Map([...walk.folders].filter(([taskId]) => tickets.some((ticket) => ticket.taskId === taskId)));
  const kept = new Set([...tickets.map((ticket) => ticket.id), ...[...folders.keys()].map(folderIdOf)]);
  return { tickets, folders, offsets: new Map([...walk.offsets].filter(([id]) => kept.has(id))) };
}

export function closeTicket(walk: Walk, ticketId: string): Walk {
  return closeWhere(walk, (ticket) => ticket.id === ticketId);
}

export function closeTask(walk: Walk, taskId: number): Walk {
  return closeWhere(walk, (ticket) => ticket.taskId === taskId);
}

/** `Reset Layout`: everything called is placed anew, in the order of the calls. */
export function placeAnew(walk: Walk, own: readonly LayoutPositionedNode[]): Walk {
  // A caller may be closed by now: then the ticket stays about where it was.
  return walk.tickets.reduce((next, { x, y, ...call }) => callTicket(next, own, call, { x, y }), NO_WALK);
}

export function hasShift({ tickets, folders, offsets }: Walk): boolean {
  return tickets.some((ticket) => isShifted(offsets, ticket.id)) || [...folders.keys()].some((taskId) => isShifted(offsets, folderIdOf(taskId)));
}

/** After a change of the tree: a called card the tree has grown onto moves to the nearest free place, unless the owner has dragged it. */
export function stepAside(walk: Walk, own: readonly LayoutPositionedNode[]): Walk {
  const covered = (n: LayoutPositionedNode) =>
    !isShifted(walk.offsets, n.id) &&
    own.some((o) => o.x < n.x + n.width && o.x + o.width > n.x && o.y < n.y + n.height && o.y + o.height > n.y);
  const nodes = shownNodes(walk);
  const leaving = nodes.filter(covered);
  if (leaving.length === 0) return walk;
  const taken = [...own, ...nodes.filter((n) => !leaving.includes(n))];
  const places = new Map<string, Place>();
  const taskOf = new Map(walk.tickets.map((ticket) => [ticket.id, ticket.taskId]));
  for (const [taskId] of walk.folders) taskOf.set(folderIdOf(taskId), taskId);
  for (const n of leaving) {
    const place = findPlace(n, n.height, walk.folders.get(taskOf.get(n.id)!)!.side, taken);
    places.set(n.id, place);
    taken.push({ ...n, ...place });
  }
  return {
    ...walk,
    tickets: walk.tickets.map((ticket) => ({ ...ticket, ...places.get(ticket.id) })),
    folders: new Map([...walk.folders].map(([taskId, folder]) => [taskId, { ...folder, ...places.get(folderIdOf(taskId)) }])),
  };
}

/** What ties the called tickets to the tree and to each other; it depends on the links only, not on the places. */
export interface WalkLinks {
  links: CanvasLink[];
  /** The latest ticket of the same task on the canvas that the called ticket relies on. */
  parents: ReadonlyMap<string, string>;
}

/** Only links with a called end are given: a link of the tree is drawn by the tree, also when a path now runs through a called ticket. */
export function walkLinks(ownIds: readonly string[], tickets: readonly CalledTicket[], links: readonly LayoutTicketEdgeInput[]): WalkLinks {
  const taskOf = new Map(tickets.map((ticket) => [ticket.id, ticket.taskId]));
  const { back, arcs } = splitLinks(new Set([...ownIds, ...taskOf.keys()]), links);
  const isNew = (link: CanvasLink) => taskOf.has(link.from) || taskOf.has(link.to);
  const repeatsPath = pathRepeatTest(back);
  const parents = new Map<string, string>();
  for (const { from, to } of back) {
    const before = parents.get(to);
    if (!taskOf.has(from) || taskOf.get(from) !== taskOf.get(to)) continue;
    if (before === undefined || ticketNumber(before) < ticketNumber(from)) parents.set(to, from);
  }
  return { links: [...back.filter((link) => isNew(link) && !repeatsPath(link)), ...arcs.filter(isNew)], parents };
}

/** The short way between two cards: from side to side, or from edge to edge when one stands over the other. It may run under other cards. */
function shortWay(u: LayoutPositionedNode, v: LayoutPositionedNode, port: number): { path: string; middle: Place } {
  const toRight = v.x + v.width / 2 >= u.x + u.width / 2;
  const [left, right] = toRight ? [u, v] : [v, u];
  if (right.x - left.x - left.width < SIDE_GAP) {
    const down = v.y + v.height / 2 >= u.y + u.height / 2;
    const middle = { x: (u.x + u.width / 2 + v.x + v.width / 2) / 2, y: down ? (u.y + u.height + v.y) / 2 : (v.y + v.height + u.y) / 2 };
    if (down) return { path: linkCurve(u, v), middle };
    const [x1, y1, x2, y2] = [u.x + u.width / 2, u.y, v.x + v.width / 2, v.y + v.height];
    const bend = Math.max(40, Math.abs(y1 - y2) * 0.52);
    return { path: `M ${x1} ${y1} C ${x1} ${y1 - bend}, ${x2} ${y2 + bend}, ${x2} ${y2}`, middle };
  }
  const [x1, y1] = [toRight ? u.x + u.width : u.x, u.y + u.height * port];
  const [x2, y2] = [toRight ? v.x : v.x + v.width, v.y + v.height * port];
  const bend = (x2 - x1) / 2;
  return { path: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`, middle: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
}

/** The tree as it is shown, together with everything called. Without a called ticket it is the tree itself. */
export function addWalk(own: TicketLayoutResult, walk: Walk, { links, parents }: WalkLinks): TicketLayoutResult {
  if (walk.tickets.length === 0) return own;
  const cyclic = new Set(links.filter((link) => link.mutual).flatMap((link) => [link.from, link.to]));
  const called = shownNodes(walk);
  const taskOf = new Map(walk.tickets.map((ticket) => [ticket.id, ticket.taskId]));
  for (const node of called) {
    const taskId = taskOf.get(node.id);
    if (taskId === undefined) continue;
    node.primaryParentId = parents.get(node.id) ?? folderIdOf(taskId);
    node.hasCycle = cyclic.has(node.id);
  }
  const nodes = [...own.nodes, ...called];
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const edges: LayoutRoutedEdge[] = [];
  for (const { from, to, kind, strength, sections } of links) {
    const { path, middle } = shortWay(byId.get(from)!, byId.get(to)!, kind === 'tree' ? TREE_PORT : ARC_PORT);
    const labelPos = kind === 'cycle' ? { x: middle.x - 23, y: middle.y } : undefined;
    edges.push({ id: `${from}->${to}:${kind}`, from, to, kind, strength, sections, path, labelPos });
  }
  for (const node of called) {
    const folder = byId.get(node.primaryParentId ?? '');
    if (!folder || taskOf.has(folder.id)) continue;
    edges.push({ id: `${folder.id}->${node.id}`, from: folder.id, to: node.id, kind: 'folder', strength: 'strong', sections: [], path: shortWay(folder, node, TREE_PORT).path });
  }

  const left = Math.min(own.left, ...called.map((n) => n.x - PAD_X));
  const top = Math.min(own.top, ...called.map((n) => n.y - PAD_Y));
  return {
    ...own,
    nodes,
    edges: [...own.edges, ...edges],
    left,
    top,
    width: Math.max(own.left + own.width, ...called.map((n) => n.x + n.width + PAD_X)) - left,
    height: Math.max(own.top + own.height, ...called.map((n) => n.y + n.height + PAD_Y)) - top,
  };
}
