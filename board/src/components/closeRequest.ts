/** The part of `CloseWatcher` the board uses; the DOM types of TypeScript do not have it yet. */
interface CloseWatcher {
  onclose: (() => void) | null;
  destroy(): void;
}

export interface CloseTarget extends EventTarget {
  /** Missing in older browsers. */
  CloseWatcher?: new () => CloseWatcher;
}

const isEscape = (event: Event) => 'key' in event && event.key === 'Escape';

/**
 * Calls `close` for every request to close: `Esc`, and where the browser has `CloseWatcher` also a request without a key,
 * such as "back" on Android. Returns the cleanup.
 */
export function onCloseRequest(page: CloseTarget, close: () => void): () => void {
  const onKey = (event: Event) => {
    if (isEscape(event) && !('isComposing' in event && event.isComposing)) close();
  };
  // `Esc` stays with the listeners of the key: the browser would close an open dialog with it, or ask the watcher to close
  // as well. Capture phase: a tooltip stops the key before it gets to the listener above, and would leave it to the browser.
  const claim = (event: Event) => {
    if (isEscape(event)) event.preventDefault();
  };
  page.addEventListener('keydown', onKey);
  page.addEventListener('keydown', claim, { capture: true });
  const watcher = page.CloseWatcher ? new page.CloseWatcher() : null;
  if (watcher) watcher.onclose = close;
  return () => {
    page.removeEventListener('keydown', onKey);
    page.removeEventListener('keydown', claim, { capture: true });
    watcher?.destroy();
  };
}
