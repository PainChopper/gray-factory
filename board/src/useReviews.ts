import { useCallback, useRef, useState } from 'react';
import { admitFiles, pastedName, returnRequest, toBase64, type ReviewDecision, type ReviewFailure, type ReviewRequest } from './review';

export interface DraftFile {
  id: number;
  name: string;
  file: File;
  /** Just pasted: the tile is marked for a few seconds. */
  fresh: boolean;
}

/** What the owner is doing with the review of one task. It lives above the task header, which is rebuilt for each task. */
export interface ReviewDraft {
  view: 'idle' | 'confirm' | 'form';
  note: string;
  files: DraftFile[];
  /** Why a file was not attached or read. */
  notice: { title: string; lines: string[] } | null;
  /** The last refusal; `updatedAt` is that of the task it was given for. */
  failure: (ReviewFailure & { updatedAt: string }) | null;
  sending: ReviewDecision | null;
  /** The decision the host has taken; `updatedAt` tells whether the board already shows the task after it. */
  done: { decision: ReviewDecision; updatedAt: string } | null;
}

export const EMPTY_DRAFT: ReviewDraft = { view: 'idle', note: '', files: [], notice: null, failure: null, sending: null, done: null };

/** Sends a decision to the host; null is success. */
export type SendReview = (taskId: number, body: ReviewRequest) => Promise<ReviewFailure | null>;

export type Reviews = ReturnType<typeof useReviews>;

/** The drafts of all tasks by number; `onAnswered` runs after every answer of the host, a refusal too. */
export function useReviews(send: SendReview, onAnswered: () => void, initial?: ReadonlyMap<number, ReviewDraft>) {
  const [drafts, setDrafts] = useState<ReadonlyMap<number, ReviewDraft>>(() => initial ?? new Map());
  const nextFileId = useRef(1_000);
  const busy = useRef(new Set<number>());

  const draftOf = (taskId: number): ReviewDraft => drafts.get(taskId) ?? EMPTY_DRAFT;

  const update = useCallback((taskId: number, change: (draft: ReviewDraft) => Partial<ReviewDraft>) => {
    setDrafts((all) => {
      const draft = all.get(taskId) ?? EMPTY_DRAFT;
      return new Map(all).set(taskId, { ...draft, ...change(draft) });
    });
  }, []);

  const attach = useCallback(
    (taskId: number, incoming: readonly File[], pasted: boolean) => {
      const items = incoming.map((file) => ({ id: nextFileId.current++, file }));
      update(taskId, (draft) => {
        const taken = draft.files.map((item) => item.name);
        const named = items.map(({ id, file }) => {
          const name = pasted ? pastedName(file, taken) : file.name;
          taken.push(name);
          return { id, name, file, size: file.size, fresh: pasted };
        });
        const { accepted, rejected } = admitFiles(draft.files.length, named);
        return {
          files: [...draft.files, ...accepted.map(({ id, name, file, fresh }) => ({ id, name, file, fresh }))],
          notice: rejected.length > 0 ? { title: 'Not attached:', lines: rejected } : null,
        };
      });
    },
    [update],
  );

  const submit = async (task: { id: number; updatedAt: string }, decision: ReviewDecision) => {
    if (busy.current.has(task.id)) return;
    busy.current.add(task.id);
    const draft = draftOf(task.id);
    update(task.id, () => ({ sending: decision, failure: null, notice: null }));
    try {
      let body: ReviewRequest = { decision: 'accept' };
      if (decision === 'return') {
        const files: { name: string; content: string }[] = [];
        for (const item of draft.files) {
          try {
            files.push({ name: item.name, content: toBase64(new Uint8Array(await item.file.arrayBuffer())) });
          } catch {
            // The browser refuses a folder and a file changed on disk after it was chosen.
            const lines = [`${item.name} could not be read. Remove it and attach it again.`];
            update(task.id, () => ({ sending: null, notice: { title: 'Not sent.', lines } }));
            return;
          }
        }
        body = returnRequest(draft.note, files);
      }

      const failure = await send(task.id, body);
      if (failure === null) {
        const done = { decision, updatedAt: task.updatedAt };
        // An accepted task keeps an unsent note; a returned one has used it.
        update(task.id, (current) => (decision === 'return' ? { ...EMPTY_DRAFT, done } : { ...current, view: 'idle', sending: null, done }));
      } else {
        const refused = { ...failure, updatedAt: task.updatedAt };
        update(task.id, (current) => ({ sending: null, failure: refused, view: decision === 'accept' ? 'idle' : current.view }));
      }
      onAnswered();
    } finally {
      busy.current.delete(task.id);
    }
  };

  /** Another task is opened: a pending confirmation and the line about an accepted task are dropped, the drafts stay. */
  const leave = useCallback(() => {
    setDrafts((all) => {
      const next = new Map(all);
      for (const [taskId, draft] of all) {
        next.set(taskId, { ...draft, view: draft.view === 'confirm' ? 'idle' : draft.view, done: draft.done?.decision === 'accept' ? null : draft.done });
      }
      return next;
    });
  }, []);

  return { draftOf, update, attach, submit, leave };
}
