import { useEffect, useState } from 'react';
import { readCookie, writeCookie } from '../cookies.ts';

const DAYS = 400;

interface Switch {
  cookie: string;
  /** What a reader who has not touched the check box gets. */
  byDefault: boolean;
}

export const TASK_GRAPH: Switch = { cookie: 'gf-task-graph', byDefault: true };

/** `null`: the text holds no choice. */
export function parseSwitch(kept: string | null): boolean | null {
  if (kept === 'on') return true;
  return kept === 'off' ? false : null;
}

/** An experimental unit of the page, on or off. Only what the reader switches is written: the rest follows the default. */
export function useSwitch({ cookie, byDefault }: Switch): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => parseSwitch(readCookie(cookie)) ?? byDefault);

  // Another tab may have changed the choice. Where nothing is kept, with cookies forbidden, the choice of this tab stays.
  useEffect(() => {
    const reread = () => {
      if (!document.hidden) setOn((current) => parseSwitch(readCookie(cookie)) ?? current);
    };
    document.addEventListener('visibilitychange', reread);
    return () => document.removeEventListener('visibilitychange', reread);
  }, [cookie]);

  const change = (next: boolean) => {
    writeCookie(cookie, next ? 'on' : 'off', DAYS);
    setOn(next);
  };

  return [on, change];
}
