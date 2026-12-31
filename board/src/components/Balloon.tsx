import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { BoardTicket, TicketDocuments, TicketLink } from '../model';
import { findMentions, reportSection, type DocumentMemory } from '../ticketTexts';
import { useTicketTexts } from '../useTicketTexts';
import { fingerMark, placeBalloon, type BalloonMark, type BalloonPlace } from './balloonPlace';
import { onCloseRequest } from './closeRequest';
import { ErrorBoundary } from './ErrorBoundary';
import { Markdown, type DocumentTab } from './Markdown';
import { RolePlate } from './RolePlate';
import { StatePill } from './StatePill';

/** How long the pointer rests on a mark before the balloon comes up. */
const DELAY = 330;
/** How long the balloon of a line waits for its text out of sight, to be placed by the size it takes with it. */
const READ_WAIT = 700;
/** The time to get from the mark to the balloon; the next mark may be waited for meanwhile. */
const GRACE = 300;
/** The room kept free around the pointer on a line, in pixels. */
const POINTER_ROOM = 8;

export type BalloonSubject =
  /**
   * The ticket `to` names the ticket `from`. With `about` only that one of the two is described: the other is the card
   * itself. `hidden` are the tickets that `to` names too, with no arrow of their own.
   */
  | { kind: 'link'; from: string; to: string; about?: string; hidden?: readonly string[] }
  | { kind: 'section'; ticketId: string; section: 'OUT_OF_SCOPE' | 'BLOCKED' };

/** An element, or a place of the pointer on a line with the points of that line in sight. */
type BalloonTarget = Element | { x: number; y: number; line?: () => readonly number[]; byFinger?: boolean };

interface BalloonApi {
  /** The pointer is on the mark; `onShown` tells when its balloon comes up and goes. */
  rest: (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void) => void;
  /** The pointer has left the mark. */
  leave: (subject: BalloonSubject) => void;
  /**
   * Opens the balloon at once, to stay. A finger has no place where it rests after that: the balloon goes only with what
   * closes any balloon, or by a request to close.
   */
  tell: (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void) => void;
  hide: () => void;
  /** The handlers of an element that has a balloon; with the keyboard it comes up on focus. */
  mark: (subject: BalloonSubject) => {
    onPointerEnter: (event: ReactPointerEvent) => void;
    onPointerLeave: () => void;
    onFocus: (event: ReactFocusEvent) => void;
    onBlur: () => void;
  };
}

type BalloonActions = Omit<BalloonApi, 'mark' | 'rest'> & {
  rest: (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void, focused?: boolean) => void;
};

function balloonApi({ rest, leave, tell, hide }: BalloonActions): BalloonApi {
  return {
    rest,
    leave,
    tell,
    hide,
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

const BalloonContext = createContext<BalloonApi>(balloonApi({ rest: () => {}, leave: () => {}, tell: () => {}, hide: () => {} }));

export function useBalloon(): BalloonApi {
  return useContext(BalloonContext);
}

const keyOf = (subject: BalloonSubject) =>
  subject.kind === 'link' ? `${subject.from}>${subject.to} ${subject.about ?? ''} ${subject.hidden?.join() ?? ''}` : `${subject.ticketId} ${subject.section}`;

function markOf(target: BalloonTarget): BalloonMark {
  if (target instanceof Element) return target.getBoundingClientRect();
  if (target.byFinger) return fingerMark(target);
  return { left: target.x, right: target.x, top: target.y - POINTER_ROOM, bottom: target.y + POINTER_ROOM };
}

/** Out of sight, as wide as its text asks for within the usual limits. */
const UNPLACED = { left: 8, top: 8, width: 'max-content', maxWidth: 'min(440px, calc(100vw - 16px))', maxHeight: 380, visibility: 'hidden' } as const;

/** From the pointer to the nearest point the balloon surely has, the near edge of it; in pixels. */
function distanceTo({ left, width, top, bottom }: BalloonPlace, { x, y }: { x: number; y: number }, pageHeight: number): number {
  return Math.hypot(Math.max(left - x, 0, x - left - width), y - (top ?? pageHeight - bottom!));
}

interface BalloonProviderProps {
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  links: readonly TicketLink[];
  texts: DocumentMemory<TicketDocuments>;
  onNavigateTicket: (ticketId: string, tab: DocumentTab) => void;
  /** The open ticket window: the balloon lies inside it, or else the window would cover it. */
  ticketWindow: Element | null;
  children: ReactNode;
}

interface Asked {
  subject: BalloonSubject;
  key: string;
  target: BalloonTarget;
  onShown?: (shown: boolean) => void;
  /** Asked for by the keyboard. */
  focused: boolean;
  /** Stays when the pointer goes. */
  pinned: boolean;
}

interface Open {
  subject: BalloonSubject;
  key: string;
  target: BalloonTarget;
  /** Missing while the balloon of a line is out of sight, reading its text. */
  place?: BalloonPlace;
}

/** The only balloon of the page: it tells about the line, the chip or the mark the pointer rests on. */
export function BalloonProvider({ ticketsByNumber, links, texts, onNavigateTicket, ticketWindow, children }: BalloonProviderProps) {
  const [open, setOpen] = useState<Open | null>(null);
  const balloonRef = useRef<HTMLDivElement | null>(null);

  // The timers live outside the state: a move of the pointer draws nothing.
  const [control] = useState(() => {
    let waiting: (Asked & { timer: number }) | null = null;
    let shown: Asked | null = null;
    let closing: number | undefined;
    let over = false;
    /** A pinned balloon takes a request to close, such as "back" on Android; this gives the request up. */
    let release: (() => void) | undefined;
    /** The time to get to the open balloon: one that had to stand off its line is farther. */
    let grace = GRACE;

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
      release?.();
      release = undefined;
      shown.onShown?.(false);
      shown = null;
      setOpen(null);
    };
    const hide = () => {
      forget();
      close();
    };
    const closeSoon = () => {
      if (shown && !over && !shown.pinned) closing ??= window.setTimeout(close, grace);
    };
    const show = () => {
      const asked = waiting!;
      hide();
      if (asked.target instanceof Element && !asked.target.isConnected) return;
      shown = asked;
      // Not for the balloon of a mouse: it goes with the pointer.
      if (shown.pinned) release = onCloseRequest(window, hide);
      asked.onShown?.(true);
      const { subject, key, target } = asked;
      grace = GRACE;
      // The balloon of a line is placed when its text is there.
      const ofLine = !(target instanceof Element) && target.line !== undefined;
      const place = ofLine ? undefined : placeBalloon(markOf(target), { width: window.innerWidth, height: window.innerHeight });
      setOpen({ subject, key, target, place });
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
      waiting = { subject, key, target, onShown, focused, pinned: false, timer: window.setTimeout(show, DELAY) };
    };
    const tell = (subject: BalloonSubject, target: BalloonTarget, onShown?: (shown: boolean) => void) => {
      forget();
      waiting = { subject, key: keyOf(subject), target, onShown, focused: false, pinned: true, timer: 0 };
      show();
    };
    const leave = (subject: BalloonSubject) => {
      const key = keyOf(subject);
      if (waiting?.key === key) forget();
      if (shown?.key === key) closeSoon();
    };
    return {
      api: balloonApi({ rest, leave, tell, hide }),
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
      /** A balloon that stands off its line is farther from the pointer. */
      farther: (distance: number) => {
        grace = GRACE + distance;
      },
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
    // The first `Esc` closes only the balloon: neither the full screen or a form sees it, nor does the browser close the ticket window.
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (control.isShown()) {
          event.preventDefault();
          event.stopPropagation();
        }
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

  /** Puts the balloon of a line by the size it has: of its text, or the largest while the text is not there. */
  const placeByLine = useCallback(
    (textThere: boolean) => {
      const element = balloonRef.current;
      if (!element || !open || open.place || open.target instanceof Element) return;
      if (textThere && element.querySelector('[data-reading]')) return;
      const page = { width: window.innerWidth, height: window.innerHeight };
      const box = element.getBoundingClientRect();
      const size = textThere ? { width: Math.ceil(box.width), height: Math.ceil(box.height) } : undefined;
      const place = placeBalloon(markOf(open.target), page, open.target.line?.(), size);
      control.farther(distanceTo(place, open.target, page.height));
      setOpen({ ...open, place });
    },
    [control, open],
  );
  useLayoutEffect(() => {
    if (!open || open.place) return;
    placeByLine(true);
    const timer = window.setTimeout(() => placeByLine(false), READ_WAIT);
    return () => window.clearTimeout(timer);
  }, [open, placeByLine]);

  const navigate = useCallback(
    (ticketId: string, tab: DocumentTab) => {
      control.hide();
      onNavigateTicket(ticketId, tab);
    },
    [control, onNavigateTicket],
  );

  const sources: Sources = { ticketsByNumber, links, texts };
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
            style={open.place ?? UNPLACED}
            onPointerEnter={control.enter}
            onPointerLeave={(event) => {
              if (event.buttons === 0) control.exit();
            }}
          >
            <ErrorBoundary part="these words" resetKeys={[ticketsByNumber, links]}>
              {open.subject.kind === 'link' ? (
                <LinkBalloon {...open.subject} {...sources} onRead={() => placeByLine(true)} />
              ) : (
                <SectionBalloon {...open.subject} {...sources} onNavigate={navigate} />
              )}
            </ErrorBoundary>
          </div>,
          ticketWindow ?? document.body,
        )}
    </BalloonContext.Provider>
  );
}

interface Sources {
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  links: readonly TicketLink[];
  texts: DocumentMemory<TicketDocuments>;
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

/** A chip tells which ticket it leads to; a line joins two cards that are in sight, so it gives the words alone. */
function LinkBalloon({ from, to, about, hidden, onRead, ...sources }: { from: string; to: string; about?: string; hidden?: readonly string[]; onRead: () => void } & Sources) {
  const named = useMemo(() => [from, ...(hidden ?? [])], [from, hidden]);
  const isMutual = sources.links.some((link) => link.mutual && ((link.from === from && link.to === to) || (link.from === to && link.to === from)));
  return (
    <>
      {about && <TicketLines ticketId={about} ticketsByNumber={sources.ticketsByNumber} />}
      <Mentions ticketIds={named} by={to} onRead={onRead} {...sources}>
        {isMutual && <Mentions ticketIds={[to]} by={from} onRead={onRead} {...sources} />}
      </Mentions>
    </>
  );
}

const sectionName = (section: string | null) => section ?? 'heading';

/** The words of the ticket `by` about the first of `ticketIds`, then `children`, then its words about the rest. */
function Mentions({ ticketIds, by, onRead, children, ...sources }: { ticketIds: readonly string[]; by: string; onRead: () => void; children?: ReactNode } & Sources) {
  const { documents, error } = useTicketTexts(sources.texts, by, sources.ticketsByNumber.get(by), sources.links);
  const reading = !documents && error === undefined;
  useLayoutEffect(() => {
    if (!reading) onRead();
  }, [reading]);
  const text = documents?.ticketText;
  const mentions = useMemo(() => (text ? findMentions(text, ticketIds) : []), [text, ticketIds]);
  const note = (words: string) => (
    <>
      <div className="bl-src">{by}</div>
      <div className="bl-text bl-note">{words}</div>
    </>
  );
  // A failed reading is not told over the texts already known.
  if (!text) {
    const words = documents ? 'The ticket file was not found.' : error !== undefined ? `Cannot read the text: ${error}` : 'Reading the text\u2026';
    return (
      <>
        <div className="bl-quote" data-reading={reading || undefined}>
          {note(words)}
        </div>
        {children}
      </>
    );
  }
  const numbers = new RegExp(`(${ticketIds.join('|')})`);
  // The numbers are the odd parts.
  const marked = (quote: string) => quote.split(numbers).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
  return mentions.map(({ ticketId, mention }, i) => (
    <Fragment key={ticketId}>
      <div className="bl-quote">
        {mention.kind === 'quote'
          ? mention.parts.map(({ section, texts }) => (
              <Fragment key={section}>
                <div className="bl-src">
                  {by} &middot; {sectionName(section)}
                </div>
                {texts.map((quote) => (
                  <div key={quote} className="bl-text">
                    {marked(quote)}
                  </div>
                ))}
              </Fragment>
            ))
          : note(
              mention.kind === 'bare'
                ? `Only names ${ticketId} in a list, without an explanation: ${mention.sections.map(sectionName).join(', ')}.`
                : `The text does not name ${ticketId} any more.`,
            )}
      </div>
      {i === 0 && children}
    </Fragment>
  ));
}

function SectionBalloon({
  ticketId,
  section,
  onNavigate,
  ...sources
}: { ticketId: string; section: string; onNavigate: (ticketId: string, tab: DocumentTab) => void } & Sources) {
  const { documents, error } = useTicketTexts(sources.texts, ticketId, sources.ticketsByNumber.get(ticketId), sources.links);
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
          {documents ? 'The report has no such section any more.' : error !== undefined ? `Cannot read the report: ${error}` : 'Reading the report\u2026'}
        </span>
      )}
    </>
  );
}
