# `T0202` — The ticket tree changes are released to all three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0202_20261227-0636_CODER_ticket-tree-release.md`

## Summary

The three live boards run from `board-0005` with build `0759cc3` on the previous ports with their own databases: lab 5186 (PID 45784), LoadGen 5182 (PID 53052), cryptan-one 5180 (PID 60132).
Checks in the ticket tree on the live boards passed, no console errors.
The replacement passed on the first try, no rollback was needed. Downtime 6,9 s; first response: lab 2,71 s, LoadGen 4,95 s, cryptan-one 5,21 s.
The previous build is saved in `ARCHIVE/board-0005-86cbc36/`, the return procedure is written in `DOCS/connections.md`.
Databases were not opened directly, tasks and tickets did not change, other people's processes were not stopped, no commits.
For the owner: refresh the open board tabs.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page is built and the board published from `0759cc3` into `BUILD/T0202/publish/`.
- The contents of `D:/.DEV/gray-factory-core/board-0005/` are replaced with the new build (23 files differed), three boards are started hidden with the previous arguments.
- `DOCS/connections.md`: build number, what is new in it, the procedure for returning to `86cbc36`; `3cd44b5` is moved to the earlier builds. PIDs are not given in the document.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `0759cc3` (`index-Djw-ADxp.js`, `index-DehqdTds.css`).
- Previous build: `ARCHIVE/board-0005-86cbc36/`, 57 files, hashes matched the folder before the replacement.
- Return procedure: section "Boards" in [connections.md](../../../DOCS/connections.md).
- Screenshots from the live boards: 5186, task 23 with `Shift` (T0202_5186_task23_shift.png), 5180, task 14 (T0202_5180_task14.png).

### Files

- Replaced: contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (a copy before the change is `BUILD/T0202/connections.before.md`).
- Created: `ARCHIVE/board-0005-86cbc36/`; `BUILD/T0202/` (publish, scripts, `GET /api/board` responses before the replacement, Edge profiles); `RUNLOGS/T0202_*`.
- Build results ignored by Git in `gray-factory-mcp/`.

### ChecksRun

- Before the build `HEAD` = `0759cc3`, working copy clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0202_build_log.txt). Tests and a trial board were not repeated per the ticket.
- `swap3.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals `BUILD/T0194/publish/` — [log](../../../RUNLOGS/T0202_checkonly_log.txt). Replacement — [log](../../../RUNLOGS/T0202_swap_log.txt), stopping began at 06:37:29.146.
- `BUILD/T0202/verify.py` (`GET` only): on three boards `GET /api/board` → 200, own database; `index.html` and both `assets/` files equal the new build — [log](../../../RUNLOGS/T0202_live_log.txt).
- Tasks / tickets before and after are the same, no changed records: 5186 — 37 / 202, 5182 — 69 / 831, 5180 — 39 / 703.
- `BUILD/T0202/edge.mjs`, headless Edge 1920 × 1080, mouse and keyboard events, `failed 0` on three boards:
  - [5186](../../../RUNLOGS/T0202_edge_5186_log.txt), task 23: `T0163` → `T0162` straight arrow; card `T0161` is moved with the mouse, the others stay; `Shift` over `T0161` — amber frames exactly on the branch `T0161`–`T0164` and 5 amber lines, nothing fades; a click without `Shift` opens the text of `T0161`.
  - [5180](../../../RUNLOGS/T0202_edge_5180_log.txt): task 14 — straight arrows `T0488` → `T0487`, `T0504` → `T0501`, `T0504` → `T0502`; task 28 — no collapse button on `T0631`.
  - [5182](../../../RUNLOGS/T0202_edge_5182_log.txt): the tree of task 69 opens (5 cards).
  - In these trees there is no `forward link` text on cards and arrows, no `merge` markers and no collapse buttons; `Forward link` is in the legend.
- `git -C gray-factory-mcp status --short`: empty. The servers of open chats 13452, 27552 and 53180 run with the previous PIDs.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: tabs opened before the release, and the owner's browser.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
