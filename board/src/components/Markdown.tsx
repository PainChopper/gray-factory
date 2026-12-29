import { createContext, memo, useContext, useMemo, type ComponentPropsWithoutRef } from 'react';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import type { Element } from 'hast';
import remarkGfm from 'remark-gfm';
import { ticketAddress } from '../boardAddress';
import { classifyLink, DRIVE_PATH_RE } from '../markdown/linkTarget';
import type { BoardTicket } from '../model';
import { remarkTicketLinks } from '../markdown/remarkTicketLinks';
import { resolveRuntimeImageSrc } from '../markdown/runtimeImageSrc';
import { StateIcon } from './StateIcon';

export { resolveRuntimeImageSrc } from '../markdown/runtimeImageSrc';

export type DocumentTab = 'ticket' | 'report';

const TICKET_LINK_URL_RE = /^ticket:\/\/(T[0-9]{4})\?tab=(ticket|report)$/;
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml)(?:;[^,]*)?,/i;

interface MarkdownRenderContextValue {
  documentPath?: string | null;
  ticketsByNumber?: ReadonlyMap<string, BoardTicket>;
  onOpenTicket?: (ticketId: string, tab: DocumentTab) => void;
}

const MarkdownRenderContext = createContext<MarkdownRenderContextValue>({});
const InsideLinkContext = createContext(false);

function transformTicketAwareUrl(url: string, key: string, node: Readonly<Element>): string {
  if (TICKET_LINK_URL_RE.test(url)) return url;
  if (key === 'src' && node.tagName === 'img' && SAFE_IMAGE_DATA_URL_RE.test(url)) return url;
  // Kept so that the path can be shown; `MarkdownAnchor` never makes it a link.
  if (key === 'href' && DRIVE_PATH_RE.test(url)) return url;
  return defaultUrlTransform(url);
}

function MarkdownAnchor({ href, children }: ComponentPropsWithoutRef<'a'>) {
  const { documentPath, ticketsByNumber, onOpenTicket } = useContext(MarkdownRenderContext);
  const match = href ? TICKET_LINK_URL_RE.exec(href) : null;
  if (match && onOpenTicket) {
    const ticketId = match[1];
    const tab = match[2] as DocumentTab;
    const target = ticketsByNumber?.get(ticketId);
    const tipParts = [ticketId];
    if (target) {
      tipParts.push(target.role, target.name, target.state);
    }
    if (tab === 'report') {
      tipParts.push('(opens Report)');
    }
    return (
      <a
        href={ticketAddress(ticketId, tab)}
        className="tlink"
        data-st={target?.state}
        title={tipParts.join(' \u00b7 ')}
        onClick={(event) => {
          event.preventDefault();
          onOpenTicket(ticketId, tab);
        }}
      >
        {target && <StateIcon state={target.state} size={13} />}
        <span>{children}</span>
      </a>
    );
  }
  // The host serves only images, so a link to any other file would replace the board with "not found".
  const target = classifyLink(href, documentPath);
  if (target.kind === 'file') {
    return <span title={target.path}>{children}</span>;
  }
  const url = target.kind === 'image' ? target.url : href;
  const newTab = target.kind === 'image' || Boolean(href && /^https?:\/\//i.test(href));
  return (
    <InsideLinkContext.Provider value={true}>
      <a href={url} target={newTab ? '_blank' : undefined} rel={newTab ? 'noreferrer' : undefined}>
        {children}
      </a>
    </InsideLinkContext.Provider>
  );
}

function MarkdownImage({ src, alt, title }: ComponentPropsWithoutRef<'img'>) {
  const { documentPath } = useContext(MarkdownRenderContext);
  const insideLink = useContext(InsideLinkContext);
  const resolvedSrc = resolveRuntimeImageSrc(typeof src === 'string' ? src : undefined, documentPath);
  if (!resolvedSrc) return null;

  const img = <img src={resolvedSrc} alt={alt ?? ''} title={title} loading="lazy" />;
  if (insideLink || /^data:/i.test(resolvedSrc)) {
    return img;
  }

  return (
    <a
      className="md-img-link"
      href={resolvedSrc}
      target="_blank"
      rel="noreferrer"
      title={title || (alt ? `${alt} (open full size)` : 'Open full size in new tab')}
    >
      {img}
    </a>
  );
}

const MARKDOWN_COMPONENTS: Components = {
  a: MarkdownAnchor,
  img: MarkdownImage,
};

interface MarkdownProps {
  text: string;
  documentPath?: string | null;
  currentTicketId?: string;
  ticketsByNumber?: ReadonlyMap<string, BoardTicket>;
  onOpenTicket?: (ticketId: string, tab: DocumentTab) => void;
}

/**
 * Markdown as GitHub shows it: tables, lists, code, local runtime images, and clickable `Txxxx` ticket links. Raw HTML is left out.
 * Under `memo`: `ReactMarkdown` parses the whole text at every render.
 */
export const Markdown = memo(function Markdown({ text, documentPath, currentTicketId, ticketsByNumber, onOpenTicket }: MarkdownProps) {
  const knownTicketIds = useMemo<ReadonlySet<string>>(
    () => (ticketsByNumber ? new Set(ticketsByNumber.keys()) : new Set<string>()),
    [ticketsByNumber],
  );

  const plugins = useMemo(
    () =>
      knownTicketIds.size > 0 && onOpenTicket
        ? [remarkGfm, () => remarkTicketLinks({ currentTicketId, knownTicketIds })]
        : [remarkGfm],
    [currentTicketId, knownTicketIds, onOpenTicket],
  );

  const renderContextValue = useMemo<MarkdownRenderContextValue>(
    () => ({ documentPath, ticketsByNumber, onOpenTicket }),
    [documentPath, ticketsByNumber, onOpenTicket],
  );

  return (
    <div className="md">
      <MarkdownRenderContext.Provider value={renderContextValue}>
        <ReactMarkdown remarkPlugins={plugins} urlTransform={transformTicketAwareUrl} components={MARKDOWN_COMPONENTS}>
          {text}
        </ReactMarkdown>
      </MarkdownRenderContext.Provider>
    </div>
  );
});
