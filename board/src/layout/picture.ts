import { movePath, type LinePath, type Point } from './linePath.ts';

/** The size of a ticket card in the tree; `TicketTreeView` draws the card at the same size. */
export const CARD_W = 220;
export const CARD_H = 132;
/** The room between two cards of a row. */
export const DEFAULT_GAP_X = 24;
/** The room between the cards and the edge of the canvas. */
export const PAD_X = 34;
export const PAD_Y = 24;

/** `folder` is the plain line from the folder of another task to its ticket. */
export type LayoutEdgeKind = 'tree' | 'cycle' | 'forward' | 'folder';

export interface LayoutPositionedNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  primaryParentId: string | null;
  /** A real mutual dependency runs through this ticket. */
  hasCycle: boolean;
}

export interface LayoutRoutedEdge {
  id: string;
  from: string;
  to: string;
  kind: LayoutEdgeKind;
  path: LinePath;
  /** Left edge and vertical middle of the label of a `cycle` arc; other edges have no label. */
  labelPos?: Point;
  /** A drag has turned the route of the layout into a plain curve. */
  bent?: boolean;
}

export interface TicketLayoutResult {
  nodes: LayoutPositionedNode[];
  edges: LayoutRoutedEdge[];
  /** The left and the top edge of the canvas: below zero when a card stands left of or above the automatic layout. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The tickets of the task that a mutual dependency runs through, by number. */
  cycleNodeIds: string[];
}

/** The same layout at another place of the canvas. */
export function moveLayout(layout: TicketLayoutResult, { x: dx, y: dy }: { x: number; y: number }): TicketLayoutResult {
  return {
    ...layout,
    nodes: layout.nodes.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy })),
    edges: layout.edges.map((edge) => ({
      ...edge,
      path: movePath(edge.path, dx, dy),
      labelPos: edge.labelPos && { x: edge.labelPos.x + dx, y: edge.labelPos.y + dy },
    })),
    left: layout.left + dx,
    top: layout.top + dy,
  };
}
