import type { TaskState } from './model.ts';

export const MAX_FILES = 4;
export const MAX_FILE_BYTES = 5 * 1048576;

export type ReviewDecision = 'accept' | 'return';

/** The body of `POST /api/tasks/{taskId}/review`. */
export type ReviewRequest =
  | { decision: 'accept' }
  | { decision: 'return'; note: string; files?: { name: string; content: string }[] };

/** A request that did not succeed; `status` is null when the host did not answer. */
export interface ReviewFailure {
  decision: ReviewDecision;
  status: number | null;
  /** The words of the host, when its answer had them. */
  error: string | null;
}

/** `214 KB`; megabytes are rounded up, so that a file over the limit never reads as equal to it. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.ceil((bytes / 1048576) * 10) / 10} MB`;
}

/** Splits new files into those that fit the limits and the reasons for the others; `count` files are already attached. */
export function admitFiles<T extends { name: string; size: number }>(count: number, incoming: readonly T[]): { accepted: T[]; rejected: string[] } {
  const accepted: T[] = [];
  const rejected: string[] = [];
  for (const item of incoming) {
    if (item.size > MAX_FILE_BYTES) {
      rejected.push(`${item.name} is ${formatSize(item.size)}. The limit is ${formatSize(MAX_FILE_BYTES)} per file.`);
    } else if (count + accepted.length >= MAX_FILES) {
      rejected.push(`${item.name}. A note takes up to ${MAX_FILES} files.`);
    } else {
      accepted.push(item);
    }
  }
  return { accepted, rejected };
}

/** The name of a pasted file: a screenshot has none of its own (browsers call it `image.png`), a copied file keeps its name. */
export function pastedName(file: { name: string; type: string }, taken: readonly string[]): string {
  if (file.name !== '' && !/^image\.\w+$/i.test(file.name)) return file.name;
  const subtype = file.type.split('/')[1] ?? 'png';
  const extension = subtype === 'jpeg' ? 'jpg' : subtype.split('+')[0];
  let number = 1;
  // The number is free whatever the extension.
  while (taken.some((name) => name.startsWith(`screenshot-${number}.`))) number++;
  return `screenshot-${number}.${extension}`;
}

/** Why the note cannot be sent yet, or null when it can. */
export function sendBlocker(note: string, files: readonly { type: string }[]): string | null {
  if (note.trim() !== '') return null;
  return files.some((file) => file.type.startsWith('image/')) ? 'Add a few words: what is wrong in the picture?' : 'Write a note to send.';
}

export function returnRequest(note: string, files: { name: string; content: string }[]): ReviewRequest {
  return { decision: 'return', note: note.trim(), ...(files.length > 0 && { files }) };
}

export function toBase64(bytes: Uint8Array): string {
  // In chunks: a whole file does not fit into the argument list of `fromCharCode`.
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

/** The refusal in words, for the task as the board shows it now. */
export function describeFailure(failure: ReviewFailure, state: TaskState): { title: string; text: string } {
  const { status, error } = failure;
  const title = failure.decision === 'accept' ? 'Not accepted.' : 'Not sent.';
  if (status === null) return { title: 'No answer from the board host.', text: 'Check the task state before trying again.' };
  if (status === 409) {
    // The browser may repeat a request whose answer was lost: the refusal then hides an earlier success.
    const words =
      state === 'IN_REVIEW'
        ? `${error ?? 'The board host answered 409.'} This request changed nothing.`
        : `The task is already ${state}, so this request changed nothing.`;
    return { title: 'Check the task.', text: `${words} An earlier try may already have recorded your decision: check the task.` };
  }

  const unknown = status >= 500;
  const words = error ?? (status === 413 ? 'The request is too large for the board host.' : `The board host answered ${status}.`);
  return { title, text: `${words} ${unknown ? 'Check the task state before trying again.' : 'Nothing was changed.'}` };
}
