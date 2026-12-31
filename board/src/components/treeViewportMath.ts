export interface ViewTransform {
  x: number;
  y: number;
  scale: number;
}

export interface TreeViewMetrics {
  viewportWidth: number;
  viewportHeight: number;
  /** The left and the top edge of the canvas, in its own units. */
  canvasLeft: number;
  canvasTop: number;
  canvasWidth: number;
  canvasHeight: number;
}

export const VIEW_PAD = 24;
export const INITIAL_MIN_SCALE = 0.7;
export const MIN_SCALE = 0.25;
export const MAX_SCALE = 1.8;

const FULL_CARD_MIN_PERCENT = 65;

/** Below a shown zoom of 65% the tree draws small cards: the text of an ordinary one is no longer readable. */
export function isMiniScale(scale: number): boolean {
  return Math.round(scale * 100) < FULL_CARD_MIN_PERCENT;
}

function computeTreeViewTransform(metrics: TreeViewMetrics, minScale: number, topPad: number): ViewTransform {
  const { viewportWidth, viewportHeight, canvasLeft, canvasTop, canvasWidth, canvasHeight } = metrics;
  const fitW = Math.max(1, viewportWidth - VIEW_PAD * 2) / Math.max(1, canvasWidth);
  const fitH = Math.max(1, viewportHeight - VIEW_PAD * 2) / Math.max(1, canvasHeight);
  const rawFit = Math.min(1, fitW, fitH);
  const safeFit = Number.isFinite(rawFit) && rawFit > 0 ? rawFit : minScale > 0 ? minScale : 1;
  const scale = minScale > 0 ? Math.max(minScale, safeFit) : safeFit;
  const x = Math.round((viewportWidth - canvasWidth * scale) / 2 - canvasLeft * scale);
  const y = Math.round(topPad - canvasTop * scale);
  return { x, y, scale };
}

/**
 * The cards the first view may move to: the top row of the task's own layout without the cards the owner has moved, each
 * at its drawn place. A moved card and the folder of another task above the roots do not stand for the top of the tree.
 */
export function pickTopRow<C extends { id: string; y: number }>(own: readonly C[], drawn: readonly C[], byOwner: ReadonlySet<string>): C[] {
  const top = Math.min(...own.map((card) => card.y));
  const ids = new Set(own.filter((card) => card.y === top && !byOwner.has(card.id)).map((card) => card.id));
  return drawn.filter((card) => ids.has(card.id));
}

/**
 * Opens at the top of the forest at a readable scale (>= 70%), in the middle of the canvas. A canvas wider than the
 * viewport may show no card of its top row whole there: the view then moves sideways to the nearest one.
 */
export function computeInitialView(metrics: TreeViewMetrics, row: readonly { x: number; width: number }[]): ViewTransform {
  const view = computeTreeViewTransform(metrics, INITIAL_MIN_SCALE, 0);
  const isWhole = (card: { x: number; width: number }) => {
    const left = view.x + card.x * view.scale;
    return left >= 0 && left + card.width * view.scale <= metrics.viewportWidth;
  };
  if (row.length === 0 || row.some(isWhole)) return view;
  // Where the view puts each card in the middle; the nearest of these places is the smallest move.
  const centred = row.map((card) => metrics.viewportWidth / 2 - (card.x + card.width / 2) * view.scale);
  const x = centred.reduce((best, next) => (Math.abs(next - view.x) < Math.abs(best - view.x) ? next : best));
  return { ...view, x: Math.round(x) };
}

/** Computes the full-tree Fit camera transform (scales down without MIN_SCALE floor so the entire graph fits). */
export function computeFitView(metrics: TreeViewMetrics): ViewTransform {
  return computeTreeViewTransform(metrics, 0, VIEW_PAD);
}

/** The place of the tree viewport in the window, in screen pixels. */
interface WindowRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How far down to scroll the page so that the viewport, whose top is at `viewportTop`, has room for a card in the middle of the window. */
export function scrollToCenter(viewportTop: number, windowHeight: number, cardHeight: number): number {
  return Math.max(0, viewportTop + VIEW_PAD - (windowHeight - cardHeight) / 2);
}

/** Shows a card at full size, whole and as near to the middle of the window as the viewport lets it. */
export function computeCardView(
  viewport: WindowRect,
  windowSize: { width: number; height: number },
  card: { x: number; y: number; width: number; height: number },
): ViewTransform {
  const place = (start: number, size: number, windowLength: number, cardLength: number) => {
    const first = start + VIEW_PAD;
    const last = start + size - VIEW_PAD - cardLength;
    return Math.max(first, Math.min(last, (windowLength - cardLength) / 2)) - start;
  };
  return {
    x: Math.round(place(viewport.left, viewport.width, windowSize.width, card.width) - card.x),
    y: Math.round(place(viewport.top, viewport.height, windowSize.height, card.height) - card.y),
    scale: 1,
  };
}

/** Clamps a zoom step so zooming out from a deep Fit (< MIN_SCALE) stays at the current scale instead of jumping up. */
export function computeZoomScale(prevScale: number, factor: number): number {
  const lowerBound = Math.min(MIN_SCALE, prevScale);
  return Math.max(lowerBound, Math.min(MAX_SCALE, prevScale * factor));
}

/** The room of the tree viewport, in screen pixels. */
export interface ViewportSize {
  width: number;
  height: number;
}

/** Whether the viewport shows any part of the rectangle of the canvas. */
export function isInSight(view: ViewTransform, viewport: ViewportSize, rect: { x: number; y: number; width: number; height: number }): boolean {
  const [left, top] = [view.x + rect.x * view.scale, view.y + rect.y * view.scale];
  return left < viewport.width && left + rect.width * view.scale > 0 && top < viewport.height && top + rect.height * view.scale > 0;
}

/** Moves the view just enough to show the whole rectangle of the canvas; a view that shows it stays. */
export function revealRect(
  view: ViewTransform,
  viewport: ViewportSize,
  rect: { x: number; y: number; width: number; height: number },
): ViewTransform {
  const shift = (start: number, size: number, room: number) => (start < 0 ? -start : Math.min(0, room - start - size));
  const dx = shift(view.x + rect.x * view.scale, rect.width * view.scale, viewport.width);
  const dy = shift(view.y + rect.y * view.scale, rect.height * view.scale, viewport.height);
  return dx === 0 && dy === 0 ? view : { ...view, x: view.x + dx, y: view.y + dy };
}
