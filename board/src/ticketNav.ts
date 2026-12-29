import type { DocumentTab } from './components/Markdown';

export interface TicketHistoryEntry {
  ticketId: string;
  tab: DocumentTab;
}

/** The history of the ticket window. The entry at `index` is shown; those after it have been gone back from. */
export interface TicketNav {
  stack: readonly TicketHistoryEntry[];
  index: number;
}

/** The window is closed. */
export const NO_TICKET: TicketNav = { stack: [], index: -1 };

/** The window opens with a history of its own. */
export function openAt(ticketId: string, tab: DocumentTab): TicketNav {
  return { stack: [{ ticketId, tab }], index: 0 };
}

export function shownEntry(nav: TicketNav): TicketHistoryEntry | null {
  return nav.stack[nav.index] ?? null;
}

/** The way to the shown ticket, which is the last one in it. */
export function trailOf(nav: TicketNav): TicketHistoryEntry[] {
  return nav.stack.slice(0, nav.index + 1);
}

/** A link to a ticket: what has been gone back from is forgotten. With the window closed, as from a balloon over the page, it opens one. */
export function followTicket(nav: TicketNav, ticketId: string, tab: DocumentTab): TicketNav {
  const trail = trailOf(nav);
  return { stack: [...trail, { ticketId, tab }], index: trail.length };
}

export function stepBack(nav: TicketNav): TicketNav {
  return nav.index > 0 ? { ...nav, index: nav.index - 1 } : nav;
}

/** Only back along the trail. */
export function jumpBack(nav: TicketNav, index: number): TicketNav {
  return index >= 0 && index <= nav.index ? { ...nav, index } : nav;
}

/** The tab is kept in the entry: a step back shows the ticket as it was left. */
export function switchTab(nav: TicketNav, tab: DocumentTab): TicketNav {
  return { ...nav, stack: nav.stack.map((entry, i) => (i === nav.index ? { ...entry, tab } : entry)) };
}
