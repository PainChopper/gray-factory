# `T0141` — Moving the lab to server and database 0004

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0141_20261216-1840_CODER_lab-upgrade-0004.md`

## Summary

The assignment is completed in full, all Checks passed.

- The server and board were published from `HEAD` `8d008cc` into `server-0004/` and `board-0004/`. The board page was rebuilt from the current code: the old one in `wwwroot` was from 15.12.
- A copy of the live database was taken before the migration through `VACUUM INTO`, `integrity_check` = `ok`.
- The trial on a copy ran before the live migration, the cross-check agreed on every item.
- The live database was migrated once by the new server, exit code 0. The cross-check agreed on every item.
  - Tickets: there were 141, there are now 141. Tasks: there were 14, there are now 15. Journal lines: there were 351, there are now 352. `SchemaVersions` has four scripts.
  - 65 tickets whose `TaskId` was empty moved into the new task. Task No. 15 "Tickets before the migration", state `DONE` (there were no open tickets without a task), created `2026-12-12T18:40:00Z`, updated `2026-12-16T21:43:43Z`. Journal line No. 352: `CREATED`, `TASK`, key 15, state `DONE`.
  - The ticket number counter is the same: 141.
- Board 5180 was restarted from `board-0004` (PID 43196). Board 5182 was not touched: PID 32160, the same command line.
- The lab settings (`.mcp.json` ×2, `.codex/config.toml`, `mcp_config.json`) lead to `server-0004`, `open-board.ps1` to `board-0004`. The previous copies are kept. `DOCS/connections.md` describes the two versions.
- One correction along the way: my first version of the comparing script looked in the journal for `Entity` = `Task`, while the database has `TASK` everywhere. The trial showed "MISMATCH" on this one item. The data was correct at the time. I brought the script in line with the actual convention of the database (checked against the 14 previous `TASK`/`CREATED` lines) and recalculated the trial cross-check with the same files. The live database was cross-checked with the already fixed script.
- The old `server-0003` servers (PID 8656, 42756, 27992, 19080) are running and were not touched. They will not be able to create a ticket without a task.

## FAILED

- The trial cross-check on the first run gave `MISMATCH` because of an error in my script (case `Task` versus `TASK`), not because of the database. Fixed as described in Summary; nothing in the database or the copy was changed. The other items passed on the first run too.
- `sed -i` while editing `open-board.ps1` removed the `\r` in the last line (in the original that line ended with CRLF, the others with LF). I noticed it through `diff`, rewrote the file byte for byte from the copy replacing only the path substring; now exactly one line differs.

## BLOCKED

none

## OUT_OF_SCOPE

- Board 5182 (LoadGen) and the client projects cryptan-one and LoadGen stay on `server-0003`/`board`, their databases on schema `0003`. They have to be moved by a separate ticket in the same order: copy, trial, migration, board, connections.
- I did not check the `Gray Factory Board.lnk` shortcut on the desktop (outside WriteAllowlist). If it runs the exe directly rather than `open-board.ps1`, it still points to `board/`, and the old board will not start on a `0004` database.
- The already open lab chats hold `server-0003` processes (4 of them). They will pick up the new server only after a chat restart.

## IMPLEMENTED

- Publication: `dotnet publish` Release, `--self-contained false`, `NUGET_PACKAGES=BUILD/nuget`. The page: `npm run build` in `gray-factory-mcp/board` (tsc and vite, code 0), the result into the Git-ignored folder `src/GrayFactory.Board/wwwroot`, then published into `board-0004/wwwroot`. The files `index-DXj6n5be.js`, `index-ZfZMWbQj.css` match the just built ones; there is no old build (from 15.12) in `board-0004`. `0004_RequireTicketTask` is present in both `GrayFactory.Tracking.Sqlite.dll`.
- A database copy through `VACUUM INTO` (read-only connection), integrity check.
- Trial on a copy in `BUILD/T0141/rehearsal/` with `--runtime-root` of this folder, then the cross-check.
- Copies of the settings, a repeated "before" snapshot on the live database (matched the archive copy down to the last row), one migration, the cross-check.
- Restart of board 5180: the command line of PID 24832 was verified before stopping (`gray-factory-core\board\...`, `--runtime-root runtime`, without port 5182), only it was stopped. Start through `Win32_Process.Create`, `ShowWindow = 0`, working folder `board-0004`.
- Editing of the settings and `open-board.ps1` only by the path substring; encoding and line endings are the same (verified by a byte comparison with the copies).
- `DOCS/connections.md`: the two versions, which project is on which version, that new projects connect to `0004`, the connections in the examples on `server-0004`, a link to the order of going back.

## FACTS

### Delivered

- Server: `D:/.DEV/gray-factory-core/server-0004/`. Board: `D:/.DEV/gray-factory-core/board-0004/`.
- Database copy before the migration: `ARCHIVE/state-20261216-before-0004.db` (282,624 bytes, journal mode `delete`, without `-wal`/`-shm`).
- Settings copies: `ARCHIVE/settings-20261216-0004/`: `lab__.mcp.json`, `lab__gray-factory-mcp__.mcp.json`, `lab__codex__config.toml`, `lab__agents-plugin__mcp_config.json`, `lab__open-board.ps1`, `lab__DOCS__connections.md`.
- Live database cross-check: `RUNLOGS/T0141_20261216-1840_CODER_lab-upgrade-0004_live-compare.txt` (19 items, all PASS, `RESULT: MATCH`).
- Trial cross-check: `RUNLOGS/T0141_20261216-1840_CODER_lab-upgrade-0004_rehearsal-compare.txt` (`MATCH`).
- Snapshots: `..._before-archive.json`, `..._before-live-early.json`, `..._before-live.json`, `..._after-live.json`, `..._rehearsal-after.json` in `RUNLOGS/`. These are full exports of `Tickets`, `Tasks`, `Journal`, `SchemaVersions` and `sqlite_sequence`.
- Server output: `..._rehearsal-server.{out,err,exit}`, `..._live-server.{out,err,exit}`: `stdout`/`stderr` are empty, code 0.
- MCP check: `RUNLOGS/T0141_20261216-1840_CODER_lab-upgrade-0004_mcp-check.txt`.
- Publication and page build logs: `..._publish.log`, `..._vite.log`.

### Files

- Created: `server-0004/`, `board-0004/` (in `gray-factory-core`), `ARCHIVE/state-20261216-before-0004.db`, `ARCHIVE/settings-20261216-0004/*`, `BUILD/T0141/rehearsal/state.db` (the trial copy, migrated after the trial; left in place), the files `RUNLOGS/T0141*`.
- Changed: `.mcp.json`, `gray-factory-mcp/.mcp.json` (not tracked by Git), `.codex/config.toml`, `.agents/plugins/gray-factory-lab/mcp_config.json` (in each `server-0003` → `server-0004`), `open-board.ps1` (`board` → `board-0004`), `DOCS/connections.md`.
- Changed through the server: `state.db` (migration `0004`); `-wal` and `-shm` next to it.
- Side result: `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` and `bin`/`obj` were rebuilt (ignored by Git).

### ChecksRun

- `PRAGMA integrity_check` on the copy → `ok`. On the trial and live database after the migration → `ok`; `PRAGMA foreign_key_check` → empty; `Tickets.TaskId` is declared `NOT NULL`; indexes `Journal_Entity_Id`, `Tasks_OpenTitle`, `Tickets_TaskIdName` (the old `Tickets_NameWithoutTask` was removed by the migration, as intended).
- The snapshot of the live database right before the migration equals the snapshot of the archive copy in all tables: 141 tickets, 14 tasks, 351 journal lines, 3 `SchemaVersions` records, counters `Tickets` 141 / `Journal` 351 / `Tasks` 14 / `SchemaVersions` 3.
- Cross-check (trial and live, the same): the number and numbers of tickets are the same; all fields except `TaskId` have not changed; `TaskId` changed only in the 65 tickets with an empty value and in all of them points to task 15; in the rest it did not change; there are no empty `TaskId`; the previous 14 tasks and 351 journal lines have not changed; one task and one journal line were added; the `Tickets` counter is the same (141); `SchemaVersions`: `0001`–`0004`.
- `GET /` and `GET /api/board` on 5180 → 200; `/api/board` has 15 tasks and 141 tickets, as in the database; `/` serves `index-DXj6n5be.js`; process 43196 was started from `board-0004`.
- `GET /` and `GET /api/board` on 5182 → 200; process 32160, the command line is the same; serves the previous `index-BcnvHSOs.js`.
- The new server with the path from `.mcp.json` (run on the live database without migrating calls): `initialize` → `gray-factory-mcp 0.1.0`, `tools/list` → 12 tools, `required` of `get_or_create_ticket` = `["role","name","taskId"]`. No changing tools were called; the exit code on closing stdin is 0.
- The three `.json` were parsed with `json.load`, `config.toml` was parsed with `tomllib`; byte comparison with the copies: only the path substring differs.
- `git -C gray-factory-mcp status --short` → empty.
- There were no direct changes to the database through SQL: my own queries were only reading (`mode=ro`) and `VACUUM INTO`.

## JUDGMENT

### IssuesAndRisks

- The old `0003` servers stay on the live database. The queries are compatible, but they will not create a ticket without a task, and with a task will create it without problems. Until the chats are restarted, the lead may get a database error. I recommend restarting the lab chats.
- There is no way back to `0003` without restoring the database: the old server and board do not open schema `0004` (code 2).
- The database copy was taken at 18:42, the migration was run at 18:43. There were no new records between them (the snapshots matched).
- I ran the migration exactly once. I did the MCP check with a separate launch already after the migration; it did not call changing tools.

### FollowUp

- LEAD: after restarting the lab chat, call `list_tasks` and `list_tickets`, check the task "Tickets before the migration" (No. 15, `DONE`) and that `get_or_create_ticket` without `taskId` gives `INVALID_ARGUMENT` with a reason.
- LEAD: decide about cryptan-one and LoadGen (by a separate ticket) and about the desktop shortcut.

**The order of going back.** Do all steps with the lab clients closed: otherwise the processes hold `state.db`, `-wal` and `-shm`.

1. Settings. Copy the files back from `ARCHIVE/settings-20261216-0004/`: `lab__.mcp.json` → `.mcp.json`, `lab__gray-factory-mcp__.mcp.json` → `gray-factory-mcp/.mcp.json`, `lab__codex__config.toml` → `.codex/config.toml`, `lab__agents-plugin__mcp_config.json` → `.agents/plugins/gray-factory-lab/mcp_config.json`, `lab__open-board.ps1` → `open-board.ps1`, `lab__DOCS__connections.md` → `runtime/DOCS/connections.md`.
2. Board. Stop board 5180 (verify the command line: `board-0004`, `--runtime-root ...\gray-factory-lab\runtime`, not 5182; now PID 43196). Do not start the old board `board/` on a `0004` database: it will not open schema `0004`. Start it only after step 3.
3. Database. Stop all `GrayFactory.Mcp.Server.exe` processes and boards holding `runtime/state.db`. Delete `state.db-wal` and `state.db-shm` lying next to `state.db`. Warning: you must not leave the `-wal` and `-shm` of the `0004` database next to the substituted file, otherwise SQLite will apply a foreign journal to another database and corrupt it. After that put `ARCHIVE/state-20261216-before-0004.db` in place of `state.db` (a copy, keep the archive). The copy was taken without `-wal`/`-shm`; the server itself will switch it to WAL at startup. Warning: all records after 18:43 on 16.12 (tickets, tasks, journal, including the closing of `T0141`) will be lost together with the database.
4. Start the board from `D:/.DEV/gray-factory-core/board/GrayFactory.Board.exe --runtime-root runtime` hidden (as in `T0122`) and open the chats again: the `server-0003` server will accept the `0003` database.
