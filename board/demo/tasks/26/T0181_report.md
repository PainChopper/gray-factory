# `T0181` — The back-to-cards button is released to the three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0181_20261223-1513_CODER_back-to-cards-release.md`

## Summary

The three live boards run from build `39e94b2` on their previous ports with their databases: lab 5186 (PID 53816), LoadGen 5182 (PID 59224), cryptan-one 5180 (PID 57752).
On all three in headless Edge the `↑ Back to cards?` button fades in at the top edge and returns the page to the place before the click.
Downtime was 27.12 s from the first stop to the last response, which is more than the expected "few seconds" (the previous release was 5.28 s); the cause is not established.
Tasks and tickets after the release matched the snapshots taken before it, no rollback was needed.
Some runs of the check in Edge over the three addresses in a row gave failures because of the check itself (the page went into the `hidden` state); with the tab brought to the front there are no failures.
The previous build is kept in `ARCHIVE/board-0005-dc7530e/`, the restore procedure is written in `DOCS/connections.md`. No commits.

## FAILED

- Board replacement: downtime 27.12 s instead of a few seconds. The processes of the new boards were created at 15:15:51, 1.5 s after the start of the stop; the script got the first response from the lab at 15:15:55.9, from LoadGen at 15:16:08.4, from cryptan-one at 15:16:16.7. The wait in the script is sequential, so for LoadGen and cryptan-one these are upper bounds. A repeated `GET /api/board` answers in 0.03–0.12 s. Why the first responses took long is not established.
- Check in Edge over three addresses in one window: failures at first. On 5182 the page did not get to the previous place (stops at 811, 207, 802, 813 instead of 60), on 5180 or 5186 the cards did not appear. Separately 5182 and 5180 passed. Diagnostics: the page has `visibilityState` = `hidden` and 0 `requestAnimationFrame` frames per second; in this state the board does not request data, and smooth scrolling does not go. With `Page.bringToFront` two runs over the three boards in different order passed without failures. Why headless Edge moved the page to `hidden` is not established.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `39e94b2` into `BUILD/T0181/publish/` (page script `index-DpSV66MA.js`, the same as on the `T0180` test instance).
- The publication was checked on port 5191 with a copy of the trial database `BUILD/T0180/runtime-check/`: the button appears and returns to the cards.
- The contents of `board-0005/` were replaced with the new build, the three boards were started hidden with their previous arguments.
- `DOCS/connections.md`: the board build number and the procedure for going back to `dc7530e`.

## FACTS

### Delivered

- `D:/.DEV/gray-factory-core/board-0005/` with build `39e94b2`.
- The previous build: `ARCHIVE/board-0005-dc7530e/` (57 files, hashes matched the folder before the replacement).
- The restore procedure: the boards section in [connections.md](../../../DOCS/connections.md).

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (the copy before the edit — `BUILD/T0181/connections.before.md`).
- Created: `ARCHIVE/board-0005-dc7530e/`; `BUILD/T0181/` (publication, a copy of the trial database, scripts, `GET /api/board` snapshots before the replacement, screenshots, Edge profiles); `RUNLOGS/T0181_20261223-1513_CODER_*`.
- Build results ignored by Git in `gray-factory-mcp/`: `wwwroot/`, `bin/`, `obj/`.

### ChecksRun

- Before the build `HEAD` = `39e94b2`, the working copy was clean. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0181_20261223-1513_CODER_back-to-cards-release_build_log.txt). Tests were not repeated, per the ticket instruction.
- Trial on 5191, headless Edge 1024×768: task `#10` opened, the button faded in, the page returned from 926 to 60, no console errors — [log](../../../RUNLOGS/T0181_20261223-1513_CODER_back-to-cards-release_trial_log.txt). The trial board is stopped.
- `swap.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals the `dc7530e` publication. Replacement — [log](../../../RUNLOGS/T0181_20261223-1513_CODER_back-to-cards-release_swap_log.txt), [the executed script](../../../RUNLOGS/T0181_20261223-1513_CODER_swap.ps1).
- On 5186, 5182, 5180: `GET /api/board` → 200, its own database; tasks / tickets 26 / 181, 68 / 826, 22 / 561, all previous ones in place, no differing records; `index.html` and both files in `assets/` are byte-for-byte equal to the new build; `POST /api/tasks/999999/review` → 404 `NOT_FOUND`; foreign `Host` → 400 — [log](../../../RUNLOGS/T0181_20261223-1513_CODER_back-to-cards-release_live_log.txt).
- Headless Edge 1024×768 on the live boards (the same log, final runs of `edge4.mjs`): the page opens, no console errors, a click on a card opened the task (`#15`, `#55`, `#13`), the mouse at the top edge called the button, pressing returned the scroll from 864 / 813 / 813 to 60. On all three boards the selected task did not fit without scrolling.
- The shot with the button on 5186 was viewed: shown-5186.png (shown-5186.png).
- `git -C gray-factory-mcp status --short`: empty, `HEAD` = `39e94b2`.
- The servers of open chats 9536, 48408, 29400, 11032, 8660 — with their previous PIDs. The 5188 test instance (PID 54812) was not touched. The acceptance and return buttons were not pressed.

## JUDGMENT

### IssuesAndRisks

- At the next restart of the boards downtime may again be more than a few seconds: the cause of the long first responses is not established.
- Board tabs opened before the release may show the previous page without the button; for the button to appear, the tab has to be refreshed. `UNCHECKED`: only new loads were checked.
- `UNCHECKED`: the feel with a live mouse and width 681 on live boards (at 681 the button was checked in `T0180`).

### FollowUp

- `LEAD`: accept the report; tell the owner to refresh open board tabs; stop the 5188 test instance (PID 54812) and close `#26` by its own procedure.
