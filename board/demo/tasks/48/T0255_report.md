# `T0255` — The new board is released to all three live boards

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0255_20261228-0744_CODER_board-release-1228.md`

## Summary

The three live boards run from `board-0005` with build `8818105` on their former ports with their own databases: lab 5186 (PID 4156), LoadGen 5182 (PID 28476), cryptan-one 5180 (PID 62700).
The replacement went through the first time, no rollback was needed.
Downtime 16.17 s (the previous release — 3.6 s). First response after start: lab 1.68 s, cryptan-one 11.91 s, LoadGen 14.32 s; repeated requests — 0.02–0.08 s.
The checks on the live boards passed: the protective headers are sent, there are no errors or warnings in the console, tasks and tickets are the same before and after.
The former build is kept in `ARCHIVE/board-0005-5b38f81/`, the return procedure is recorded in `DOCS/connections.md`.
The databases were not opened directly, foreign processes were not stopped, there are no commits or push.
The cause of the long first response of two boards is not established.
For the owner: refresh the open board tabs.

## FAILED

- The first run of my command checking the trial board did not record the result: the PowerShell variable `$r` overwrote `$R` (case is not distinguished), and the log path became wrong. The trial process was stopped. The variables were renamed, the repeated run passed. The product and the live boards were not affected.

## BLOCKED

none

## OUT_OF_SCOPE

- The first response of `GET /api/board` after starting the new build: 11.9 s on cryptan-one and 14.3 s on LoadGen against 1.5–1.8 s in `T0205`. This lengthens the downtime at every restart. `HYPOTHESIS`: cold reading of the `MAIL/` files when building the indexes of links and report sections; not checked. It is worth measuring a repeated restart as a separate assignment.

## IMPLEMENTED

- The page is built and the board is published from `8818105` to `BUILD/T0255/publish/`.
- Before the replacement the new build was started on port 5194 with a temporary database (a copy of the `T0248` test database) and sent the headers from `T0248`; the process (PID 40720) was stopped.
- The contents of `D:/.DEV/gray-factory-core/board-0005/` are replaced with the new build (23 files differed), the three boards are started hidden with the former arguments.
- `DOCS/connections.md`: the build number, what is new in it, the procedure for returning to `5b38f81`; `0759cc3` moved to the earlier builds.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `8818105` (`index-DNrQL6RL.js`, `index-CCs3RCuZ.css`).
- The former build: `ARCHIVE/board-0005-5b38f81/`, 57 files, the hashes matched the folder before the replacement.
- The return procedure: the "Boards" section in [connections.md](../../../DOCS/connections.md).
- A screenshot of the live board 5186 with the foreign ticket `T0122` and the folder of task 10 (T0255_5186_foreign-ticket-folder.png) ("Fit" zoom, the cards are small) and of the 5186 task kanban (T0255_5186_kanban.png).

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (copy before the edit — `BUILD/T0255/connections.before.md`).
- Created: `ARCHIVE/board-0005-5b38f81/`; `BUILD/T0255/` (publication, scripts, temporary database, `GET /api/board` responses before the replacement, Edge profiles); `RUNLOGS/T0255_*`.
- Build results in `gray-factory-mcp/` ignored by Git.

### ChecksRun

- Before the build `HEAD` = `8818105`, the working copy clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0; Vite warns that the bundle is larger than 500 kB — [log](../../../RUNLOGS/T0255_build_log.txt). Tests were not repeated, per the ticket.
- Trial board: `/`, `/api/board`, 404 — `frame-ancestors 'none'`; the files `pic.png` and `script.svg` — also `sandbox` and `nosniff` — [log](../../../RUNLOGS/T0255_trial_log.txt).
- `swap3.ps1 -CheckOnly`: PID 49036, 31576, 23840, command lines and ports matched, `board-0005` is equal to `BUILD/T0205/publish/` — [log](../../../RUNLOGS/T0255_checkonly_log.txt). Replacement — [log](../../../RUNLOGS/T0255_swap_log.txt), the stop began at 07:46:28.662 by the machine clock.
- `BUILD/T0255/verify.py` (only `GET`): on the three boards `GET /api/board` → 200, own database; `index.html` and both `assets/` files are equal to the new build; the page has `frame-ancestors 'none'`, a picture from runtime — `sandbox` and `nosniff` — [log](../../../RUNLOGS/T0255_live_log.txt).
- Tasks / tickets before and after are the same, there are no changed records: 5186 — 55 / 255, 5182 — 69 / 831, 5180 — 40 / 705.
- `BUILD/T0255/edge.mjs`, headless Edge 1920 × 1080, mouse events, priority below normal, `failed 0` on the three boards.
  - [5186](../../../RUNLOGS/T0255_edge_5186_log.txt), task 40: all 55 task cards have a folder tab; at `T0234` the balloon of chip `T0122` opens; a click puts the card and the folder of task 10, a second one removes them; `Show all links` — 34 → 68 → 34 lines; double click opens a ticket; a picture in a report is visible; a click on a link to a file leaves you on the board with the ticket open.
  - [5182](../../../RUNLOGS/T0255_edge_5182_log.txt), task 69, and [5180](../../../RUNLOGS/T0255_edge_5180_log.txt), task 25: the page and tree open, `Show all links` is there.
- `git -C gray-factory-mcp status --short`: empty. The servers of open chats 13452, 29576 and 17404 run with their former PIDs; at 07:45:29 one more appeared (15788), I did not start it.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: tabs opened before the release, and the owner's browser; browsers other than Edge.
- `UNCHECKED` on the live boards: the frame ban and script execution in `SVG` themselves — only the headers were checked, the behaviour was checked by `T0248`.
- The downtime of each board at the next restart may again be around 15 s.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
