# `T0205` — The link chips and the checkbox removal are released to all three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0205_20261227-0708_CODER_tree-links-release.md`

## Summary

The three live boards run from `board-0005` with build `5b38f81` on the previous ports with their own databases: lab 5186 (PID 49036), LoadGen 5182 (PID 31576), cryptan-one 5180 (PID 23840).
Checks of both changes on the live boards passed, no console errors.
The replacement passed on the first try, no rollback was needed. Downtime 3,6 s; first response: lab 1,29 s, LoadGen 1,54 s, cryptan-one 1,77 s.
The previous build is saved in `ARCHIVE/board-0005-0759cc3/`, the return procedure is written in `DOCS/connections.md`.
Databases were not opened directly, tasks and tickets did not change, other people's processes were not stopped, no commits.
For the owner: refresh the open board tabs.

## FAILED

- The first run of my check scenario on 5186 stopped with an error: for the `Shift` check, task 35 with one card was chosen, it has no branch. This is a scenario error, not a board one. The task choice was fixed (more than two cards), the 5186 run was repeated and passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page is built and the board published from `5b38f81` into `BUILD/T0205/publish/`.
- The contents of `D:/.DEV/gray-factory-core/board-0005/` are replaced with the new build (23 files differed), three boards are started hidden with the previous arguments.
- `DOCS/connections.md`: build number, what is new in it, the procedure for returning to `0759cc3`; `86cbc36` is moved to the earlier builds.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `5b38f81` (`index-BV0oy8BN.js`, `index-BgqDwztH.css`).
- Previous build: `ARCHIVE/board-0005-0759cc3/`, 57 files, hashes matched the folder before the replacement.
- Return procedure: section "Boards" in [connections.md](../../../DOCS/connections.md).
- A screenshot of expanded `T0609` from live board 5180 (T0205_5180_task25_T0609_expanded.png).

### Files

- Replaced: contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (a copy before the change is `BUILD/T0205/connections.before.md`).
- Created: `ARCHIVE/board-0005-0759cc3/`; `BUILD/T0205/` (publish, scripts, `GET /api/board` responses before the replacement, Edge profiles); `RUNLOGS/T0205_*`.
- Build results ignored by Git in `gray-factory-mcp/`.

### ChecksRun

- Before the build `HEAD` = `5b38f81`, working copy clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0205_build_log.txt). Tests and a trial board were not repeated per the ticket.
- `swap3.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals `BUILD/T0202/publish/` — [log](../../../RUNLOGS/T0205_checkonly_log.txt). Replacement — [log](../../../RUNLOGS/T0205_swap_log.txt), stopping began at 07:10:21.070.
- `BUILD/T0205/verify.py` (`GET` only): on three boards `GET /api/board` → 200, own database; `index.html` and both `assets/` files equal the new build — [log](../../../RUNLOGS/T0205_live_log.txt).
- Tasks / tickets before and after are the same, no changed records: 5186 — 39 / 205, 5182 — 69 / 831, 5180 — 39 / 703.
- `BUILD/T0205/edge.mjs`, headless Edge 1920 × 1080, mouse and keyboard events, `failed 0` on three boards. In the checked trees there is no `Transitive links` checkbox and no `+N ext` text, `Shift` gives an amber frame on the branch without dimming the rest.
  - [5180](../../../RUNLOGS/T0205_edge_5180_log.txt), task 25: on `T0609` 4 chips and "⋯"; expanded — 57 chips, as many links in the data; collapses back; the ticket does not open.
  - [5186](../../../RUNLOGS/T0205_edge_5186_log.txt), task 1: `T0082`, 4 → 8 (as many in the data) → 4; the ticket does not open.
  - [5182](../../../RUNLOGS/T0205_edge_5182_log.txt): the tree of task 69 opens (5 cards).
- `git -C gray-factory-mcp status --short`: empty. The servers of open chats 13452, 27552 and 53180 run with the previous PIDs.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: tabs opened before the release, and the owner's browser.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
