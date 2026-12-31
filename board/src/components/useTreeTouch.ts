import { useEffect, useRef, useState, type Dispatch, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type SetStateAction, type TouchEvent as ReactTouchEvent } from 'react';
import { partSelector } from './pageParts';
import { createHold, createTaps, dropRestOfTap, followFingers, startPinch, TAP_REACH, type Pinch, type Point } from './treeTouch';
import type { ViewTransform } from './treeViewportMath';

/** The place of a pointer in the viewport. */
function placeOf(event: ReactPointerEvent<HTMLDivElement>): Point {
  const vp = event.currentTarget;
  const rect = vp.getBoundingClientRect();
  return { x: event.clientX - rect.left - vp.clientLeft, y: event.clientY - rect.top - vp.clientTop };
}

const closest = (target: EventTarget, selector: string) => (target instanceof Element ? target.closest(selector) : null);

/**
 * The tree under fingers: one moves it, two zoom it, a double tap opens a card or a folder. Fingers never move a card.
 * `findUnder` tells what one finger opens at the place it has pressed, by standing there or by a tap.
 * The handlers are for the events of the viewport; those of a mouse and a pen stay with the caller.
 */
export function useTreeTouch(
  scale: number,
  setView: Dispatch<SetStateAction<ViewTransform>>,
  onDoubleTap: (cardId: string) => void,
  findUnder: (event: ReactPointerEvent<HTMLDivElement>) => (() => void) | undefined,
) {
  /** The fingers on the tree, at most two, by their pointers. */
  const touchRef = useRef<{
    fingers: Map<number, Point>;
    /** The card or the folder under the first finger, unless it pressed a button there. */
    cardId: string | null;
    time: number;
    /** One finger that has not moved yet. */
    tap: boolean;
    pinch: Pinch | null;
  } | null>(null);
  const touchedCardRef = useRef<string | null>(null);
  const [taps] = useState(createTaps);
  /** The card or the folder that the last finger alone on the tree has pressed. */
  const pressedCardRef = useRef<Element | null>(null);
  /** The last press was that of a finger, not of a mouse or a pen. */
  const byFingerRef = useRef(false);
  const [hold] = useState(createHold);
  useEffect(() => hold.drop, [hold]);

  /** A finger has pressed a card; the same event then comes to `press`. */
  const pressCard = (cardId: string) => {
    touchedCardRef.current = cardId;
  };

  /** Takes every press on the viewport; tells whether it was that of a finger. */
  const press = (event: ReactPointerEvent<HTMLDivElement>): boolean => {
    byFingerRef.current = event.pointerType === 'touch';
    if (!byFingerRef.current) return false;
    const cardId = touchedCardRef.current;
    touchedCardRef.current = null;
    hold.drop();
    let touch = touchRef.current;
    // A primary finger is the only one on the screen: whatever was here before is over.
    if (!touch || touch.fingers.size === 0 || event.isPrimary) {
      touch = { fingers: new Map(), cardId, time: event.timeStamp, tap: true, pinch: null };
      touchRef.current = touch;
      pressedCardRef.current = closest(event.target, partSelector('tree-card'));
    }
    if (touch.fingers.size === 2) return true;
    touch.fingers.set(event.pointerId, placeOf(event));
    if (touch.fingers.size === 2) {
      touch.tap = false;
      touch.pinch = startPinch(scale, [...touch.fingers.values()]);
      // A zoom may take away the element a finger has pressed, and its events would go with it.
      for (const id of touch.fingers.keys()) event.currentTarget.setPointerCapture(id);
    } else if (touch.tap) {
      const open = findUnder(event);
      if (open) hold.start(open);
    }
    return true;
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const touch = touchRef.current;
    const from = touch?.fingers.get(event.pointerId);
    if (!touch || !from) return;
    const to = placeOf(event);
    if (touch.tap) {
      if (Math.hypot(to.x - from.x, to.y - from.y) <= TAP_REACH) return;
      touch.tap = false;
      hold.drop();
      event.currentTarget.setPointerCapture(event.pointerId);
      // The tree sets off from here, without a step.
      touch.fingers.set(event.pointerId, to);
      return;
    }
    const before = [...touch.fingers.values()];
    touch.fingers.set(event.pointerId, to);
    const after = [...touch.fingers.values()];
    const pinch = after.length === 2 ? touch.pinch : null;
    setView((prev) => followFingers(prev, before, after, pinch));
  };

  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    touchRef.current?.fingers.delete(event.pointerId);
    hold.end();
  };

  /** No `touchend` follows: the browser or the system has taken the fingers. */
  const cancel = () => {
    touchRef.current = null;
    hold.drop();
  };

  const openByTaps = (cardId: string) => {
    dropRestOfTap(window);
    onDoubleTap(cardId);
  };

  /**
   * A browser that gives the page both taps opens the card here, before any `dblclick`. `preventDefault` of a touch event
   * keeps back the click that would follow, on the window that has just opened, in Chromium. Safari (seen in the iOS 26.5
   * simulator) sent that `click` and a `dblclick` all the same, why is not established: `openByTaps` drops them.
   */
  const onTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const touch = touchRef.current;
    if (!touch) return;
    if (event.touches.length === 0) touchRef.current = null;
    const opens = touch.tap ? taps.tap({ cardId: touch.cardId, time: touch.time, lifted: event.timeStamp }) : null;
    if (!touch.tap) taps.forget(event.timeStamp);
    if ((!touch.tap || opens !== null) && event.cancelable) event.preventDefault();
    if (opens !== null) openByTaps(opens);
  };

  /**
   * Safari on an iPhone gives the page only the first of two taps: `pointerdown`, `touchend`, `click`, and then `dblclick`
   * for the second one (seen in the iOS 26.5 simulator, not on an iPhone). That second tap may have come to another card,
   * or to a button. The cards themselves do not hear a `dblclick` that follows a finger: `createTaps` tells whether it
   * opens anything.
   */
  const onDoubleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!byFingerRef.current) return;
    event.stopPropagation();
    const cardId = taps.doubleClick();
    const onSameCard = closest(event.target, partSelector('tree-card')) === pressedCardRef.current && !closest(event.target, 'button');
    if (cardId !== null && onSameCard) openByTaps(cardId);
  };

  /** A long press of a finger is for the tree, not for the menu of the browser. */
  const onContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (byFingerRef.current) event.preventDefault();
  };

  return { pressCard, press, move, release, cancel, onTouchEnd, onDoubleClickCapture, onContextMenu };
}
