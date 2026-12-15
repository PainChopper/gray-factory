import type { BoardSnapshot, TicketDocuments } from './model';

/** Reads the snapshot of the board; the host answers `GET /api/board` and nothing else. */
export async function fetchBoard(signal?: AbortSignal): Promise<BoardSnapshot> {
  const response = await fetch('/api/board', { signal });
  if (!response.ok) {
    throw new Error(`The host answered ${response.status} ${response.statusText}`.trim());
  }
  return (await response.json()) as BoardSnapshot;
}

/** Reads the ticket file and the report of a ticket; the host only reads them. */
export async function fetchDocuments(ticketId: string, signal?: AbortSignal): Promise<TicketDocuments> {
  const response = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/documents`, { signal });
  if (!response.ok) {
    throw new Error(`The host answered ${response.status} ${response.statusText}`.trim());
  }
  return (await response.json()) as TicketDocuments;
}
