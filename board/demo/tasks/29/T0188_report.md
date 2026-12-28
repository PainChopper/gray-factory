# `T0188` — The fixed arrow is released to all three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0188_20261225-0738_CODER_arc-lane-release.md`

## Summary

The three live boards run from `board-0005` with build `0207a2b` on their previous ports with their databases: lab 5186 (PID 51288), LoadGen 5182 (PID 27032), cryptan-one 5180 (PID 23912).
The side arrows in tasks 25 (5180), 51 (5182) and 23 (5186) run next to their own cards, the vertical segments do not pass over cards, there are no console errors.
The replacement passed the first time, no rollback was needed. cryptan-one returned from the temporary `T0187` build to the common folder.
Downtime 17.25 s: LoadGen first responded 15.97 s after the start (at the previous release — 1.79 s), the lab — after 3.44 s, cryptan-one — after 1.87 s. Repeated requests answer in 0.1 s; the cause of the delay is not established.
The previous build is kept in `ARCHIVE/board-0005-b25f27d/`, the restore procedure is written in `DOCS/connections.md`.
Tasks and tickets are in place; live tasks were not accepted or returned, there are no commits.
To the owner: refresh the open board tabs.

## FAILED

- When reading the materials I ran `cd` into `runtime` contrary to the ticket's ban on changing the working directory. The command only read files.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `0207a2b` into `BUILD/T0188/publish/`; `wwwroot/` matched `BUILD/T0187/publish/wwwroot/` (`index-BArkp0zG.js`, `index-CE4CekoT.css`).
- The contents of `D:/.DEV/gray-factory-core/board-0005/` were replaced with the new build (17 files), the three boards were started hidden with their previous arguments from this folder.
- `DOCS/connections.md`: date, build number, the procedure for going back to `b25f27d` and to earlier builds.

## FACTS

### Delivered

- Boards `http://127.0.0.1:5186/`, `:5182/`, `:5180/` with build `0207a2b`.
- The previous build: `ARCHIVE/board-0005-b25f27d/` (57 files, hashes matched the folder before the replacement).
- The restore procedure: the boards section in [connections.md](../../../DOCS/connections.md).
- Shots from the live boards: 5180, task 25 (T0188_5180_task25_arcs.png), 5182, task 51 (T0188_5182_task51_arcs.png), 5186, task 23 (T0188_5186_task23_arcs.png); the overall view — the files without `_arcs` next to them.

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (the copy before the edit — `BUILD/T0188/connections.before.md`).
- Created: `ARCHIVE/board-0005-b25f27d/`; `BUILD/T0188/` (publication, scripts, `GET /api/board` snapshots before the replacement, tree geometry, Edge profiles); `RUNLOGS/T0188_*`.
- Build results ignored by Git in `gray-factory-mcp/`.

### ChecksRun

- Before the build `HEAD` = `0207a2b`, the working copy was clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0188_20261225-0739_CODER_arc-lane-release_build_log.txt). Tests were not repeated, per the ticket instruction.
- `swap3.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals `BUILD/T0185/publish/`. Replacement — [log](../../../RUNLOGS/T0188_20261225-0739_CODER_arc-lane-release_swap_log.txt), [script](../../../RUNLOGS/T0188_20261225-0739_CODER_swap3.ps1). The stop began at 07:40:49.594; the rollback branch of the script did not run.
- [verify.py](../../../RUNLOGS/T0188_20261225-0739_CODER_verify.py) on the three boards: `GET /api/board` → 200, its own database; `index.html` and both files in `assets/` equal the new build; `POST /api/tasks/999999/review` → 404 `NOT_FOUND`; foreign `Host` → 400 — [log](../../../RUNLOGS/T0188_20261225-0739_CODER_arc-lane-release_live_log.txt).
- Tasks / tickets before → after: 5186 — 29 / 188 → 29 / 188; 5182 — 69 / 831 → 69 / 831; 5180 — 28 / 633 → 28 / 634. On 5180 during the release `T0635` appeared and `T0628`, `T0633`, `T0634` changed (state and related fields): the project was working.
- [edge.mjs](../../../RUNLOGS/T0188_20261225-0739_CODER_edge.mjs), headless Edge 1920 × 1080, `Tree` view: `index-BArkp0zG.js` loaded on the three boards, no console errors — [log](../../../RUNLOGS/T0188_20261225-0739_CODER_arc-lane-release_edge_log.txt). Offset of the lane from the right edge of its own cards, px: 5180 — 175 (`T0613` stands between them); 5182 — 263 and 356 (`T8317` stands on the right, the lanes are behind it); 5186 — 22. The extreme right edge of the tree at the same time: 1812, 2550, 1646 px with lanes at x = 520, 1862 and 1955, 522.
- `git -C gray-factory-mcp status --short`: empty, `HEAD` = `0207a2b`.
- The servers of open chats 9536, 48408, 11032, 13516, 47896, 30968 — with their previous PIDs.

## JUDGMENT

### IssuesAndRisks

- The long first response of LoadGen: `HYPOTHESIS` — a one-time delay of the first start of new files (for example, an antivirus check); not checked, the board was not restarted again.
- The horizontal segments of the arrows pass behind neighboring cards (`T0613` on 5180, `T8317` on 5182), as noted in `T0187`.
- `UNCHECKED`: tabs opened before the release and the owner's browser.
- `BUILD/T0187/publish/` is no longer used by a running board; `BUILD/T0187/revert.ps1` refers to the previous state and is not needed after this release.

### FollowUp

- `LEAD`: accept the report and ask the owner to refresh the board tabs.
