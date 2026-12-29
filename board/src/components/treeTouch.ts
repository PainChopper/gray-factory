import { computeZoomScale, type ViewTransform } from './treeViewportMath.ts';

/** A finger that has gone no further than this, in screen pixels, taps; one that has moves the tree. */
export const TAP_REACH = 10;

/** The longest time between the two presses of a double tap. */
const DOUBLE_TAP_TIME = 500;

export interface Point {
  x: number;
  y: number;
}

/** A tap on a card or a folder, and when the finger went down. */
export interface Tap {
  cardId: string;
  time: number;
}

export function isDoubleTap(first: Tap | null, second: Tap): boolean {
  return first !== null && first.cardId === second.cardId && second.time - first.time <= DOUBLE_TAP_TIME;
}

/** The zoom of the tree and the distance between the fingers when the second one came down. */
export interface Pinch {
  scale: number;
  distance: number;
}

export const startPinch = (scale: number, fingers: readonly Point[]): Pinch => ({ scale, distance: distanceOf(fingers) });

function distanceOf([first, second]: readonly Point[]): number {
  return first && second ? Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)) : 1;
}

/** The point between two fingers, or the place of one. */
function middleOf(fingers: readonly Point[]): Point {
  const sum = fingers.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }));
  return { x: sum.x / fingers.length, y: sum.y / fingers.length };
}

/**
 * Moves the view after one or two fingers: what lay between them stays there. `before` and `after` are the same fingers
 * in the viewport, so one that joins or leaves makes no step.
 *
 * The zoom is counted from the start of the pinch, not from the step before: each finger reports its moves by itself, so
 * two that go together come nearer and part again at every step, and at a limit only one of the two would count.
 */
export function followFingers(view: ViewTransform, before: readonly Point[], after: readonly Point[], pinch: Pinch | null): ViewTransform {
  const from = middleOf(before);
  const to = middleOf(after);
  const scale = pinch ? computeZoomScale(pinch.scale, distanceOf(after) / pinch.distance) : view.scale;
  const ratio = scale / view.scale;
  return { x: to.x - (from.x - view.x) * ratio, y: to.y - (from.y - view.y) * ratio, scale };
}
