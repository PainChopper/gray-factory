import { curveAt, curveTo, pathHeights, straightTo, type LinePath, type Point } from './linePath.ts';
import { PAD_Y, type TicketLayoutResult } from './picture.ts';

/** The straight piece a line needs before its tip: a little more than the widest arrow is long. */
export const TIP = 15;
/** A line that keeps this near to the direction of its tip, as far back as the tip reaches, comes straight into it. */
const TIP_STRAY = 1;
/** How high a line may rise to come down into its card, and what share of the way across it takes for that. */
const LOOP = 110;
const LOOP_SHARE = 0.25;

/**
 * The same way with a straight piece before the tip, in the direction the tip points. A curve that leans at the tip ends
 * sooner and, on its way down or up into a card, may take a wider loop, up to `loop`, the farther aside it comes from.
 * The corner of a line that turns once is rounded less when it is too near to the end. Every other line that ends with a
 * straight piece keeps it as it is, also a side arc, which turns twice and may end with less than the tip is long.
 */
function straightTip(path: LinePath, loop: number): LinePath {
  const { start, pieces } = path;
  const [first, turn] = pieces;
  const { bends, to: end } = pieces.at(-1)!;
  if (pieces.length === 3 && first.bends.length === 0 && turn.bends.length === 1 && bends.length === 0) {
    const [corner] = turn.bends;
    const tail = Math.hypot(end.x - turn.to.x, end.y - turn.to.y);
    const r = Math.hypot(end.x - corner.x, end.y - corner.y) - TIP;
    if (tail >= TIP - 3 || r <= 0) return path;
    const at = ({ x, y }: Point): Point => {
      const k = r / Math.hypot(x - corner.x, y - corner.y);
      return { x: corner.x + (x - corner.x) * k, y: corner.y + (y - corner.y) * k };
    };
    return { start, pieces: [{ bends: [], to: at(first.to) }, { bends: [corner], to: at(turn.to) }, { bends: [], to: end }] };
  }
  if (bends.length !== 2) return path;
  const [out, into] = bends;
  const from = pieces.at(-2)?.to ?? start;
  const { x, y } = end;
  const handle = Math.hypot(x - into.x, y - into.y);
  const [dx, dy] = [(x - into.x) / handle, (y - into.y) / handle];
  // How far the curve is from the line of its tip where the tip ends.
  let stray = Infinity;
  for (let i = 99; i >= 0; i--) {
    const at = curveAt(i / 100, from, out, into, end);
    const [px, py] = [at.x - x, at.y - y];
    if (-(px * dx + py * dy) < TIP) continue;
    stray = Math.abs(px * dy - py * dx);
    break;
  }
  if (stray <= TIP_STRAY) return path;
  const upright = Math.abs(dy) > Math.abs(dx);
  const reach = upright ? Math.max(handle, Math.min(loop, Math.abs(x - from.x) * LOOP_SHARE)) : Math.max(handle - TIP, TIP);
  const [fx, fy] = [x - dx * TIP, y - dy * TIP];
  return { start, pieces: [...pieces.slice(0, -1), curveTo(out, { x: fx - dx * reach, y: fy - dy * reach }, { x: fx, y: fy }), straightTo(x, y)] };
}

/**
 * The layout with the tips of its arrows set straight; the layout itself when all of them are so already. Only a dragged
 * line takes a wider loop: a routed one was led past the cards, and the loop would take it under them.
 */
export function straightTips(layout: TicketLayoutResult): TicketLayoutResult {
  let top = layout.top;
  let changed = false;
  const edges = layout.edges.map((edge) => {
    if (edge.kind === 'folder') return edge;
    const path = straightTip(edge.path, edge.bent ? LOOP : 0);
    if (path === edge.path) return edge;
    changed = true;
    // A wider loop may rise over the top of the canvas.
    top = Math.min(top, ...pathHeights(path).map((y) => y - PAD_Y));
    return { ...edge, path };
  });
  return changed ? { ...layout, edges, top, height: layout.height + layout.top - top } : layout;
}
