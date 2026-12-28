# `T0259` — The build without the arrow-kind legend panel is released to the three live boards

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0259_20261228-0824_CODER_board-release-no-legend.md`

## Summary

The three live boards run from `board-0005` with build `1b5b70d` on their former ports: lab 5186 (PID 59380), LoadGen 5182 (PID 9376), cryptan-one 5180 (PID 55232).
The replacement went through the first time, no rollback was needed. Downtime 16.92 s.
First response after start: lab 1.46 s, cryptan-one 12.42 s, LoadGen 15.1 s.
The panel is on none of the boards, neither on the page nor in full screen; the arrows are drawn, there are no errors in the console.
Tasks and tickets before and after matched; the former build is kept in `ARCHIVE/board-0005-8818105/`, the return procedure is recorded.
For the owner: refresh the open board tabs.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page is built and the board is published from `1b5b70d` to `BUILD/T0259/publish/`.
- The former build is copied to `ARCHIVE/board-0005-8818105/` (57 files, hashes equal), then 23 files are replaced in `board-0005` and the three boards are restarted.
- `DOCS/connections.md`, the "Boards" section: the build number, what is new in it, the return to `8818105`.

## FACTS

### Delivered

- Three boards on build `1b5b70d`.
- A screenshot of board 5186 with the tree (T0259_5186_tree-full.png).

### Files

- `D:/.DEV/gray-factory-core/board-0005/` — contents replaced.
- `ARCHIVE/board-0005-8818105/` — created.
- `DOCS/connections.md` — changed; the copy before the edit is in `BUILD/T0259/connections.before.md`.
- `BUILD/T0259/` — `publish/`, `swap3.ps1`, `snap.py`, `verify.py`, `edge.mjs`, `doc.py`, `GET /api/board` snapshots, browser profiles.
- `gray-factory-mcp/` — only build results ignored by Git.

### ChecksRun

- `HEAD` = `1b5b70d`, `git status --short` empty before and after. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0, a Vite warning about a bundle larger than 500 kB — [log](../../../RUNLOGS/T0259_build_log.txt).
- `swap3.ps1 -CheckOnly`: PIDs, command lines, ports and equality of `board-0005` with `BUILD/T0255/publish/` — matched ([log](../../../RUNLOGS/T0259_checkonly_log.txt)).
- Replacement: stop from 08:28:27, board responses — [log](../../../RUNLOGS/T0259_swap_log.txt).
- `verify.py` (only `GET`): each board on its own database; tasks/tickets: lab 57/259, LoadGen 69/831, cryptan-one 40/705, records do not differ; `index.html` and `assets/` equal to the new build; `frame-ancestors 'none'` is sent; 0 failures ([log](../../../RUNLOGS/T0259_verify_log.txt)).
- Headless Edge 1920×1080, page and full screen, 0 panels, no errors in the console: [5186](../../../RUNLOGS/T0259_edge_5186_log.txt), task #40, 34 arrows; [5182](../../../RUNLOGS/T0259_edge_5182_log.txt), task #69, 4 arrows; [5180](../../../RUNLOGS/T0259_edge_5180_log.txt), task #25, 38 arrows.
- Three `GrayFactory.Mcp.Server.exe` processes (13452, 17404, 63368) before and after — the same ([log](../../../RUNLOGS/T0259_servers_log.txt)).

## JUDGMENT

### IssuesAndRisks

- The first response of LoadGen and cryptan-one is still 12–15 s; the cause was not looked for, per the ticket.
- `UNCHECKED`: on the 5186 screenshot the tree is at a small zoom (23%), the look of the arrows up close was not checked by eye; their presence was checked by the number of paths.

### FollowUp

- `LEAD`: accept the result; the owner should refresh the open tabs.
