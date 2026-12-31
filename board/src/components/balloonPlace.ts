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

/** The place of a finger: it hides a circle around the point it touches, and the rest of it lies below. */
export const fingerMark = ({ x, y }: { x: number; y: number }): BalloonMark => ({ left: x - 24, right: x + 24, top: y - 24, bottom: y + 56 });

const WIDTH = 440;
const HEIGHT = 380;
const GAP = 8;
const MARGIN = 8;
/** How far to the left of its mark the balloon begins. */
const LEAD = 24;
/** How close to the line it tells about the balloon may come. */
const CLEAR = 8;
/** A balloon beside a line is not made lower than this to keep the line in sight. */
const LOW = 180;
/** The step between the points of a line, in pixels. */
const STEP = 4;

type Size = { width: number; height: number };
type Page = Size;

/** Points every few pixels along a line given by its corners (x and y in turn), in the window: only those inside `seen`. */
export function lineInSight(corners: readonly number[], view: { x: number; y: number; scale: number }, seen: BalloonMark): number[] {
  const points: number[] = [];
  const keep = (x: number, y: number) => {
    if (x >= seen.left && x <= seen.right && y >= seen.top && y <= seen.bottom) points.push(x, y);
  };
  for (let i = 0; i + 3 < corners.length; i += 2) {
    const [ax, ay, bx, by] = [0, 1, 2, 3].map((j) => (j % 2 ? view.y : view.x) + corners[i + j] * view.scale);
    const pieces = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / STEP));
    for (let p = i === 0 ? 0 : 1; p <= pieces; p++) keep(ax + ((bx - ax) * p) / pieces, ay + ((by - ay) * p) / pieces);
  }
  return points;
}

/**
 * The place for the balloon of a line, `line` being the points of it in sight: under, over or beside the pointer, the
 * nearest one that leaves the line free; where there is none, the one that covers the least of it.
 */
function besideLine(mark: BalloonMark, page: Page, { width, height: full }: Size, line: readonly number[]): BalloonPlace {
  const low = Math.min(LOW, full);
  const x = (mark.left + mark.right) / 2;
  const y = (mark.top + mark.bottom) / 2;
  const clamp = (left: number) => Math.max(MARGIN, Math.min(page.width - MARGIN - width, left));
  let best: BalloonPlace | undefined;
  let least = [Infinity, Infinity];

  /** A balloon with its near edge at `edge`: it grows down from it, or up. `height` is the room it may take. */
  const weigh = (left: number, edge: number, down: boolean, height: number) => {
    const room = Math.min(full, height, down ? page.height - MARGIN - edge : edge - MARGIN);
    if (room < low || edge < MARGIN || edge > page.height - MARGIN) return;
    const [top, bottom] = down ? [edge, edge + room] : [edge - room, edge];
    if (left < mark.right + CLEAR && left + width > mark.left - CLEAR && top < mark.bottom && bottom > mark.top) return;
    let covered = 0;
    for (let i = 0; i < line.length; i += 2) {
      if (line[i] > left - CLEAR && line[i] < left + width + CLEAR && line[i + 1] > top - CLEAR && line[i + 1] < bottom + CLEAR) covered++;
    }
    // The nearer the better; a lower balloon counts as a farther one.
    const away = Math.hypot(Math.max(left - x, 0, x - left - width), Math.max(top - y, 0, y - bottom)) + (full - room) / 2;
    if (covered > least[0] || (covered === least[0] && away >= least[1])) return;
    least = [covered, away];
    best = down ? { left, width, top: edge, maxHeight: room } : { left, width, bottom: page.height - edge, maxHeight: room };
  };

  // Under and over the pointer: by it, or past the line in that column, or short enough to end before the line.
  for (const left of [x - LEAD, x - width / 2, x + LEAD - width, mark.right + GAP, mark.left - GAP - width].map(clamp)) {
    // The heights of the line in the column of such a balloon.
    const ys = line.filter((_, i) => i % 2 === 1 && line[i - 1] > left - CLEAR && line[i - 1] < left + width + CLEAR);
    for (const top of [mark.bottom + GAP, Math.max(...ys) + CLEAR]) if (top >= mark.bottom + GAP) weigh(left, top, true, full);
    for (const bottom of [mark.top - GAP, Math.min(...ys) - CLEAR]) if (bottom <= mark.top - GAP) weigh(left, bottom, false, full);
    const under = Math.min(...ys.filter((value) => value > mark.bottom + GAP));
    weigh(left, mark.bottom + GAP, true, under - CLEAR - mark.bottom - GAP);
    const over = Math.max(...ys.filter((value) => value < mark.top - GAP));
    weigh(left, mark.top - GAP, false, mark.top - GAP - over - CLEAR);
  }

  /** The leftmost and the rightmost point of the line between two heights. */
  const sides = (from: number, to: number) => {
    const xs = line.filter((_, i) => i % 2 === 0 && line[i + 1] > from - CLEAR && line[i + 1] < to + CLEAR);
    return [Math.min(...xs), Math.max(...xs)];
  };

  // Beside the pointer, past the line at those heights: hanging from just over it, or standing on just under it.
  for (const [edge, down] of [[y - LEAD, true], [MARGIN, true], [y + LEAD, false], [page.height - MARGIN, false]] as const) {
    const fixed = down ? Math.max(MARGIN, Math.min(page.height - MARGIN - low, edge)) : Math.min(page.height - MARGIN, Math.max(MARGIN + low, edge));
    const [leftmost, rightmost] = down ? sides(fixed, fixed + full) : sides(fixed - full, fixed);
    for (const left of [rightmost + CLEAR, leftmost - CLEAR - width, mark.right + GAP, mark.left - GAP - width]) {
      if (Number.isFinite(left)) weigh(clamp(left), fixed, down, full);
    }
  }
  // A window too small for any of these: the balloon of a mark.
  return best ?? placeBalloon(mark, page);
}

/** `size` is what the balloon of a line has taken with its text; until it is known, the largest one is kept free. */
export function placeBalloon(mark: BalloonMark, page: Page, line?: readonly number[], size?: Size): BalloonPlace {
  const width = Math.min(size?.width ?? WIDTH, page.width - 2 * MARGIN);
  if (line?.length) return besideLine(mark, page, { width, height: Math.min(size?.height ?? HEIGHT, HEIGHT) }, line);
  const left = Math.max(MARGIN, Math.min(page.width - MARGIN - width, mark.left - LEAD));
  const below = page.height - mark.bottom - GAP - MARGIN;
  const above = mark.top - GAP - MARGIN;
  if (below >= HEIGHT || below >= above) return { left, width, top: mark.bottom + GAP, maxHeight: Math.min(HEIGHT, below) };
  return { left, width, bottom: page.height - mark.top + GAP, maxHeight: Math.min(HEIGHT, above) };
}
