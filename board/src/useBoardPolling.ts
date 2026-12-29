import { useEffect, useState } from 'react';
import { keepUnchanged } from './answers';
import { fetchBoard } from './api';
import { createBoardReader } from './boardReader';
import type { BoardSnapshot } from './model';

const POLL_MS = 5000;

/**
 * Reads the board every 5 s while the tab is visible, and at once when the tab becomes visible again.
 * `snapshot` is `null` until the first answer; `error` is why the last reading has failed. `refresh(true)` reads the
 * board even while a reading is under way.
 */
export function useBoardPolling() {
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refresh] = useState(() =>
    createBoardReader(fetchBoard, {
      onLoading: setLoading,
      onBoard: (board) => {
        setSnapshot((before) => keepUnchanged(before, board));
        setError(null);
      },
      onFailure: setError,
    }),
  );

  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    poll();
    const timer = window.setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [refresh]);

  return { snapshot, error, loading, refresh };
}
