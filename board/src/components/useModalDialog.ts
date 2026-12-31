import { useLayoutEffect, useRef, type SyntheticEvent } from 'react';
import { partMark } from './pageParts';

/**
 * What makes a `<dialog>` a modal window that is open while it is in the page: spread the result on it. The browser keeps
 * the focus inside, closes it by `Esc` and by "back" on Android, and gives the focus back to what opened it.
 */
export function useModalDialog(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return {
    ref,
    ...partMark('cover'),
    // The browser has closed the window. In the strict mode of React the event of the first, trial run comes when it is open again.
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => {
      if (!event.currentTarget.open) onClose();
    },
  };
}
