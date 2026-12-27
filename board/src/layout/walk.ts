import {
  applyCardOffsets,
  ARC_LABEL_W,
  CARD_H,
  CARD_W,
  computeLayoutStructuralKey,
  DEFAULT_GAP_X,
  DIRECT_GAP,
  isShifted,
  layoutTicketGraph,
  linkCurve,
  moveLayout,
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
import type { TicketLink } from '../model';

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
  order: number;
}

/** All tickets of a task laid out as when the task is selected. */
export interface TaskTree {
  /** The structural key of the layout. */
  key: string;
  layout: TicketLayoutResult;
}

/** An unfolded task: its tree with the place of the layout's origin on the canvas. */
interface StandingTree extends TaskTree, Place {
  order: number;
}

/** The walk through the tickets of other tasks: what stands on the canvas next to the tree of the selected task. */
export interface Walk {
  /** In the order of the calls. */
  tickets: readonly CalledTicket[];
  /** The folder of every task with a called ticket. While the task is unfolded, this and its `tickets` are the places to fold back to. */
  folders: ReadonlyMap<number, Place & { side: Side }>;
  /** The drags of these cards and folders; the drags of the task's own cards are kept apart. */
  offsets: CardOffsets;
  /** The unfolded tasks: all their tickets stand as a tree under the folder. `order` counts the calls and the unfoldings together. */
  trees: ReadonlyMap<number, StandingTree>;
}

export const NO_WALK: Walk = { tickets: [], folders: new Map(), offsets: new Map(), trees: new Map() };

/** A folder is as wide as a ticket card; its height takes in the tab. */
const FOLDER_H = 96;
const FOLDER_GAP = 44;
/** The free room around a called card; the vertical one lets a short arrow be seen. */
const GAP_X = DEFAULT_GAP_X;
const GAP_Y = 36;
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

/** The place of the folder in the layout of its unfolded task: over the middle of the top tickets. */
function folderSlot(layout: TicketLayoutResult): Place {
  const top = layout.nodes.filter((n) => n.primaryParentId === null);
  const left = Math.min(...top.map((n) => n.x));
  const right = Math.max(...top.map((n) => n.x + n.width));
  return { x: (left + right - CARD_W) / 2, y: PAD_Y - FOLDER_GAP - FOLDER_H };
}

function folderPlace({ folders, trees }: Walk, taskId: number): Place {
  const tree = trees.get(taskId);
  if (!tree) return folders.get(taskId)!;
  const slot = folderSlot(tree.layout);
  return { x: tree.x + slot.x, y: tree.y + slot.y };
}

/** The folder of a task where it is shown. */
export function shownFolder(walk: Walk, taskId: number): LayoutPositionedNode {
  return nodeAt(folderIdOf(taskId), folderPlace(walk, taskId), FOLDER_H, walk.offsets);
}

function treeCards({ layout, x, y }: StandingTree, offsets: CardOffsets): LayoutPositionedNode[] {
  return layout.nodes.map((n) => nodeAt(n.id, { x: x + n.x, y: y + n.y }, CARD_H, offsets));
}

/** The folder and the tickets of one task where they are shown. */
function taskNodes(walk: Walk, taskId: number): LayoutPositionedNode[] {
  const tree = walk.trees.get(taskId);
  const cards = tree
    ? treeCards(tree, walk.offsets)
    : walk.tickets.filter((ticket) => ticket.taskId === taskId).map((ticket) => nodeAt(ticket.id, ticket, CARD_H, walk.offsets));
  return [shownFolder(walk, taskId), ...cards];
}

/** The called cards and folders where they are shown. */
function shownNodes(walk: Walk): LayoutPositionedNode[] {
  return [...walk.folders.keys()].flatMap((taskId) => taskNodes(walk, taskId));
}

function nextOrder({ tickets, trees }: Walk): number {
  return 1 + Math.max(0, ...tickets.map((ticket) => ticket.order), ...[...trees.values()].map((tree) => tree.order));
}

interface Search {
  /** Never back towards the caller; without it a place on either side will do. */
  side?: Side;
  /** How many steps up or down a step sideways is worth. */
  sideways: number;
  down?: boolean;
}

/** A new folder: beside a called card the arrow would run under it, so a place above or below is preferred. */
const beside = (side: Side): Search => ({ side, sideways: 2 });
/** A ticket that joins a standing folder never goes above it, and rather stands beside its first ticket than under the folder of another task. */
const joining = (side: Side): Search => ({ side, sideways: 1, down: true });
/** A whole tree. */
const NEAREST: Search = { sideways: 1 };

/** The free place for a block of the given size nearest to `ideal`. */
function findPlace(ideal: Place, width: number, height: number, taken: readonly LayoutPositionedNode[], { side, sideways, down: onlyDown }: Search): Place {
  // Going sideways, a place opens only at the wanted spot or right past a card.
  const columns = [ideal.x, ...taken.flatMap((n) => [n.x - GAP_X - width, n.x + n.width + GAP_X])]
    .filter((x) => side === undefined || (side === 'left' ? x <= ideal.x : x >= ideal.x))
    .sort((a, b) => Math.abs(a - ideal.x) - Math.abs(b - ideal.x));
  let best = ideal;
  let bestCost = Infinity;
  for (const x of columns) {
    const away = Math.abs(x - ideal.x) * sideways;
    if (away >= bestCost) break;
    const inColumn = taken.filter((n) => n.x - GAP_X - width < x - EPSILON && n.x + n.width + GAP_X > x + EPSILON);
    for (const down of onlyDown ? [true] : [false, true]) {
      let y = ideal.y;
      for (;;) {
        const hit = inColumn.find((n) => n.y - GAP_Y - height < y - EPSILON && n.y + n.height + GAP_Y > y + EPSILON);
        if (!hit) break;
        y = down ? hit.y + hit.height + GAP_Y : hit.y - GAP_Y - height;
      }
      const cost = Math.hypot(away, y - ideal.y);
      if (cost < bestCost) {
        best = { x, y };
        bestCost = cost;
      }
    }
  }
  return best;
}

/** The wanted x of a folder with its first ticket at the height of the caller: beside it, or past the edge of the caller's tree when a card of that tree is in the way. */
function besideCaller(caller: LayoutPositionedNode, side: Side, top: number, tree: readonly LayoutPositionedNode[]): number {
  const near = side === 'left' ? caller.x - DIRECT_GAP - CARD_W : caller.x + caller.width + DIRECT_GAP;
  const row = tree.filter((n) => n.y < caller.y + caller.height + GAP_Y && n.y + n.height + GAP_Y > top);
  if (!row.some((n) => n.id !== caller.id && n.x < near + CARD_W + GAP_X && n.x + n.width + GAP_X > near)) return near;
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
    const place = findPlace({ x: folder.x, y: folder.y + FOLDER_H + FOLDER_GAP }, CARD_W, CARD_H, taken, joining(standing.side));
    return { ...walk, tickets: [...walk.tickets, { ...call, ...place, order: nextOrder(walk) }] };
  }
  const above = FOLDER_H + FOLDER_GAP;
  const caller = taken.find((n) => n.id === call.callerId);
  const y = (caller ?? fallback).y - above;
  const tree = [own, ...[...walk.trees.keys()].map((taskId) => taskNodes(walk, taskId))].find((nodes) => nodes.some((n) => n.id === call.callerId));
  const x = caller ? besideCaller(caller, call.side, y, tree ?? []) : fallback.x;
  const place = findPlace({ x, y }, CARD_W, above + CARD_H, taken, beside(call.side));
  return {
    ...walk,
    tickets: [...walk.tickets, { ...call, x: place.x, y: place.y + above, order: nextOrder(walk) }],
    folders: new Map(walk.folders).set(call.taskId, { ...place, side: call.side }),
  };
}

/** Takes the given tickets off the canvas, and every folder left without a ticket. Their drags are forgotten. */
function closeWhere(walk: Walk, closes: (ticket: CalledTicket) => boolean): Walk {
  const tickets = walk.tickets.filter((ticket) => !closes(ticket));
  const folders = new Map([...walk.folders].filter(([taskId]) => tickets.some((ticket) => ticket.taskId === taskId)));
  const next = { ...walk, tickets, folders, trees: new Map([...walk.trees].filter(([taskId]) => folders.has(taskId))) };
  const kept = new Set(shownNodes(next).map((n) => n.id));
  return { ...next, offsets: new Map([...walk.offsets].filter(([id]) => kept.has(id))) };
}

export function closeTicket(walk: Walk, ticketId: string): Walk {
  return closeWhere(walk, (ticket) => ticket.id === ticketId);
}

export function closeTask(walk: Walk, taskId: number): Walk {
  return closeWhere(walk, (ticket) => ticket.taskId === taskId);
}

export function taskTree(ids: readonly string[], links: readonly TicketLink[]): TaskTree {
  const inputs = ids.map((id) => ({ id }));
  return { key: computeLayoutStructuralKey(inputs, links), layout: layoutTicketGraph(inputs, links) };
}

/** The drags that leave the given cards, those of them the owner has dragged, where `walk` shows them, now that `next` has other places for them. */
function keepDragged(walk: Walk, next: Walk, taskId: number): CardOffsets {
  const shown = new Map(taskNodes(walk, taskId).map((n) => [n.id, n]));
  const offsets = new Map(walk.offsets);
  for (const { id, x, y } of taskNodes({ ...next, offsets: new Map() }, taskId)) {
    const n = shown.get(id);
    if (n && isShifted(walk.offsets, id)) offsets.set(id, { dx: n.x - x, dy: n.y - y });
  }
  return offsets;
}

/** Puts the tree of a task with its folder on the free place nearest to where the folder stands now. What the owner has dragged stays. */
function seatTree(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number, tree: TaskTree & { order: number }): Walk {
  const { layout } = tree;
  const nodes = taskNodes(walk, taskId);
  const folder = nodes[0];
  const taken = [
    ...own,
    ...[...walk.folders.keys()].filter((id) => id !== taskId).flatMap((id) => taskNodes(walk, id)),
    ...nodes.filter((n) => isShifted(walk.offsets, n.id)),
  ];
  const slot = folderSlot(layout);
  // A dragged folder stays, and the place is for the tickets alone.
  const top = isShifted(walk.offsets, folder.id) ? PAD_Y : slot.y;
  const right = Math.max(
    ...layout.nodes.map((n) => n.x + n.width),
    ...layout.edges.map((edge) => (edge.labelPos ? edge.labelPos.x + ARC_LABEL_W : (edge.laneX ?? 0))),
  );
  const ideal = { x: folder.x - slot.x + PAD_X, y: folder.y - slot.y + top };
  const place = findPlace(ideal, right - PAD_X, layout.height - PAD_Y - top, taken, NEAREST);
  const next = { ...walk, trees: new Map(walk.trees).set(taskId, { ...tree, x: place.x - PAD_X, y: place.y - top }) };
  return { ...next, offsets: keepDragged(walk, next, taskId) };
}

/** Shows all tickets of a called task as its tree. Nothing else on the canvas moves. */
export function unfoldTask(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number, tree: TaskTree): Walk {
  return seatTree(walk, own, taskId, { ...tree, order: nextOrder(walk) });
}

/** Leaves of an unfolded task what the chips have called, at the former places or the nearest free ones. The drags of the task are forgotten. */
export function foldTask(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number): Walk {
  const dropped = new Set(taskNodes(walk, taskId).map((n) => n.id));
  const trees = new Map(walk.trees);
  trees.delete(taskId);
  const offsets = new Map([...walk.offsets].filter(([id]) => !dropped.has(id)));
  const folded = closeWhere({ ...walk, trees, offsets }, () => false);
  return folded.folders.has(taskId) ? settle(folded, own, taskNodes(folded, taskId)) : folded;
}

function overlap(a: LayoutPositionedNode, b: LayoutPositionedNode): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The tickets or links of an unfolded task have changed: its tree is laid out anew under the same folder. */
export function growTree(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number, tree: TaskTree): Walk {
  const old = walk.trees.get(taskId)!;
  const [from, to] = [folderSlot(old.layout), folderSlot(tree.layout)];
  const next = { ...walk, trees: new Map(walk.trees).set(taskId, { ...old, ...tree, x: old.x + from.x - to.x, y: old.y + from.y - to.y }) };
  const drag = walk.offsets.get(folderIdOf(taskId));
  const together = drag && old.layout.nodes.every((n) => {
    const offset = walk.offsets.get(n.id);
    return offset && Math.abs(offset.dx - drag.dx) < EPSILON && Math.abs(offset.dy - drag.dy) < EPSILON;
  });
  if (together) {
    // The whole tree has been dragged by its folder: a new ticket goes with it.
    const offsets = new Map(walk.offsets);
    for (const n of tree.layout.nodes) offsets.set(n.id, drag);
    return { ...next, offsets };
  }
  const offsets = new Map(keepDragged(walk, next, taskId));
  const known = new Set(old.layout.nodes.map((n) => n.id));
  for (const { id, primaryParentId } of tree.layout.nodes) {
    if (known.has(id)) continue;
    // A new ticket stands by its parent, also a dragged one, and never on a card dragged to its place.
    const parentDrag = offsets.get(primaryParentId ?? folderIdOf(taskId));
    const { x, y } = taskNodes({ ...next, offsets: new Map() }, taskId).find((n) => n.id === id)!;
    const wanted = nodeAt(id, { x, y }, CARD_H, new Map(parentDrag && [[id, parentDrag]]));
    const siblings = taskNodes({ ...next, offsets }, taskId).filter((n) => n.id !== id);
    const taken = parentDrag ? [...own, ...shownNodes({ ...next, offsets }).filter((n) => n.id !== id)] : siblings;
    const place = taken.some((n) => overlap(n, wanted)) ? findPlace(wanted, CARD_W, CARD_H, taken, NEAREST) : wanted;
    if (place.x !== x || place.y !== y) offsets.set(id, { dx: place.x - x, dy: place.y - y });
  }
  return { ...next, offsets };
}

/** `Reset Layout`: everything called is placed anew, in the order of the calls, and an unfolded task stays unfolded. */
export function placeAnew(walk: Walk, own: readonly LayoutPositionedNode[]): Walk {
  const steps = [
    // A caller may be closed by now: then the ticket stays about where it was.
    ...walk.tickets.map(({ x, y, order, ...call }) => ({ order, run: (next: Walk) => callTicket(next, own, call, { x, y }) })),
    ...[...walk.trees].map(([taskId, { key, layout, order }]) => ({ order, run: (next: Walk) => unfoldTask(next, own, taskId, { key, layout }) })),
  ];
  return steps.sort((a, b) => a.order - b.order).reduce((next, step) => step.run(next), NO_WALK);
}

export function hasShift(walk: Walk): boolean {
  return shownNodes(walk).some((n) => isShifted(walk.offsets, n.id));
}

/** Moves the given called cards of folded tasks, each to the nearest free place; a card on a free place stays. */
function settle(walk: Walk, own: readonly LayoutPositionedNode[], moving: readonly LayoutPositionedNode[]): Walk {
  const ids = new Set(moving.map((n) => n.id));
  const taken = [...own, ...shownNodes(walk).filter((n) => !ids.has(n.id))];
  const taskOf = new Map(walk.tickets.map((ticket) => [ticket.id, ticket.taskId]));
  for (const taskId of walk.folders.keys()) taskOf.set(folderIdOf(taskId), taskId);
  const places = new Map<string, Place>();
  for (const n of moving) {
    const place = findPlace(n, n.width, n.height, taken, beside(walk.folders.get(taskOf.get(n.id)!)!.side));
    places.set(n.id, { x: place.x, y: place.y });
    taken.push({ ...n, x: place.x, y: place.y });
  }
  return {
    ...walk,
    tickets: walk.tickets.map((ticket) => ({ ...ticket, ...places.get(ticket.id) })),
    folders: new Map([...walk.folders].map(([taskId, folder]) => [taskId, { ...folder, ...places.get(folderIdOf(taskId)) }])),
  };
}

/**
 * After a change of the tree or of an unfolded task: what it has grown onto moves to the nearest free place, an unfolded
 * task as a whole, unless the owner has dragged it.
 */
export function stepAside(walk: Walk, own: readonly LayoutPositionedNode[]): Walk {
  const standing = [...own];
  const covered = (n: LayoutPositionedNode) => !isShifted(walk.offsets, n.id) && standing.some((o) => overlap(o, n));
  let next = walk;
  for (const [taskId, tree] of walk.trees) {
    if (taskNodes(next, taskId).some(covered)) next = seatTree(next, own, taskId, tree);
    standing.push(...taskNodes(next, taskId));
  }
  const leaving = [...next.folders.keys()].filter((taskId) => !next.trees.has(taskId)).flatMap((taskId) => taskNodes(next, taskId)).filter(covered);
  return leaving.length === 0 ? next : settle(next, own, leaving);
}

/** What ties the called tickets to the tree and to each other; it depends on the links only, not on the places. */
export interface WalkLinks {
  links: CanvasLink[];
  /** The latest ticket of the same task on the canvas that the called ticket relies on; a ticket of an unfolded task has its tree for that. */
  parents: ReadonlyMap<string, string>;
}

/** Only links with a called end are given, and none within an unfolded task: a tree draws its links itself, also when a path now runs through a called ticket. */
export function walkLinks(ownIds: readonly string[], { tickets, trees }: Pick<Walk, 'tickets' | 'trees'>, links: readonly LayoutTicketEdgeInput[]): WalkLinks {
  const taskOf = new Map(tickets.map((ticket) => [ticket.id, ticket.taskId]));
  for (const [taskId, tree] of trees) for (const n of tree.layout.nodes) taskOf.set(n.id, taskId);
  const { back, arcs } = splitLinks(new Set([...ownIds, ...taskOf.keys()]), links);
  const isNew = ({ from, to }: CanvasLink) => {
    const [a, b] = [taskOf.get(from), taskOf.get(to)];
    return a === b ? a !== undefined && !trees.has(a) : true;
  };
  const repeatsPath = pathRepeatTest(back);
  const parents = new Map<string, string>();
  for (const { from, to } of back) {
    const before = parents.get(to);
    const taskId = taskOf.get(from);
    if (taskId === undefined || taskId !== taskOf.get(to) || trees.has(taskId)) continue;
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
  const trees = new Map([...walk.trees].map(([taskId, tree]) => [taskId, applyCardOffsets(moveLayout(tree.layout, tree), walk.offsets)]));
  const called: LayoutPositionedNode[] = [];
  const folderOf = new Map<string, LayoutPositionedNode>();
  for (const taskId of walk.folders.keys()) {
    const [folder, ...single] = taskNodes(walk, taskId);
    const cards = (trees.get(taskId)?.nodes ?? single).map((n) => ({
      ...n,
      primaryParentId: n.primaryParentId ?? parents.get(n.id) ?? folder.id,
      hasCycle: n.hasCycle || cyclic.has(n.id),
    }));
    for (const n of cards) if (n.primaryParentId === folder.id) folderOf.set(n.id, folder);
    called.push(folder, ...cards);
  }
  const nodes = [...own.nodes, ...called];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inTree = new Set([...trees.values()].flatMap((tree) => tree.nodes.map((n) => n.id)));

  const edges: LayoutRoutedEdge[] = [];
  for (const { from, to, kind, strength, sections } of links) {
    const { path, middle } = shortWay(byId.get(from)!, byId.get(to)!, kind === 'tree' ? TREE_PORT : ARC_PORT);
    const labelPos = kind === 'cycle' ? { x: middle.x - 23, y: middle.y } : undefined;
    edges.push({ id: `${from}->${to}:${kind}`, from, to, kind, strength, sections, path, labelPos });
  }
  for (const tree of trees.values()) edges.push(...tree.edges);
  for (const node of called) {
    const folder = folderOf.get(node.id);
    if (!folder) continue;
    // The lines of a tree fan out from under its folder; a single ticket may stand beside.
    const path = inTree.has(node.id) && node.y > folder.y + folder.height ? linkCurve(folder, node) : shortWay(folder, node, TREE_PORT).path;
    edges.push({ id: `${folder.id}->${node.id}`, from: folder.id, to: node.id, kind: 'folder', strength: 'strong', sections: [], path });
  }

  const drawn = [own, ...trees.values()];
  const left = Math.min(...drawn.map((tree) => tree.left), ...called.map((n) => n.x - PAD_X));
  const top = Math.min(...drawn.map((tree) => tree.top), ...called.map((n) => n.y - PAD_Y));
  return {
    ...own,
    nodes,
    edges: [...own.edges, ...edges],
    left,
    top,
    width: Math.max(...drawn.map((tree) => tree.left + tree.width), ...called.map((n) => n.x + n.width + PAD_X)) - left,
    height: Math.max(...drawn.map((tree) => tree.top + tree.height), ...called.map((n) => n.y + n.height + PAD_Y)) - top,
  };
}
