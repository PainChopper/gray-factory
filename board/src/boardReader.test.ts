import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoardReader } from './boardReader.ts';

/** A reader whose requests are answered by hand, in any order; `told` is what the page has heard. */
function bench() {
  const requests: { answer: (board: string) => void; fail: (failure: Error) => void }[] = [];
  const told: string[] = [];
  let loading = false;
  const refresh = createBoardReader<string>(() => new Promise((answer, fail) => requests.push({ answer, fail })), {
    onLoading: (on) => (loading = on),
    onBoard: (board) => told.push(board),
    onFailure: (message) => told.push(`failed: ${message}`),
  });
  return { requests, told, refresh, isLoading: () => loading };
}

const late = [
  { name: 'answer', end: (request: ReturnType<typeof bench>['requests'][number]) => request.answer('before the write') },
  { name: 'failure', end: (request: ReturnType<typeof bench>['requests'][number]) => request.fail(new Error('timeout')) },
];

for (const { name, end } of late) {
  test(`a late ${name} to an older request is dropped`, async () => {
    const { requests, told, refresh } = bench();
    const older = refresh();
    const latest = refresh(true);
    requests[1].answer('after the write');
    await latest;
    end(requests[0]);
    await older;
    assert.deepStrictEqual(told, ['after the write']);
  });

  test(`an early ${name} to an older request is dropped too`, async () => {
    const { requests, told, refresh } = bench();
    const older = refresh();
    const latest = refresh(true);
    end(requests[0]);
    await older;
    assert.deepStrictEqual(told, []);
    requests[1].answer('after the write');
    await latest;
    assert.deepStrictEqual(told, ['after the write']);
  });
}

test('a poll waits for the reading under way, a reading at once does not', async () => {
  const { requests, told, refresh } = bench();
  const first = refresh();
  await refresh();
  assert.equal(requests.length, 1);
  const second = refresh(true);
  assert.equal(requests.length, 2);
  requests[0].answer('old');
  requests[1].fail(new Error('no host'));
  await Promise.all([first, second]);
  assert.deepStrictEqual(told, ['failed: no host']);
  // A failure ends a reading as an answer does.
  const third = refresh();
  assert.equal(requests.length, 3);
  requests[2].answer('new');
  await third;
  assert.deepStrictEqual(told, ['failed: no host', 'new']);
});

test('the board is loading until every request has ended', async () => {
  const { requests, refresh, isLoading } = bench();
  const older = refresh();
  const latest = refresh(true);
  assert.equal(isLoading(), true);
  requests[1].answer('new');
  await latest;
  assert.equal(isLoading(), true);
  requests[0].answer('old');
  await older;
  assert.equal(isLoading(), false);
});
