/** What a reading of the board has to tell the page. */
interface ReaderEvents<T> {
  onLoading: (loading: boolean) => void;
  onBoard: (board: T) => void;
  onFailure: (message: string) => void;
}

/**
 * Makes the function that reads the board. It starts no request while another is still running, unless `atOnce` is set.
 * Only the answer to the latest request is told: an older one may hold the board as it was before a write.
 */
export function createBoardReader<T>(load: () => Promise<T>, { onLoading, onBoard, onFailure }: ReaderEvents<T>): (atOnce?: boolean) => Promise<void> {
  let requestsInFlight = 0;
  let lastRequest = 0;
  return async (atOnce = false) => {
    if (requestsInFlight > 0 && !atOnce) return;
    const request = ++lastRequest;
    requestsInFlight++;
    onLoading(true);
    try {
      const board = await load();
      if (request === lastRequest) onBoard(board);
    } catch (failure) {
      if (request === lastRequest) onFailure(failure instanceof Error ? failure.message : String(failure));
    } finally {
      requestsInFlight--;
      onLoading(requestsInFlight > 0);
    }
  };
}
