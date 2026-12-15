import { useEffect, useState } from 'react';
import type { BoardTicket, TicketDocuments } from '../model';
import { Markdown } from './Markdown';
import { RolePlate } from './RolePlate';
import { StatePill } from './StatePill';

export type DialogTab = 'ticket' | 'report';

interface TicketDialogProps {
  ticket: BoardTicket;
  /** The files of the ticket; `null` while they are loading or when reading failed. */
  documents: TicketDocuments | null;
  loading?: boolean;
  /** Why the files could not be read. */
  error?: string | null;
  onClose: () => void;
  initialTab?: DialogTab;
  initialFullScreen?: boolean;
}

/** A modal window over the board with the ticket and its report, read only; it can fill the screen and go back. */
export function TicketDialog({
  ticket,
  documents,
  loading = false,
  error = null,
  onClose,
  initialTab = 'ticket',
  initialFullScreen = false,
}: TicketDialogProps) {
  const [tab, setTab] = useState<DialogTab>(initialTab);
  const [fullScreen, setFullScreen] = useState(initialFullScreen);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div
        className={fullScreen ? 'dialog full' : 'dialog'}
        role="dialog"
        aria-modal="true"
        aria-label={`${ticket.ticketId} ${ticket.name}`}
        data-role={ticket.role}
      >
        <header className="dlg-head">
          <div className="dlg-title">
            <span className="num">{ticket.ticketId}</span> <span className="dlg-name">{ticket.name}</span>
            <div className="dlg-sub">
              <RolePlate role={ticket.role} />
              <StatePill state={ticket.state} />
              {ticket.taskId !== null && <span className="age">task #{ticket.taskId}</span>}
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
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'ticket'} className="tab" onClick={() => setTab('ticket')}>
            Ticket
          </button>
          <button type="button" role="tab" aria-selected={tab === 'report'} className="tab" onClick={() => setTab('report')}>
            Report
          </button>
        </div>
        <div className="dlg-body" role="tabpanel">
          {error !== null && <div className="error">Cannot read the files: {error}</div>}
          {error === null && (loading || documents === null) && <div className="empty">Loading&hellip;</div>}
          {error === null && !loading && documents !== null && (
            <DocumentView
              present={tab === 'ticket' ? documents.hasTicket : documents.hasReport}
              path={tab === 'ticket' ? documents.ticketPath : documents.reportPath}
              text={tab === 'ticket' ? documents.ticketText : documents.reportText}
              missing={tab === 'ticket' ? 'The ticket file was not found.' : 'No report yet.'}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function DocumentView({ present, path, text, missing }: { present: boolean; path: string | null; text: string | null; missing: string }) {
  if (!present || text === null) {
    return <div className="empty">{missing}</div>;
  }
  return (
    <>
      {path && <div className="doc-path">{path}</div>}
      <Markdown text={text} />
    </>
  );
}
