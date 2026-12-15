export interface ViewTransform {
  x: number;
  y: number;
  scale: number;
}

export interface TreeViewMetrics {
  viewportWidth: number;
  viewportHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  rootBottomX: number;
}

export const VIEW_PAD = 24;
export const INITIAL_MIN_SCALE = 0.7;
export const MIN_SCALE = 0.25;
export const MAX_SCALE = 1.8;

function computeTreeViewTransform(metrics: TreeViewMetrics, minScale: number, focusRoot: boolean): ViewTransform {
  const { viewportWidth, viewportHeight, canvasWidth, canvasHeight, rootBottomX } = metrics;
  const fitW = Math.max(1, viewportWidth - VIEW_PAD * 2) / Math.max(1, canvasWidth);
  const fitH = Math.max(1, viewportHeight - VIEW_PAD * 2) / Math.max(1, canvasHeight);
  const rawFit = Math.min(1, fitW, fitH);
  const safeFit = Number.isFinite(rawFit) && rawFit > 0 ? rawFit : minScale > 0 ? minScale : 1;
  const scale = minScale > 0 ? Math.max(minScale, safeFit) : safeFit;
  const x =
    focusRoot && canvasWidth * scale > viewportWidth
      ? Math.round(viewportWidth / 2 - rootBottomX * scale)
      : Math.round((viewportWidth - canvasWidth * scale) / 2);
  const y = Math.round(VIEW_PAD);
  return { x, y, scale };
}

/** Computes the initial task-open camera transform (>= 70% scale, pinned at top and centered on root/graph). */
export function computeInitialView(metrics: TreeViewMetrics): ViewTransform {
  return computeTreeViewTransform(metrics, INITIAL_MIN_SCALE, true);
}

/** Computes the full-tree Fit camera transform (scales down without MIN_SCALE floor so the entire graph fits). */
export function computeFitView(metrics: TreeViewMetrics): ViewTransform {
  return computeTreeViewTransform(metrics, 0, false);
}

/** Clamps a zoom step so zooming out from a deep Fit (< MIN_SCALE) stays at the current scale instead of jumping up. */
export function computeZoomScale(prevScale: number, factor: number): number {
  const lowerBound = Math.min(MIN_SCALE, prevScale);
  return Math.max(lowerBound, Math.min(MAX_SCALE, prevScale * factor));
}
