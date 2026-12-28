import type { BoardSnapshot, TicketDocuments } from './model';
import type { ReviewFailure, ReviewRequest } from './review';

/** Reads the snapshot of the board. */
export async function fetchBoard(signal?: AbortSignal): Promise<BoardSnapshot> {
  // `no-store`: otherwise the browser holds a second read of the board back until the first one has ended.
  const response = await fetch('/api/board', { signal, cache: 'no-store' });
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

/** The only write of the board: the owner accepts or returns a task. Null is success. */
export async function postReview(taskId: number, body: ReviewRequest): Promise<ReviewFailure | null> {
  const failure = { decision: body.decision, status: null, error: null };
  let response: Response;
  try {
    response = await fetch(`/api/tasks/${taskId}/review`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return failure;
  }
  if (response.ok) return null;

  // The answers 413 and 415 may come without a JSON body.
  const answer = (await response.json().catch(() => null)) as { error?: unknown } | null;
  return { ...failure, status: response.status, error: typeof answer?.error === 'string' ? answer.error : null };
}
