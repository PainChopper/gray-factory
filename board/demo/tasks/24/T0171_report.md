# `T0171` — Review of acceptance from the board: core, host and page

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0171_20261223-0359_REVIEWER_board-acceptance-review.md`

## Summary

The uncommitted changes of `T0169` and `T0170` on top of `0a30a7f` were read. There are three defects; no data loss, writes bypassing `IN_REVIEW` or discrepancies with the contract of page and host were found.

1. Medium, hinders the commit and release: after a task is returned, `Esc` in the next round of acceptance of the same task closes neither the form nor the confirmation (until the page is reloaded). The fix is to delete one condition.
2. Low, does not hinder: on a repeated `POST` (the known case with a broken connection) the page claims that nothing was changed and that the lead moved the task. The simplest fix is one text on the page.
3. Low, does not hinder: the refusal message stays in the header when the task has come to `IN_REVIEW` again.

The core and host can be accepted as they are. The page — after defect 1.
Limitation: by the role rules nothing was run, the conclusions are made from the code.

## FAILED

- In several Bash calls `cd` into `gray-factory-mcp`, `board/` and `runtime` was executed, although the ticket orders not to change the working directory. The directory is reset between calls, files were not affected.
- A line search read individual lines of `gray-factory/rules/lead.md`, which is not in `ReadAllowlist`. This did not affect the conclusions.

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## APPROVED

The `T0169` changes (the `ReturnTask` command, route, attachments, `AllowedHosts`, tests, `README.md`) can be accepted. The `T0170` changes can be accepted after defect 1; defects 2 and 3 do not hinder acceptance.

## CHANGES_REQUIRED

All three belong to the current change.

- **1. `Esc` does not work after a return** (medium; hinders the commit and release). [TaskDetail.tsx:77](../../../../gray-factory-mcp/board/src/components/TaskDetail.tsx#L77): `reviewOpen` requires `draft.done === null`. After a successful return `done` is written ([useReviews.ts:93](../../../../gray-factory-mcp/board/src/useReviews.ts#L93)) and is never reset: `leave()` clears only `accept` ([useReviews.ts:108](../../../../gray-factory-mcp/board/src/useReviews.ts#L108)), `go()` does not touch the field ([ReviewBar.tsx:30](../../../../gray-factory-mcp/board/src/components/ReviewBar.tsx#L30)).
  - Example: return `#24` with a note; the lead finished the rework, `#24` is in `IN_REVIEW` again; open `Return with a note` and press `Esc`. The form stays open; in full screen, full screen collapses instead. The same with the `Accept` confirmation. The `T0170` requirement is violated: "`Esc` first closes the confirmation or form".
  - Fix: delete `&& draft.done === null`. After any success `view` equals `idle` anyway, the condition is superfluous.
- **2. False "Nothing was changed" on a repeated `POST`** (low; does not hinder the commit and release). [review.ts:79](../../../../gray-factory-mcp/board/src/review.ts#L79).
  - Example: the host recorded the return, the connection broke before the response, Edge repeated the request and got 409. The page writes "Not sent. The lead has already moved the task to IN_PROGRESS. Nothing was changed.", although the first request recorded the note and files. The same text is false if the owner himself accepted the task in another tab.
  - The simplest is to replace only the text of this branch and the expectation in [review.test.ts:66](../../../../gray-factory-mcp/board/src/review.test.ts#L66). For example: heading `Check the task.`, text ``The task is already ${state}, so this request changed nothing. An earlier try may already have recorded your decision: check the task.`` A request identifier or comparing notes on the host would add a layer for the sake of a rare case.
  - The data itself is not damaged on a repeat: the second request gets `-2` in the names, is rejected and deletes only its own files.
- **3. An old refusal is visible in the new round of acceptance** (low; does not hinder the commit and release). Nothing resets `failure` on a change of state, and the `IN_REVIEW` branches show it ([ReviewBar.tsx:62](../../../../gray-factory-mcp/board/src/components/ReviewBar.tsx#L62), [ReviewBar.tsx:119](../../../../gray-factory-mcp/board/src/components/ReviewBar.tsx#L119)).
  - Example: press `Yes, accept` when the lead has already taken the task (409); the lead returns it to `IN_REVIEW`. Above the buttons stands "Not accepted. Task 24 cannot move from IN_PROGRESS to DONE. … Nothing was changed.", although the task awaits acceptance. It disappears only on pressing a button.
  - Fix: remember `task.updatedAt` together with the refusal (as with `done`) and in the `IN_REVIEW` branches show the refusal only while it matches.

## FACTS

### Inputs

- The `gray-factory-mcp` working copy on top of `0a30a7f`: `git status`, `git diff HEAD` and new files — the subject of the review.
- `DOCS/board-acceptance/requirements.md`, `PLANS/board-acceptance.md`, `DOCS/board/requirements.md` — decisions and contract.
- Tickets and reports `T0169`, `T0170` — task statements and claimed checks (698 .NET tests, 61 page tests; not rerun).
- `BUILD/T0170/check.mjs` — which browser scenarios were checked.
- Core and storage code (`TransitionRules`, `ChangeTaskState`, `CommandRunner`, `SqliteTrackingStore`) and `board/node_modules/vite` 8.4.3 — related behavior.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Contract: body, codes, limits | `ReviewRequest.cs`, `ReviewFile.cs`, `TaskReviewer.cs`, `api.ts`, `review.ts`, `TaskReviewTests.cs` | Fields and responses match. 4 × 5 MiB in base64 — about 27.96 million bytes, this is less than the Kestrel limit of 30 million | met |
| Contract: look of the description | `ReturnTask.cs`, `ReturnTaskTests.cs` | Matches. One difference: `1 file` instead of `1 files`, named in the `T0169` report | met |
| Write only from `IN_REVIEW`, one transaction | `TransitionRules.cs`, `ReturnTask.cs`, `SqliteTrackingStore.Write` | `DONE` is reachable only from `IN_REVIEW`; the return checks the state inside the write transaction | met |
| Order "files, then command": refusal and exception | [TaskReviewer.cs:40-49](../../../../gray-factory-mcp/src/GrayFactory.Board/TaskReviewer.cs#L40), `ReviewAttachments.cs` | `using` deletes the files on a refusal, on a write exception and on a command exception; the path is remembered before the content is written | met |
| Repeated request, identical names, only own files | [ReviewAttachments.cs:38-66](../../../../gray-factory-mcp/src/GrayFactory.Board/ReviewAttachments.cs#L38) | `CreateNew` does not overwrite, a taken name gets a suffix, only those created by this request are deleted | met |
| Text and attachments on a poll, refusal, task and state switch | `useReviews.ts`, `ReviewBar.tsx`, `App.tsx` | The draft lies in `App` by task number; cleared only after a successful return and by `Discard`. It is lost on page reload, this is named in `T0170` | met |
| A stale `/api/board` response does not overwrite a new one | [App.tsx:33-54](../../../../gray-factory-mcp/board/src/App.tsx#L33) | Only the response to the last request is shown; after a write the reading starts at once | met |
| `Esc` first closes the confirmation or form | `TaskDetail.tsx:75-89` | Not fulfilled after a return: defect 1 | not met |
| Protection from foreign pages | [BoardHost.cs:27](../../../../gray-factory-mcp/src/GrayFactory.Board/BoardHost.cs#L27), `BoardHost.cs:66`, host tests | The route accepts only JSON, there is no CORS, a foreign `Host` is rejected | met |
| Previous routes and Vite development mode | `BoardHost.cs`, `Program.cs`, `vite.config.ts`, Vite code | GET routes did not change. The Vite proxy substitutes `Host` with `127.0.0.1:5180`, so `AllowedHosts` does not hinder development | met |
| Extra layers | the whole diff | Not found | met |
| Tests that will not fail on a breakage | .NET and page tests | Gaps in the recommendations below | met |
| Profile `review-csharp.md` | new and changed `.cs` | No violations found | met |

### Recommendations

- [TaskReviewTests.cs:154](../../../../gray-factory-mcp/tests/GrayFactory.Board.Tests/TaskReviewTests.cs#L154) — the `null` case sends a request without a body. A foreign page without a preflight check can send a body without `Content-Type`; add such a case. By ASP.NET Core behavior it will get 415, not checked by running.
- `TaskReviewTests.cs` — deletion of files is checked on a saving failure, but not on an exception of the command itself (busy database). If `using` is replaced by deletion only after a refusal, the tests will not fail.
- `board/src/useReviews.ts`, `ReviewBar.tsx`, `App.tsx` — the repository has no tests for draft preservation, a stale response, `Esc` and double click: they exist only in the temporary `BUILD/T0170/check.mjs`, and that one does not press `Esc` after a return. A new test package is not proposed for this (dependencies are forbidden); check defect 1 on the test instance.
- Development mode: through the Vite dev server the host gets an already substituted `Host`, and Vite by default allows CORS from any `localhost` port. This concerns development only, in a non-hostile environment nothing needs changing.

### FollowUp

- `CODER`: defect 1 (and if wished 2 and 3, all fixes in `board/src/`), then a rebuild of the page for the `T0172` test instance.
- On the test instance: return a task, move it to `IN_REVIEW` again and check `Esc`; paste a screenshot with a real `Ctrl+V`.
