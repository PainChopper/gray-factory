import { revealDelta } from '../taskLinks';
import { partSelector } from './pageParts';

/** Scrolls the lane and the row of lanes until the selected card is seen. Only these two boxes move: `scrollIntoView` would move the page too. */
export function revealSelectedCard(lanes: HTMLElement): void {
  const card = lanes.querySelector(partSelector('selected-card'));
  if (!card) return;
  const body = card.closest(partSelector('lane-body'));
  if (body) {
    const item = card.getBoundingClientRect();
    const view = body.getBoundingClientRect();
    // The tab of the folder stands in the top margin of the card.
    const tab = Number.parseFloat(getComputedStyle(card).marginTop);
    body.scrollTop += revealDelta(item.top - tab, item.bottom, view.top, view.bottom);
  }
  const item = card.getBoundingClientRect();
  const view = lanes.getBoundingClientRect();
  lanes.scrollLeft += revealDelta(item.left, item.right, view.left, view.right);
}
