import { applyCardOffsets, isShifted, type CardOffsets } from './cardDrags.ts';
import { ARC_PORT, CARD_HARM, comesNear, CROSS_HARM, crosses, drawnLine, linkCurve, openWay, runsUnder, TREE_PORT, type DrawnLine } from './openWay.ts';
import { CARD_H, CARD_W, moveLayout, PAD_X, PAD_Y, type LayoutPositionedNode, type LayoutRoutedEdge, type TicketLayoutResult } from './picture.ts';
import { DIRECT_GAP } from './sideArcs.ts';
import { pathRepeatTest, splitLinks, ticketNumber, type CanvasLink, type LayoutTicketEdgeInput } from './ticketLinks.ts';
import { findOpenPlace, findPlace, GAP_X, GAP_Y, overlap } from './freePlace.ts';
import { stayShift } from './regrow.ts';
import { pathPoints, type Point } from './linePath.ts';

/** A ticket of another task that a chip has called onto the canvas, at the place the board chose for it. */
export interface CalledTicket extends Point {
  id: string;
  taskId: number;
  callerId: string;
}

/** The walk through the tickets of other tasks: what stands on the canvas next to the tree of the selected task. */
export interface Walk {
  /** In the order of the calls. */
  tickets: readonly CalledTicket[];
  /** The folder of every task with a called ticket. */
  folders: ReadonlyMap<number, Point>;
  /**
   * The chips the owner has pressed, each as `chipKey` of its card and its ticket; both of them are on the canvas. They
   * hold a called ticket against a chip on a called card going out, a press on a card of the tree as well.
   */
  lit: ReadonlySet<string>;
  /** The drags of these cards and folders; the drags of the task's own cards are kept apart. */
  offsets: CardOffsets;
}

const NO_OFFSETS: CardOffsets = new Map();

export const NO_WALK: Walk = { tickets: [], folders: new Map(), lit: new Set(), offsets: new Map() };

const chipKey = (cardId: string, ticketId: string) => `${cardId}>${ticketId}`;

/**
 * A chip that leads to a ticket of the tree is lit always. One on a card of the tree is lit while its ticket stands, any
 * other one when it has been pressed.
 */
export function isLit({ tickets, lit }: Pick<Walk, 'tickets' | 'lit'>, treeIds: ReadonlySet<string>, cardId: string, ticketId: string): boolean {
  if (treeIds.has(ticketId)) return true;
  return treeIds.has(cardId) ? tickets.some((ticket) => ticket.id === ticketId) : lit.has(chipKey(cardId, ticketId));
}

/** The pressed chips whose card and ticket both pass. */
function litWhere(lit: Walk['lit'], stays: (id: string) => boolean): Set<string> {
  return new Set([...lit].filter((key) => key.split('>').every(stays)));
}

/** A folder is as wide as a ticket card; its height takes in the tab. */
const FOLDER_H = 96;
const FOLDER_GAP = 44;

export function folderIdOf(taskId: number): string {
  return `folder:${taskId}`;
}

function nodeAt(id: string, { x, y }: Point, height: number, offsets: CardOffsets): LayoutPositionedNode {
  const offset = offsets.get(id);
  return { id, x: x + (offset?.dx ?? 0), y: y + (offset?.dy ?? 0), width: CARD_W, height, primaryParentId: null, hasCycle: false };
}

/** The folder and the tickets of one task where they are shown. */
function taskNodes({ tickets, folders, offsets }: Walk, taskId: number): LayoutPositionedNode[] {
  return [
    nodeAt(folderIdOf(taskId), folders.get(taskId)!, FOLDER_H, offsets),
    ...tickets.filter((ticket) => ticket.taskId === taskId).map((ticket) => nodeAt(ticket.id, ticket, CARD_H, offsets)),
  ];
}

/** The called cards and folders where they are shown. */
export function shownNodes(walk: Walk): LayoutPositionedNode[] {
  return [...walk.folders.keys()].flatMap((taskId) => taskNodes(walk, taskId));
}

/** The field is about twice as wide as it is high: a canvas that grows in height is made smaller sooner. */
const TALL_COST = 2;
/** Nearer than this under something of another task a ticket is taken for one of that task. */
const STRAY_GAP = 200;

/** How far apart two cards stand, sideways and up and down together. */
function wayBetween(a: LayoutPositionedNode, b: LayoutPositionedNode): number {
  return Math.max(a.x - b.x - b.width, b.x - a.x - a.width, 0) + Math.max(a.y - b.y - b.height, b.y - a.y - a.height, 0);
}

type Call = Pick<CalledTicket, 'id' | 'taskId' | 'callerId'>;

/** The tree of the selected task as it is shown, and the links between all tickets. */
export interface Ground {
  own: TicketLayoutResult;
  links: readonly LayoutTicketEdgeInput[];
}

/**
 * Puts a ticket of another task on the canvas, on any side of what stands there. The first one brings the folder of its
 * task with it, right above; the next ones join that folder. Nothing already standing moves. `fallback` stands for the
 * place of the caller when it is not on the canvas.
 */
export function callTicket(walk: Walk, ground: Ground, call: Call, fallback: Point = { x: 0, y: 0 }): Walk {
  const { own, links } = ground;
  const ownIds = own.nodes.map((n) => n.id);
  const shown = addWalk(own, walk, walkLinks(ownIds, walk.tickets, links));
  const taken = shown.nodes;
  const added = walkLinks(ownIds, [...walk.tickets, { ...call, x: 0, y: 0 }], links);
  const ends = added.links.filter((link) => link.from === call.id || link.to === call.id);
  const byId = new Map(taken.map((n) => [n.id, n]));
  const lines = shown.edges.map((edge) => drawnLine(edge.from, edge.to, edge.path));
  /** What the ticket does to the arrows when it stands at `card`: to its own ones, and to the others under `block`. */
  const harmWith = (card: LayoutPositionedNode, block: readonly LayoutPositionedNode[], fromFolder: readonly DrawnLine[], limit: number) => {
    const nodes = [...taken, ...block];
    const drawn = [...lines, ...fromFolder];
    let sum = 0;
    for (const line of lines) for (const n of block) if (comesNear(line, n) && runsUnder(line.points, n)) sum += CARD_HARM;
    for (const { from, to, kind } of ends) {
      if (sum >= limit) return sum;
      const [u, v] = [from === card.id ? card : byId.get(from)!, to === card.id ? card : byId.get(to)!];
      const { line, harm } = openWay(u, v, kind === 'tree' ? TREE_PORT : ARC_PORT, nodes, drawn);
      sum += harm + CROSS_HARM * drawn.filter((other) => crosses(line, other)).length;
      drawn.push(line);
    }
    return sum;
  };
  /** The ways of the arrows of the ticket at `card`, and what the canvas grows by with `block`. */
  const costWith = (card: LayoutPositionedNode, block: readonly LayoutPositionedNode[]) => {
    const ways = ends.reduce((sum, { from, to }) => sum + wayBetween(card, byId.get(from === card.id ? to : from)!), 0);
    const width = Math.max(shown.left + shown.width, ...block.map((n) => n.x + n.width + PAD_X)) - Math.min(shown.left, ...block.map((n) => n.x - PAD_X));
    const height = Math.max(shown.top + shown.height, ...block.map((n) => n.y + n.height + PAD_Y)) - Math.min(shown.top, ...block.map((n) => n.y - PAD_Y));
    return ways + width - shown.width + TALL_COST * (height - shown.height);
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
    const strays = ({ x, y }: Point) => others.some((n) => n.x < x + CARD_W && n.x + n.width > x && n.y < y && y - n.y - n.height < STRAY_GAP);
    const harmAt = (place: Point, limit: number) => {
      const card = nodeAt(call.id, place, CARD_H, NO_OFFSETS);
      const tie = tied ? openWay(folder, card, TREE_PORT, foreign, lines) : null;
      return harmWith(card, [card], tie ? [tie.line] : [], limit) + (tie?.harm ?? 0) + (strays(place) ? CARD_HARM : 0);
    };
    const costOf = (place: Point) => {
      const card = nodeAt(call.id, place, CARD_H, NO_OFFSETS);
      // Rather a longer arrow than a ticket far from the folder of its task.
      return costWith(card, [card]) + 2 * wayBetween(card, folder);
    };
    const place = findOpenPlace(CARD_W, CARD_H, taken, { columns: [folder.x], y: folder.y + FOLDER_H + FOLDER_GAP, down: true, costOf, harmAt });
    return { ...walk, tickets: [...walk.tickets, { ...call, ...place }] };
  }
  const above = FOLDER_H + FOLDER_GAP;
  const caller = byId.get(call.callerId);
  const near = caller ?? fallback;
  const columns = [near.x, ...(caller ? [near.x - DIRECT_GAP - CARD_W, near.x + caller.width + DIRECT_GAP] : [])];
  const blockAt = (place: Point) => [nodeAt(folderIdOf(call.taskId), place, FOLDER_H, NO_OFFSETS), nodeAt(call.id, { x: place.x, y: place.y + above }, CARD_H, NO_OFFSETS)];
  const costOf = (place: Point) => {
    const block = blockAt(place);
    return costWith(block[1], block);
  };
  const harmAt = (place: Point, limit: number) => {
    const [folder, card] = blockAt(place);
    return harmWith(card, [folder, card], [drawnLine(folder.id, card.id, linkCurve(folder, card))], limit);
  };
  const place = findOpenPlace(CARD_W, above + CARD_H, taken, { columns, y: near.y - above, costOf, harmAt });
  return {
    ...walk,
    tickets: [...walk.tickets, { ...call, x: place.x, y: place.y + above }],
    folders: new Map(walk.folders).set(call.taskId, place),
  };
}

/** Takes the given tickets off the canvas, and every folder left without a ticket. Their drags and chips are forgotten. */
function closeWhere(walk: Walk, closes: (ticket: CalledTicket) => boolean): Walk {
  const tickets = walk.tickets.filter((ticket) => !closes(ticket));
  const folders = new Map([...walk.folders].filter(([taskId]) => tickets.some((ticket) => ticket.taskId === taskId)));
  const gone = new Set(walk.tickets.filter(closes).map((ticket) => ticket.id));
  const next = { ...walk, tickets, folders, lit: litWhere(walk.lit, (id) => !gone.has(id)) };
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
 * After a close: takes off the canvas the tasks that no line, a folder's included, leads from to the tree of the selected
 * task. The lines of a folder tie all tickets of its task, so a task stays or leaves as a whole.
 */
export function closeStrays(walk: Walk, ownIds: readonly string[], links: readonly LayoutTicketEdgeInput[]): Walk {
  const taskOf = new Map(walk.tickets.map((ticket) => [ticket.id, ticket.taskId]));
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

/** A change of the walk that has taken something off the canvas takes the strays along. */
export function withoutStrays(before: Walk, after: Walk, ownIds: readonly string[], links: readonly LayoutTicketEdgeInput[]): Walk {
  return after.tickets.length < before.tickets.length ? closeStrays(after, ownIds, links) : after;
}

/**
 * A click on the chip of the card `callerId` that leads to the ticket `id`. A dark chip lights up, and its ticket is
 * called unless it stands already. A lit chip on a card of the tree takes the ticket off, whatever other chips are lit. A
 * lit chip on a called card goes out, and the ticket is closed with the last lit chip to it; the card of the chip goes
 * instead when closing the named ticket would leave it with no line to the tree and take it off too. A chip to a ticket of
 * the tree takes its own card off.
 */
export function pressChip(walk: Walk, ground: Ground, call: Call): Walk {
  const ownIds = ground.own.nodes.map((n) => n.id);
  if (ownIds.includes(call.id)) return closeTicket(walk, call.callerId);
  const stands = walk.tickets.some((ticket) => ticket.id === call.id);
  if (stands && ownIds.includes(call.callerId)) return closeTicket(walk, call.id);
  const key = chipKey(call.callerId, call.id);
  const lit = new Set(walk.lit);
  if (!lit.delete(key)) {
    return { ...(stands ? walk : callTicket(walk, ground, call)), lit: lit.add(key) };
  }
  const out = { ...walk, lit };
  // A poll may have taken away the link of a pressed chip: such a chip is not on its card and holds nothing.
  const held = ground.links.some(({ from, to }) => (from === call.id && lit.has(chipKey(to, from))) || (to === call.id && lit.has(chipKey(from, to))));
  if (held) return out;
  const closed = closeTicket(out, call.id);
  const holdsCaller = ({ tickets }: Walk) => tickets.some((ticket) => ticket.id === call.callerId);
  return holdsCaller(closed) && !holdsCaller(closeStrays(closed, ownIds, ground.links)) ? closeTicket(out, call.callerId) : closed;
}

/** `Reset Layout`: everything called is placed anew, in the order of the calls. */
export function placeAnew(walk: Walk, ground: Ground): Walk {
  // A caller may be closed by now: then the ticket stays about where it was.
  const placed = walk.tickets.reduce((next, { x, y, ...call }) => callTicket(next, ground, call, { x, y }), NO_WALK);
  return { ...placed, lit: walk.lit };
}

export function hasShift(walk: Walk): boolean {
  return shownNodes(walk).some((n) => isShifted(walk.offsets, n.id));
}

/** Moves the folder alone to the nearest free place. */
function moveFolder(walk: Walk, own: readonly LayoutPositionedNode[], taskId: number): Walk {
  const node = taskNodes(walk, taskId)[0];
  const place = findPlace(node, node.width, node.height, [...own, ...shownNodes(walk).filter((n) => n.id !== node.id)]);
  return { ...walk, folders: new Map(walk.folders).set(taskId, place) };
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

/** Calls the tickets of a task once more, each from its chip. What the owner has dragged stays, and then the folder stays too. */
function callAgain(walk: Walk, ground: Ground, taskId: number): Walk {
  const stays = taskNodes(walk, taskId).some((n) => isShifted(walk.offsets, n.id));
  const again = walk.tickets.filter((ticket) => ticket.taskId === taskId && !isShifted(walk.offsets, ticket.id));
  const rest: Walk = {
    ...walk,
    tickets: walk.tickets.filter((ticket) => !again.includes(ticket)),
    folders: stays ? walk.folders : new Map([...walk.folders].filter(([id]) => id !== taskId)),
  };
  // A caller may be closed by now: then the ticket stays about where it was.
  const next = again.reduce((cur, { x, y, ...call }) => callTicket(cur, ground, call, { x, y }), rest);
  const places = new Map(next.tickets.map(({ id, x, y }) => [id, { x, y }]));
  return {
    ...walk,
    tickets: walk.tickets.map((ticket) => ({ ...ticket, ...places.get(ticket.id) })),
    folders: new Map([...walk.folders].map(([id]) => [id, next.folders.get(id)!])),
  };
}

/**
 * After a change of the tree. A called task is called again when it is covered, or when a line runs under a card there and fewer do so at
 * the new place. What the owner has dragged stays. What he had laid over a card in `before` does not drive it away.
 */
export function stepAside(walk: Walk, ground: Ground, before: readonly LayoutPositionedNode[] = []): Walk {
  const own = ground.own.nodes;
  const ownIds = own.map((n) => n.id);
  const was = new Map(before.map((n) => [n.id, n]));
  const lay = (a?: LayoutPositionedNode, b?: LayoutPositionedNode) => a !== undefined && b !== undefined && overlap(a, b);
  const laidOver = (n: LayoutPositionedNode) => own.some((o) => overlap(o, n) && lay(was.get(o.id), was.get(n.id)));
  const covered = (n: LayoutPositionedNode) => !isShifted(walk.offsets, n.id) && own.some((o) => overlap(o, n) && !lay(was.get(o.id), was.get(n.id)));
  let next = walk;
  for (const taskId of walk.folders.keys()) {
    const nodes = taskNodes(next, taskId);
    const ids = new Set(nodes.map((n) => n.id));
    const hiddenIn = (cur: Walk) => countHidden(addWalk(ground.own, cur, walkLinks(ownIds, cur.tickets, ground.links)), ids);
    const isCovered = nodes.some(covered);
    const hidden = hiddenIn(next);
    if (!isCovered && (hidden === 0 || nodes.some(laidOver))) continue;
    // A covered folder whose ticket the owner has dragged goes alone.
    const alone = covered(nodes[0]) && nodes.some((n) => isShifted(next.offsets, n.id));
    const again = callAgain(alone ? moveFolder(next, own, taskId) : next, ground, taskId);
    if (isCovered || hiddenIn(again) < hidden) next = again;
  }
  return next;
}

/** What ties the called tickets to the tree and to each other; it depends on the links only, not on the places. */
export interface WalkLinks {
  links: CanvasLink[];
  /** The latest ticket of the same task on the canvas that the called ticket relies on. */
  parents: ReadonlyMap<string, string>;
}

/** Only links with a called end are given: the tree draws its links itself, also when a path now runs through a called ticket. */
export function walkLinks(ownIds: readonly string[], tickets: readonly CalledTicket[], links: readonly LayoutTicketEdgeInput[]): WalkLinks {
  const taskOf = new Map(tickets.map((ticket) => [ticket.id, ticket.taskId]));
  const { back, arcs } = splitLinks(new Set([...ownIds, ...taskOf.keys()]), links);
  const isNew = ({ from, to }: CanvasLink) => taskOf.has(from) || taskOf.has(to);
  const repeatsPath = pathRepeatTest(back);
  const parents = new Map<string, string>();
  for (const { from, to } of back) {
    const before = parents.get(to);
    const taskId = taskOf.get(from);
    if (taskId === undefined || taskId !== taskOf.get(to)) continue;
    if (before === undefined || ticketNumber(before) < ticketNumber(from)) parents.set(to, from);
  }
  return { links: [...back.filter((link) => isNew(link) && !repeatsPath(link)), ...arcs.filter(isNew)], parents };
}

/** The tree as it is shown, together with everything called. Without a called ticket it is the tree itself. */
export function addWalk(own: TicketLayoutResult, walk: Walk, { links, parents }: WalkLinks): TicketLayoutResult {
  if (walk.folders.size === 0) return own;
  const cyclic = new Set(links.filter((link) => link.mutual).flatMap((link) => [link.from, link.to]));
  const called: LayoutPositionedNode[] = [];
  const folderOf = new Map<string, LayoutPositionedNode>();
  const taskOf = new Map<string, string>();
  for (const taskId of walk.folders.keys()) {
    const [folder, ...tickets] = taskNodes(walk, taskId);
    const cards = tickets.map((n) => ({
      ...n,
      primaryParentId: parents.get(n.id) ?? folder.id,
      hasCycle: cyclic.has(n.id),
    }));
    for (const n of cards) if (n.primaryParentId === folder.id) folderOf.set(n.id, folder);
    called.push(folder, ...cards);
    for (const n of cards) taskOf.set(n.id, folder.id);
  }
  const nodes = [...own.nodes, ...called];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // Every next line keeps clear of those before it.
  const lines = own.edges.map((edge) => drawnLine(edge.from, edge.to, edge.path));
  const edges: LayoutRoutedEdge[] = [];
  for (const node of called) {
    const folder = folderOf.get(node.id);
    if (!folder) continue;
    const { path, line } = openWay(folder, node, TREE_PORT, nodes.filter((n) => taskOf.get(n.id) !== folder.id), lines);
    lines.push(line);
    edges.push({ id: `${folder.id}->${node.id}`, from: folder.id, to: node.id, kind: 'folder', path });
  }
  for (const { from, to, kind } of links) {
    const { path, line } = openWay(byId.get(from)!, byId.get(to)!, kind === 'tree' ? TREE_PORT : ARC_PORT, nodes, lines);
    lines.push(line);
    const middle = 2 * Math.floor(line.points.length / 4);
    const labelPos = kind === 'cycle' ? { x: line.points[middle] - 23, y: line.points[middle + 1] } : undefined;
    edges.push({ id: `${from}->${to}:${kind}`, from, to, kind, path, labelPos });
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

/** The canvas as it is shown when the folder of another task is double-clicked. */
export interface Leaving {
  /** The task that has been the tree. */
  taskId: number;
  own: TicketLayoutResult;
  walk: Walk;
}

type TaskOf = (ticketId: string) => number | undefined;

/** The other ends of the links that lead to another task. */
function crossLinks(links: readonly LayoutTicketEdgeInput[], taskOf: TaskOf): Map<string, string[]> {
  const ends = new Map<string, string[]>();
  for (const { from, to } of links) {
    if (taskOf(from) === taskOf(to)) continue;
    ends.set(from, [...(ends.get(from) ?? []), to]);
    ends.set(to, [...(ends.get(to) ?? []), from]);
  }
  return ends;
}

/** The step of the search for the room of a whole tree. */
const TREE_STEP = 24;

/** The shortest way to move a tree so that none of its cards comes onto `taken`. */
function clearShift(tree: readonly LayoutPositionedNode[], taken: readonly LayoutPositionedNode[]): Point {
  const isFree = (dx: number, dy: number) =>
    !tree.some((n) =>
      taken.some((o) => n.x + dx < o.x + o.width + GAP_X && o.x < n.x + dx + n.width + GAP_X && n.y + dy < o.y + o.height + GAP_Y && o.y < n.y + dy + n.height + GAP_Y),
    );
  for (let ring = 0; ; ring++) {
    let best: Point | undefined;
    for (let i = -ring; i <= ring; i++) {
      for (const [x, y] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
        const place = { x: x * TREE_STEP, y: y * TREE_STEP };
        if ((!best || Math.hypot(place.x, place.y) < Math.hypot(best.x, best.y)) && isFree(place.x, place.y)) best = place;
      }
    }
    if (best) return best;
  }
}

/**
 * The folder of `taskId` has been double-clicked: its task becomes the tree, and the former one a folder like any other.
 * Everything called stays, and of the former task the tickets with a link to anything on the canvas. All of it keeps its
 * place; the new tree opens round its called cards, or as near to them as it finds room.
 */
export function enterTask(
  { taskId: formerId, own, walk }: Leaving,
  taskId: number,
  { layout, offsets }: { layout: TicketLayoutResult; offsets: CardOffsets },
  links: readonly LayoutTicketEdgeInput[],
  taskOf: TaskOf,
  isSeen?: (n: LayoutPositionedNode) => boolean,
): { layout: TicketLayoutResult; walk: Walk } {
  const cards = taskNodes(walk, taskId).slice(1);
  const ends = crossLinks(links, taskOf);
  const called = walk.tickets.filter((ticket) => ticket.taskId !== taskId);
  const onCanvas = new Set([...called.map((ticket) => ticket.id), ...layout.nodes.map((n) => n.id)]);
  const former = own.nodes.filter((n) => ends.get(n.id)?.some((id) => onCanvas.has(id)));

  // The former task gets its folder over the ticket nearest to the clicked task.
  const centre = cards[0];
  const away = (n: Point) => Math.hypot(n.x - centre.x, n.y - centre.y);
  const folders = new Map([...walk.folders].filter(([id]) => id !== taskId));
  // A poll may have taken away the last link of the former task.
  if (former.length > 0) {
    const others = [...folders.keys()].flatMap((id) => taskNodes(walk, id));
    const nearest = former.reduce((a, b) => (away(b) < away(a) ? b : a));
    const above = { x: nearest.x, y: nearest.y - FOLDER_GAP - FOLDER_H };
    folders.set(formerId, findPlace(above, CARD_W, FOLDER_H, [...former, ...others, ...cards]));
  }

  // The calls now start from the new tree, so that `Reset Layout` can lay them out from there.
  const places = new Map<string, Point>([...called, ...former].map(({ id, x, y }) => [id, { x, y }]));
  const tickets: CalledTicket[] = [];
  const front = [...cards, ...layout.nodes].map((n) => n.id);
  const left = new Set(places.keys());
  for (const cur of front) {
    for (const id of [...left]) {
      if (!ends.get(id)?.includes(cur) && taskOf(id) !== taskOf(cur)) continue;
      left.delete(id);
      front.push(id);
      tickets.push({ id, taskId: taskOf(id)!, callerId: cur, ...places.get(id)! });
    }
  }
  const onField = new Set([...layout.nodes, ...tickets].map((n) => n.id));
  // Drops what a poll has left without a link, an empty folder and the drags of what is no longer foreign.
  const next = closeWhere({ tickets, folders, lit: litWhere(walk.lit, (id) => onField.has(id)), offsets: walk.offsets }, () => false);

  const wanted = moveLayout(layout, stayShift(cards, applyCardOffsets(layout, offsets).nodes, isSeen));
  return { layout: moveLayout(wanted, clearShift(applyCardOffsets(wanted, offsets).nodes, shownNodes(next))), walk: next };
}
