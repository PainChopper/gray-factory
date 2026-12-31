import { useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { hasClientActivity, resolveTicketClientActivity } from '../clientActivity';
import { ticketNumber } from '../layout/ticketLinks';
import type { BoardTicket, TicketDocuments, TicketLink } from '../model';
import type { TicketHistoryEntry } from '../ticketNav';
import { ClientTrail } from './ClientTrail';
import { onCloseRequest } from './closeRequest';
import { Markdown, type DocumentTab } from './Markdown';
import { partMark } from './pageParts';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';

interface TicketDialogProps {
  ticket: BoardTicket;
  /** The files of the ticket; `null` until they are read. */
  documents: TicketDocuments | null;
  /** Why the files could not be read; the ones read before stay under it. */
  error: string | undefined;
  onClose: () => void;
  /** Gets the element of the open window: what has to lie over the window is drawn inside it. */
  ref: Ref<HTMLDialogElement>;
  /** The tab of the current entry of the navigation history. */
  tab: DocumentTab;
  onTabChange: (tab: DocumentTab) => void;
  /** Navigation trail up to the current ticket (last element is current). */
  history: readonly TicketHistoryEntry[];
  canGoBack: boolean;
  onGoBack: () => void;
  onSelectHistory: (index: number) => void;
  /** Called when a clickable `Txxxx` link inside Markdown or the relation strip is clicked. */
  onNavigateTicket: (ticketId: string, tab: DocumentTab) => void;
  /** All known tickets on the board for validating and decorating `Txxxx` links. */
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  /** All ticket links from the snapshot for the `Depends on / Referenced by` strip. */
  links: readonly TicketLink[];
}

const MAX_VISIBLE_CRUMBS = 5;
const TABS: readonly { name: DocumentTab; label: string }[] = [
  { name: 'ticket', label: 'Ticket' },
  { name: 'report', label: 'Report' },
];

/** A modal window over the board with the ticket and its report, read only; supports clickable `Txxxx` links and Back history. */
export function TicketDialog({
  ticket,
  documents,
  error,
  onClose,
  ref,
  tab,
  onTabChange,
  history,
  canGoBack,
  onGoBack,
  onSelectHistory,
  onNavigateTicket,
  ticketsByNumber,
  links,
}: TicketDialogProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const id = useId();
  /** A press that starts a series of clicks has been made in this window. */
  const pressedHereRef = useRef(false);

  // The browser keeps the focus in a modal dialog, closes it by `Esc` and gives the focus back at `close`.
  // Both elements are drawn at every render, so the refs are set in the effects.
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    // The keys scroll the text at once. The frame of the focus is left for those who come here with `Tab`.
    bodyRef.current!.focus({ focusVisible: false });
    return () => dialog.close();
  }, []);
  useImperativeHandle(ref, () => dialogRef.current!, []);

  // `Esc` or "back" on Android first gives the expanded window its usual size: this takes the request before the dialog,
  // which would close the window.
  useEffect(() => {
    if (!fullScreen) return;
    return onCloseRequest(window, () => setFullScreen(false));
  }, [fullScreen]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [ticket.ticketId, tab]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.key === 'ArrowLeft' && canGoBack) {
        event.preventDefault();
        onGoBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canGoBack, onGoBack]);

  const { dependsOn, referencedBy } = useMemo(() => {
    const depMap = new Map<string, TicketLink>();
    const refMap = new Map<string, TicketLink>();
    for (const link of links) {
      if (link.to === ticket.ticketId && link.from !== ticket.ticketId && !depMap.has(link.from)) {
        depMap.set(link.from, link);
      }
      if (link.from === ticket.ticketId && link.to !== ticket.ticketId && !refMap.has(link.to)) {
        refMap.set(link.to, link);
      }
    }
    const sortById = (ids: TicketLink[], pick: (l: TicketLink) => string) =>
      ids.sort((a, b) => ticketNumber(pick(a)) - ticketNumber(pick(b)));
    return {
      dependsOn: sortById([...depMap.values()], (l) => l.from),
      referencedBy: sortById([...refMap.values()], (l) => l.to),
    };
  }, [links, ticket.ticketId]);

  const showNav = history.length > 0 || canGoBack;
  const crumbOffset = Math.max(0, history.length - MAX_VISIBLE_CRUMBS);
  const visibleCrumbs = history.slice(crumbOffset);
  const ticketActivity = resolveTicketClientActivity(ticket);

  return (
    <dialog
      ref={dialogRef}
      className="backdrop"
      {...partMark('cover')}
      aria-label={`${ticket.ticketId} ${ticket.name}`}
      // The browser has closed the window. In the strict mode of React the event of the first, trial run comes when it is open again.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      // A card of the lanes or of a role opens the window on a single click, and a second quick click then falls on the
      // window: `detail` counts the clicks of a series, and the rest of a series that began outside does nothing here.
      onMouseDownCapture={(event) => {
        if (event.detail === 1) pressedHereRef.current = true;
        else if (!pressedHereRef.current) event.preventDefault();
      }}
      onClickCapture={(event) => {
        if (event.detail <= 1 || pressedHereRef.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className={fullScreen ? 'dialog full' : 'dialog'} data-role={ticket.role}>
        {showNav && (
          <nav className="dlg-nav" aria-label="Ticket navigation history">
            <button
              type="button"
              className="btn ghost dlg-btn"
              disabled={!canGoBack}
              title={'Back (Alt+\u2190)'}
              onClick={onGoBack}
            >
              &larr; Back
            </button>
            {visibleCrumbs.length > 0 && (
              <div className="crumbs">
                {crumbOffset > 0 && <span className="muted">&hellip; &rsaquo;</span>}
                {visibleCrumbs.map((entry, idx) => {
                  const realIndex = crumbOffset + idx;
                  const isCurrent = idx === visibleCrumbs.length - 1;
                  return (
                    <span key={`${realIndex}:${entry.ticketId}`} className="crumb-item">
                      {idx > 0 && <span className="crumb-sep">&rsaquo;</span>}
                      {isCurrent ? (
                        <span className="crumb cur">{entry.ticketId}</span>
                      ) : (
                        <button
                          type="button"
                          className="crumb"
                          onClick={() => onSelectHistory(realIndex)}
                          title={`Jump back to ${entry.ticketId}`}
                        >
                          {entry.ticketId}
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </nav>
        )}

        <header className="dlg-head">
          <div className="dlg-title">
            <span className="num">{ticket.ticketId}</span> <span className="dlg-name">{ticket.name}</span>
            <div className="dlg-sub">
              <RolePlate role={ticket.role} />
              <StatePill state={ticket.state} />
              <span className="age">task #{ticket.taskId}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn ghost dlg-btn"
            aria-pressed={fullScreen}
            title={fullScreen ? 'Back to the window (Esc)' : 'Full screen'}
            onClick={() => setFullScreen(!fullScreen)}
          >
            {fullScreen ? 'Exit full screen' : 'Full screen'}
          </button>
          <button type="button" className="btn ghost dlg-btn" aria-label="Close" title={fullScreen ? 'Close' : 'Close (Esc)'} onClick={onClose}>
            &times;
          </button>
        </header>

        {hasClientActivity(ticketActivity) && (
          <div className="dlg-cli-strip">
            <span className="rel-lbl">Client &amp; session:</span>
            <ClientTrail activity={ticketActivity} />
          </div>
        )}

        {(dependsOn.length > 0 || referencedBy.length > 0) && (
          <div className="rel-strip">
            {dependsOn.length > 0 && (
              <div className="rel-grp">
                <span className="rel-lbl">Depends on:</span>
                {dependsOn.map((link) => (
                  <RelationChip
                    key={`dep:${link.from}`}
                    ticketId={link.from}
                    link={link}
                    target={ticketsByNumber.get(link.from)}
                    onNavigate={onNavigateTicket}
                  />
                ))}
              </div>
            )}
            {referencedBy.length > 0 && (
              <div className="rel-grp">
                <span className="rel-lbl">Referenced by:</span>
                {referencedBy.map((link) => (
                  <RelationChip
                    key={`ref:${link.to}`}
                    ticketId={link.to}
                    link={link}
                    target={ticketsByNumber.get(link.to)}
                    onNavigate={onNavigateTicket}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div
          className="tabs"
          role="tablist"
          onKeyDown={(event) => {
            // `Alt` with an arrow goes back in the history.
            if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            // There are two tabs: either arrow leads to the other one.
            event.currentTarget.querySelector<HTMLElement>('[aria-selected=false]')?.focus();
            onTabChange(tab === 'ticket' ? 'report' : 'ticket');
          }}
        >
          {TABS.map(({ name, label }) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`${id}-${name}`}
              aria-selected={tab === name}
              aria-controls={`${id}-text`}
              tabIndex={tab === name ? 0 : -1}
              className="tab"
              onClick={() => onTabChange(name)}
            >
              {label}
            </button>
          ))}
        </div>

        <div ref={bodyRef} className="dlg-body" role="tabpanel" id={`${id}-text`} aria-labelledby={`${id}-${tab}`} tabIndex={0}>
          {error !== undefined && <div className="error">Cannot read the files: {error}</div>}
          {error === undefined && documents === null && <div className="empty">Loading&hellip;</div>}
          {documents !== null && (
            <DocumentView
              present={tab === 'ticket' ? documents.hasTicket : documents.hasReport}
              path={tab === 'ticket' ? documents.ticketPath : documents.reportPath}
              text={tab === 'ticket' ? documents.ticketText : documents.reportText}
              missing={tab === 'ticket' ? 'The ticket file was not found.' : 'No report yet.'}
              currentTicketId={ticket.ticketId}
              ticketsByNumber={ticketsByNumber}
              onNavigateTicket={onNavigateTicket}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}

function RelationChip({
  ticketId,
  link,
  target,
  onNavigate,
}: {
  ticketId: string;
  link: TicketLink;
  target: BoardTicket | undefined;
  onNavigate: (ticketId: string, tab: DocumentTab) => void;
}) {
  const tipParts = [ticketId];
  if (target) tipParts.push(target.role, target.name, target.state);
  if (link.sections.length > 0) tipParts.push(`sections: ${link.sections.join(', ')}`);
  const isCycle = link.mutual;
  const isForward = !link.mutual && link.direction === 'forward';
  if (isCycle) tipParts.push('cycle (mutual dependency)');
  if (isForward) tipParts.push('forward link');

  return (
    <button
      type="button"
      className={isCycle ? 'tlink tlink-cycle' : isForward ? 'tlink tlink-forward' : 'tlink'}
      data-st={target?.state}
      title={tipParts.join(' \u00b7 ')}
      onClick={() => onNavigate(ticketId, 'ticket')}
    >
      {target && <StateIcon state={target.state} size={12} />}
      <span>{ticketId}</span>
      {isCycle && <span aria-label="cycle">&#x21BB; cycle</span>}
      {isForward && <span className="tlink-note">forward link</span>}
    </button>
  );
}

function DocumentView({
  present,
  path,
  text,
  missing,
  currentTicketId,
  ticketsByNumber,
  onNavigateTicket,
}: {
  present: boolean;
  path: string | null;
  text: string | null;
  missing: string;
  currentTicketId: string;
  ticketsByNumber: ReadonlyMap<string, BoardTicket>;
  onNavigateTicket: (ticketId: string, tab: DocumentTab) => void;
}) {
  if (!present || text === null) {
    return <div className="empty">{missing}</div>;
  }
  return (
    <>
      {path && <div className="doc-path">{path}</div>}
      <Markdown
        text={text}
        documentPath={path}
        currentTicketId={currentTicketId}
        ticketsByNumber={ticketsByNumber}
        onOpenTicket={onNavigateTicket}
      />
    </>
  );
}
