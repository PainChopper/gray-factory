# `T0076` — Owner's board: viewing a ticket and report in a window

Role: `CODER`
Task: `3`
SourceTicket: `MAIL/CODER/IN/T0076_20261214-2246_CODER_board-ticket-viewer.md`

The paths `src/...`, `tests/...`, `board/...` are relative to the product directory `gray-factory-mcp/`; `RUNLOGS/`, `MAIL/` — relative to `RUNTIME_ROOT`.

## Summary

- A change by the owner in the course of the work (from LEAD): instead of a panel on the right — a modal window over the board with a "Full screen" button (to full screen and back). "Ticket" and "Report" tabs, closing by the cross and `Esc`, the board behind the window is dimmed. Everywhere the ticket says "panel on the right", a window was done.
- Host: a new route `GET /api/tickets/{ticketId}/documents` (read only; POST, PUT, PATCH, DELETE give 405). Reads the ticket file by `ticketPath` from the database and the report `MAIL/<ROLE>/OUT/<TicketId>_*_<ROLE>_*_report.md`, only inside `MAIL/`.
- Page: a click on a ticket in role blocks, in task tickets and in tickets without a task opens the window; Markdown through `react-markdown` and `remark-gfm`, raw HTML is not executed. For a ticket without a report "No report yet." is visible.
- Storybook: `Board/TicketDialog` — ticket tab, report tab, full screen, without a report, without a ticket file, loading, error.
- Checks: build 0 errors and 0 warnings; tests hook 21, server 80, core 158, host 34 (12 previous and 22 new), all pass; type check, `npm run build`, `npm run build-storybook` without errors. The host on the lab database was checked on port 5181; the host is stopped, no commits.
- Deviation from the ticket's expectation: the T0074 report has no tables, so I checked table rendering on the T0040 report (9 tables) and in the Storybook story.
- Added an optional host argument `--port` (default 5180), because port 5180 is taken by the owner's board.

## FAILED

- The first three attempts to check the page through a script in the browser failed: I was looking for the string `T0074` where it was not (another task was selected, closed tickets are hidden). The cause is my check, not the product; after selecting task #1 the window opened.

## BLOCKED

none

## OUT_OF_SCOPE

- The same question about strict database reading as in T0074: the host opens the database at startup through `SqliteTrackingStore.Open`.
- `ReadAllText` on a file that another process is writing at that moment will give a 500 from the host; there is no handling, it has not occurred so far.
- In the tables and ticket cards of the page (outside the window) a horizontal page scroll appears on a narrow screen (visible in a screenshot of an 800 px window); I did not touch it.

## IMPLEMENTED

- Documents route: the number is validated by `^T[0-9]{4}$` (otherwise 400); an unknown ticket — 404; no ticket file, no path (a new ticket) or a path outside `MAIL/` — `hasTicket: false` and empty text; no report — `hasReport: false`. If there are several reports, the last by name is taken. The role for the report directory is taken from the database, not from the request.
- Host tests (`TicketDocumentsTests`, 22 cases on a temporary database and directory): a ticket with a report; without a report; a foreign ticket's report and another role's report are not taken; without a ticket file; a new ticket without a path; an unknown number; 8 invalid numbers, including `..` and `..%2F..%2Fstate.db`; 4 paths outside `MAIL/` (`state.db`, `MAIL/../state.db`, `../outside.md`, `MAILBOX/T0001.md`) written directly into the database; 4 write methods give 405.
- Page: the components `TicketDialog`, `Markdown`; `TicketCard` and `TicketRow` became clickable (mouse, `Enter`, space); `onOpen` is passed through `RoleBox`, `TaskDetail`, `UnassignedTickets`, `TicketTable`; `App` holds the open number and loads documents with request cancellation; the type `TicketDocuments` and `fetchDocuments`. Window style: dark base, sea wave, the Markdown look close to GitHub.
- `BoardHost.Build` got the parameter `runtimeRoot`; `BoardArguments` — `Port`; `Program.cs` assembles the address `http://127.0.0.1:<port>` (loopback only).

## FACTS

### Delivered

- Route `GET /api/tickets/{ticketId}/documents`, response 200 (JSON): `ticketId`, `role`, `name`, `state`, `hasTicket`, `ticketPath`, `ticketText`, `hasReport`, `reportPath`, `reportText`; paths relative to `RUNTIME_ROOT`, with `/`; missing text — `null`. Errors: 400 `{"error":...}` for an invalid number, 404 `{"error":...}` for an unknown one.
- Added npm packages: `react-markdown` 10.1.0 and `remark-gfm` 4.0.1 (in `package.json` `^10.1.0` and `^4.0.1`, plus their dependencies in `package-lock.json`). No other npm packages or NuGet packages.
- Check port: 5181 (5180 is taken by the owner's process, I did not touch it). Launch: `GrayFactory.Board.exe --runtime-root runtime --port 5181`.

### Files

- Created: `src/GrayFactory.Board/TicketDocumentReader.cs`, `TicketDocuments.cs`, `DocumentsResult.cs`, `DocumentsOutcome.cs`; `tests/GrayFactory.Board.Tests/TicketDocumentsTests.cs`; `board/src/components/TicketDialog.tsx`, `TicketDialog.stories.tsx`, `Markdown.tsx`.
- Changed: `src/GrayFactory.Board/BoardHost.cs`, `BoardArguments.cs`, `Program.cs`; `tests/GrayFactory.Board.Tests/BoardHarness.cs`; `board/package.json`, `package-lock.json`; `board/src/App.tsx`, `api.ts`, `model.ts`, `styles.css`; `board/src/components/RoleBox.tsx`, `TaskDetail.tsx`, `TicketCard.tsx`, `TicketRow.tsx`, `TicketTable.tsx`, `UnassignedTickets.tsx`.
- `RUNLOGS/T0076_20261214-2251_CODER_board-ticket-viewer_log.txt` — the log: build, tests, type check, page and Storybook builds, requests to the host on the lab database, exit codes.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (`NUGET_PACKAGES` = `BUILD/nuget/`) → 0 warnings, 0 errors.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` → hook 21, server 80, core 158, host 34; all pass.
- In `board/` (`npm_config_cache` = `BUILD/npm-cache/`): `npm run typecheck`, `npm run build`, `npm run build-storybook` → without errors.
- Host from the working copy on the lab database, port 5181: `T0074` → 200, ticket 7603 characters, report `MAIL/CODER/OUT/T0074_20261214-2228_CODER_board-read-host_report.md`; `T0076` → 200, there is a ticket, `hasReport: false` (the report was not yet saved); `T9999` → 404; `T00x1` and `..%2F..%2Fstate.db` → 400; `..` → 404 (the route did not match); POST, PUT, DELETE → 405.
- Page on 5181 in the built-in browser: a click on `T0076` in the `CODER` block opens the window; a click on the `T0074` row in task #1 opens the report tab with the path; `Full screen` switches the class `dialog` and `dialog full` there and back; `Esc` closes; for the `T0040` report 9 tables are rendered; the `<script>` tag does not appear in the window. I looked at screenshots of the window, did not save them to files. The host is stopped (process 3080); there are no listeners on 5181 and 6006.
- `git -C gray-factory-mcp status --short -uall` → only paths from the `WriteAllowlist` are changed and created (the list in `Files`).

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: I did not open Storybook with my eyes (did not run the dev server), the stories are only built; the window was checked on the real page.
- `UNCHECKED`: the tests of a path outside `MAIL/` were not checked by a deliberate violation (for example, weakening the prefix check); they pass, their sensitivity is not shown.
- `UNCHECKED`: `Esc` was checked by a `keydown` event on `window`, not by a real key press.
- Symbolic links (symlinks) inside `MAIL/` to a file outside `MAIL/` are not recognized by the path check (only paths are compared, not link targets). For the lab, where only agents write to the directory, the risk is small.
- A table that is very wide in the Markdown window scrolls inside the window; code does not wrap by words.
- The window loads documents anew on each opening; there is no cache.

### FollowUp

- `LEAD`: accept the report; decide whether `TESTER` and `REVIEWER` are needed. Publishing to `D:/.DEV/gray-factory-2/board` and restarting the owner's board on 5180 needs a separate ticket (excluded in this one).
- Owner or `LEAD`: whether recording changes (accept, return, cancel) is needed — the next step from `DOCS/board/requirements.md`.
