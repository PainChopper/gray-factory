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
  onClose: () => void;
}

/** The height of the tab and the radii of the corners, the same folder as the task card of the lanes. */
const TAB = 12;
const TAB_R = 8;
const R = 12;

/** The inside of the folder of another task in the tree: its shape, what is written on it and the button that closes the task. */
export function TaskFolder({ taskId, title, state, width, height, mini, onClose }: TaskFolderProps) {
  const tab = Math.round(width * 0.42);
  const outline = [
    `M 0 ${TAB_R} Q 0 0 ${TAB_R} 0`,
    `H ${tab - TAB_R} Q ${tab} 0 ${tab} ${TAB_R} V ${TAB}`,
    `H ${width - R} Q ${width} ${TAB} ${width} ${TAB + R}`,
    `V ${height - R} Q ${width} ${height} ${width - R} ${height}`,
    `H ${R} Q 0 ${height} 0 ${height - R} Z`,
  ].join(' ');
  return (
    <>
      <svg className="folder-shape" width={width} height={height} aria-hidden="true">
        <path d={outline} />
      </svg>
      <div className="folder-body">
        {mini ? (
          <span>#{taskId}</span>
        ) : (
          <>
            <div className="folder-top">
              <StateIcon state={state} size={15} title={state} />
              <span>#{taskId}</span>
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
