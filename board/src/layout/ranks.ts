import { ticketNumber, type CanvasLink } from './ticketLinks.ts';

/** The tree the drawn links make of the tickets: which row each one stands in, counted from the top, and what it is tied to. */
export interface RankedTree {
  rankOf: ReadonlyMap<string, number>;
  maxRank: number;
  /** The tickets right after a ticket. */
  childrenOf: ReadonlyMap<string, readonly string[]>;
  /** The drawn links that lead into a ticket. */
  linksInto: ReadonlyMap<string, readonly CanvasLink[]>;
}

/** Every ticket stands under all those it relies on, by the longest path to it, and as near to its children as it can. */
export function rankTickets(ids: readonly string[], links: readonly CanvasLink[]): RankedTree {
  const rank = new Map<string, number>();
  const inDeg = new Map<string, number>();
  const outAdj = new Map<string, string[]>();
  const inEdges = new Map<string, CanvasLink[]>();
  for (const id of ids) {
    rank.set(id, 0);
    inDeg.set(id, 0);
    outAdj.set(id, []);
    inEdges.set(id, []);
  }
  for (const e of links) {
    outAdj.get(e.from)!.push(e.to);
    inEdges.get(e.to)!.push(e);
    inDeg.set(e.to, inDeg.get(e.to)! + 1);
  }

  const queue = ids.filter((id) => inDeg.get(id) === 0).sort((a, b) => ticketNumber(a) - ticketNumber(b));
  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    topoOrder.push(u);
    const uRank = rank.get(u)!;
    for (const v of outAdj.get(u)!) {
      if (rank.get(v)! < uRank + 1) rank.set(v, uRank + 1);
      const nextDeg = inDeg.get(v)! - 1;
      inDeg.set(v, nextDeg);
      if (nextDeg === 0) queue.push(v);
    }
  }
  for (let i = topoOrder.length - 1; i >= 0; i--) {
    const u = topoOrder[i];
    const children = outAdj.get(u)!;
    if (children.length > 0 && inEdges.get(u)!.length > 0) {
      const minChildRank = Math.min(...children.map((v) => rank.get(v)!));
      if (rank.get(u)! < minChildRank - 1) rank.set(u, minChildRank - 1);
    }
  }
  const minRank = Math.min(...ids.map((id) => rank.get(id)!));
  let maxRank = 0;
  for (const id of ids) {
    const normalized = rank.get(id)! - minRank;
    rank.set(id, normalized);
    if (normalized > maxRank) maxRank = normalized;
  }
  return { rankOf: rank, maxRank, childrenOf: outAdj, linksInto: inEdges };
}

/** The ticket whose branch a ticket belongs to: the other end of its strong link before a weak one, then the nearest row, then the latest number. */
export function primaryParent({ rankOf, linksInto }: RankedTree, id: string): string | null {
  const [first] = [...linksInto.get(id)!].sort((a, b) => {
    const sa = a.strength === 'strong' ? 1 : 0;
    const sb = b.strength === 'strong' ? 1 : 0;
    if (sa !== sb) return sb - sa;
    return rankOf.get(b.from)! - rankOf.get(a.from)! || ticketNumber(b.from) - ticketNumber(a.from);
  });
  return first?.from ?? null;
}
