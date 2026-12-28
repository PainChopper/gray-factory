# `T0075` — Checking the owner's board: the snapshot, the page and Storybook on the lab database

Role: `TESTER`
Task: `1`
SourceTicket: `MAIL/TESTER/IN/T0075_20261214-2229_TESTER_board-read-check.md`
TestedVersion: `working copy of gray-factory-mcp, branch main, base commit ff7be4a; changes are not committed (the list is in the log: 2 changed files and 42 new paths, the same before and after the check). Checked were the page build in wwwroot and Storybook from board/ in the state CODER left in T0074.`

## Summary

The host `GrayFactory.Board` was started from the working copy on the lab database (`--runtime-root runtime`), it listens only on `127.0.0.1:5180`. All checks from `Checks` passed: `GET /api/board` returns 200 JSON, the numbers of tasks and tickets in the snapshot match the answers of the read tools of the `gray-factory` server for every state, for tasks and for tickets without a task. The page and its script are served with 200, `POST`, `PUT`, `PATCH`, `DELETE` on `/api/board` answer 405. Storybook on 6006 returns 200 and `index.json` has all five expected story groups. After the check there are no listeners on 5180 and 6006, `git status` matches the state before the check.

Limits of the check: the page and Storybook were checked by HTTP answers and contents, not by eye in a browser (`Checks` declares no such step); stories were not opened one by one; the snapshot check was done in one pass, there was no discrepancy, a repeated snapshot was not needed.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- At the first launch of `dotnet run` the command ran from a background process without a preliminary `npm run build`; the page was served from the already built `wwwroot`, so the page build was not re-checked in this check. This is not a defect, but a note: if the page changes, after `npm run build` a rebuild of the host is needed (as said in T0074, `FACTS`).
- The `ticketsByTask` view of the snapshot and the common ticket list are read by independent requests (CODER noted this in `IssuesAndRisks`). No discrepancies arose in this run, but with active writing into the database this is possible; the risk assessment is in `JUDGMENT`.

## PASS

Initial conditions: the lab database is live, open sessions work in it. Ports 5180 and 6006 are free before the launch. The host was started with the command `NUGET_PACKAGES=runtime/BUILD/nuget/ dotnet run --project gray-factory-mcp/src/GrayFactory.Board -c Release -- --runtime-root runtime`. Expected and received: 200, `application/json; charset=utf-8`.

- `GET http://127.0.0.1:5180/api/board` → 200, JSON. The snapshot (`generatedAt` 2026-12-15T01:30:38Z, `databasePath` points to `runtime/state.db`) is saved in the session scratchpad (`snapshot1.json`). The response body is in the log.
- Tasks by seven states (snapshot ↔ `list_tasks`): NEW 0 ↔ 0; IN_PROGRESS 1 ↔ 1 (task 1); PAUSED 0 ↔ 0; BLOCKED 0 ↔ 0; IN_REVIEW 0 ↔ 0; DONE 0 ↔ 0; CANCELLED 0 ↔ 0. Total tasks 1 ↔ 1.
- Tickets by five states (snapshot ↔ `list_tickets`): NEW 0 ↔ 0; IN_PROGRESS 1 ↔ 1 (T0075); DONE 72 ↔ 72; REJECTED 0 ↔ 0; CANCELLED 2 ↔ 2 (T0018, T0035). Total 75 ↔ 75.
- Tickets of task 1 (`ticketsByTask["1"]` ↔ `list_task_tickets(1)`): 11 ↔ 11, the same set T0065…T0075.
- Tickets without a task: snapshot 64 ↔ server 75 − 11 = 64.
- `GET http://127.0.0.1:5180/` → 200, `text/html`; the answer has `<script src="/assets/index-D7L-oASj.js">` and `<link href="/assets/index-C2QDZqAY.css">`. `GET /assets/index-D7L-oASj.js` → 200 `text/javascript`; `GET /assets/index-C2QDZqAY.css` → 200 `text/css`.
- `POST http://127.0.0.1:5180/api/board` → 405. Additionally `PUT`, `DELETE`, `PATCH` → 405.
- Listening address: `netstat -ano` shows `127.0.0.1:5180 LISTENING` and not a single `0.0.0.0:5180` or external address.
- `GET http://127.0.0.1:6006/` (Storybook) → 200, `text/html`.
- `GET http://127.0.0.1:6006/index.json` → 200, `application/json`. Stories by group: `Board/TaskCard` 10, `Board/TicketCard` 4, `Board/TicketRow` 6, `Board/RolePlate` 2, `Board/AgeFrame` 2. All five groups from `Checks` are present.
- After the check: `taskkill /PID 40732 /T /F` (host) and `taskkill /PID 33728 /T /F` (Storybook) → SUCCESS; `netstat` on 5180 and 6006 shows no listeners.
- `git -C gray-factory-mcp status --short -uall` before and after the check: the same output of 44 lines (comparison of the files `status_before.txt` and `status_after.txt` in scratchpad).

## FAIL

- none

## FACTS

### Delivered

- Check log with commands, output and codes: `runtime/RUNLOGS/T0075_20261214-2230_TESTER_board-read-check_log.txt`. It also has the full `/api/board` answer and a summary of every check.
- Host stdout: `runtime/RUNLOGS/T0075_20261214-2230_TESTER_board-read-check_host_stdout.txt`.
- Storybook stdout: `runtime/RUNLOGS/T0075_20261214-2230_TESTER_board-read-check_storybook_stdout.txt`.

### ChecksRun

- State before the check: `netstat -ano` for 5180 and 6006 is empty; `git status` 44 lines (saved in scratchpad).
- Host launch in the background, port 5180 began listening after 3 s (PID 40732, a child GrayFactory.Board.exe of process 20000).
- HTTP checks of the host: `GET /api/board` (200, JSON), `GET /` (200, html), `GET /assets/...js` and `.css` (200), `POST`/`PUT`/`PATCH`/`DELETE /api/board` (405).
- The snapshot was recorded once; then the `gray-factory` read tools: `list_tasks` for seven states, `list_tickets` for five states (for DONE, REJECTED, CANCELLED, NEW, IN_PROGRESS), `list_task_tickets(1)`. Read only, the changing tools were not called.
- Host stop: `taskkill /PID 40732 /T /F` → SUCCESS.
- Storybook launch: `npm --prefix gray-factory-mcp/board run storybook` with `npm_config_cache` = `runtime/BUILD/npm-cache/`; port 6006 began listening after 4 s (PID 33728). `/` and `/index.json` were checked.
- Storybook stop: `taskkill /PID 33728 /T /F` → SUCCESS.
- Repeated server readings were not needed: the snapshot and the tools matched the first time.

### EvidenceAndArtifacts

- `RUNLOGS/T0075_20261214-2230_TESTER_board-read-check_log.txt` — commands, output, response codes, cross-check summary.
- `RUNLOGS/T0075_20261214-2230_TESTER_board-read-check_host_stdout.txt` and `..._storybook_stdout.txt` — process output.
- The snapshot and the `index.json` list are saved in the session scratchpad (`snapshot1.json`, `sb_index.json`), the copy in the log is incomplete: the full `/api/board` answer is included in the log entirely.

## JUDGMENT

### ResultBasis

- All numbers of the snapshot matched the server's answers in all three groups (tasks, tickets by states, tickets by tasks). The match was obtained in one pass: between the snapshot and the server reads there were no writes into the database, judging by `updatedAt` of T0075 (01:30:10 UTC, earlier than the snapshot 01:30:38 UTC). This confirms that the host reads the same database as the `gray-factory` server.
- The 405 answers to `POST`/`PUT`/`PATCH`/`DELETE` and the absence of an external listening address confirm that the host does not accept writes and is available only locally.
- The page and Storybook answer and serve the expected resources; this is not enough for the conclusion "the page shows data in the look of mockup 6", it is outside `Checks`.

### ScopeCompliance

- Product files, the database and commits were not changed: `git status` before and after is the same, the log has no write commands. Only own processes were stopped (PID 40732 and 33728). `git reset`, `git clean`, `git stash` and `git checkout -- <path>` were not run. The working directory was not changed: all commands with absolute paths.
- The host opened the database through `SqliteTrackingStore.Open` (as said in T0074, `OUT_OF_SCOPE`). The tester did not check whether it wrote anything into the database or WAL files; the tester made no "file did not change" check.

### IssuesAndRisks

- Changes in the database between my snapshot and the server reads did not happen in this run; checking separately the scenario "numbers diverge under active writing" was not required and was not done.
- An open question: strict reading of the database by the host is not implemented (T0074, `OUT_OF_SCOPE`). The check did not touch this risk.
- Not checked in a browser: the visual look of the page, the "Refresh" button, rendering of the Storybook stories one by one.

### FollowUp

- `LEAD`: the check shows that the board returns correct numbers and does not accept writes. If visual acceptance is needed, the owner or a `TESTER` in a separate ticket opens `http://127.0.0.1:5180/` and `http://127.0.0.1:6006/` and compares the look with mockup 6.
- A decision of the owner or `LEAD`: whether a strictly read-only database mode is needed for the host (T0074, `OUT_OF_SCOPE`).
