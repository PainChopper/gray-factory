// A hint for the demonstration of the board: a mouse that rests on a ticket card of the tree is told that a double click
// opens it. To take it out, delete this file and its test, the effect that calls `watchDoubleClickHint` and `.dbl-hint`.
// Plain DOM: a single static line that no component needs to know about.

const TEXT = 'Double-click to open';
/** How long the pointer stays on one card before the hint comes up. */
const DELAY = 2000;
/** How soon it is tried again while a balloon or a tooltip of the board is still open. */
const RETRY = 300;
/** Between the card and the hint: enough to stay clear of the frame of a card a link has named. */
const GAP = 16;
const MARGIN = 8;

/** The places of a card that have a balloon or a tooltip of their own, and its buttons. */
const OWN_WORDS = '.chip, button, .rep-badge, .mini-blocked, .cli-hit';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Size {
  width: number;
  height: number;
}

/** Over the part of the card that the field of the tree shows, or under it where there is no room; always in the window. */
export function placeHint(card: Box, field: Box, page: Size, hint: Size): { left: number; top: number } {
  const middle = (Math.max(card.left, field.left) + Math.min(card.right, field.right)) / 2;
  const over = Math.max(card.top, field.top) - GAP - hint.height;
  const under = Math.min(card.bottom, field.bottom) + GAP;
  return {
    left: Math.max(MARGIN, Math.min(page.width - MARGIN - hint.width, middle - hint.width / 2)),
    top: over >= MARGIN ? over : Math.min(page.height - MARGIN - hint.height, under),
  };
}

/** Watches the pointer on the field of a tree; returns what stops it and takes the hint away. */
export function watchDoubleClickHint(field: HTMLElement): () => void {
  let card: HTMLElement | null = null;
  let hint: HTMLElement | null = null;
  let timer: number | undefined;
  let stood = '';

  /** Where the card stands: a move or a zoom of the field, or a new layout, changes it; a hover does not. */
  const standing = () => `${field.querySelector<HTMLElement>('.tree-stage')?.style.transform} ${card?.offsetLeft} ${card?.offsetTop}`;

  const reset = () => {
    window.clearTimeout(timer);
    hint?.remove();
    hint = null;
    card = null;
  };

  const show = () => {
    if (!card?.isConnected || standing() !== stood || document.querySelector('.dialog')) return reset();
    if (document.querySelector('.balloon, .cli-tooltip')) {
      timer = window.setTimeout(show, RETRY);
      return;
    }
    hint = document.createElement('div');
    hint.className = 'dbl-hint';
    hint.setAttribute('role', 'tooltip');
    hint.textContent = TEXT;
    document.body.append(hint);
    const page = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const { left, top } = placeHint(card.getBoundingClientRect(), field.getBoundingClientRect(), page, hint.getBoundingClientRect());
    hint.style.left = `${Math.round(left)}px`;
    hint.style.top = `${Math.round(top)}px`;
  };

  const move = (event: PointerEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    // Only a card that can be opened has the role of a button; a folder of a task has none.
    const under = target?.closest<HTMLElement>('.tree-node[role="button"]') ?? null;
    if (event.pointerType === 'touch' || event.buttons !== 0 || event.shiftKey || !under || target?.closest(OWN_WORDS)) return reset();
    if (under === card) return;
    reset();
    card = under;
    stood = standing();
    timer = window.setTimeout(show, DELAY);
  };

  const changes = new MutationObserver(() => {
    if (card && (!card.isConnected || standing() !== stood)) reset();
  });
  changes.observe(field, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
  field.addEventListener('pointermove', move);
  field.addEventListener('pointerleave', reset);
  // A press, a key, the wheel, a scroll, another address or another window ends the rest of the pointer.
  const events = ['pointerdown', 'keydown', 'wheel', 'scroll', 'resize', 'hashchange'];
  for (const name of events) window.addEventListener(name, reset, { capture: true, passive: true });
  // Not captured: a captured `blur` would be that of every element.
  window.addEventListener('blur', reset);
  return () => {
    reset();
    changes.disconnect();
    field.removeEventListener('pointermove', move);
    field.removeEventListener('pointerleave', reset);
    for (const name of events) window.removeEventListener(name, reset, { capture: true });
    window.removeEventListener('blur', reset);
  };
}
