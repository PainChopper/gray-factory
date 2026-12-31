import { computeZoomScale, type ViewTransform } from './treeViewportMath.ts';

/** A finger that has gone no further than this, in screen pixels, taps; one that has moves the tree. */
export const TAP_REACH = 10;

/** How long a finger stands still to open what is under it: sooner than the long press of a phone, which is half a second. */
export const HOLD_TIME = 400;

/**
 * The longest time between the two presses of a double tap. A tap is a single one, which a `dblclick` may complete, only
 * if the finger before it had been lifted longer ago than this: Chromium counts the pause for its `dblclick` from the
 * lift, so after a long first press it sends one also for presses that are farther apart.
 */
const DOUBLE_TAP_TIME = 500;

export interface Point {
  x: number;
  y: number;
}

/**
 * A tap: when the finger went down and up, and the card or the folder under it; `null` for any other place, a button on a
 * card too.
 */
interface Tap {
  cardId: string | null;
  time: number;
  lifted: number;
}

/**
 * Tells what a double tap opens. A browser may give the page both taps, or, as Safari on an iPhone does, only the first
 * one and then a `dblclick`. After two taps a `dblclick` tells nothing new: Chromium sends one also for two cards side by side.
 */
export function createTaps() {
  let last: Tap | null = null;
  /** No finger was lifted shortly before the last tap: neither that of a tap, nor one told to `forget`. */
  let isSingle = false;
  const tap = (next: Tap): string | null => {
    isSingle = last === null || next.time - last.lifted > DOUBLE_TAP_TIME;
    const opens = last !== null && next.time - last.time <= DOUBLE_TAP_TIME && last.cardId === next.cardId ? next.cardId : null;
    // The next tap begins anew, but is not a single one.
    last = opens === null ? next : { ...next, cardId: null };
    return opens;
  };
  const doubleClick = (): string | null => {
    if (last === null || !isSingle) return null;
    const { cardId } = last;
    last = { ...last, cardId: null };
    return cardId;
  };
  /**
   * A finger that has moved the tree, or was not alone, is lifted. It opens nothing with the next tap, but that tap is
   * not a single one shortly after it: Chromium may take a short move for the first tap of a pair.
   */
  const forget = (lifted: number) => {
    last = { cardId: null, time: -Infinity, lifted };
  };
  return { tap, doubleClick, forget };
}

/**
 * A tap has opened something under the finger, and the browser may still send it the `click` and the `dblclick` of that
 * tap: Safari on an iPhone does (seen in the iOS 26.5 simulator). Until the next press of a finger, a mouse or a key,
 * `page` hears neither, so nothing is pressed in the window or in the tree that has come there. It outlives the
 * component, which the opening may take away.
 */
export function dropRestOfTap(page: EventTarget): void {
  const next = new AbortController();
  const options = { capture: true, signal: next.signal };
  const drop = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  for (const type of ['click', 'dblclick']) page.addEventListener(type, drop, options);
  for (const type of ['pointerdown', 'keydown']) page.addEventListener(type, () => next.abort(), options);
}

/** Opens what is under a finger that stands still, once: after `HOLD_TIME`, or as soon as the finger is lifted. */
export function createHold() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let open: (() => void) | null = null;
  /** The finger has moved, or is not alone. */
  const drop = () => {
    clearTimeout(timer);
    open = null;
  };
  const end = () => {
    const opens = open;
    drop();
    opens?.();
  };
  const start = (opens: () => void) => {
    drop();
    open = opens;
    timer = setTimeout(end, HOLD_TIME);
  };
  return { start, end, drop };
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
