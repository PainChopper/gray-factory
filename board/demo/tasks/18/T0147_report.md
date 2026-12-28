# `T0147` — Installing rename_task and the fast board into the lab

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0147_20261216-1923_CODER_install-rename-and-fast-board.md`

## Summary

The assignment is fully done, all Checks passed. Build `99b1819` is in `server-0004/`, `board-0004/` and `anti-gravity-hook/`; the previous builds lie in `ARCHIVE/`.

- Product `HEAD` `99b1819`, the working copy is clean before and after.
- Server: 13 tools, `rename_task` has required `taskId` and `title`. The replacement went by renaming files while a chat was running (PID 16668), no move failed, no return was needed.
- Board 5180 is restarted (new PID 31860). The `/api/board` response before and after is the same, except `generatedAt`.
- Time of `GET /api/board`, 30 requests: before median 26.9 ms (min 19.1; p90 34.7; max 81.0), after median 9.8 ms (min 7.1; p90 11.5; max 174.3). One 174 ms outlier after startup (first request, warm-up); mean 28.3 ms before and 15.4 ms after.
- The Antigravity hook adds `agentId: main` to a trial `rename_task` call of the main chat.
- The database did not change (modifying tools and SQL were not called), board 5182 (PID 32160) and PID 16668 are alive.

## FAILED

- The first board restart script ended with an error at the `Invoke-WebRequest` check (connection refused): the script had an extra `Invoke-CimMethod` call for `Win32_ProcessStartup`, and at that moment the board was not listening on port 5180. By then the stop, the file replacement and copying had been done. I started the board with a repeated `Win32_Process.Create` call (`ShowWindow = 0`, working folder `board-0004`), PID 31860, response 200. There are no duplicate processes (checked by list). I did not find out why there was no process after the first script: UNCHECKED.

## BLOCKED

none

## OUT_OF_SCOPE

- Open lab chats launched before the replacement keep the previous servers (`server-0004` PID 16668 on build `e87e107` and `server-0003` PID 42756, 27992). Only restarted chats will see the new 13 tools.
- The Antigravity hook was checked by feeding input data into `GrayFactory.AntiGravityHook.exe`, not by a live client call. The `hook/` (Claude/Codex) hook was not part of the ticket.

## IMPLEMENTED

- The board page is rebuilt (`npm run build`, code 0; `index-DXj6n5be.js`, `index-ZfZMWbQj.css`). Publication of server, board and hook: Release, `--self-contained false`, `NUGET_PACKAGES=BUILD/nuget`, into `BUILD/T0147/`, codes 0.
- Server: each file of `server-0004/` was moved by renaming into `ARCHIVE/server-0004-e87e107/`, the new build was copied in its place.
- Hook: the contents of `anti-gravity-hook/` were moved into `ARCHIVE/anti-gravity-hook-2e23bf3/`, the new build copied.
- Board: the command line of PID 43196 was checked before stopping (`board-0004`, `--runtime-root runtime`, without port 5182), only it was stopped; `board-0004/` was moved into `ARCHIVE/board-0004-8d008cc/`, the new build copied, the board launched hidden and separately from the terminal.

## FACTS

### Delivered

- Build `99b1819` in `D:/.DEV/gray-factory-core/server-0004/`, `board-0004/`, `anti-gravity-hook/`.
- Archives of the previous builds: `ARCHIVE/server-0004-e87e107/`, `ARCHIVE/board-0004-8d008cc/`, `ARCHIVE/anti-gravity-hook-2e23bf3/`.

### Files

- Created: `BUILD/T0147/{server,board,hook}/`, `BUILD/T0147/bench.py`, `BUILD/T0147/chk.py`; `ARCHIVE/server-0004-e87e107/`, `ARCHIVE/board-0004-8d008cc/`, `ARCHIVE/anti-gravity-hook-2e23bf3/`.
- Replaced: the contents of three folders in `gray-factory-core` (`server-0004/`, `board-0004/`, `anti-gravity-hook/`).
- As a side effect `gray-factory-mcp/src/GrayFactory.Board/wwwroot/`, `bin`, `obj` were rebuilt (ignored by Git).
- Logs in `RUNLOGS/`: `T0147_20261216-1923_CODER_install-rename-and-fast-board_` + `publish.log`, `vite.log`, `hashes.txt` (sha256 of all files of `BUILD/T0147/`), `before.txt`, `after.txt` (measurement), `before.json`, `after.json` (`/api/board` responses), `mcp-check.txt`, `hook-call-mcp.txt`, `hook-direct.txt`.

### ChecksRun

- `diff -r` of each of the three installed folders with `BUILD/T0147/<part>` → empty; no extra files.
- Server archive: `diff -r ARCHIVE/server-0004-e87e107 BUILD/T0144/publish` → empty (that is, it is the `e87e107` build). The board and hook archives are the same files moved by renaming without change (there is no previous reference for them in `BUILD`; the board in the archive has the page `index-DXj6n5be.js`, as recorded in `T0141`).
- The server launched with the command and arguments from `.mcp.json`: `initialize` → `gray-factory-mcp 0.1.0`; `tools/list` → 13 tools, `rename_task` `required` = `["taskId","title"]`; exit code 0, stderr empty. Tools were not called.
- Hook: input `call_mcp_tool` → `rename_task` of the main chat (`conversationId` = `rootConversationId`) → `agentId: main`, `client: antigravity`, `sessionHash` added into `Arguments`. The direct tool name gives the same. For a subagent `agentId` = `subagent:<12 hex>`.
- 5180: `GET /` → 200 (serves `index-DXj6n5be.js`), `GET /api/board` → 200. Responses before and after are equal after removing `generatedAt` (JSON comparison). Measurement: see Summary.
- 5182 → 200, PID 32160 with the previous command line; PID 16668 is alive.
- `git -C gray-factory-mcp status --short` → empty.
- I did not touch `state.db`; the `-wal`/`-shm` next to it are kept by the running system.

## JUDGMENT

### IssuesAndRisks

- A measurement of 30 requests in a row on one machine: the gain is visible by the median (about 2.7 times), but the maximum after the replacement is higher (174 ms, an outlier of the first request after startup). The sample size is small.
- The running lab chat (PID 16668) keeps working on the old files from memory; on restart it will take the new ones.

### FollowUp

- LEAD: restart the lab chats to see `rename_task` (13 tools).

**Return procedure.** Close the lab clients.
1. Server: delete the files from `D:/.DEV/gray-factory-core/server-0004/` and copy into it the contents of `ARCHIVE/server-0004-e87e107/`.
2. Hook: likewise replace the contents of `anti-gravity-hook/` with `ARCHIVE/anti-gravity-hook-2e23bf3/`.
3. Board: stop board 5180 (check the command line: `board-0004`, not port 5182), replace the contents of `board-0004/` with `ARCHIVE/board-0004-8d008cc/`, launch hidden with `--runtime-root runtime`.
The database and settings did not change, schema `0004` is the same, there is no need to roll them back.
