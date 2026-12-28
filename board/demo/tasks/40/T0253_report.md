# `T0253` — One fresh test instance with live data

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0253_20261228-0711_CODER_live-stand.md`

## Summary

The five old test instances were replaced by one process (PID 29604) on 127.0.0.1:5189–5193: code `T0247/dist`, data is taken from the live boards, read only.
At all five addresses the last task is `#54`, as on 5186, there are no errors in the console.
A task acceptance POST is rejected with `405`, task `#40` did not change.
The page takes fresh data by polling without a reload; there was no ticket change on 5186 during 4 minutes of waiting, so that particular thing was not observed on the test instance (`UNCHECKED`).

## FAILED

- First check run: there was a `404` error on `/favicon.ico` in the console. The test instance now answers `204` to this address, repeated runs have no errors.
- First check run: the ticket window did not open because the scenario clicked once, while a double click is needed. The scenario was fixed, the window, the report and the pictures opened.

## BLOCKED

none

## OUT_OF_SCOPE

- The live board 5186 (`board-0005`) on `GET /` does not send the frame-ban headers added in `a06a7c3`: apparently a build without T0248 is running (`HYPOTHESIS`). Worth taking into account at release.

## IMPLEMENTED

- `stand.mjs`: the paths `/api/board`, `/api/tickets/T####/documents`, `/api/runtime-file` are passed to the live board by `Referer` (`b5186` by default, `b5182`, `b5180`); `Content-Security-Policy: sandbox` was added to files; other `/api/` and any method except `GET` get `405`.
- The build folder is read from `current.txt` on every request (path relative to `BUILD/`).
- `start.ps1` starts a detached node process without a window.

## FACTS

### Delivered

- Test instance: http://127.0.0.1:5189/ … http://127.0.0.1:5193/, PID 29604.
- To update the code: replace the line in `BUILD/live-stand/current.txt` (now `T0247/dist`), no restart is needed.
- Launch: `powershell -NoProfile -ExecutionPolicy Bypass -File runtime\BUILD\live-stand\start.ps1`
- Frame of the main page: T0253_stand-main.png (T0253_stand-main.png); ticket window with pictures: T0253_stand-ticket.png (T0253_stand-ticket.png); tree of `#40`: T0253_stand-tree40.png (T0253_stand-tree40.png).

### Files

- Created `BUILD/live-stand/stand.mjs`, `start.ps1`, `current.txt`, checks `check.mjs`, `header.mjs` and the browser profile `BUILD/live-stand/edge/`.
- Three frames `RUNLOGS/T0253_*.png` were created. Product code did not change.

### ChecksRun

- Free port 5199: page, documents and picture `200`; picture with `sandbox`; `/api/nope` `405`; going outside the build folder `404`. This process was stopped.
- Before the replacement the command lines and PIDs 23032, 29868, 32736, 29760, 43384 matched the ticket; these five processes were stopped.
- `node check.mjs 5189 5190 5191 5192 5193`: on each port the last task 54 = 54 on 5186, no errors.
- Tickets and tasks in the test instance's response equal the response of 5186; the page made 2 polls in 11 s without a reload.
- `node header.mjs 5193`: the read time line changed from 07:18 to 07:20 without a reload.
- `POST /api/tasks/40/review` to each of the five ports: `405`; the state and `updatedAt` of `#40` on 5186 are the same before and after.
- The tree of `#40` (32 nodes), the T0234 window, the `Report` tab, three pictures 1849x1059 loaded.
- A `Referer` with `?data=b5182` and `b5180` serves the data of the corresponding boards.
- After the checks ports 5180, 5182, 5186 and 5195–5197 are listening; no Edge processes of the check remain.

## JUDGMENT

### IssuesAndRisks

- The test instance depends on the live boards: if a board is stopped, its `/api/` answers `502`.
- The accept and return forms are visible on the page, but sending gets `405`.

### FollowUp

- LEAD: after a new build change `current.txt`; the former test instance folders were not deleted.
