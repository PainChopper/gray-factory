# `T0156` — Publishing board `eb39d2e` and restart on 5180

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0156_20261222-2218_CODER_publish-board-badges.md`

## Summary

The board is built from `eb39d2e` (product HEAD, working copy clean before and after), published into `BUILD/T0156/board` and installed in `gray-factory-core/board-0004/`. The previous folder lies in `ARCHIVE/board-0004-e0e5736/`. The owner's board is restarted on 5180 hidden and separately from the terminal, new PID 26756. 5180 serves the page `assets/index-D2JXcquh.js` (200) and `/api/board` (200) with the database `D:\.DEV\cryptan-one-runtime\state.db`; the response has `hasBlocked` and `mutual`. PID 50604 (the previous board 5180), 49640 (5186), 29692 (5190) and the own trial process on 5188 (PID 38008) are stopped. 5186, 5188 and 5190 do not answer, no `WindowsTerminal` window appeared.

## FAILED

- The check `diff -r BUILD/T0156/board` with `board-0004/` before the replacement gave differences (the new build differs from the previous one), which is expected. The ticket sets this check as the result of installation, so it was performed after the replacement: empty, 57 files in each folder.
- The ticket calls the previous build `e0e5736`. I did not check the commit of the previous build in the archive: the archive folder was moved as is, there is no cross-check with `e0e5736`. UNCHECKED.

## BLOCKED

none

## OUT_OF_SCOPE

- The file `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` was rebuilt by `npm run build` (part of WriteAllowlist, does not get into Git, `git status` is empty). Product code and commits did not change.

## IMPLEMENTED

- `HEAD` = `eb39d2e`, `git -C ... status --short` is empty before and after.
- `npm run build` in `board/` (tsc and vite): code 0. Log: `RUNLOGS/T0156_20261222-2218_CODER_publish-board-badges_npm-build_log.txt`.
- `dotnet publish src/GrayFactory.Board -c Release --self-contained false -o BUILD/T0156/board`: code 0, no warnings. Log: `RUNLOGS/T0156_20261222-2218_CODER_publish-board-badges_publish_log.txt`.
- Trial launch of the new exe on 5188 with `--runtime-root D:\.DEV\cryptan-one-runtime`: `/` 200, `/api/board` 200. The process is stopped (PID 38008).
- Stopping PID 50604 after checking: path `D:\.DEV\gray-factory-core\board-0004\GrayFactory.Board.exe`, arguments `--runtime-root D:\.DEV\cryptan-one-runtime`, default port. The terminal tab PID 17908 was not closed.
- `board-0004/` moved into `ARCHIVE/board-0004-e0e5736/` (`Move-Item`), `BUILD/T0156/board` copied into its place.
- Launch on 5180: `Win32_Process.Create`, `ShowWindow = 0`, working folder `board-0004`, the previous arguments. Result `ReturnValue` 0, PID 26756, parent 46576.
- Stopping PID 49640 (`BUILD/T0152-stand/`, port 5186) and PID 29692 (`BUILD/T0152/board/`, port 5190) after checking paths and ports.

## FACTS

### Delivered

- Board `eb39d2e` is installed in `D:/.DEV/gray-factory-core/board-0004/` and matches `BUILD/T0156/board/`.
- Previous board: `ARCHIVE/board-0004-e0e5736/` (58 files).
- The owner's board on 5180: PID 26756, `D:\.DEV\gray-factory-core\board-0004\GrayFactory.Board.exe --runtime-root D:\.DEV\cryptan-one-runtime`.

### Files

- Created: `BUILD/T0156/board/`, `ARCHIVE/board-0004-e0e5736/`, `RUNLOGS/T0156_20261222-2218_CODER_publish-board-badges_npm-build_log.txt`, `RUNLOGS/T0156_20261222-2218_CODER_publish-board-badges_publish_log.txt`.
- Replaced: the contents of `gray-factory-core/board-0004/` (moved into ARCHIVE, the build `BUILD/T0156/board` copied into its place).
- Rebuilt: `gray-factory-mcp/src/GrayFactory.Board/wwwroot/`, `bin`, `obj` (ignored by Git).

### ChecksRun

- `dotnet publish` → code 0, without warnings.
- `diff -rq BUILD/T0156/board` with `gray-factory-core/board-0004` after the replacement → empty (57 files).
- 5180: `GET /` → 200, page `assets/index-D2JXcquh.js` → 200, `GET /api/board` → 200; `databasePath` = `D:\.DEV\cryptan-one-runtime\state.db`; in the response `hasBlocked` (561) and `mutual` (1395) occur; 22 tasks.
- 5186, 5188 and 5190 → no response.
- There are no `WindowsTerminal` processes, no new window appeared.
- Trial launch on 5188 (before the replacement): `/` and `/api/board` 200, the process stopped.

## JUDGMENT

### IssuesAndRisks

- The ticket states `e0e5736` as the version of the previous build; the archive was not cross-checked with it (see FAILED).
- The `hasBlocked`/`mutual` check is done by searching strings in the `/api/board` response, not by the JSON structure: the fields in task objects were not parsed.

### FollowUp

- LEAD: accept the report. To return the previous build: stop PID 26756 (check the path `board-0004`), delete the contents of `board-0004/`, copy `ARCHIVE/board-0004-e0e5736/` there, launch with `--runtime-root D:\.DEV\cryptan-one-runtime` hidden. The return procedure from the ticket was not needed: the new board came up on the first attempt.
- Owner: check the board on 5180 in a browser.
