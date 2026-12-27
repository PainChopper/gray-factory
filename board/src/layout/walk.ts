import {
  applyCardOffsets,
  ARC_LABEL_W,
  CARD_H,
  CARD_W,
  computeLayoutStructuralKey,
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
import { beside, findOpenPlace, findPlace, GAP_X, GAP_Y, joining, NEAREST, overlap, type Place } from './freePlace.ts';
import { pathPoints } from './edgeHit.ts';
import { ARC_PORT, CARD_HARM, drawnLine, openWay, runsUnder, TREE_PORT, type DrawnLine } from './openWay.ts';
import { keepDragged, keepPlaces, stayShift } from './regrow.ts';
import type { TicketLink } from '../model';

/** Where a called card stands: left of its caller when the caller relies on it, right when it relies on the caller. */
export type Side = 'left' | 'right';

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

const NO_OFFSETS: CardOffsets = new Map();

export const NO_WALK: Walk = { tickets: [], folders: new Map(), offsets: new Map(), trees: new Map() };

/** A folder is as wide as a ticket card; its height takes in the tab. */
const FOLDER_H = 96;
const FOLDER_GAP = 44;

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

/** The same for an unfolded task, with the parents: the top tickets have the folder for one. */
function treeNodes(walk: Walk, taskId: number): LayoutPositionedNode[] {
  const parents = new Map(walk.trees.get(taskId)!.layout.nodes.map((n) => [n.id, n.primaryParentId ?? folderIdOf(taskId)]));
  return taskNodes(walk, taskId).map((n) => ({ ...n, primaryParentId: parents.get(n.id) ?? null }));
}

/** The called cards and folders where they are shown. */
export function shownNodes(walk: Walk): LayoutPositionedNode[] {
  return [...walk.folders.keys()].flatMap((taskId) => taskNodes(walk, taskId));
}

function nextOrder({ tickets, trees }: Walk): number {
  return 1 + Math.max(0, ...tickets.map((ticket) => ticket.order), ...[...trees.values()].map((tree) => tree.order));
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

/** The tree of the selected task as it is shown, and the links between all tickets. */
export interface Ground {
  own: TicketLayoutResult;
  links: readonly LayoutTicketEdgeInput[];
}

/**
 * Puts a ticket of another task on the canvas, under the folder of its task; the first one brings the folder with it.
 * Nothing already standing moves. `fallback` is the wanted place when the caller is not on the canvas.
 */
export function callTicket(walk: Walk, ground: Ground, call: Call, fallback: Place = { x: 0, y: 0 }): Walk {
  const { own, links } = ground;
  const ownIds = own.nodes.map((n) => n.id);
  const shown = addWalk(own, walk, walkLinks(ownIds, walk, links));
  const taken = shown.nodes;
  const ticket = { ...call, order: nextOrder(walk) };
  const added = walkLinks(ownIds, { tickets: [...walk.tickets, { ...ticket, x: 0, y: 0 }], trees: walk.trees }, links);
  const ends = added.links.filter((link) => link.from === call.id || link.to === call.id);
  const byId = new Map(taken.map((n) => [n.id, n]));
  const lines = shown.edges.map((edge) => drawnLine(edge.from, edge.to, edge.path));
  /** What the ticket does to the arrows when it stands at `card`: to its own ones, and to the others under `block`. */
  const harmWith = (card: LayoutPositionedNode, block: readonly LayoutPositionedNode[], fromFolder: readonly DrawnLine[]) => {
    const nodes = [...taken, ...block];
    const drawn = [...lines, ...fromFolder];
    let sum = 0;
    for (const { from, to, kind } of ends) {
      const [u, v] = [from === card.id ? card : byId.get(from)!, to === card.id ? card : byId.get(to)!];
      const { line, harm } = openWay(u, v, kind === 'tree' ? TREE_PORT : ARC_PORT, nodes, drawn);
      drawn.push(line);
      sum += harm;
    }
    for (const line of lines) for (const n of block) if (runsUnder(line.points, n)) sum += CARD_HARM;
    return sum;
  };

  const standing = walk.folders.get(call.taskId);
  if (standing) {
    const folder = byId.get(folderIdOf(call.taskId))!;
    // The line of a folder may run under a ticket of the same task: it belongs there as well.
    const same = new Set(taskNodes(walk, call.taskId).map((n) => n.id));
    const foreign = taken.filter((n) => !same.has(n.id));
    const tied = !added.parents.has(call.id);
    // Right under a folder or a ticket of another task it would be taken for one of that task.
    const others = shownNodes(walk).filter((n) => !same.has(n.id));
    const strays = ({ x, y }: Place) => others.some((n) => n.x < x + CARD_W && n.x + n.width > x && n.y < y && y - n.y - n.height < FOLDER_GAP + GAP_Y);
    const harmAt = (place: Place) => {
      const card = nodeAt(call.id, place, CARD_H, NO_OFFSETS);
      const tie = tied ? openWay(folder, card, TREE_PORT, foreign, lines) : null;
      return harmWith(card, [card], tie ? [tie.line] : []) + (tie?.harm ?? 0) + (strays(place) ? CARD_HARM : 0);
    };
    const place = findOpenPlace({ x: folder.x, y: folder.y + FOLDER_H + FOLDER_GAP }, CARD_W, CARD_H, taken, joining(standing.side), harmAt);
    return { ...walk, tickets: [...walk.tickets, { ...ticket, ...place }] };
  }
  const above = FOLDER_H + FOLDER_GAP;
  const caller = byId.get(call.callerId);
  const y = (caller ?? fallback).y - above;
  const tree = [own.nodes, ...[...walk.trees.keys()].map((taskId) => taskNodes(walk, taskId))].find((nodes) => nodes.some((n) => n.id === call.callerId));
  const x = caller ? besideCaller(caller, call.side, y, tree ?? []) : fallback.x;
  const harmAt = (place: Place) => {
    const card = nodeAt(call.id, { x: place.x, y: place.y + above }, CARD_H, NO_OFFSETS);
    const folder = nodeAt(folderIdOf(call.taskId), place, FOLDER_H, NO_OFFSETS);
    return harmWith(card, [folder, card], [drawnLine(folder.id, card.id, linkCurve(folder, card))]);
  };
  const place = findOpenPlace({ x, y }, CARD_W, above + CARD_H, taken, beside(call.side), harmAt);
  return {
    ...walk,
    tickets: [...walk.tickets, { ...ticket, x: place.x, y: place.y + above }],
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

/**
 * After a close or a fold: takes off the canvas the tasks that no line, a folder's included, leads from to the tree of the selected
 * task. The lines of a folder tie all tickets of its task, so a task stays or leaves as a whole.
 */
export function closeStrays(walk: Walk, ownIds: readonly string[], links: readonly LayoutTicketEdgeInput[]): Walk {
  const taskOf = new Map(walk.tickets.map((ticket) => [ticket.id, ticket.taskId]));
  for (const [taskId, tree] of walk.trees) for (const n of tree.layout.nodes) taskOf.set(n.id, taskId);
  // `null` stands for the selected task.
  const own = new Set(ownIds);
  const nodeOf = (id: string) => (own.has(id) ? null : taskOf.get(id));
  const ties = links.map(({ from, to }) => [nodeOf(from), nodeOf(to)]);
  const tied = new Set<number | null | undefined>([null]);
  // A set visits also what is added on the way.
  for (const cur of tied) {
    for (const [a, b] of ties) {
      if (a === cur && b !== undefined) tied.add(b);
      if (b === cur && a !== undefined) tied.add(a);
    }
  }
  return closeWhere(walk, (ticket) => !tied.has(ticket.taskId));
}

/** A change of the walk that has taken something off the canvas, a close or a folded task, takes the strays along. */
export function withoutStrays(before: Walk, after: Walk, ownIds: readonly string[], links: readonly LayoutTicketEdgeInput[]): Walk {
  const taken = after.tickets.length < before.tickets.length || after.trees.size < before.trees.size;
  return taken ? closeStrays(after, ownIds, links) : after;
}

export function taskTree(ids: readonly string[], links: readonly TicketLink[]): TaskTree {
  const inputs = ids.map((id) => ({ id }));
  return { key: computeLayoutStructuralKey(inputs, links), layout: layoutTicketGraph(inputs, links) };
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
  const kept = keepDragged(taskNodes(walk, taskId), taskNodes({ ...next, offsets: NO_OFFSETS }, taskId), walk.offsets);
  return { ...next, offsets: new Map([...walk.offsets, ...kept]) };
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

/**
 * The tickets or links of an unfolded task have changed: its tree is laid out anew and put where most of what `isSeen`
 * stays in place. What the owner has dragged stays in any case, and a new ticket never lies on another card.
 */
export function growTree(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number, tree: TaskTree, isSeen?: (n: LayoutPositionedNode) => boolean): Walk {
  const old = walk.trees.get(taskId)!;
  const put = (at: Place) => ({ ...walk, offsets: NO_OFFSETS, trees: new Map(walk.trees).set(taskId, { ...old, ...tree, ...at }) });
  const shown = taskNodes(walk, taskId);
  const shift = stayShift(shown.filter((n) => !isShifted(walk.offsets, n.id)), treeNodes(put(old), taskId), isSeen);
  const next = put({ x: old.x + shift.x, y: old.y + shift.y });
  const inTask = new Set(shown.map((n) => n.id));
  const others = [...own, ...shownNodes(walk).filter((n) => !inTask.has(n.id))];
  const kept = keepPlaces(shown, treeNodes(next, taskId), tree.layout.edges, walk.offsets, others, (n) => isShifted(walk.offsets, n.id));
  return { ...next, offsets: new Map([...walk.offsets, ...kept]) };
}

/** `Reset Layout`: everything called is placed anew, in the order of the calls, and an unfolded task stays unfolded. */
export function placeAnew(walk: Walk, ground: Ground): Walk {
  const steps = [
    // A caller may be closed by now: then the ticket stays about where it was.
    ...walk.tickets.map(({ x, y, order, ...call }) => ({ order, run: (next: Walk) => callTicket(next, ground, call, { x, y }) })),
    ...[...walk.trees].map(([taskId, { key, layout, order }]) => ({ order, run: (next: Walk) => unfoldTask(next, ground.own.nodes, taskId, { key, layout }) })),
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

/** How many times a line of the picture runs under a card, where the line or the card belongs to the task with these cards. */
function countHidden({ nodes, edges }: TicketLayoutResult, ids: ReadonlySet<string>): number {
  let hidden = 0;
  for (const { from, to, kind, path } of edges) {
    const tied = ids.has(from) || ids.has(to);
    const line = pathPoints(path);
    for (const n of nodes) {
      if (n.id === from || n.id === to || !(tied || ids.has(n.id))) continue;
      // The line of a folder may run under a ticket of the same task.
      if (kind === 'folder' && tied && ids.has(n.id)) continue;
      if (runsUnder(line, n)) hidden++;
    }
  }
  return hidden;
}

/** Calls the tickets of a folded task once more, each from its chip. What the owner has dragged stays, and then the folder stays too. */
function callAgain(walk: Walk, ground: Ground, taskId: number): Walk {
  const stays = taskNodes(walk, taskId).some((n) => isShifted(walk.offsets, n.id));
  const again = walk.tickets.filter((ticket) => ticket.taskId === taskId && !isShifted(walk.offsets, ticket.id));
  const rest: Walk = {
    ...walk,
    tickets: walk.tickets.filter((ticket) => !again.includes(ticket)),
    folders: stays ? walk.folders : new Map([...walk.folders].filter(([id]) => id !== taskId)),
  };
  // A caller may be closed by now: then the ticket stays about where it was.
  const next = again.reduce((cur, { x, y, order, ...call }) => callTicket(cur, ground, call, { x, y }), rest);
  const places = new Map(next.tickets.map(({ id, x, y }) => [id, { x, y }]));
  return {
    ...walk,
    tickets: walk.tickets.map((ticket) => ({ ...ticket, ...places.get(ticket.id) })),
    folders: new Map([...walk.folders].map(([id]) => [id, next.folders.get(id)!])),
  };
}

/**
 * After a change of the tree or of an unfolded task. An unfolded task it has grown onto moves as a whole to the nearest
 * free place. A folded one is called again when it is covered, or when a line runs under a card there and fewer do so at
 * the new place. What the owner has dragged stays. What he had laid over a card in `before` does not drive it away.
 */
export function stepAside(walk: Walk, ground: Ground, before: readonly LayoutPositionedNode[] = []): Walk {
  const own = ground.own.nodes;
  const ownIds = own.map((n) => n.id);
  const standing = [...own];
  const was = new Map(before.map((n) => [n.id, n]));
  const lay = (a?: LayoutPositionedNode, b?: LayoutPositionedNode) => a !== undefined && b !== undefined && overlap(a, b);
  const laidOver = (n: LayoutPositionedNode) => standing.some((o) => overlap(o, n) && lay(was.get(o.id), was.get(n.id)));
  const covered = (n: LayoutPositionedNode) => !isShifted(walk.offsets, n.id) && standing.some((o) => overlap(o, n) && !lay(was.get(o.id), was.get(n.id)));
  let next = walk;
  for (const [taskId, tree] of walk.trees) {
    if (taskNodes(next, taskId).some(covered)) next = seatTree(next, own, taskId, tree);
    standing.push(...taskNodes(next, taskId));
  }
  for (const taskId of walk.folders.keys()) {
    if (walk.trees.has(taskId)) continue;
    const nodes = taskNodes(next, taskId);
    const ids = new Set(nodes.map((n) => n.id));
    const hiddenIn = (cur: Walk) => countHidden(addWalk(ground.own, cur, walkLinks(ownIds, cur, ground.links)), ids);
    const isCovered = nodes.some(covered);
    const hidden = hiddenIn(next);
    if (!isCovered && (hidden === 0 || nodes.some(laidOver))) continue;
    // A covered folder whose ticket the owner has dragged goes alone.
    const leaving = nodes.some((n) => isShifted(next.offsets, n.id)) ? nodes.slice(0, 1).filter(covered) : [];
    const again = callAgain(settle(next, own, leaving), ground, taskId);
    if (isCovered || hiddenIn(again) < hidden) next = again;
  }
  return next;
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

/** The tree as it is shown, together with everything called. Without a called ticket it is the tree itself. */
export function addWalk(own: TicketLayoutResult, walk: Walk, { links, parents }: WalkLinks): TicketLayoutResult {
  if (walk.folders.size === 0) return own;
  const cyclic = new Set(links.filter((link) => link.mutual).flatMap((link) => [link.from, link.to]));
  const trees = new Map([...walk.trees].map(([taskId, tree]) => [taskId, applyCardOffsets(moveLayout(tree.layout, tree), walk.offsets)]));
  const called: LayoutPositionedNode[] = [];
  const folderOf = new Map<string, LayoutPositionedNode>();
  const taskOf = new Map<string, string>();
  for (const taskId of walk.folders.keys()) {
    const [folder, ...single] = taskNodes(walk, taskId);
    const cards = (trees.get(taskId)?.nodes ?? single).map((n) => ({
      ...n,
      primaryParentId: n.primaryParentId ?? parents.get(n.id) ?? folder.id,
      hasCycle: n.hasCycle || cyclic.has(n.id),
    }));
    for (const n of cards) if (n.primaryParentId === folder.id) folderOf.set(n.id, folder);
    called.push(folder, ...cards);
    for (const n of cards) taskOf.set(n.id, folder.id);
  }
  const nodes = [...own.nodes, ...called];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inTree = new Set([...trees.values()].flatMap((tree) => tree.nodes.map((n) => n.id)));

  const standing = [...own.edges, ...[...trees.values()].flatMap((tree) => tree.edges)];
  // Every next line keeps clear of those before it.
  const lines = standing.map((edge) => drawnLine(edge.from, edge.to, edge.path));
  const edges: LayoutRoutedEdge[] = [];
  for (const node of called) {
    const folder = folderOf.get(node.id);
    if (!folder) continue;
    // The lines of a tree fan out from under its folder; a single ticket may stand beside.
    const path =
      inTree.has(node.id) && node.y > folder.y + folder.height
        ? linkCurve(folder, node)
        : openWay(folder, node, TREE_PORT, nodes.filter((n) => taskOf.get(n.id) !== folder.id), lines).path;
    lines.push(drawnLine(folder.id, node.id, path));
    edges.push({ id: `${folder.id}->${node.id}`, from: folder.id, to: node.id, kind: 'folder', strength: 'strong', sections: [], path });
  }
  for (const { from, to, kind, strength, sections } of links) {
    const { path, line } = openWay(byId.get(from)!, byId.get(to)!, kind === 'tree' ? TREE_PORT : ARC_PORT, nodes, lines);
    lines.push(line);
    const middle = 2 * Math.floor(line.points.length / 4);
    const labelPos = kind === 'cycle' ? { x: line.points[middle] - 23, y: line.points[middle + 1] } : undefined;
    edges.push({ id: `${from}->${to}:${kind}`, from, to, kind, strength, sections, path, labelPos });
  }

  const drawn = [own, ...trees.values()];
  const left = Math.min(...drawn.map((tree) => tree.left), ...called.map((n) => n.x - PAD_X));
  const top = Math.min(...drawn.map((tree) => tree.top), ...called.map((n) => n.y - PAD_Y));
  return {
    ...own,
    nodes,
    edges: [...standing, ...edges],
    left,
    top,
    width: Math.max(...drawn.map((tree) => tree.left + tree.width), ...called.map((n) => n.x + n.width + PAD_X)) - left,
    height: Math.max(...drawn.map((tree) => tree.top + tree.height), ...called.map((n) => n.y + n.height + PAD_Y)) - top,
  };
}
