# `T0169` — Acceptance from the board: return command and write route

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0169_20261223-0342_CODER_board-acceptance-host.md`

## Summary

The board host accepts a task and returns it with a note and attachments: the core command `ReturnTask` and the route `POST /api/tasks/{taskId}/review` are added.
Solution build — 0 warnings, all 698 tests passed.
There is no migration, I did not change the MCP server and the page, there is no commit.
One clarification to the contract: with one file the first line says `· 1 file`, not `· 1 files`.
With the real page (`T0170`) and on a live board the route was not checked.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `set_task_description` replaces the description as a whole, so the lead may erase the owner's note. The `lead.md` fixes from the plan (order of work, item 4) close this; add them together with the release or earlier.

## IMPLEMENTED

- `ReturnTask`: a task not in `IN_REVIEW` is rejected with `INVALID_TRANSITION`; the state, description and journal row `STATE_CHANGED` are written in one transaction. A description longer than 2000 characters or an empty note — `INVALID_ARGUMENT`, nothing changes.
- Acceptance goes through the existing `ChangeTaskState`; both decisions are recorded with client `owner` and session `null`.
- The route per the plan's contract: responses 200, 400, 404, 409 with a body `{code, error}`; up to 4 files of 5 MB.
- Files are saved into `MAIL/LEAD/IN/` before the command and do not overwrite existing ones (`-2`, `-3`). On a refusal or exception only the files of this request are deleted.
- From an attachment name only the file name is taken, without invalid and control characters. The name without extension is cut to 80 characters, an extension longer than 16 characters is not treated as an extension; an empty name is replaced with `file`.
- `AllowedHosts` = `127.0.0.1;localhost`; CORS is not enabled, there are no tokens and no `Origin` check.
- `README.md` (new section `Board`) and the comment of `BoardHost` no longer call the board read only.

## FACTS

### Delivered

- The return command, the write route, saving attachments, the host name restriction, core and host tests.

### Files

Paths relative to `gray-factory-mcp/`.

- Created: `src/GrayFactory.Tracking/Commands/ReturnTask.cs`; in `src/GrayFactory.Board/` — `TaskReviewer.cs`, `ReviewAttachments.cs`, `ReviewRequest.cs`, `ReviewFile.cs`.
- Created tests: `tests/GrayFactory.Tracking.Tests/ReturnTaskTests.cs`, `tests/GrayFactory.Board.Tests/TaskReviewTests.cs`, `tests/GrayFactory.Board.Tests/FixedTimeProvider.cs`.
- Changed: `src/GrayFactory.Board/BoardHost.cs` (accepts `ITrackingStore` instead of `ITrackingReader`), `tests/GrayFactory.Board.Tests/BoardHarness.cs` (optional clock), `README.md`.

### ChecksRun

- Tests were written before the code; the first build did not pass because `ReturnTask` did not exist yet. Host tests were not run separately before the code, instead a breakage check was done (below).
- `dotnet build GrayFactory.Mcp.slnx -c Release` → 0 warnings, 0 errors (`NUGET_PACKAGES` = `runtime/BUILD/nuget`).
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` → code 0: `Board` 147, `Tracking` 336, `Mcp.Server` 117, `AntiGravityHook` 61, `ClaudeCodexHook` 37; no failures.
- Breakage check: `AllowedHosts` and file deletion temporarily removed → 6 host tests failed (foreign `Host`, refusals, failure while saving). The code restored, then the full build and tests repeated.
- `git -C <repository> status --short` → besides the files of this ticket only files in `board/` are changed and created (that is `T0170`).
- Live boards and live `state.db` were not touched, `npm` was not run.

## JUDGMENT

### IssuesAndRisks

- The contract writes ` · N files`; for one file `1 file` was chosen. If the literal form is needed — a fix in one line of `ReturnTask` and in the test.
- The time in the file name and in the first line of the description is taken by two separate clock calls: at a minute boundary they may differ by a minute.
- Refusals before the handler (not JSON, broken JSON or base64, too large body) come without `code`, the page needs a general error text.
- The 500 response on a busy database was not specifically checked; a failure while saving a file gives 500 and is checked by a test.

### FollowUp

- `LEAD`: hand over to review together with `T0170`, then build a test instance and check the page with this host.
