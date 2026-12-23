import { revealDelta } from '../taskLinks';

/** Scrolls the lane and the row of lanes until the selected card is seen. Only these two boxes move: `scrollIntoView` would move the page too. */
export function revealSelectedCard(lanes: HTMLElement): void {
  const card = lanes.querySelector('.card.sel');
  if (!card) return;
  const body = card.closest('.lane-body');
  if (body) {
    const item = card.getBoundingClientRect();
    const view = body.getBoundingClientRect();
    body.scrollTop += revealDelta(item.top, item.bottom, view.top, view.bottom);
  }
  const item = card.getBoundingClientRect();
  const view = lanes.getBoundingClientRect();
  lanes.scrollLeft += revealDelta(item.left, item.right, view.left, view.right);
}
