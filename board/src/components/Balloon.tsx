import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { BoardTicket, TicketDocuments, TicketLink } from '../model';
import { createDocumentMemory, findMention, reportSection, type DocumentMemory } from '../ticketTexts';
import { placeBalloon, type BalloonMark, type BalloonPlace } from './balloonPlace';
import { Markdown, type DocumentTab } from './Markdown';
import { RolePlate } from './RolePlate';
import { StatePill } from './StatePill';

/** How long the pointer rests on a mark before the balloon comes up. */
const DELAY = 330;
/** The time to get from the mark to the balloon; the next mark may be waited for meanwhile. */
const GRACE = 300;
/** The room kept free around the pointer on a line, in pixels. */
const POINTER_ROOM = 8;

export type BalloonSubject =
  /** The ticket `to` names the ticket `from`. With `about` only that one of the two is described: the other is the card itself. */
  | { kind: 'link'; from: string; to: string; about?: string }
  | { kind: 'section'; ticketId: string; section: 'OUT_OF_SCOPE' | 'BLOCKED' };

type BalloonTarget = Element | { x: number; y: number };

interface BalloonApi {
  /** The pointer is on the mark; `onShown` tells when its balloon comes up and goes. */
  rest: (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void) => void;
  /** The pointer has left the mark. */
  leave: (subject: BalloonSubject) => void;
  /** The handlers of an element that has a balloon; with the keyboard it comes up on focus. */
  mark: (subject: BalloonSubject) => {
    onPointerEnter: (event: ReactPointerEvent) => void;
    onPointerLeave: () => void;
    onFocus: (event: ReactFocusEvent) => void;
    onBlur: () => void;
  };
}

function balloonApi(rest: (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void, focused?: boolean) => void, leave: (subject: BalloonSubject) => void): BalloonApi {
  return {
    rest,
    leave,
    mark: (subject) => ({
      onPointerEnter: (event) => {
        if (event.buttons === 0) rest(subject, event.currentTarget);
      },
      onPointerLeave: () => leave(subject),
      onFocus: (event) => {
        if (event.currentTarget.matches(':focus-visible')) rest(subject, event.currentTarget, undefined, true);
      },
      onBlur: () => leave(subject),
    }),
  };
}

const BalloonContext = createContext<BalloonApi>(balloonApi(() => {}, () => {}));

export function useBalloon(): BalloonApi {
  return useContext(BalloonContext);
}

const keyOf = (subject: BalloonSubject) =>
  subject.kind === 'link' ? `${subject.from}>${subject.to} ${subject.about ?? ''}` : `${subject.ticketId} ${subject.section}`;

function markOf(target: BalloonTarget): BalloonMark {
  if (target instanceof Element) return target.getBoundingClientRect();
  return { left: target.x, right: target.x, top: target.y - POINTER_ROOM, bottom: target.y + POINTER_ROOM };
}

interface BalloonProviderProps {
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  links: readonly TicketLink[];
  loadDocuments: (ticketId: string) => Promise<TicketDocuments>;
  onNavigateTicket?: (ticketId: string, tab: DocumentTab) => void;
  children: ReactNode;
}

interface Asked {
  subject: BalloonSubject;
  key: string;
  target: BalloonTarget;
  onShown?: (shown: boolean) => void;
  /** Asked for by the keyboard. */
  focused: boolean;
}

/** The only balloon of the page: it tells about the line, the chip or the mark the pointer rests on. */
export function BalloonProvider({ ticketsByNumber, links, loadDocuments, onNavigateTicket, children }: BalloonProviderProps) {
  const [open, setOpen] = useState<{ subject: BalloonSubject; key: string; place: BalloonPlace } | null>(null);
  const balloonRef = useRef<HTMLDivElement | null>(null);
  const [memory] = useState<DocumentMemory<TicketDocuments>>(() => createDocumentMemory((ticketId) => loadDocuments(ticketId)));

  // The timers live outside the state: a move of the pointer draws nothing.
  const [control] = useState(() => {
    let waiting: (Asked & { timer: number }) | null = null;
    let shown: Asked | null = null;
    let closing: number | undefined;
    let over = false;

    const forget = () => {
      window.clearTimeout(waiting?.timer);
      waiting = null;
    };
    const stay = () => {
      window.clearTimeout(closing);
      closing = undefined;
    };
    const close = () => {
      stay();
      over = false;
      if (!shown) return;
      shown.onShown?.(false);
      shown = null;
      setOpen(null);
    };
    const hide = () => {
      forget();
      close();
    };
    const closeSoon = () => {
      if (shown && !over) closing ??= window.setTimeout(close, GRACE);
    };
    const show = () => {
      const asked = waiting!;
      hide();
      if (asked.target instanceof Element && !asked.target.isConnected) return;
      shown = asked;
      asked.onShown?.(true);
      setOpen({ subject: asked.subject, key: asked.key, place: placeBalloon(markOf(asked.target), { width: window.innerWidth, height: window.innerHeight }) });
    };
    const rest = (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void, focused = false) => {
      const key = keyOf(subject);
      if (shown?.key === key) {
        forget();
        stay();
        return;
      }
      if (waiting?.key === key) {
        waiting.target = target;
        return;
      }
      forget();
      closeSoon();
      waiting = { subject, key, target, onShown, focused, timer: window.setTimeout(show, DELAY) };
    };
    const leave = (subject: BalloonSubject) => {
      const key = keyOf(subject);
      if (waiting?.key === key) forget();
      if (shown?.key === key) closeSoon();
    };
    return {
      api: balloonApi(rest, leave),
      hide,
      enter: () => {
        over = true;
        forget();
        stay();
      },
      exit: () => {
        over = false;
        closeSoon();
      },
      isShown: () => shown !== null,
      /** Bringing a focused mark into view scrolls the page: its balloon only waits for the end of that. */
      scrolled: () => {
        if (!waiting?.focused) hide();
        else {
          window.clearTimeout(waiting.timer);
          waiting.timer = window.setTimeout(show, DELAY);
        }
      },
      /** The marked element may have left the page without a word. */
      check: () => {
        if (shown?.target instanceof Element && !shown.target.isConnected) hide();
      },
    };
  });

  useEffect(() => {
    const inside = (event: Event) => balloonRef.current !== null && event.target instanceof Node && balloonRef.current.contains(event.target);
    const outside = (event: Event) => {
      if (!inside(event)) control.hide();
    };
    const scroll = (event: Event) => {
      if (!inside(event)) control.scrolled();
    };
    // The text of the balloon may be selected with the pointer led out of it.
    const up = (event: PointerEvent) => {
      if (control.isShown() && !inside(event)) control.exit();
    };
    // The first `Esc` closes only the balloon, before the full screen or a form sees it.
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (control.isShown()) event.stopPropagation();
        control.hide();
      } else if ((event.key === 'Enter' || event.key === ' ') && !inside(event)) {
        control.hide();
      }
    };
    const options = { capture: true, passive: true };
    window.addEventListener('pointerdown', outside, options);
    window.addEventListener('wheel', outside, options);
    window.addEventListener('scroll', scroll, options);
    window.addEventListener('pointerup', up, options);
    window.addEventListener('pointermove', control.check, options);
    window.addEventListener('keydown', key, true);
    window.addEventListener('blur', control.hide);
    window.addEventListener('resize', control.hide);
    return () => {
      control.hide();
      window.removeEventListener('pointerdown', outside, options);
      window.removeEventListener('wheel', outside, options);
      window.removeEventListener('scroll', scroll, options);
      window.removeEventListener('pointerup', up, options);
      window.removeEventListener('pointermove', control.check, options);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('blur', control.hide);
      window.removeEventListener('resize', control.hide);
    };
  }, [control]);

  const navigate = useCallback(
    (ticketId: string, tab: DocumentTab) => {
      control.hide();
      onNavigateTicket?.(ticketId, tab);
    },
    [control, onNavigateTicket],
  );

  const sources: Sources = { ticketsByNumber, links, memory };
  return (
    <BalloonContext.Provider value={control.api}>
      {children}
      {open &&
        createPortal(
          <div
            key={open.key}
            ref={balloonRef}
            className="balloon"
            role="tooltip"
            style={open.place}
            onPointerEnter={control.enter}
            onPointerLeave={(event) => {
              if (event.buttons === 0) control.exit();
            }}
          >
            {open.subject.kind === 'link' ? (
              <LinkBalloon {...open.subject} {...sources} />
            ) : (
              <SectionBalloon {...open.subject} {...sources} onNavigate={onNavigateTicket && navigate} />
            )}
          </div>,
          document.body,
        )}
    </BalloonContext.Provider>
  );
}

interface Sources {
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  links: readonly TicketLink[];
  memory: DocumentMemory<TicketDocuments>;
}

/** The texts of a ticket: read when they are first asked for, and again after the board shows a change of the ticket. */
function useTexts(ticketId: string, { ticketsByNumber, links, memory }: Sources): { documents?: TicketDocuments; error?: string } {
  const ticket = ticketsByNumber.get(ticketId);
  const version = useMemo(
    () =>
      JSON.stringify([
        ticket?.updatedAt,
        ticket?.ticketPath,
        ticket?.hasBlocked,
        ticket?.hasOutOfScope,
        links.filter((link) => link.to === ticketId).map((link) => [link.from, link.sections]),
      ]),
    [ticketId, ticket, links],
  );
  const [state, setState] = useState<{ documents?: TicketDocuments; error?: string }>(() => ({ documents: memory.known(ticketId, version) }));
  useEffect(() => {
    let current = true;
    memory.read(ticketId, version).then(
      (documents) => current && setState({ documents }),
      (failure: unknown) => current && setState({ error: failure instanceof Error ? failure.message : String(failure) }),
    );
    return () => {
      current = false;
    };
  }, [memory, ticketId, version]);
  return state;
}

function TicketLines({ ticketId, ticketsByNumber }: { ticketId: string } & Pick<Sources, 'ticketsByNumber'>) {
  const ticket = ticketsByNumber.get(ticketId);
  return (
    <div className="bl-ticket">
      <div className="bl-top">
        <span className="n-id">{ticketId}</span>
        {ticket && (
          <>
            <StatePill state={ticket.state} />
            <span className="card-role">
              <RolePlate role={ticket.role} />
            </span>
          </>
        )}
      </div>
      {ticket && <div className="bl-name">{ticket.name}</div>}
      {ticket?.outcome && <div className="bl-out">{ticket.outcome}</div>}
    </div>
  );
}

function LinkBalloon({ from, to, about, ...sources }: { from: string; to: string; about?: string } & Sources) {
  const isMutual = sources.links.some((link) => link.mutual && ((link.from === from && link.to === to) || (link.from === to && link.to === from)));
  return (
    <>
      {about ? (
        <TicketLines ticketId={about} ticketsByNumber={sources.ticketsByNumber} />
      ) : (
        <>
          <TicketLines ticketId={from} ticketsByNumber={sources.ticketsByNumber} />
          <div className="bl-arrow">{isMutual ? '\u2195 name each other' : '\u2193 is named by'}</div>
          <TicketLines ticketId={to} ticketsByNumber={sources.ticketsByNumber} />
        </>
      )}
      <Mention ticketId={from} by={to} {...sources} />
      {isMutual && <Mention ticketId={to} by={from} {...sources} />}
    </>
  );
}

const sectionName = (section: string | null) => section ?? 'heading';

/** The words of the ticket `by` about the ticket `ticketId`. */
function Mention({ ticketId, by, ...sources }: { ticketId: string; by: string } & Sources) {
  const { documents, error } = useTexts(by, sources);
  const text = documents?.ticketText;
  const mention = useMemo(() => (text ? findMention(text, ticketId) : null), [text, ticketId]);
  let source = by;
  let content: ReactNode;
  if (error !== undefined) content = <span className="bl-note">Cannot read the text: {error}</span>;
  else if (!documents) content = <span className="bl-note">Reading the text&hellip;</span>;
  else if (!mention) content = <span className="bl-note">The ticket file was not found.</span>;
  else if (mention.kind === 'quote') {
    source = `${by} \u00b7 ${sectionName(mention.section)}`;
    content = mention.text.split(ticketId).flatMap((part, i) => (i === 0 ? [part] : [<mark key={i}>{ticketId}</mark>, part]));
  } else {
    content = (
      <span className="bl-note">
        {mention.kind === 'bare' ? `Only names ${ticketId} in a list, without an explanation: ${mention.sections.map(sectionName).join(', ')}.` : `The text does not name ${ticketId} any more.`}
      </span>
    );
  }
  return (
    <div className="bl-quote">
      <div className="bl-src">{source}</div>
      <div className="bl-text">{content}</div>
    </div>
  );
}

function SectionBalloon({
  ticketId,
  section,
  onNavigate,
  ...sources
}: { ticketId: string; section: string; onNavigate?: (ticketId: string, tab: DocumentTab) => void } & Sources) {
  const { documents, error } = useTexts(ticketId, sources);
  const text = documents?.reportText ? reportSection(documents.reportText, section) : null;
  return (
    <>
      <div className="bl-sticky">
        <span className="n-id">{ticketId}</span>
        <span className="bl-src">{section}</span>
      </div>
      {text !== null ? (
        <Markdown text={text} documentPath={documents?.reportPath} currentTicketId={ticketId} ticketsByNumber={sources.ticketsByNumber} onOpenTicket={onNavigate} />
      ) : (
        <span className="bl-note">
          {error !== undefined ? `Cannot read the report: ${error}` : documents ? 'The report has no such section any more.' : 'Reading the report\u2026'}
        </span>
      )}
    </>
  );
}
