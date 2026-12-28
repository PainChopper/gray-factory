import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_FILE_BYTES,
  admitFiles,
  describeFailure,
  formatSize,
  pastedName,
  returnRequest,
  sendBlocker,
  toBase64,
} from './review.ts';

const file = (name: string, size = 10, type = '') => ({ name, size, type });
const names = (files: { name: string }[]) => files.map((f) => f.name);

test('attachments: up to 4 files of 5 MiB each, the rest is named with the reason', () => {
  const big = file('demo.mp4', MAX_FILE_BYTES + 1);
  const result = admitFiles(2, [file('a', MAX_FILE_BYTES), big, file('b'), file('c')]);

  assert.deepStrictEqual(names(result.accepted), ['a', 'b']);
  assert.deepStrictEqual(result.rejected, [
    'demo.mp4 is 5.1 MB. The limit is 5 MB per file.',
    'c. A note takes up to 4 files.',
  ]);
});

test('a pasted screenshot gets the first free number; a pasted file keeps its own name', () => {
  assert.strictEqual(pastedName(file('image.png', 1, 'image/png'), []), 'screenshot-1.png');
  assert.strictEqual(pastedName(file('', 1, 'image/jpeg'), ['screenshot-1.png']), 'screenshot-2.jpg');
  assert.strictEqual(pastedName(file('image.png', 1, 'image/png'), ['screenshot-2.png']), 'screenshot-1.png');
  assert.strictEqual(pastedName(file('report.pdf', 1, 'application/pdf'), []), 'report.pdf');
});

test('what can be sent: a note that is not blank, with or without files', () => {
  const picture = [file('p.png', 1, 'image/png')];
  assert.strictEqual(sendBlocker('  \n', []), 'Write a note to send.');
  assert.strictEqual(sendBlocker('', picture), 'Add a few words: what is wrong in the picture?');
  assert.strictEqual(sendBlocker('', [file('a.log')]), 'Write a note to send.');
  assert.strictEqual(sendBlocker('fix it', picture), null);
});

test('the return request is the one of the contract', () => {
  assert.deepStrictEqual(returnRequest('  fix it \n', []), { decision: 'return', note: 'fix it' });
  assert.deepStrictEqual(returnRequest('fix', [{ name: 'a.txt', content: 'aGk=' }]), {
    decision: 'return',
    note: 'fix',
    files: [{ name: 'a.txt', content: 'aGk=' }],
  });
});

test('file content is base64 of its bytes, also past one chunk', () => {
  const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
  const decoded = Uint8Array.from(atob(toBase64(bytes)), (c) => c.charCodeAt(0));
  assert.deepStrictEqual(decoded, bytes);
});

test('sizes are written in B, KB and MB', () => {
  assert.deepStrictEqual([12, 214 * 1024, 48 * 1024 * 1024].map(formatSize), ['12 B', '214 KB', '48 MB']);
});

test('a refusal is told in words', () => {
  const failure = (status: number | null, error: string | null) => ({ decision: 'return' as const, status, error });
  // A 409 may answer a repeated request: the first one may have recorded the decision, and nothing tells who moved the task.
  const retry = 'An earlier try may already have recorded your decision: check the task.';
  assert.deepStrictEqual(describeFailure(failure(409, 'x'), 'IN_PROGRESS'), {
    title: 'Check the task.',
    text: `The task is already IN_PROGRESS, so this request changed nothing. ${retry}`,
  });
  assert.strictEqual(describeFailure(failure(409, 'Task 5 is DONE.'), 'IN_REVIEW').text, `Task 5 is DONE. This request changed nothing. ${retry}`);
  assert.deepStrictEqual(describeFailure(failure(400, 'The note does not fit.'), 'IN_REVIEW'), {
    title: 'Not sent.',
    text: 'The note does not fit. Nothing was changed.',
  });
  assert.strictEqual(describeFailure(failure(413, null), 'IN_REVIEW').text, 'The request is too large for the board host. Nothing was changed.');
  assert.deepStrictEqual(describeFailure(failure(null, null), 'IN_REVIEW'), {
    title: 'No answer from the board host.',
    text: 'Check the task state before trying again.',
  });
  assert.strictEqual(describeFailure({ decision: 'accept', status: 500, error: null }, 'IN_REVIEW').text, 'The board host answered 500. Check the task state before trying again.');
  assert.strictEqual(describeFailure({ decision: 'accept', status: 400, error: 'x' }, 'IN_PROGRESS').title, 'Not accepted.');
});
