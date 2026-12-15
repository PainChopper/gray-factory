import type { BoardSnapshot } from './model';

/** Reads the snapshot of the board; the host answers `GET /api/board` and nothing else. */
export async function fetchBoard(signal?: AbortSignal): Promise<BoardSnapshot> {
  const response = await fetch('/api/board', { signal });
  if (!response.ok) {
    throw new Error(`The host answered ${response.status} ${response.statusText}`.trim());
  }
  return (await response.json()) as BoardSnapshot;
}
