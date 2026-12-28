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

/** Opens at the top of the forest at a readable scale (>= 70%). */
export function computeInitialView(metrics: TreeViewMetrics): ViewTransform {
  return computeTreeViewTransform(metrics, INITIAL_MIN_SCALE, 0);
}

/** Computes the full-tree Fit camera transform (scales down without MIN_SCALE floor so the entire graph fits). */
export function computeFitView(metrics: TreeViewMetrics): ViewTransform {
  return computeTreeViewTransform(metrics, 0, VIEW_PAD);
}

/** Clamps a zoom step so zooming out from a deep Fit (< MIN_SCALE) stays at the current scale instead of jumping up. */
export function computeZoomScale(prevScale: number, factor: number): number {
  const lowerBound = Math.min(MIN_SCALE, prevScale);
  return Math.max(lowerBound, Math.min(MAX_SCALE, prevScale * factor));
}

/** Moves the view just enough to show the whole rectangle of the canvas; a view that shows it stays. */
export function revealRect(
  view: ViewTransform,
  viewport: { width: number; height: number },
  rect: { x: number; y: number; width: number; height: number },
): ViewTransform {
  const shift = (start: number, size: number, room: number) => (start < 0 ? -start : Math.min(0, room - start - size));
  const dx = shift(view.x + rect.x * view.scale, rect.width * view.scale, viewport.width);
  const dy = shift(view.y + rect.y * view.scale, rect.height * view.scale, viewport.height);
  return dx === 0 && dy === 0 ? view : { ...view, x: view.x + dx, y: view.y + dy };
}
