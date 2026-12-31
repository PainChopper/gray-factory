// The words of the graph window and the place of the tooltip.
import type { ItemState, Role } from '../model.ts';
import type { GraphNode } from './forces.ts';
import { clamp } from './numbers.ts';
import { roleShares, type RoleShare } from './roles.ts';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What the tooltip of a circle tells. */
export interface TipInfo {
  number: string;
  /** Only a ticket has a role. */
  role: Role | null;
  state: ItemState;
  title: string;
  /** The lines under the title. */
  lines: string[];
  /** The tickets of a task by role; none for a ticket. */
  shares: RoleShare[];
}

export function tipOf(n: GraphNode): TipInfo {
  if (n.kind === 'ticket') {
    return { number: n.id, role: n.role, state: n.state, title: n.title, lines: [plural(n.degree, 'link'), `#${n.task.id} ${n.task.title}`], shares: [] };
  }
  let kinds = '';
  if (n.degree > 0) {
    if (n.direct === n.degree) kinds = ' · all direct';
    else if (n.direct > 0) kinds = ` · ${n.direct} direct, ${n.degree - n.direct} through tickets`;
    else kinds = ' · all through tickets';
  }
  return { number: `#${n.id}`, role: null, state: n.state, title: n.title, lines: [plural(n.degree, 'link') + kinds, plural(n.tickets.length, 'ticket')], shares: roleShares(n.tickets) };
}

export interface Counts {
  mode: 'tasks' | 'tickets';
  /** All tasks of the board and those that are shown. */
  tasks: number;
  visible: number;
  links: number;
  tickets: number;
}

export function countLine({ mode, tasks, visible, links, tickets }: Counts): string {
  const line = `${visible} of ${plural(tasks, 'task')}, ${plural(links, 'link')}`;
  return mode === 'tickets' ? `${line}, ${plural(tickets, 'ticket')}` : line;
}

interface Size {
  w: number;
  h: number;
}

export interface TipPlace {
  /** The circle in the window of the graph: its centre and its radius. */
  x: number;
  y: number;
  r: number;
  tip: Size;
  stage: Size;
  /** A phone: the tooltip stands above the circle, or below it. */
  narrow: boolean;
  /** Most of the neighbours are on the right: the tooltip goes to the left. */
  aside: boolean;
}

/** The left top corner of the tooltip: beside the circle, inside the window. */
export function tipPlace({ x, y, r, tip, stage, narrow, aside }: TipPlace): { left: number; top: number } {
  const gap = r + 12;
  let left = x + gap, top = y - tip.h / 2;
  if (narrow) {
    left = x - tip.w / 2;
    top = y - gap - tip.h;
    if (top < 0) top = y + gap;
  } else if ((aside && x - gap - tip.w > 8) || left + tip.w > stage.w - 8) left = x - gap - tip.w;
  return { left: Math.round(clamp(left, 8, stage.w - tip.w - 8)), top: Math.round(clamp(top, 8, stage.h - tip.h - 8)) };
}
