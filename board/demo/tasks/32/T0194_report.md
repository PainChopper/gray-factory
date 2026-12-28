# `T0194` — The removal of the gray BLOCKED is released to all three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0194_20261227-0347_CODER_blocked-mark-open-only-release.md`

## Summary

The three live boards run from `board-0005` with build `86cbc36` on their previous ports with their databases: lab 5186 (PID 4820), LoadGen 5182 (PID 11184), cryptan-one 5180 (PID 51476).
The checked closed tickets with a `BLOCKED` section have neither icon nor corner; the `OUT_OF_SCOPE` icons are in place.
The replacement passed the first time, no rollback was needed.
Downtime 18.3 s against 4.3 s last time; first response: lab 4.95 s, cryptan-one 14.69 s, LoadGen 16.19 s. The cause is not established.
There were no open tickets with `BLOCKED` on any board, so the bright icon was not checked on live data.
The previous build is kept in `ARCHIVE/board-0005-3cd44b5/`, the restore procedure is written in `DOCS/connections.md`.
Databases were not opened directly, tasks and tickets did not change, foreign processes were not stopped, there are no commits.
To the owner: refresh the open board tabs.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `86cbc36` into `BUILD/T0194/publish/`.
- The contents of `D:/.DEV/gray-factory-core/board-0005/` were replaced with the new build (23 files differed), the three boards were started hidden with their previous arguments.
- `DOCS/connections.md`: date, build number, the procedure for going back to `3cd44b5`; `0207a2b` moved to the earlier builds.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `86cbc36` (`index-FozGwbFR.js`, `index-DQgQWCyw.css`).
- The previous build: `ARCHIVE/board-0005-3cd44b5/`, 57 files, hashes matched the folder before the replacement.
- The restore procedure: the boards section in [connections.md](../../../DOCS/connections.md).
- A shot of task 25 from the live board 5180 (T0194_5180_task25_tree.png).

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (the copy before the edit — `BUILD/T0194/connections.before.md`).
- Created: `ARCHIVE/board-0005-3cd44b5/`; `BUILD/T0194/` (publication, scripts, `GET /api/board` responses before the replacement, Edge profiles); `RUNLOGS/T0194_*`.
- Build results ignored by Git in `gray-factory-mcp/`.

### ChecksRun

- Before the build `HEAD` = `86cbc36`, the working copy was clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0194_build_log.txt). Tests and a trial board were not repeated, per the ticket.
- `swap3.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals `BUILD/T0190/publish/` — [log](../../../RUNLOGS/T0194_checkonly_log.txt). Replacement — [log](../../../RUNLOGS/T0194_swap_log.txt), the stop began at 03:49:00.811.
- `BUILD/T0194/verify.py` (only `GET`): on the three boards `GET /api/board` → 200, its own database; `index.html` and both files in `assets/` equal the new build — [log](../../../RUNLOGS/T0194_live_log.txt).
- Tasks / tickets before and after are the same, there are no changed records: 5186 — 32 / 194, 5182 — 69 / 831, 5180 — 39 / 703.
- `BUILD/T0194/edge.mjs`, headless Edge 1920 × 1080: `index-FozGwbFR.js` loaded on the three boards, 0 discrepancies, 0 console errors — [log](../../../RUNLOGS/T0194_edge_log.txt).
  - 5180: task 25 (`DONE`) — 3 closed tickets with `hasBlocked`, task 28 (`IN_PROGRESS`) — 2, task 33 (`DONE`) — 2: no icon and corner, no numbers on task cards; `OUT_OF_SCOPE` icons 22, 12 and 12, as in the data.
  - 5182: the tree of task 69 opens (5 cards).
  - 5186: tasks 10, 15 and 23, one closed ticket with `hasBlocked` each: no icon and corner.
- `git -C gray-factory-mcp status --short`: empty. The servers of open chats 13452 and 27552 run with their previous PIDs.

## JUDGMENT

### IssuesAndRisks

- A bright icon on an open ticket and a non-zero number on a card were not observed on the live boards: there was no suitable data. This case is shown in `T0191` on the test instance.
- The long first response of the boards after the start. `HYPOTHESIS`: an antivirus check of new files; not checked.
- `UNCHECKED`: tabs opened before the release and the owner's browser.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
