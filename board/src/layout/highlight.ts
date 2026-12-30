import { branchIds } from './cardDrags.ts';
import type { TicketLayoutResult } from './picture.ts';
import { folderIdOf } from './walk.ts';

export interface Branch {
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
}

export interface Highlight extends Branch {
  /** Some cards and lines stand out and the rest are dimmed. */
  active: boolean;
}

const NOTHING: Highlight = { active: false, nodes: new Set<string>(), edges: new Set<string>() };

/** What a branch drag takes: framed on its own, with nothing else dimmed. */
export function branchOf(layout: TicketLayoutResult, focusId: string | null): Branch | null {
  if (!focusId || !layout.nodes.some((node) => node.id === focusId)) return null;
  const nodes = branchIds(layout.nodes, focusId);
  const edges = new Set(layout.edges.filter((e) => nodes.has(e.from) && nodes.has(e.to)).map((e) => e.id));
  return { nodes, edges };
}

/**
 * The ancestors and the descendants of the ticket under the pointer, or else the cycles when the filter asks for them.
 * A framed branch dims nothing.
 */
export function highlightOf(
  layout: TicketLayoutResult,
  {
    branch,
    focusId,
    cyclesOnly,
    tickets,
  }: { branch: Branch | null; focusId: string | null; cyclesOnly: boolean; tickets: ReadonlyMap<string, unknown> },
): Highlight {
  if (branch) return NOTHING;
  // A folder under the pointer dims nothing, and no path goes through it.
  if (focusId && tickets.has(focusId)) {
    const nodes = new Set<string>([focusId]);
    const edges = new Set<string>();
    const parents = new Map<string, Array<{ id: string; edgeId: string }>>();
    const children = new Map<string, Array<{ id: string; edgeId: string }>>();
    for (const e of layout.edges) {
      if (e.kind === 'folder') continue;
      const ps = parents.get(e.to) ?? [];
      ps.push({ id: e.from, edgeId: e.id });
      parents.set(e.to, ps);
      const cs = children.get(e.from) ?? [];
      cs.push({ id: e.to, edgeId: e.id });
      children.set(e.from, cs);
    }
    for (const next of [parents, children]) {
      const queue = [focusId];
      while (queue.length > 0) {
        for (const step of next.get(queue.pop()!) ?? []) {
          edges.add(step.edgeId);
          if (!nodes.has(step.id)) {
            nodes.add(step.id);
            queue.push(step.id);
          }
        }
      }
    }
    return { active: true, nodes, edges };
  }
  if (cyclesOnly) {
    const nodes = new Set<string>(layout.cycleNodeIds);
    const edges = new Set<string>(layout.edges.filter((e) => e.kind === 'cycle' && nodes.has(e.from) && nodes.has(e.to)).map((e) => e.id));
    return { active: nodes.size > 0, nodes, edges };
  }
  return NOTHING;
}

/** A folder is lit with any of its cards. */
export function litFoldersOf(called: readonly { id: string; taskId: number }[], highlight: Highlight): Set<string> {
  return new Set(called.filter((ticket) => highlight.nodes.has(ticket.id)).map((ticket) => folderIdOf(ticket.taskId)));
}
