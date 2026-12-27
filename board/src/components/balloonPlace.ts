/** What the pointer rests on, in the window: a balloon never covers it. */
export interface BalloonMark {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BalloonPlace {
  left: number;
  width: number;
  /** One of the two is set: the balloon grows away from its mark while its text arrives. */
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const WIDTH = 440;
const HEIGHT = 380;
const GAP = 8;
const MARGIN = 8;
/** How far to the left of its mark the balloon begins. */
const LEAD = 24;

export function placeBalloon(mark: BalloonMark, page: { width: number; height: number }): BalloonPlace {
  const width = Math.min(WIDTH, page.width - 2 * MARGIN);
  const left = Math.max(MARGIN, Math.min(page.width - MARGIN - width, mark.left - LEAD));
  const below = page.height - mark.bottom - GAP - MARGIN;
  const above = mark.top - GAP - MARGIN;
  if (below >= HEIGHT || below >= above) return { left, width, top: mark.bottom + GAP, maxHeight: Math.min(HEIGHT, below) };
  return { left, width, bottom: page.height - mark.top + GAP, maxHeight: Math.min(HEIGHT, above) };
}
