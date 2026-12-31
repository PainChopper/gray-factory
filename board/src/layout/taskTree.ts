import type { TicketLink } from '../model.ts';
import { regrowTree, type Drags } from './regrow.ts';
import { applyCardOffsets, isShifted } from './cardDrags.ts';
import type { LayoutPositionedNode, TicketLayoutResult } from './picture.ts';
import { computeLayoutStructuralKey, layoutTicketGraph } from './ticketLayout.ts';
import { splitLinks } from './ticketLinks.ts';
import { enterTask, NO_WALK, pushCalled, pushFrom, shownNodes, stepAside, withoutStrays, type Walk } from './walk.ts';

/** What the board says about the selected task, as far as its tree is laid out from it. */
export interface TreeSource {
  taskId: number;
  ticketIds: readonly string[];
  /** All links of the board, also those between other tasks. */
  links: readonly TicketLink[];
  /** Another one when the task has other tickets or other links between them. */
  key: string;
}

/** Everything that stands on the canvas of the selected task. It changes as a whole, so that no two parts of it are of different moments. */
export interface TaskTree {
  taskId: number;
  /** The key of the source it has been laid out from. */
  key: string;
  /** The tickets of the task without the drags, put where most of the cards have stayed after the last change. */
  layout: TicketLayoutResult;
  drags: Drags;
  /** The tickets of other tasks called onto the canvas: kept until the canvas starts clean. */
  walk: Walk;
}

/** What a change of the tree depends on besides the tree and its source. */
export interface TreeSurroundings {
  /** The drags the task of the source has been left with. */
  savedDrags: Drags;
  taskOf: (ticketId: string) => number | undefined;
  /** Whether a card is in sight now; none while the tree is not drawn. */
  isSeen?: (n: LayoutPositionedNode) => boolean;
}

export function readSource(taskId: number, ticketIds: readonly string[], links: readonly TicketLink[]): TreeSource {
  return { taskId, ticketIds, links, key: computeLayoutStructuralKey(ticketIds.map((id) => ({ id })), links) };
}

function layOut({ ticketIds, links }: TreeSource): TicketLayoutResult {
  return layoutTicketGraph(ticketIds.map((id) => ({ id })), links);
}

/** The tree of a task on a clean canvas. */
export function openTree(source: TreeSource, savedDrags: Drags): TaskTree {
  return { taskId: source.taskId, key: source.key, layout: layOut(source), drags: savedDrags, walk: NO_WALK };
}

/** The owner has dragged the card, or it stays with a dragged parent. */
const isDragged = ({ byOwner, byParent }: Drags, { id }: LayoutPositionedNode) => byOwner.has(id) || byParent.has(id);

/**
 * The tree that goes with what the board says now. A poll has changed the tickets of the task or their links: it is laid
 * out anew, and the cards stay where they are as far as they can. The folder of another task has been double-clicked:
 * that task becomes the tree, and the rest of the canvas stands beside it. Otherwise it is the same object: the arrows
 * and the cards are drawn anew only for another one.
 */
export function followBoard(tree: TaskTree, source: TreeSource, { savedDrags, taskOf, isSeen }: TreeSurroundings): TaskTree {
  const { taskId, key, links } = source;
  if (tree.taskId === taskId && tree.key === key) return tree;
  const layout = layOut(source);
  const own = applyCardOffsets(tree.layout, tree.drags.offsets);
  if (tree.taskId !== taskId) {
    const entered = enterTask({ taskId: tree.taskId, own, walk: tree.walk }, taskId, { layout, offsets: savedDrags.offsets }, links, taskOf, isSeen);
    return { taskId, key, layout: entered.layout, drags: savedDrags, walk: entered.walk };
  }
  const called = shownNodes(tree.walk);
  const next = regrowTree(tree, layout, called, (n) => isShifted(tree.walk.offsets, n.id), isSeen);
  const nextOwn = applyCardOffsets(next.layout, next.drags.offsets);
  // A card that has stood by a dragged one may be back in the tree now: each time counts with its own drags.
  const push = pushFrom(tree.walk, own.nodes.filter((n) => !isDragged(tree.drags, n)), nextOwn.nodes.filter((n) => !isDragged(next.drags, n)));
  const before = [...own.nodes, ...called];
  if (!push) return { taskId, key, layout: next.layout, drags: next.drags, walk: stepAside(tree.walk, { own: nextOwn, links }, before) };
  // A card of the tree that the owner has put on that side goes along: his drag of it gets longer.
  const offsets = new Map(next.drags.offsets);
  for (const { id } of nextOwn.nodes.filter((n) => isDragged(next.drags, n) && push.takes(n))) {
    const { dx, dy } = offsets.get(id) ?? { dx: 0, dy: 0 };
    offsets.set(id, { dx: dx + push.by.x, dy: dy + push.by.y });
  }
  const walk = stepAside(pushCalled(tree.walk, push), { own: applyCardOffsets(next.layout, offsets), links }, before);
  return { taskId, key, layout: next.layout, drags: { ...next.drags, offsets }, walk };
}

/** The owner has called, closed or moved tickets of other tasks. Closing one may leave cards with no line to the tree: they go along. */
export function changeWalk(tree: TaskTree, walk: Walk, { ticketIds, links }: TreeSource): TaskTree {
  return { ...tree, walk: withoutStrays(tree.walk, walk, ticketIds, links) };
}

/** How many pairs of tickets depend on each other. Counted apart from the layout: the header shows it also when the tree cannot be laid out. */
export function countCycles(ticketIds: readonly string[], links: readonly TicketLink[]): number {
  return splitLinks(new Set(ticketIds), links).arcs.filter((link) => link.mutual).length;
}
