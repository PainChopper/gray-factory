import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { BoardTask, BoardTicket } from '../model';
import { MAX_FILES, describeFailure, formatSize, sendBlocker } from '../review';
import type { DraftFile, ReviewDraft, Reviews } from '../useReviews';

interface ReviewBarProps {
  task: BoardTask;
  openTickets: readonly BoardTicket[];
  reviews: Reviews;
  /** A ticket window is open over the panel: a paste then does not go to the form. */
  ticketDialogOpen: boolean;
}

/** The owner's decision on a task in `IN_REVIEW`; an unsent note stays in sight whatever the state becomes. */
export function ReviewBar({ task, openTickets, reviews, ticketDialogOpen }: ReviewBarProps) {
  const draft = reviews.draftOf(task.id);
  const inReview = task.state === 'IN_REVIEW';
  const change = (patch: Partial<ReviewDraft>) => reviews.update(task.id, () => patch);

  // The focus follows the owner's own click only: a draft restored on another visit must not scroll the page.
  const focusWanted = useRef<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusWanted.current === null) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-focus="${focusWanted.current}"]`)?.focus();
    focusWanted.current = null;
  });
  const go = (focus: string, patch: Partial<ReviewDraft>) => {
    focusWanted.current = focus;
    change({ failure: null, notice: null, ...patch });
  };

  // A confirmation does not survive the task leaving `IN_REVIEW`.
  useEffect(() => {
    if (!inReview && draft.view === 'confirm' && draft.sending === null) change({ view: 'idle' });
  });

  const done = draft.done;
  const showDone =
    done !== null && ((done.decision === 'accept' && task.state === 'DONE') || (inReview && task.updatedAt === done.updatedAt));
  const hasNote = draft.note.trim() !== '';
  const hasContent = hasNote || draft.files.length > 0;

  // A refusal from an earlier round of review says nothing about this one.
  const outdated = inReview && draft.failure !== null && draft.failure.updatedAt !== task.updatedAt;
  const failure = outdated ? null : draft.failure;
  useEffect(() => {
    if (outdated) change({ failure: null });
  });

  const failureMessage = (extra: string) => {
    if (failure === null) return null;
    const { title, text } = describeFailure(failure, task.state);
    return <Message title={title}>{text + extra}</Message>;
  };

  let content: ReactNode = null;
  if (showDone) {
    content = (
      <div className="rev-row rev-done" role="status">
        <Icon name="check" />
        {done.decision === 'accept' ? 'Accepted. The task is DONE.' : 'Returned to the lead.'}
      </div>
    );
  } else if (draft.sending === 'return' || (inReview && draft.view === 'form')) {
    // A form being sent stays whatever the board shows: the answer decides what is left.
    content = (
      <NoteForm task={task} draft={draft} reviews={reviews} ticketDialogOpen={ticketDialogOpen}>
        {failureMessage('')}
      </NoteForm>
    );
  } else if (draft.sending === 'accept' || (inReview && draft.view === 'confirm')) {
    const sending = draft.sending === 'accept';
    content = (
      <>
        <div className="rev-row">
          <span className="rev-lbl">Waiting for your review</span>
          <button type="button" className="rbtn quiet slot" data-focus="cancel" disabled={sending} onClick={() => go('accept', { view: 'idle' })}>
            Cancel
          </button>
          <button type="button" className="rbtn solid" disabled={sending} onClick={() => void reviews.submit(task, 'accept')}>
            <Icon name={sending ? 'spin' : 'check'} />
            {sending ? 'Accepting\u2026' : `Yes, accept #${task.id}`}
          </button>
          <span className="rev-hint">DONE is final: the task cannot be reopened.</span>
        </div>
        {openTickets.length > 0 && (
          <div className="rev-hint">
            {openTickets.length === 1 ? '1 ticket is' : `${openTickets.length} tickets are`} still open:{' '}
            {openTickets.map((ticket) => ticket.ticketId).join(', ')}.
          </div>
        )}
      </>
    );
  } else if (inReview) {
    content = (
      <>
        {failureMessage('')}
        <div className="rev-row">
          <span className="rev-lbl">Waiting for your review</span>
          <button type="button" className="rbtn primary slot" data-focus="accept" onClick={() => go('cancel', { view: 'confirm' })}>
            <Icon name="check" />
            Accept
          </button>
          <button type="button" className="rbtn" data-focus="return" onClick={() => go('note', { view: 'form' })}>
            <Icon name="back" />
            Return with a note
          </button>
        </div>
      </>
    );
  } else if (hasContent) {
    const what = !hasNote ? 'Your files are' : draft.files.length > 0 ? 'Your note and files are' : 'Your note is';
    // Without a refusal nothing tells who has moved the task: the owner too may have accepted it with a note unsent.
    const { title, text } = failure
      ? describeFailure(failure, task.state)
      : { title: 'Not sent.', text: `The task is ${task.state} now.` };
    content = (
      <NoteForm task={task} draft={draft} reviews={reviews} ticketDialogOpen={ticketDialogOpen} kept>
        <Message title={title}>{`${text} ${what} kept here.`}</Message>
      </NoteForm>
    );
  } else if (failure !== null) {
    content = (
      <>
        {failureMessage('')}
        <div className="rev-row">
          <button type="button" className="rbtn quiet" onClick={() => change({ failure: null, view: 'idle' })}>
            Close
          </button>
        </div>
      </>
    );
  }

  if (content === null) return null;
  return (
    <div className="rev" ref={rootRef}>
      {content}
    </div>
  );
}

interface NoteFormProps {
  task: BoardTask;
  draft: ReviewDraft;
  reviews: Reviews;
  ticketDialogOpen: boolean;
  /** The task has left `IN_REVIEW`: the note cannot be sent, only copied or discarded. */
  kept?: boolean;
  /** The message above the text. */
  children: ReactNode;
}

function NoteForm({ task, draft, reviews, ticketDialogOpen, kept = false, children }: NoteFormProps) {
  const sending = draft.sending !== null;
  const takesFiles = !kept && !sending;
  const blocker = sendBlocker(draft.note, draft.files.map((item) => item.file));
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const change = (patch: Partial<ReviewDraft>) => reviews.update(task.id, () => patch);
  const { attach } = reviews;
  const taskId = task.id;

  // `Ctrl+V` anywhere on the page goes to the open form; text is left to the browser.
  useEffect(() => {
    if (!takesFiles || ticketDialogOpen) return;
    const onPaste = (event: ClipboardEvent) => {
      const data = event.clipboardData;
      if (!data || data.getData('text/plain') !== '' || data.files.length === 0) return;
      event.preventDefault();
      attach(taskId, [...data.files], true);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [takesFiles, ticketDialogOpen, attach, taskId]);

  const onDragOver = (event: DragEvent) => {
    if (!takesFiles || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  };

  const copy = () =>
    void navigator.clipboard.writeText(draft.note).then(
      () => setCopied(true),
      () => setCopied(false),
    );

  return (
    <div
      className="att"
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node && event.currentTarget.contains(next))) setDragging(false);
      }}
      onDrop={(event) => {
        setDragging(false);
        if (!takesFiles || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        attach(task.id, [...event.dataTransfer.files], false);
      }}
    >
      {children}
      <textarea
        className="note-in"
        data-focus="note"
        aria-label={`Note for the lead on task #${task.id}`}
        placeholder="What has to be fixed? The lead reads this note."
        value={draft.note}
        disabled={sending}
        onChange={(event) => {
          setCopied(null);
          change({ note: event.target.value });
        }}
      />
      {draft.files.length > 0 && (
        <div className="tiles">
          {draft.files.map((item) => (
            <Tile
              key={item.id}
              item={item}
              disabled={sending}
              onRemove={() => reviews.update(task.id, (current) => ({ files: current.files.filter((f) => f.id !== item.id), notice: null }))}
              onSeen={() => reviews.update(task.id, (current) => ({ files: current.files.map((f) => (f.id === item.id ? { ...f, fresh: false } : f)) }))}
            />
          ))}
        </div>
      )}
      {draft.notice && (
        <Message title={draft.notice.title}>
          {draft.notice.lines.map((line) => (
            <span key={line} className="msg-line">
              {line}{' '}
            </span>
          ))}
        </Message>
      )}
      {!kept && (
        <div className="att-strip">
          <button
            type="button"
            className="rbtn quiet"
            disabled={sending || draft.files.length >= MAX_FILES}
            onClick={() => inputRef.current?.click()}
          >
            <Icon name="clip" />
            Attach file
          </button>
          <span>
            Press <kbd>Ctrl</kbd> + <kbd>V</kbd> to paste a screenshot, or drag a file here
          </span>
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              attach(task.id, [...(event.target.files ?? [])], false);
              // The same file can be chosen again after it is removed.
              event.target.value = '';
            }}
          />
        </div>
      )}
      {kept ? (
        <div className="rev-row">
          <button type="button" className="rbtn" disabled={draft.note === ''} onClick={copy}>
            Copy note
          </button>
          <button type="button" className="rbtn quiet" onClick={() => change({ view: 'idle', note: '', files: [], notice: null, failure: null })}>
            Discard
          </button>
          {copied !== null && (
            <span className="rev-hint" role="status">
              {copied ? 'Copied.' : 'Cannot copy: select the text and press Ctrl + C.'}
            </span>
          )}
        </div>
      ) : (
        <div className="rev-row">
          <button type="button" className="rbtn primary" disabled={sending || blocker !== null} onClick={() => void reviews.submit(task, 'return')}>
            <Icon name={sending ? 'spin' : 'back'} />
            {sending ? 'Sending\u2026' : 'Return to the lead'}
          </button>
          <button type="button" className="rbtn quiet" disabled={sending} onClick={() => change({ view: 'idle', failure: null, notice: null })}>
            Cancel
          </button>
          {!sending && blocker !== null && <span className="rev-hint">{blocker}</span>}
        </div>
      )}
      {dragging && takesFiles && (
        <div className="drop-over">
          <Icon name="clip" />
          Drop to attach
        </div>
      )}
    </div>
  );
}

function Tile({ item, disabled, onRemove, onSeen }: { item: DraftFile; disabled: boolean; onRemove: () => void; onSeen: () => void }) {
  const isImage = item.file.type.startsWith('image/');
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!isImage) return;
    const created = URL.createObjectURL(item.file);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [item.file, isImage]);

  return (
    <div className={item.fresh ? 'tile fresh' : 'tile'}>
      <div className="thumb">{url === null ? <Icon name="file" size={30} /> : <img src={url} alt="" />}</div>
      {item.fresh && (
        <span className="badge" onAnimationEnd={onSeen}>
          Pasted
        </span>
      )}
      <div className="tname" title={item.name}>
        {item.name}
      </div>
      <div className="tsize">{formatSize(item.file.size)}</div>
      <button type="button" className="tx" aria-label={`Remove ${item.name}`} disabled={disabled} onClick={onRemove}>
        &times;
      </button>
    </div>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="msg" role="alert">
      <Icon name="info" size={16} />
      <span>
        <b>{title}</b> {children}
      </span>
    </div>
  );
}

const ICONS = {
  check: <path d="M2.5 8.5l3.5 3.5 7.5-8" />,
  back: (
    <>
      <path d="M6 3L2.5 6.5 6 10" />
      <path d="M2.5 6.5H10a3.5 3.5 0 0 1 0 7H8" />
    </>
  ),
  clip: <path d="M13 7.5l-5.2 5.2a3 3 0 0 1-4.3-4.3l5.6-5.6a2 2 0 0 1 2.9 2.9l-5.5 5.5a1 1 0 0 1-1.4-1.4l5-5" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 7.2v4M8 4.8v.1" />
    </>
  ),
  file: <path d="M4 1.8h5l3 3v9.4H4zM9 1.8v3h3" />,
  spin: <path d="M14 8a6 6 0 1 1-6-6" />,
};

function Icon({ name, size = 14 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      className={name === 'spin' ? 'spin' : undefined}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
