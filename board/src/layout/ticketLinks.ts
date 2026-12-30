import type { LinkDirection, LinkStrength } from '../model';
import type { LayoutEdgeKind, TicketLayoutResult } from './picture.ts';

export interface LayoutTicketEdgeInput {
  from: string;
  to: string;
  strength: LinkStrength;
  direction: LinkDirection;
  mutual: boolean;
}

/** A link between two tickets of one canvas, sorted out for drawing. */
export interface CanvasLink {
  from: string;
  to: string;
  strength: LinkStrength;
  mutual: boolean;
  kind: LayoutEdgeKind;
}

export function ticketNumber(id: string): number {
  const digits = Number.parseInt(id.slice(1), 10);
  return Number.isNaN(digits) ? 0 : digits;
}

/** The links between the given tickets, each once: `back` ones run from an earlier ticket to a later one, `arcs` are the rest. */
export function splitLinks(ids: ReadonlySet<string>, links: readonly LayoutTicketEdgeInput[]): { back: CanvasLink[]; arcs: CanvasLink[] } {
  const back: CanvasLink[] = [];
  const arcs: CanvasLink[] = [];
  const seenBack = new Set<string>();
  const seenArc = new Set<string>();

  for (const raw of links) {
    if (raw.from === raw.to || !ids.has(raw.from) || !ids.has(raw.to)) {
      continue;
    }
    const isForward = raw.direction === 'forward' || ticketNumber(raw.from) >= ticketNumber(raw.to);
    const [list, seen] = isForward ? [arcs, seenArc] : [back, seenBack];
    const key = `${raw.from}->${raw.to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({
      from: raw.from,
      to: raw.to,
      strength: raw.strength,
      mutual: raw.mutual,
      kind: isForward ? (raw.mutual ? 'cycle' : 'forward') : 'tree',
    });
  }
  return { back, arcs };
}

/** The ways along `back` links: the tickets right after one, and whether one of `starts` is `end` or leads to it. */
function waysAlong(back: readonly CanvasLink[]) {
  const targets = new Map<string, string[]>();
  for (const e of back) {
    const list = targets.get(e.from);
    if (list) list.push(e.to);
    else targets.set(e.from, [e.to]);
  }
  const after = (id: string) => targets.get(id) ?? [];
  const leads = (starts: readonly string[], end: string) => {
    const visited = new Set(starts);
    // A set visits also what is added on the way.
    for (const cur of visited) {
      if (cur === end) return true;
      for (const next of after(cur)) visited.add(next);
    }
    return false;
  };
  return { after, leads };
}

/** Tells whether a `back` link only repeats a path through other tickets: such a link is not drawn. */
export function pathRepeatTest(back: readonly CanvasLink[]): (link: CanvasLink) => boolean {
  const { after, leads } = waysAlong(back);
  return ({ from, to }) => leads(after(from).filter((next) => next !== to), to);
}

/** The links between the cards of the picture that have no arrow there. It is read from the picture, not decided anew. */
export function undrawnLinks({ nodes, edges }: TicketLayoutResult, links: readonly LayoutTicketEdgeInput[]): CanvasLink[] {
  const drawn = new Set(edges.map(({ id }) => id));
  const { back, arcs } = splitLinks(new Set(nodes.map((n) => n.id)), links);
  return [...back, ...arcs].filter(({ from, to, kind }) => !drawn.has(`${from}->${to}:${kind}`));
}

/**
 * The links without an arrow of their own, by the arrows that tell about them: for the id of an arrow `X -> Y` every
 * ticket Z, by number, whose link `Z -> Y` is not drawn while a path from Z comes into Y through X. What is drawn is
 * read from the picture, not decided anew.
 */
export function hiddenLinks(layout: TicketLayoutResult, links: readonly LayoutTicketEdgeInput[]): ReadonlyMap<string, string[]> {
  const { leads } = waysAlong(splitLinks(new Set(layout.nodes.map((n) => n.id)), links).back);
  const arrows = layout.edges.filter((edge) => edge.kind === 'tree');
  const hidden = undrawnLinks(layout, links).sort((a, b) => ticketNumber(a.from) - ticketNumber(b.from));
  const byArrow = new Map<string, string[]>();
  for (const { id, from, to } of arrows) {
    const tickets = hidden.filter((link) => link.to === to && leads([link.from], from)).map((link) => link.from);
    if (tickets.length > 0) byArrow.set(id, tickets);
  }
  return byArrow;
}
