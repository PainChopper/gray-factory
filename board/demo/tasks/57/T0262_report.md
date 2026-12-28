# `T0262` — The fixed "up" button is released to the three live boards

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0262_20261228-0919_CODER_board-release-scroll-up.md`

## Summary

The three live boards run from `board-0005` with build `f85627c` on their former ports: lab 5186 (PID 24308), LoadGen 5182 (PID 25484), cryptan-one 5180 (PID 12136).
The replacement went through the first time, no rollback was needed. Downtime 4.27 s.
First response after start: lab 1.52 s, LoadGen 1.85 s, cryptan-one 2.16 s.
On all three boards "up" leads to `scrollY` 0, there are no errors in the console.
Tasks and tickets before and after matched; the former build is kept in `ARCHIVE/board-0005-1b5b70d/`, the return procedure is recorded.
The scrollbar in the check was replaced by a `scrollTo` call; nobody dragged the bar with a mouse.
For the owner: refresh the open board tabs.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page is built and the board is published from `f85627c` to `BUILD/T0262/publish/`.
- The former build is copied to `ARCHIVE/board-0005-1b5b70d/` (57 files, hashes equal), then 17 files are replaced in `board-0005` and the three boards are restarted.
- `DOCS/connections.md`, the "Boards" section: the build number, what is new in it, the return to `1b5b70d`.

## FACTS

### Delivered

- Three boards on build `f85627c`.
- `scrollY` after "up", Headless Edge 1920x1080, mouse presses:

| Board | Task | Tree nodes | Middle -> "down" -> "up" | "down" -> wheel -> "up" |
|---|---|---|---|---|
| 5186 | #40 | 32 | 415 -> 830 -> 0 | 830 -> 830 -> 0 |
| 5182 | #69 | 5 | 389 -> 777 -> 0 | 777 -> 777 -> 0 |
| 5180 | #25 | 26 | 389 -> 777 -> 0 | 777 -> 777 -> 0 |

### Files

- `D:/.DEV/gray-factory-core/board-0005/` — contents replaced.
- `ARCHIVE/board-0005-1b5b70d/` — created.
- `DOCS/connections.md` — changed; the copy before the edit is in `BUILD/T0262/connections.before.md`.
- `BUILD/T0262/` — `publish/`, `swap3.ps1`, `snap.py`, `verify.py`, `edge.mjs`, `doc.py`, check output, `GET /api/board` snapshots, browser profiles.
- `gray-factory-mcp/` — only build results ignored by Git.

### ChecksRun

- `HEAD` = `f85627c`, `git status --short` empty before and after. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0, a Vite warning about a bundle larger than 500 kB — [log](../../../RUNLOGS/T0262_build_log.txt).
- `swap3.ps1 -CheckOnly`: PIDs, command lines, ports and equality of `board-0005` with `BUILD/T0259/publish/` — matched ([log](../../../RUNLOGS/T0262_checkonly_log.txt)).
- Replacement: stop from 09:21:55, last response 09:21:59 — [log](../../../RUNLOGS/T0262_swap_log.txt).
- `verify.py` (only `GET`): each board on its own database; tasks/tickets: lab 57/263, LoadGen 69/831, cryptan-one 40/705, records do not differ; `index.html` and `assets/` equal to the new build; `frame-ancestors 'none'` is sent; 0 failures ([log](../../../RUNLOGS/T0262_verify_log.txt)).
- Headless Edge: [5186](../../../RUNLOGS/T0262_edge_5186_log.txt), [5182](../../../RUNLOGS/T0262_edge_5182_log.txt), [5180](../../../RUNLOGS/T0262_edge_5180_log.txt); on the boards only a task card and the scroll buttons were pressed.
- Three `GrayFactory.Mcp.Server.exe` processes (13452, 17404, 63368) before and after — the same ([log](../../../RUNLOGS/T0262_servers_log.txt)).

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: dragging the scrollbar itself with a mouse; `scrollTo` instead.

### FollowUp

- `LEAD`: accept the result; the owner should refresh the open tabs.
