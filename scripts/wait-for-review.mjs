// Waits until a task leaves IN_REVIEW on the board, prints its new state and exits.
// Usage: node wait-for-review.mjs <BOARD_URL> <task number>

import { setTimeout as sleep } from 'node:timers/promises';

const [boardUrl, taskNumber, ...rest] = process.argv.slice(2);

async function readState() {
  const url = `${boardUrl.replace(/\/+$/, '')}/api/board`;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { tasks } = await response.json();
  // null: the board answered, but has no such task.
  return tasks.find((task) => task.id === Number(taskNumber))?.state ?? null;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function main() {
  if (rest.length > 0 || !/^https?:\/\//.test(boardUrl ?? '') || !/^[1-9]\d*$/.test(taskNumber ?? '')) {
    return fail('Usage: node wait-for-review.mjs <BOARD_URL> <task number>');
  }

  let state;
  try {
    state = await readState();
  } catch (error) {
    return fail(`Cannot read the board at ${boardUrl}: ${error.cause?.message || error.cause?.code || error.message}`);
  }

  while (state === 'IN_REVIEW') {
    await sleep(3_000);
    try {
      state = await readState();
    } catch {
      // The board answered before: wait until it is back.
    }
  }

  if (state === null) return fail(`Task #${taskNumber} is not on the board at ${boardUrl}`);
  console.log(`Task #${taskNumber}: ${state}`);
}

await main();
