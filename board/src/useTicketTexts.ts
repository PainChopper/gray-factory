import { useEffect, useMemo, useState } from 'react';
import type { BoardTicket, TicketDocuments, TicketLink } from './model';
import { askTexts, shownTexts, textVersion, type DocumentMemory, type ShownTexts } from './ticketTexts';

/** The texts of a ticket: the known ones at once, and read again each time and whenever the ticket changes on the board. */
export function useTicketTexts(
  memory: DocumentMemory<TicketDocuments>,
  ticketId: string,
  ticket: BoardTicket | undefined,
  links: readonly TicketLink[],
): ShownTexts<TicketDocuments> {
  const version = useMemo(() => textVersion(ticketId, ticket, links), [ticketId, ticket, links]);
  const [kept, keep] = useState<ShownTexts<TicketDocuments> | null>(null);
  useEffect(() => askTexts(memory, ticketId, version, keep), [memory, ticketId, version]);
  return shownTexts(memory, kept, ticketId, version);
}
