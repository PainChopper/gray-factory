const TICKET_ID_RE = /(?<![A-Za-z0-9])(T[0-9]{4})(?![0-9A-Za-z])/g;
const REPORT_PATH_RE = /(?:\/|\\)OUT(?:\/|\\)|_report\.md/i;
const SKIP_NODE_TYPES = new Set(['code', 'link', 'linkReference', 'definition', 'html']);

interface MdastNode {
  type: string;
  value?: string;
  url?: string;
  children?: MdastNode[];
}

export interface RemarkTicketLinksOptions {
  currentTicketId?: string;
  knownTicketIds: ReadonlySet<string>;
}

function tokenAt(text: string, start: number, end: number): string {
  let lo = start;
  while (lo > 0 && !/\s/.test(text[lo - 1])) lo--;
  let hi = end;
  while (hi < text.length && !/\s/.test(text[hi])) hi++;
  return text.slice(lo, hi);
}

function splitValueIntoNodes(
  value: string,
  plainType: 'text' | 'inlineCode',
  wholeIsReport: boolean,
  options: RemarkTicketLinksOptions,
): MdastNode[] | null {
  TICKET_ID_RE.lastIndex = 0;
  const out: MdastNode[] = [];
  let lastIndex = 0;
  let changed = false;

  for (let match = TICKET_ID_RE.exec(value); match !== null; match = TICKET_ID_RE.exec(value)) {
    const ticketId = match[1];
    if (ticketId === options.currentTicketId || !options.knownTicketIds.has(ticketId)) {
      continue;
    }
    const start = match.index;
    const end = start + ticketId.length;
    if (start > lastIndex) {
      out.push({ type: plainType, value: value.slice(lastIndex, start) });
    }
    const preferReport = wholeIsReport || REPORT_PATH_RE.test(tokenAt(value, start, end));
    out.push({
      type: 'link',
      url: `ticket://${ticketId}?tab=${preferReport ? 'report' : 'ticket'}`,
      children: [{ type: 'text', value: ticketId }],
    });
    lastIndex = end;
    changed = true;
  }

  if (!changed) return null;
  if (lastIndex < value.length) {
    out.push({ type: plainType, value: value.slice(lastIndex) });
  }
  return out;
}

function transformNode(node: MdastNode, options: RemarkTicketLinksOptions): void {
  if (SKIP_NODE_TYPES.has(node.type) || !Array.isArray(node.children)) {
    return;
  }
  const nextChildren: MdastNode[] = [];
  for (const child of node.children) {
    if (child.type === 'text' && typeof child.value === 'string') {
      const replaced = splitValueIntoNodes(child.value, 'text', false, options);
      if (replaced) nextChildren.push(...replaced);
      else nextChildren.push(child);
    } else if (child.type === 'inlineCode' && typeof child.value === 'string') {
      const replaced = splitValueIntoNodes(child.value, 'inlineCode', REPORT_PATH_RE.test(child.value), options);
      if (replaced) nextChildren.push(...replaced);
      else nextChildren.push(child);
    } else {
      transformNode(child, options);
      nextChildren.push(child);
    }
  }
  node.children = nextChildren;
}

/** Custom remark AST plugin turning valid `Txxxx` references into synthetic `ticket://` links. */
export function remarkTicketLinks(options: RemarkTicketLinksOptions) {
  return (tree: unknown): void => {
    if (options.knownTicketIds.size === 0 || typeof tree !== 'object' || tree === null) return;
    transformNode(tree as MdastNode, options);
  };
}
