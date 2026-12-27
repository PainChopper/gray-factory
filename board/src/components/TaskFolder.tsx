import type { MouseEvent } from 'react';
import type { TaskState } from '../model';
import { StateIcon } from './StateIcon';

interface TaskFolderProps {
  taskId: number;
  title: string;
  state: TaskState;
  width: number;
  height: number;
  /** A small zoom: only the number, large. */
  mini: boolean;
  /** How many tickets the task has. */
  ticketCount: number;
  /** All tickets of the task are shown as its tree. */
  unfolded: boolean;
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  onClose: () => void;
}

/** The height of the tab and the radii of the corners, the same folder as the task card of the lanes. */
const TAB = 12;
const TAB_R = 8;
const R = 12;

/** The inside of the folder of another task in the tree: its shape, what is written on it, the button that shows all its tickets and the one that closes the task. */
export function TaskFolder({ taskId, title, state, width, height, mini, ticketCount, unfolded, onToggle, onClose }: TaskFolderProps) {
  const tab = Math.round(width * 0.42);
  const outline = [
    `M 0 ${TAB_R} Q 0 0 ${TAB_R} 0`,
    `H ${tab - TAB_R} Q ${tab} 0 ${tab} ${TAB_R} V ${TAB}`,
    `H ${width - R} Q ${width} ${TAB} ${width} ${TAB + R}`,
    `V ${height - R} Q ${width} ${height} ${width - R} ${height}`,
    `H ${R} Q 0 ${height} 0 ${height - R} Z`,
  ].join(' ');
  const toggleLabel = unfolded ? `Show only the called tickets of task #${taskId}` : `Show all tickets of task #${taskId} (${ticketCount})`;
  const toggle = (
    <button type="button" className="chip more" aria-expanded={unfolded} aria-label={toggleLabel} title={toggleLabel} onClick={onToggle}>
      <span>{unfolded ? '\u2212' : '+'}</span>
    </button>
  );
  return (
    <>
      <svg className="folder-shape" width={width} height={height} aria-hidden="true">
        <path d={outline} />
      </svg>
      <div className="folder-body">
        {mini ? (
          <>
            {toggle}
            <span className="folder-num">#{taskId}</span>
          </>
        ) : (
          <>
            <div className="folder-top">
              <StateIcon state={state} size={15} title={state} />
              <span>#{taskId}</span>
              {toggle}
              <span className="folder-count">{ticketCount}</span>
            </div>
            <div className="folder-title">{title}</div>
          </>
        )}
      </div>
      <button type="button" className="folder-close" aria-label={`Close task #${taskId}`} title={`Close task #${taskId}`} onClick={onClose}>
        {'\u00d7'}
      </button>
    </>
  );
}
