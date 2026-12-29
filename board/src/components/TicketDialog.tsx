import { useEffect, useMemo, useRef, useState } from 'react';
import { hasClientActivity, resolveTicketClientActivity } from '../clientActivity';
import { ticketNumber } from '../layout/ticketLayout';
import type { BoardTicket, TicketDocuments, TicketLink } from '../model';
import { ClientTrail } from './ClientTrail';
import { Markdown, type DocumentTab } from './Markdown';
import { RolePlate } from './RolePlate';
import { StateIcon } from './StateIcon';
import { StatePill } from './StatePill';

export type DialogTab = DocumentTab;

export interface TicketHistoryEntry {
  ticketId: string;
  tab: DialogTab;
}

interface TicketDialogProps {
  ticket: BoardTicket;
  /** The files of the ticket; `null` until they are read. */
  documents: TicketDocuments | null;
  loading?: boolean;
  /** Why the files could not be read; the ones read before stay under it. */
  error?: string | null;
  onClose: () => void;
  initialTab?: DialogTab;
  initialFullScreen?: boolean;
  /** Optional controlled active tab (used with navigation history). */
  tab?: DialogTab;
  onTabChange?: (tab: DialogTab) => void;
  /** Navigation trail up to the current ticket (last element is current). */
  history?: readonly TicketHistoryEntry[];
  canGoBack?: boolean;
  onGoBack?: () => void;
  onSelectHistory?: (index: number) => void;
  /** Called when a clickable `Txxxx` link inside Markdown or the relation strip is clicked. */
  onNavigateTicket?: (ticketId: string, tab: DialogTab) => void;
  /** All known tickets on the board for validating and decorating `Txxxx` links. */
  ticketsByNumber?: ReadonlyMap<string, BoardTicket>;
  /** All ticket links from the snapshot for the `Depends on / Referenced by` strip. */
  links?: readonly TicketLink[];
}

const MAX_VISIBLE_CRUMBS = 5;
const NO_LINKS: readonly TicketLink[] = [];

/** A modal window over the board with the ticket and its report, read only; supports clickable `Txxxx` links and Back history. */
export function TicketDialog({
  ticket,
  documents,
  loading = false,
  error = null,
  onClose,
  initialTab = 'ticket',
  initialFullScreen = false,
  tab: controlledTab,
  onTabChange,
  history,
  canGoBack = false,
  onGoBack,
  onSelectHistory,
  onNavigateTicket,
  ticketsByNumber,
  links = NO_LINKS,
}: TicketDialogProps) {
  const [uncontrolledTab, setUncontrolledTab] = useState<DialogTab>(initialTab);
  const [fullScreen, setFullScreen] = useState(initialFullScreen);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  /** A press that starts a series of clicks has been made in this window. */
  const pressedHereRef = useRef(false);

  const activeTab = controlledTab ?? uncontrolledTab;
  const setTab = (next: DialogTab) => {
    if (onTabChange) onTabChange(next);
    else setUncontrolledTab(next);
  };

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [ticket.ticketId, activeTab]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.altKey && event.key === 'ArrowLeft' && canGoBack && onGoBack) {
        event.preventDefault();
        onGoBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, canGoBack, onGoBack]);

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

  const showNav = Boolean((history && history.length > 0) || canGoBack);
  const crumbOffset = history && history.length > MAX_VISIBLE_CRUMBS ? history.length - MAX_VISIBLE_CRUMBS : 0;
  const visibleCrumbs = history ? history.slice(crumbOffset) : [];
  const ticketActivity = resolveTicketClientActivity(ticket);

  return (
    <div
      className="backdrop"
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
      <div
        className={fullScreen ? 'dialog full' : 'dialog'}
        role="dialog"
        aria-modal="true"
        aria-label={`${ticket.ticketId} ${ticket.name}`}
        data-role={ticket.role}
      >
        {showNav && (
          <nav className="dlg-nav" aria-label="Ticket navigation history">
            <button
              type="button"
              className="btn ghost dlg-btn"
              disabled={!canGoBack || !onGoBack}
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
                          onClick={() => onSelectHistory?.(realIndex)}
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
            title={fullScreen ? 'Back to the window' : 'Full screen'}
            onClick={() => setFullScreen(!fullScreen)}
          >
            {fullScreen ? 'Exit full screen' : 'Full screen'}
          </button>
          <button type="button" className="btn ghost dlg-btn" aria-label="Close" title="Close (Esc)" onClick={onClose}>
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
                    target={ticketsByNumber?.get(link.from)}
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
                    target={ticketsByNumber?.get(link.to)}
                    onNavigate={onNavigateTicket}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={activeTab === 'ticket'} className="tab" onClick={() => setTab('ticket')}>
            Ticket
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'report'} className="tab" onClick={() => setTab('report')}>
            Report
          </button>
        </div>

        <div ref={bodyRef} className="dlg-body" role="tabpanel">
          {error !== null && <div className="error">Cannot read the files: {error}</div>}
          {error === null && (loading || documents === null) && <div className="empty">Loading&hellip;</div>}
          {!loading && documents !== null && (
            <DocumentView
              present={activeTab === 'ticket' ? documents.hasTicket : documents.hasReport}
              path={activeTab === 'ticket' ? documents.ticketPath : documents.reportPath}
              text={activeTab === 'ticket' ? documents.ticketText : documents.reportText}
              missing={activeTab === 'ticket' ? 'The ticket file was not found.' : 'No report yet.'}
              currentTicketId={ticket.ticketId}
              ticketsByNumber={ticketsByNumber}
              onNavigateTicket={onNavigateTicket}
            />
          )}
        </div>
      </div>
    </div>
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
  target?: BoardTicket;
  onNavigate?: (ticketId: string, tab: DialogTab) => void;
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
      disabled={!onNavigate}
      title={tipParts.join(' \u00b7 ')}
      onClick={() => onNavigate?.(ticketId, 'ticket')}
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
  ticketsByNumber?: ReadonlyMap<string, BoardTicket>;
  onNavigateTicket?: (ticketId: string, tab: DialogTab) => void;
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
