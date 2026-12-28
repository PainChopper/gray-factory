# `T0094` — Task column scroll and the order of closed tasks

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0094_20261215-0305_CODER_board-lane-scroll.md`

## Summary

- `.lane-body` now has `max-height:420px` and vertical scrolling, like `.kcol-body`: a long column does not stretch the page.
- In `DONE` and `CANCELLED`, tasks go newest first by `updatedAt`, with equal time the larger number is higher. The other columns did not change.
- All three checks gave code 0, 22 of 22 tests. The page is built into `wwwroot` for LEAD's check.
- The appearance on the real database in the browser was not checked: that is LEAD's check.

## FAILED

- None. The new test first failed because the function did not exist yet, then passed.

## BLOCKED

- None.

## OUT_OF_SCOPE

- None.

## IMPLEMENTED

- The function `orderLaneTasks(state, tasks)` in `model.ts`: for `DONE` and `CANCELLED` it returns a copy sorted by `updatedAt` descending, then by number descending. For the other states it returns a copy in the original order. The input array does not change.
- `TaskLane.tsx` calls it before rendering the cards. The columns remain the same element with the same keys, so auto-refresh does not reset the scroll.
- One rule `.lane-body{max-height:420px;overflow-y:auto;padding-right:2px}` was added to `styles.css`. The height and padding are the same as in `.kcol-body`. Short columns do not change.
- A new Storybook story `TaskLane.stories.tsx`: `LongDone` with 188 tasks and `ShortInProgress`.

## FACTS

### Delivered

- The ordering function, the test and the scroll rule.
- The `TaskLane.stories.tsx` story with a long column.

### Files

- `../gray-factory-mcp/board/src/model.ts` — changed: added `orderLaneTasks` before `TicketDocuments`. Did not touch other people's changes in the file.
- `../gray-factory-mcp/board/src/model.test.ts` — created. Two tests for `DONE` and `CANCELLED` (order, equal time, input array) and one for the five other states.
- `../gray-factory-mcp/board/src/components/TaskLane.tsx` — changed: import and call of `orderLaneTasks`.
- `../gray-factory-mcp/board/src/components/TaskLane.stories.tsx` — created.
- `../gray-factory-mcp/board/src/styles.css` — changed: one line after `.lane-head`.
- `../gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — the build result, not in Git.

### ChecksRun

- `npm --prefix .../board test` → 22 passed, 0 failed, including the new `model.test.ts`.
- `npm --prefix .../board run build` → code 0, `index-B3lWpWdQ.js` and `index-BA4g5vYS.css` written to `wwwroot`.
- `dotnet build src/GrayFactory.Board -c Release` with `NUGET_PACKAGES=runtime/BUILD/nuget/` → 0 warnings, 0 errors.
- `git diff --stat -- board/package.json board/package-lock.json` before and after: the same, `board/package.json | 3 ++-`. That change was in the working copy before the ticket, there are no changes from T0094. `package-lock.json` did not change.
- A check that the test catches a violation of the order by a separate code mutation was not done. The test first failed without the function. Equal time and the immutability of the input are checked by explicit assertions.

## JUDGMENT

### IssuesAndRisks

- The "by number" order in the other columns depends on the order of tasks in the `/api/board` response. The function does not change it and does not guarantee it.
- The columns sit in `#lanes` with `overflow-x:auto`, the columns have their own 420 px. If on a screen with three or four tasks the height of the cards is more than 420 px, they will get a scroll too. This matches the ticket kanban.

### FollowUp

- `LEAD`: open the board on the LoadGen database and check the scrolling of `DONE` and the position of the selected task's tree.
