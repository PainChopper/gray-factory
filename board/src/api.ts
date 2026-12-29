import { parseDocuments, parseSnapshot } from './answers';
import type { BoardSnapshot, TicketDocuments } from './model';
import type { ReviewFailure, ReviewRequest } from './review';

/** A reading that takes longer is given up: the board is not polled again while one is under way. */
const READ_LIMIT_S = 20;

async function read(address: string, options?: RequestInit): Promise<unknown> {
  const signal = AbortSignal.timeout(READ_LIMIT_S * 1000);
  try {
    const response = await fetch(address, { ...options, signal });
    if (!response.ok) {
      throw new Error(`The host answered ${response.status} ${response.statusText}`.trim());
    }
    return await response.json();
  } catch (failure) {
    // Asked of the signal: a limit that ends the reading of the body is reported with another name than one that ends `fetch`.
    throw signal.aborted ? new Error(`The host has not answered in ${READ_LIMIT_S} s`) : failure;
  }
}

/** Reads the snapshot of the board. */
export async function fetchBoard(): Promise<BoardSnapshot> {
  // `no-store`: otherwise the browser holds a second read of the board back until the first one has ended.
  return parseSnapshot(await read('/api/board', { cache: 'no-store' }));
}

/** Reads the ticket file and the report of a ticket; the host only reads them. */
export async function fetchDocuments(ticketId: string): Promise<TicketDocuments> {
  return parseDocuments(await read(`/api/tickets/${encodeURIComponent(ticketId)}/documents`));
}

/** The only write of the board: the owner accepts or returns a task. Null is success. It has no time limit: given up, it may still be carried out. */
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
