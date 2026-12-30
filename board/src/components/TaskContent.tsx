import { useLayoutEffect, useRef, useState } from 'react';
import { splitDescription, taskText } from '../descriptionLinks';
import type { TaskReturn } from '../model';
import type { TaskLinkGroup } from '../taskLinks';
import { TaskLinkIcon } from './TaskLinkIcon';

interface TaskContentProps {
  returns: TaskReturn[];
  description: string | null;
  groups: TaskLinkGroup[];
  onOpenTask: (taskId: number) => void;
  descriptionOpen: boolean;
  onDescriptionOpenChange: (open: boolean) => void;
}

/** The links, the returns and the description of a task, under its header; a task with none of them draws nothing. */
export function TaskContent({ returns, description, groups, onOpenTask, descriptionOpen, onDescriptionOpenChange }: TaskContentProps) {
  const text = taskText(returns, description);
  if (groups.length === 0 && text === '') return null;

  return (
    <div className="d-task">
      {groups.length > 0 && (
        <div className="tl-box">
          {groups.map((group) => (
            <div key={group.label} className="tl-row">
              <span className="tl-lbl">{group.label}</span>
              <div className="tl-chips">
                {group.chips.map((chip) => (
                  <button
                    key={chip.taskId}
                    type="button"
                    // The number is struck through only when it is the cancelled task itself.
                    className={`tl tl-${chip.tone}${chip.tone === 'cancelled' && group.label === 'waits for' ? ' tl-struck' : ''}`}
                    title={chip.tooltip}
                    onClick={() => onOpenTask(chip.taskId)}
                  >
                    <TaskLinkIcon tone={chip.tone} />
                    <b>#{chip.taskId}</b>
                    <span className="tl-t">{chip.title}</span>
                    <span className="tl-s">{chip.note}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {text !== '' && <Description text={text} open={descriptionOpen} onOpenChange={onDescriptionOpenChange} />}
    </div>
  );
}

/** Plain text folded to three lines; the button is there only when the text does not fit in them. */
function Description({ text, open, onOpenChange }: { text: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Measured while folded, again when the text or the width changes.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || open) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, open]);

  return (
    <div className="desc">
      <div ref={ref} className={open ? 'desc-text open' : 'desc-text'}>
        {splitDescription(text).map((part, index) =>
          part.href === undefined ? (
            part.text
          ) : (
            <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
              {part.text}
            </a>
          ),
        )}
      </div>
      {(overflows || open) && (
        <button type="button" className="desc-more" aria-expanded={open} onClick={() => onOpenChange(!open)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
