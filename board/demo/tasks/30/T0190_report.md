# `T0190` — The BLOCKED mark fix is released to all three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0190_20261225-0813_CODER_blocked-mark-release.md`

## Summary

The three live boards run from `board-0005` with build `3cd44b5` on their previous ports with their databases: lab 5186 (PID 28576), LoadGen 5182 (PID 15996), cryptan-one 5180 (PID 29876).
The replacement passed the first time, no rollback was needed. Downtime 4.3 s; first response: lab 1.57 s, LoadGen 1.86 s, cryptan-one 2.14 s.
On cryptan-one in tasks 25 and 28 the `BLOCKED` marks on closed tickets are gray, there is no number on the task cards.
At the time of the check there were no open tickets with the `BLOCKED` mark on any board, so the bright mark was not checked on live data.
The previous build is kept in `ARCHIVE/board-0005-0207a2b/`, the restore procedure is written in `DOCS/connections.md`.
Tasks and tickets are in place; live tasks were not accepted or returned, there are no commits.
Violation: when reading the materials I twice ran `cd` contrary to the ticket's ban.
To the owner: refresh the open board tabs.

## FAILED

- When reading the ticket with `AGENTS.md` and the rule files I ran `cd` in two commands (into `runtime` and into `gray-factory-core/gray-factory`) contrary to the ticket's ban. Both commands only read files; further on I worked with absolute paths.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `3cd44b5` into `BUILD/T0190/publish/`; `wwwroot/` matched `BUILD/T0189/dist` (`index-Doaba6xU.js`, `index-BFRokLxs.css`), the only difference is the compressed copies `.br` and `.gz`.
- The contents of `D:/.DEV/gray-factory-core/board-0005/` were replaced with the new build, the three boards were started hidden with their previous arguments from this folder.
- `DOCS/connections.md`: build number, the procedure for going back to `0207a2b`, `b25f27d` moved to the earlier builds.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `3cd44b5`.
- The previous build: `ARCHIVE/board-0005-0207a2b/` (57 files, hashes matched the folder before the replacement).
- The restore procedure: the boards section in [connections.md](../../../DOCS/connections.md).
- Shots of task 25 from the live board 5180: tree (T0190_5180_task25_tree.png), panel (T0190_5180_task25_card.png).

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/` (23 files differed).
- Changed: `DOCS/connections.md` (the copy before the edit — `BUILD/T0190/connections.before.md`).
- Created: `ARCHIVE/board-0005-0207a2b/`; `BUILD/T0190/` (publication, scripts, `GET /api/board` snapshots before the replacement, Edge profiles); `RUNLOGS/T0190_*`.
- Build results ignored by Git in `gray-factory-mcp/`.

### ChecksRun

- Before the build `HEAD` = `3cd44b5`, the working copy was clean. `npm ls`, `npm run build`, `dotnet publish -c Release` (without reuse of MSBuild nodes): code 0 — [log](../../../RUNLOGS/T0190_build_log.txt). Tests and a trial board were not repeated, per the ticket.
- `swap3.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals `BUILD/T0188/publish/` — [log](../../../RUNLOGS/T0190_checkonly_log.txt). Replacement — [log](../../../RUNLOGS/T0190_swap_log.txt), script `BUILD/T0190/swap3.ps1`. The stop began at 08:15:02.965; the rollback branch did not run.
- `BUILD/T0190/verify.py` on the three boards: `GET /api/board` → 200, its own database; `index.html` and both files in `assets/` equal the new build; `POST /api/tasks/999999/review` → 404 `NOT_FOUND`; foreign `Host` → 400 — [log](../../../RUNLOGS/T0190_live_log.txt).
- Tasks / tickets before → after: 5186 — 30 / 190 → 30 / 190; 5182 — 69 / 831 → 69 / 831; 5180 — 29 / 644 → 29 / 645. On 5180 during the release `T0646` appeared and task 29, `T0644`, `T0645` changed: the project was working.
- [edge.mjs](../../../RUNLOGS/T0190_edge.mjs), headless Edge 1920 × 1080: `index-Doaba6xU.js` loaded on the three boards, no console errors, 0 discrepancies — [log](../../../RUNLOGS/T0190_edge_log.txt).
  - 5180, all open tasks (#25, #26, #28, #29): the number on the card 0, expected 0. In task 25 the marks and corners of `T0620`, `T0622`, `T0626` are gray, in task 28 the mark of one closed ticket is gray.
  - 5182: the tree of task 69 opens (5 nodes).
  - 5186: the tree of task 29 opens; in tasks 10, 15 and 23 (all `DONE`) the marks of closed tickets and the corners are gray. There are no open tasks with such a mark on 5186.
- `git -C gray-factory-mcp status --short`: empty, `HEAD` = `3cd44b5`.
- The servers of open chats 9536, 11032, 13516, 47896, 48408 — with their previous PIDs; the 5188 test instance (PID 32704) was not touched.

## JUDGMENT

### IssuesAndRisks

- A bright mark on an open ticket and a non-zero number on a card were not observed on the live boards: there was no suitable data. This case is shown in `T0189` on the test instance.
- In task 28 the `T0189` report named `T0631` with a bright mark; now there are no open tickets with the mark there.
- `UNCHECKED`: tabs opened before the release and the owner's browser.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
