// Waits until a task leaves IN_REVIEW on the board, prints its new state and, if the owner returned it, the remark, and exits.
// Usage: node wait-for-review.mjs <BOARD_URL> <task number>

import { setTimeout as sleep } from 'node:timers/promises';

const [boardUrl, taskNumber, ...rest] = process.argv.slice(2);

async function readTask() {
  const url = `${boardUrl.replace(/\/+$/, '')}/api/board`;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { tasks } = await response.json();
  // null: the board answered, but has no such task.
  return tasks.find((task) => task.id === Number(taskNumber)) ?? null;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function main() {
  if (rest.length > 0 || !/^https?:\/\//.test(boardUrl ?? '') || !/^[1-9]\d*$/.test(taskNumber ?? '')) {
    return fail('Usage: node wait-for-review.mjs <BOARD_URL> <task number>');
  }

  let task;
  try {
    task = await readTask();
  } catch (error) {
    return fail(`Cannot read the board at ${boardUrl}: ${error.cause?.message || error.cause?.code || error.message}`);
  }

  while (task?.state === 'IN_REVIEW') {
    await sleep(3_000);
    try {
      task = await readTask();
    } catch {
      // The board answered before: wait until it is back.
    }
  }

  if (task === null) return fail(`Task #${taskNumber} is not on the board at ${boardUrl}`);
  console.log(`Task #${taskNumber}: ${task.state}`);

  // An older return has an earlier time than the last move; a board of an older version sends no returns.
  const lastReturn = task.returns?.[0];
  if (lastReturn?.at === task.updatedAt) console.log(lastReturn.note);
}

await main();
