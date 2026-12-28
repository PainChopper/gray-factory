# `T0149` — Moving cryptan-one to server and database 0004

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0149_20261216-1943_CODER_cryptan-upgrade-0004.md`

## Summary

- The cryptan-one database is moved to schema `0004`: server `0004` was launched once on the working database with closed input, exit code 0.
- Before this a backup was taken through `VACUUM INTO`, `integrity_check` of the copy = `ok`.
- The numbers add up: tickets 528 (was 528), tasks 1 (was 0), journal rows 529 (was 528). There are no tickets without a task.
- The migration created the task "Tickets before the migration" (`IN_PROGRESS`) and moved all 528 tickets into it; the database had not a single task before the move, so all tickets were without a task.
- The four open tickets remain open: `T0377` and `T0421` — `IN_PROGRESS`, `T0528` and `T0529` — `NEW`; all four are now in task 1.
- The cryptan-one `.mcp.json` points to `server-0004`, the server responds: `initialize` and `tools/list`, 13 tools.
- `DOCS/connections.md` is updated.

## FAILED

- The first parsing of the snapshots for comparison fell on encoding (`cp1251` instead of UTF-8). This is an error of my comparison command, not of the database. I repeated with `python -X utf8`, the result was obtained.

## BLOCKED

none

## OUT_OF_SCOPE

- `0003` servers already running with other clients on the cryptan-one database (if sessions are open) will not be able to create a ticket without a task. They will keep working until the session restarts; there were none in the process list at the moment of start.
- cryptan-one has no board (not part of the ticket), I launched nothing.

## IMPLEMENTED

- Copy of the database before the move: `D:/.DEV/cryptan-one-runtime/ARCHIVE/state-20261216-before-0004.db`.
- Move of the database to `0004` by launching `server-0004/GrayFactory.Mcp.Server.exe --runtime-root D:/.DEV/cryptan-one-runtime` once, stdin closed, exit with code 0.
- In `D:/.DEV/cryptan-one/.mcp.json` the substring `server-0003` is replaced with `server-0004`.
- In `DOCS/connections.md`: cryptan-one is moved to `0004` (since 16.12, `T0149`), the database copy is named, the phrases saying that `0003` is held by cryptan-one are fixed.

## FACTS

### Delivered

- The cryptan-one database on schema `0004`, the connection moved.
- Return procedure (if needed):
  1. Make sure no server or board holds the database.
  2. Save the current `state.db`, `state.db-wal`, `state.db-shm` aside.
  3. Copy `ARCHIVE/state-20261216-before-0004.db` over `state.db` and delete `-wal` and `-shm`.
  4. Return `server-0003` in `.mcp.json`.
  5. Records made after the move are absent in the copy.

### Files

- `D:/.DEV/cryptan-one-runtime/ARCHIVE/state-20261216-before-0004.db` — created, the copy before the move.
- `D:/.DEV/cryptan-one-runtime/state.db` — changed only by launching server `0004` (schema, task, journal row). The server also writes `calls/`.
- `D:/.DEV/cryptan-one/.mcp.json` — one path substring changed; the previous version is saved in `BUILD/T0149/mcp-before.json`.
- `DOCS/connections.md` — changed (three places: description of versions, table row, section "If you need to return to how it was").
- `BUILD/T0149/before.json`, `BUILD/T0149/after.json` — table snapshots of the copy and the database after the move (for comparison).
- `RUNLOGS/T0149_vacuum.log`, `RUNLOGS/T0149_before.log`, `RUNLOGS/T0149_server-run.log`, `RUNLOGS/T0149_handshake.log` — check logs.

### ChecksRun

- Process list: not a single `GrayFactory.Mcp.Server` on `cryptan-one-runtime`; there were servers and boards only of the lab and LoadGen. Matched what was expected.
- Copy: `integrity_check` = `ok`; in `SchemaVersions` the scripts `0001`–`0003`; tasks 0, tickets 528, journal 528, tickets without a task 528; `T0377`, `T0421` `IN_PROGRESS`, `T0528`, `T0529` `NEW`, `TaskId` empty.
- Database after the move: `integrity_check` = `ok`; `foreign_key_check` empty; in `SchemaVersions` `0001`–`0004` (`0004_RequireTicketTask`); journal mode `wal`.
- Tickets: all columns except `TaskId` matched the copy; the previous 528 journal rows did not change; the new row 529 — `CREATED TASK 1`, `IN_PROGRESS`. Matched `Inputs`.
- Open tickets: the same four with the same states. Matched.
- Connection: the server with the path from the new `.mcp.json` answered `initialize` (`gray-factory-mcp 0.1.0`) and `tools/list`: 13 tools (`probe`, `show_ticket`, `list_tickets`, `search_tickets`, `list_task_tickets`, `show_task`, `list_tasks`, `get_or_create_task`, `change_task_state`, `rename_task`, `get_or_create_ticket`, `commit_ticket`, `change_ticket_state`); exit 0, stderr empty.
- `.mcp.json`: `diff` with the previous shows a change of a single line (`server-0003` → `server-0004`).

## JUDGMENT

### IssuesAndRisks

- All 528 tickets are now in one task "Tickets before the migration", it is `IN_PROGRESS` because of four open tickets. When they close, the task has to be moved to `DONE`. This is a consequence of the migration rules, not an error.
- The control check `tools/list` after the move connected the server to the working database; it makes no changes in it, I did not recount after it (`UNCHECKED`).
- Claude Code clients for cryptan-one need a new session to pick up the new connection.

### FollowUp

- `LEAD`: ask the owner to open a new session in cryptan-one and call `probe`; if desired, name the open tickets in tasks more meaningfully (`rename_task`, `get_or_create_task`) — only by the owner's decision.
