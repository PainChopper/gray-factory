# `T0148` — Moving LoadGen to server and database 0004

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0148_20261216-1923_CODER_loadgen-upgrade-0004.md`

## Summary

The assignment is fully done, all Checks passed. `T0147` was finished with passed checks before that.

- A copy of the LoadGen database before the migration was taken through `VACUUM INTO`, `integrity_check` = `ok`. Before the trial it was confirmed: 68 tasks, 826 tickets, 894 journal rows, 0 tickets without a task. So the migration was not supposed to create a task and a journal row, and did not.
- The trial on the second copy (`BUILD/T0148/rehearsal/`) and the live database: cross-check `MATCH`. Tickets, tasks, journal match in all fields (826, 68, 894), the counters are the same (`Tickets` 8420, `Tasks` 68, `Journal` 894), `SchemaVersions` `0001`–`0004`, `integrity_check` = `ok`, `foreign_key_check` empty, `Tickets.TaskId` `NOT NULL`. The index `Tickets_NameWithoutTask` is removed by the migration, as intended.
- Server: at the moment of the live migration no server was working on the LoadGen database (checked by the process list); the migration was performed by one launch of `server-0004` with closed input, code 0, stdout and stderr empty.
- Board 5182 is restarted from `board-0004/` (new PID 24660). Time of `GET /api/board`, 30 requests: before median 121.8 ms (min 117.5; p90 132.3; max 157.3), after median 27.6 ms (min 22.8; p90 37.3; max 79.4). The response before and after is the same, except `generatedAt` (68 tasks, 826 tickets).
- LoadGen `.mcp.json`: only the substring `server-0003` → `server-0004` changed (`diff`: one line). The server with the path from it answers `initialize` and `tools/list`: 13 tools.
- Board 5180 (PID 31860) and other processes are not touched, product `git status` is empty.

## FAILED

- The first cross-check run showed `MISMATCH` on the trial at one point: my script expected the script name of `SchemaVersions` in the form `0001…`, but in the database the names have a namespace prefix (`GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql`). The data was correct. I fixed the check (search for `.000N_` in the name), reran the trial cross-check on the same files, result `MATCH`; the live database was cross-checked with the already fixed script.
- The snapshot of the live database before the migration differed from the snapshot of the copy only in the journal mode: the live one has `wal`, the copy `delete` (this is a property of `VACUUM INTO`, as in `T0141`). All data and counters matched.

## BLOCKED

none

## OUT_OF_SCOPE

- cryptan-one stays on `server-0003` and `board/` with schema `0003`; its move is needed as a separate ticket in the same order.
- There are no `server-0003` processes on the LoadGen database now (checked by the process list), so all new chats of the project will get the new server.
- I did not check the shortcuts and launch scripts of board 5182, if there are any (outside WriteAllowlist): those that point to `board/` will not work on a `0004` database.

## IMPLEMENTED

- Database copy, copy of `.mcp.json` and `DOCS/connections.md`, trial, one launch of the new server on the live database, replacement of board 5182, edit of the server path in `.mcp.json`, edit of `DOCS/connections.md`.
- The command line of PID 32160 was checked before stopping (`gray-factory-core\board\GrayFactory.Board.exe`, LoadGen runtime, `--port 5182`), only it was stopped. The new board is launched through `Win32_Process.Create`, `ShowWindow = 0`, working folder `board-0004`.
- `DOCS/connections.md`: LoadGen in the project table — `0004` (since 16.12, `T0148`), the LoadGen board from `board-0004`, a paragraph added about the copies and that only cryptan-one is held by `0003`.

## FACTS

### Delivered

- LoadGen database `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/state.db` on schema `0004`.
- Copy before the migration: `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/ARCHIVE/state-20261216-before-0004.db` (585 728 bytes, journal mode `delete`).
- Settings copies: `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/ARCHIVE/settings-20261216-0004/loadgen__.mcp.json`, `lab__DOCS__connections.md`.

### Files

- Created: database copy and `settings-20261216-0004/` in LoadGen ARCHIVE; `BUILD/T0148/` (scripts `snap.py`, `vacuum.py`, `compare.py`, `chk.py`, `bench.py`, trial database `rehearsal/state.db`, snapshots `*_before-archive.json`, `*_rehearsal-after.json`, `*_before-live.json`, `*_after-live.json`); logs `RUNLOGS/T0148_20261216-1923_CODER_loadgen-upgrade-0004_` + `rehearsal-compare.txt`, `live-compare.txt`, `before.txt`, `after.txt`, `before.json`, `after.json`, `mcp-check.txt`, `rehearsal-server.{out,err,exit}`, `live-server.{out,err,exit}`.
- Changed: `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/state.db` (migration `0004`, by one launch of the new server); `D:/.DEV/ingestion-lab/ingestion-lab/.mcp.json` (path substring); `DOCS/connections.md`.

### ChecksRun

- Cross-check of the trial and live database (`RUNLOGS/..._rehearsal-compare.txt`, `..._live-compare.txt`): all PASS, `RESULT: MATCH`. The snapshot of the live database before the migration equals the snapshot of the copy, except the journal mode.
- 5182: `GET /` and `GET /api/board` → 200; process 24660 is launched from `board-0004`; `/` serves `index-DXj6n5be.js` (the previous board served `index-BcnvHSOs.js`); the API response equals the previous one, except `generatedAt`.
- The new `.mcp.json` is parsed by `json.load`; `diff` with the copy — one line. The server with this path: `initialize` → `gray-factory-mcp 0.1.0`; `tools/list` → 13 tools; `rename_task` `required` = `["taskId","title"]`; code 0. Modifying tools were not called.
- 5180 → 200, PID 31860 the same; PIDs 16668, 27992, 42756 are alive. `git -C gray-factory-mcp status --short` → empty.
- There were no direct database changes through SQL: my own queries are only reads (`mode=ro`) and `VACUUM INTO`.

## JUDGMENT

### IssuesAndRisks

- There is no way back to `0003` without returning the database: the old server and board do not open schema `0004`.
- The copy was taken at 19:26, the migration done at 19:27, the snapshot before the migration matched the copy, there were no new records between them. Records after the migration will be lost along with the database on return.
- The "after" time was measured on one launch over 30 requests; the speedup is about 4.4 times by median.

### FollowUp

- LEAD: decide about moving cryptan-one (a separate ticket).
- LEAD: open a new LoadGen chat and call `probe` and `list_tasks`, make sure the connection to `server-0004` works.

**Return procedure.** All steps with the LoadGen clients closed.
1. Connection: copy `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/ARCHIVE/settings-20261216-0004/loadgen__.mcp.json` to `D:/.DEV/ingestion-lab/ingestion-lab/.mcp.json`; `lab__DOCS__connections.md` — to the lab's `DOCS/connections.md`.
2. Board 5182: check the command line (`board-0004`, `--port 5182`, LoadGen runtime; not 5180) and stop it. Do not start the old board `board/` on the `0004` database until step 3.
3. Database: stop all `GrayFactory.Mcp.Server.exe` processes and boards on this runtime. Delete `state.db-wal` and `state.db-shm` next to `state.db` (a foreign journal must not be left next to a substituted file). Put `ARCHIVE/state-20261216-before-0004.db` in place of `state.db` (a copy, keep the archive). All records after 19:27 16.12 will be lost.
4. Start `D:/.DEV/gray-factory-core/board/GrayFactory.Board.exe --runtime-root D:\.DEV\ingestion-lab\ingestion-lab-agents-runtime --port 5182` hidden.
