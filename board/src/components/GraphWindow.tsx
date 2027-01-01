import { useEffect, useId, useState } from 'react';
import type { BoardAddress } from '../boardAddress';
import type { BoardSnapshot } from '../model';
import type { GraphDress } from '../new-year/choice';
import type { GraphMemory } from '../task-graph/memory';
import type { GraphLook } from '../task-graph/figure';
import type { PanelMemory } from '../task-graph/panels';
import { ErrorBoundary } from './ErrorBoundary';
import { useModalDialog } from './useModalDialog';

// The code of the graph comes with the first opening. A function of its own, so that the next opening can ask again:
// `React.lazy` would keep the first failure. Chromium remembers a failed `import()` itself and asks only after a reload.
const loadGraph = () => import('../task-graph/TaskGraph');

/** The task graph in a window over the whole page. */
export function GraphWindow({ board, memory, panels, look, dress, onOpen, onClose }: { board: BoardSnapshot; memory: GraphMemory; panels: PanelMemory; look: GraphLook; dress: GraphDress | null; onOpen: (address: BoardAddress) => void; onClose: () => void }) {
  const dialog = useModalDialog(onClose);
  const title = useId();
  const [code, setCode] = useState<Awaited<ReturnType<typeof loadGraph>> | 'loading' | 'failed'>('loading');

  useEffect(() => {
    let current = true;
    loadGraph().then(
      (loaded) => {
        if (current) setCode(loaded);
      },
      () => {
        if (current) setCode('failed');
      },
    );
    return () => {
      current = false;
    };
  }, []);

  let content;
  if (code === 'loading') content = <div className="empty">Loading&hellip;</div>;
  else if (code === 'failed') {
    content = (
      <div className="error" role="alert">
        <p>The code of the graph has not come: the board may have been updated. Reload the page; a note not sent yet will be lost.</p>
        <button type="button" className="btn ghost" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    );
  } else {
    content = (
      <ErrorBoundary part="the graph" resetKeys={[board.tasks, board.tickets, board.links, board.taskLinks]}>
        <code.TaskGraph board={board} memory={memory} panels={panels} look={look} dress={dress} onOpen={onOpen} />
      </ErrorBoundary>
    );
  }

  return (
    <dialog {...dialog} className="graph-window" aria-labelledby={title}>
      <header className="graph-head">
        <button type="button" className="btn ghost" title="Back to the board (Esc)" onClick={onClose}>
          &larr; Board
        </button>
        <h2 id={title}>Task graph</h2>
      </header>
      {content}
    </dialog>
  );
}
