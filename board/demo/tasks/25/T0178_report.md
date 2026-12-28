# `T0178` — Picture links are released to the three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0178_20261223-1158_CODER_image-links-release.md`

## Summary

The three live boards run from build `dc7530e` on their previous ports with their databases: lab 5186 (PID 24664), LoadGen 5182 (PID 26160), cryptan-one 5180 (PID 37264).
Downtime 5.28 s, the release passed the first time, no rollback was needed.
Tasks and tickets after the release matched the snapshots taken before it.
Opening a picture by link was checked on a trial database; on the live boards there is nowhere to see the link: the snapshots contain no description with a path to a picture.
The previous build is kept in `ARCHIVE/board-0005-c248790/`, the restore procedure is written in `DOCS/connections.md`. No commits.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `dc7530e` into `BUILD/T0178/publish/`.
- The publication was checked on port 5191 with a copy of the trial database: links in the description open pictures in a new tab.
- The contents of `board-0005/` were replaced with the new build, the three boards were started hidden with their previous arguments.
- `DOCS/connections.md`: the board build number and the procedure for going back to `c248790`.

## FACTS

### Delivered

- `D:/.DEV/gray-factory-core/board-0005/` with build `dc7530e`.
- The previous build: `ARCHIVE/board-0005-c248790/` (57 files, hashes matched the folder before the replacement).
- The restore procedure: the boards section in [connections.md](../../../DOCS/connections.md).

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed: `DOCS/connections.md` (the copy before the edit — `BUILD/T0178/connections.before.md`).
- Created: `ARCHIVE/board-0005-c248790/`, `BUILD/T0178/` (publication, a copy of the trial database, scripts, `GET /api/board` snapshots before the replacement), `RUNLOGS/T0178_20261223-1200_CODER_*`.
- Build results ignored by Git in `gray-factory-mcp/`: `wwwroot/`, `bin/`, `obj/`.

### ChecksRun

- Before the build `HEAD` = `dc7530e`, only `AGENTS.md` changed. `npm ls`, `npm run build`, `dotnet publish -c Release`: code 0 — [log](../../../RUNLOGS/T0178_20261223-1200_CODER_image-links-release_build_log.txt).
- Trial on 5191 (a copy of `BUILD/T0177/runtime-check/`), headless Edge: three links opened pictures in a new tab (ordinary name; spaces, parentheses, `#`, `%`; Cyrillic and `.PNG`), the PDF stayed text, no page errors — [log](../../../RUNLOGS/T0178_20261223-1200_CODER_image-links-release_trial_log.txt). The trial board is stopped.
- `swap.ps1 -CheckOnly`: PIDs, command lines and ports matched, `board-0005` equals the `c248790` publication. Replacement — [log](../../../RUNLOGS/T0178_20261223-1200_CODER_image-links-release_swap_log.txt), [the executed script](../../../RUNLOGS/T0178_20261223-1200_CODER_swap.ps1).
- On 5186, 5182, 5180: `GET /api/board` → 200, its own database; tasks / tickets 25 / 178, 68 / 826, 22 / 561, all previous ones in place, no differing records; `index.html` and both files in `assets/` are byte-for-byte equal to the new build; `POST /api/tasks/999999/review` → 404 `NOT_FOUND`; foreign `Host` → 400 — [log](../../../RUNLOGS/T0178_20261223-1200_CODER_image-links-release_live_log.txt).
- Headless Edge 1024×768 on the three addresses: the page opens, no console errors, a click on a card opened the task. On 5186 "Accept" and "Return with a note" are visible at `#25`; the buttons were not pressed. The same log.
- `git -C gray-factory-mcp status --short`: only `AGENTS.md`, `HEAD` = `dc7530e`.
- The servers of open chats 9536, 48408, 29400, 11032 — with their previous PIDs. PID 42708 from the `T0175` report was already gone before the replacement (the "before" process list in the replacement log).

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: the link on live data. There are no suitable descriptions on the three boards; the first one will appear after a task is returned with a picture.

### FollowUp

- `LEAD`: accept the report; close lab task `#25` by its own procedure.
