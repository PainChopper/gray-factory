# `T0175` — Acceptance from the board is released to the three live boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0175_20261223-0438_CODER_board-acceptance-release.md`

## Summary

The three live boards run from build `c248790` on their previous ports with their databases: lab 5186 (PID 51204), LoadGen 5182 (PID 32008), cryptan-one 5180 (PID 25352).
Downtime: two short windows, 4.7 s (the first attempt with an automatic restore of the previous board) and 5.1 s (the release).
Deviation from step 3: the `board-0005` folder could not be renamed ("used by another process"), so the previous build was copied to `ARCHIVE/board-0005-0a30a7f/`, and the files were replaced inside the folder.
Tasks and tickets after the release matched the snapshots taken before it.
The acceptance buttons on the live boards were not checked on screen: no project currently has a task in `IN_REVIEW`.
A `BOARD_URL` line was added to each of the three `AGENTS.md`, `DOCS/connections.md` was extended. No commits.

## FAILED

- First replacement (04:41:30): after stopping the three boards, `Move-Item` of the `board-0005` folder into the archive got the refusal "The process cannot access the file because it is being used by another process". The script itself brought up the previous boards (PID 34444, 33580, 30812) without changing anything in the folder; downtime 4.7 s. Who was holding the folder is not established (`UNCHECKED`). A rehearsal on a copy of the build (start, stop, rename, three times) passed without a refusal, that is, a delayed exit of the board itself does not reproduce the refusal. The second attempt replaced the contents of the folder without renaming and passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The page was built and the board published from `c248790` (the working copy was clean before the build).
- The publication was checked on port 5191 with a trial database in `BUILD/T0175/runtime/`: acceptance and return with a file passed.
- `board-0005/` was replaced with the new build, the three boards were started hidden through `Win32_Process.Create` with their previous arguments; the previous build is kept in `ARCHIVE/board-0005-0a30a7f/`.
- A `BOARD_URL` line was added to `AGENTS.md` of the lab, cryptan-one and LoadGen.
- `DOCS/connections.md`: the board build, the procedure for going back to `0a30a7f`, the `BOARD_URL` line in connecting a new project.

## FACTS

### Delivered

- `D:/.DEV/gray-factory-core/board-0005/` with build `c248790`.
- The previous build: `ARCHIVE/board-0005-0a30a7f/` (57 files, hashes matched the folder before the replacement).
- The restore procedure: the boards section in `DOCS/connections.md`.

### Files

- Replaced: the contents of `D:/.DEV/gray-factory-core/board-0005/`.
- Changed, one new line each: `gray-factory-mcp/AGENTS.md`, `D:/.DEV/cryptan-one/AGENTS.md`, `D:/.DEV/ingestion-lab/ingestion-lab/AGENTS.md`.
- Changed: `DOCS/connections.md`.
- Created: `ARCHIVE/board-0005-0a30a7f/`, `BUILD/T0175/` (publication, trial database, scripts, `GET /api/board` snapshots before the replacement), `RUNLOGS/T0175_20261223-0445_CODER_*` (logs and a copy of `swap.ps1`, which performed the replacement).
- Build results ignored by Git in `gray-factory-mcp/`: `wwwroot/`, `bin/`, `obj/`.

### ChecksRun

- `npm ls`, `npm run build` (`tsc --noEmit`, `vite build`), `dotnet publish -c Release`: code 0. Log `RUNLOGS/T0175_20261223-0445_CODER_build_log.txt`.
- Trial database (created by the installed `server-0005`): accept → 200 `DONE`; return with a PNG → 200 `IN_PROGRESS`, the file bytes on disk matched; the `owner` mark; task 999999 → 404; foreign `Host` → 400. `..._trial_log.txt`.
- On 5186, 5182, 5180: `GET /api/board` → 200, its own database; tasks / tickets 24 / 175, 68 / 826, 22 / 561, all previous ones in place, no differing records; `index.html` and both files in `assets/` are byte-for-byte equal to the new build; `POST /api/tasks/999999/review` → 404 `NOT_FOUND`; foreign `Host` → 400. `..._live_log.txt`.
- Edge headless 1024×768 on the three addresses: no console errors (the `favicon.ico` 404 is skipped), a click on a card scrolled to the task header (`head` = 0). The same log.
- The served script contains the strings "Return with a note", "Return to the lead", "Waiting for your review".
- `diff` of the three `AGENTS.md`: one new line each. `git status --short` in `gray-factory-mcp`: only `AGENTS.md`. `HEAD` remained `c248790`. `..._docs_log.txt`.
- Processes after the release: the servers of open chats 9536, 48408, 29400, 11032, 42708 and the 5188 test instance (PID 6180) with their previous PIDs. The trial board on 5191 and the Edge of the check are closed.
- Replacement: `..._swap_log.txt` (first attempt), `..._rehearsal_log.txt`, `..._swap2_log.txt`.

## JUDGMENT

### IssuesAndRisks

- The acceptance buttons on the live boards are not visible while there is no task in `IN_REVIEW`; the acceptance row was not checked on live data. The buttons were not pressed through the page of the published build on a trial database; only the API was checked there.
- If something holds the `board-0005` folder again, the next replacement has to be done the same way, by contents.

### FollowUp

- `LEAD`: accept the report; with the first task in `IN_REVIEW` the owner will see the buttons in the open task.
