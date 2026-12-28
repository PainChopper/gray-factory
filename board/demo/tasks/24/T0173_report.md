# `T0173` — Acceptance from the board: fixes after review

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0173_20261223-0404_CODER_board-acceptance-review-fixes.md`

## Summary

The three defects from `T0171` are reproduced on the real host and fixed.

Two host tests are added: a body without `Content-Type` and deleting files on a command exception.

Checks passed: types, 61 page tests, 149 tests of `GrayFactory.Board.Tests`, Vite build, the reproduction and the previous `T0172` checks without failures.

The test instance `http://127.0.0.1:5188/` serves the new page, PID `6180` is the same, the test instance `state.db` is not changed. The owner needs to refresh the tab. There is no commit.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `Esc` after a return: the condition `draft.done === null` is removed. The form and confirmation close in the next round, full screen stays.
- Response 409: heading "Check the task.", the text says that this request changed nothing, and an earlier attempt may already have recorded the decision. The lead is not mentioned. The text changes for acceptance and for return, including while the board still shows `IN_REVIEW`.
- Old refusal: the task's `updatedAt` is remembered with it; when the task is in `IN_REVIEW` again with another `updatedAt`, the refusal is removed. The draft stays.
- Tests: a body without `Content-Type` does not change the task; on a command exception (a trigger in the trial database) the response is 500, no files remain.

## FACTS

### Delivered

- Fixes in `gray-factory-mcp/board/src/` and `tests/GrayFactory.Board.Tests/`.
- The updated test instance page in `BUILD/T0172/board/wwwroot/`: `assets/index-Bkt4upVz.js` added, `index.html` replaced last, its `.br` and `.gz` removed, the old `assets/` in place.

### Files

- `gray-factory-mcp/board/src/`: changed `review.ts`, `review.test.ts`, `useReviews.ts`, `components/ReviewBar.tsx`, `components/ReviewBar.stories.tsx`, `components/TaskDetail.tsx`.
- `gray-factory-mcp/tests/GrayFactory.Board.Tests/TaskReviewTests.cs` — changed.
- [repro.mjs](../../../BUILD/T0173/repro.mjs), [before the fix](../../../BUILD/T0173/repro-before.log), [after](../../../BUILD/T0173/repro-after.log).
- `BUILD/T0173/check.mjs` — a copy of the `T0172` check with another folder; `seed.py` — a copy with the path to the `T0172` server.

### ChecksRun

- Before the fix: `repro.mjs` on the real host (port 5189, a fresh trial database) — 9 failures, across all three defects; `npm test` — 1 failure on the new expectation of the 409 text ([log](../../../BUILD/T0173/test-before.log)). The two new host tests passed before the fix too: they close a coverage gap, not a defect.
- After the fix: `npm run typecheck`, `npm test` (61 of 61), `vite build --outDir BUILD/T0173/dist` — code 0: [typecheck](../../../BUILD/T0173/typecheck.log), [test](../../../BUILD/T0173/test.log), [vite](../../../BUILD/T0173/vite.log).
- `dotnet test tests/GrayFactory.Board.Tests` — 149 of 149: [log](../../../BUILD/T0173/dotnet-test.log).
- `repro.mjs` on the new page — 0 failures. A repeated request is imitated by substituting `fetch`, which sends the `POST` twice and returns the second response; a real connection break was not staged. The states between rounds were changed by the MCP server.
- The previous `T0172` checks on the new page — 0 failures: [log](../../../BUILD/T0173/check.log).
- `http://127.0.0.1:5188/` serves `index.html` and `assets/` byte for byte equal to the build; PID `6180` listens. The hash of the test instance `runtime/state.db` is the same before and after.
- My host, server and Edge are stopped, ports 5189 and 9372–9373 are free. `git status --short` of the repository by the list of files is the same as before the ticket.

## JUDGMENT

### IssuesAndRisks

- `dotnet test` rebuilt `bin/` and `obj/` in `src/` and `tests/`, that is, outside `WriteAllowlist` too. The sources there did not change.
- An open tab of the test instance keeps the old page until refreshed. The old `assets/` are kept, so it does not break.
- Storybook was not rebuilt: the ticket does not ask for it, the changed story was checked by the type check.
- A real `Ctrl+V` from the Windows clipboard was still not checked.

### FollowUp

- `LEAD`: ask the owner to refresh the test instance tab; the form height in a window of 800 waits for his answer.
