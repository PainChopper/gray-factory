import type { ComponentProps } from 'react';
import type { TicketDocuments, TicketLink } from '../model';
import type { DocumentMemory } from '../ticketTexts';
import { useTicketTexts } from '../useTicketTexts';
import { TicketDialog } from './TicketDialog';

interface TicketWindowProps extends Omit<ComponentProps<typeof TicketDialog>, 'documents' | 'loading' | 'error'> {
  links: readonly TicketLink[];
  texts: DocumentMemory<TicketDocuments>;
}

/** The ticket window with the texts of its ticket. */
export function TicketWindow({ texts, ...dialog }: TicketWindowProps) {
  const { documents, error } = useTicketTexts(texts, dialog.ticket.ticketId, dialog.ticket, dialog.links);
  return <TicketDialog {...dialog} documents={documents ?? null} error={error} />;
}
