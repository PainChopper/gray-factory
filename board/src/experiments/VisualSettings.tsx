import { useId } from 'react';
import { useModalDialog } from '../components/useModalDialog';
import type { NewYearSetting } from '../new-year/useNewYear';
import { NewYearUnits } from './NewYearUnits';

interface VisualSettingsProps {
  taskGraph: boolean;
  onTaskGraph: (on: boolean) => void;
  /** `null` outside the season: there is nothing to switch then. */
  newYear: NewYearSetting | null;
  onClose: () => void;
}

/** The window with the experimental units of the page: a check box and a small example for each. */
export function VisualSettings({ taskGraph, onTaskGraph, newYear, onClose }: VisualSettingsProps) {
  const dialog = useModalDialog(onClose);
  const title = useId();

  return (
    <dialog
      {...dialog}
      className="backdrop"
      aria-labelledby={title}
      // A press beside the window closes it. Not the second press of a double click on the gear, which has opened it.
      onMouseDown={(event) => event.detail === 1 && event.target === event.currentTarget && onClose()}
    >
      <div className="settings">
        <header className="settings-head">
          <h2 id={title}>Visual settings</h2>
          <button type="button" className="btn ghost dlg-btn" aria-label="Close" title="Close (Esc)" onClick={onClose}>
            &times;
          </button>
        </header>
        <p className="muted">Switch off what you do not need. The choice is kept in this browser and holds on every board of this computer.</p>
        <h3 className="h">Experimental units</h3>
        <label className="unit">
          <input type="checkbox" checked={taskGraph} onChange={(event) => onTaskGraph(event.target.checked)} />
          <span>
            <b>Task graph</b>
            <span className="muted">Tasks as circles joined by their links, in a window of its own.</span>
          </span>
          <svg className="unit-example" viewBox="0 0 72 48" aria-hidden="true">
            <path d="M14 34L32 12L52 26L62 10M14 34L40 40L52 26" fill="none" stroke="var(--edge-tree)" strokeWidth="2" />
            <circle cx="14" cy="34" r="6" fill="var(--s-done)" />
            <circle cx="32" cy="12" r="7" fill="var(--s-prog)" />
            <circle cx="52" cy="26" r="8" fill="var(--s-rev)" />
            <circle cx="62" cy="10" r="4" fill="var(--s-new)" />
            <circle cx="40" cy="40" r="5" fill="var(--s-blk)" />
          </svg>
        </label>
        {newYear && <NewYearUnits {...newYear} taskGraph={taskGraph} />}
      </div>
    </dialog>
  );
}
