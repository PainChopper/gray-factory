# `T0109` — Historical backfill of client and session fields in `gray-factory-lab/runtime/state.db`

Role: `CODER`
Task: `6`
SourceTicket: `MAIL/CODER/IN/T0109_20261215-2239_CODER_backfill-lab-clients.md`

## Summary

- Before any changes, a consistent WAL-safe backup of the `state.db` database was made through `VACUUM INTO` into `ARCHIVE/state-20261215-before-backfill.db` (`208896` bytes, `PRAGMA integrity_check` = `ok`).
- A full dry-run parse of all 6 `calls/*.jsonl` files (`206` calls, of which `156` successful and `1` rejected mutating call) was done and matched against all `220` `Journal` rows, `7` `Tasks` and `109` `Tickets`: each history row `Id 65..220` got a one-to-one confirmation (discrepancies in `taskId` in `get_or_create_ticket` arguments for tickets relinked later, `T0065`–`T0074`, `T0083`–`T0084`, were found and handled by checking on `(Role, Name, ±2s)`).
- In one `BEGIN IMMEDIATE ... COMMIT` transaction (`busy_timeout = 30000`) only `NULL` fields were updated in `Journal` (`154` rows), `Tasks` (`7` rows) and `Tickets` (`44` rows: `T0065`–`T0108`); imported `T0001`–`T0064` (`64` tickets and `64` `Journal` rows) were left `NULL`, already filled fields (`T0109`, `Tasks.ClaimedInSessionId` on `#1`, `#2`, `#3`, `#5`) were not overwritten.
- The `PRAGMA integrity_check` check returned `ok`, a repeat dry-run after applying showed `0` planned updates, the invariants of unchanged `SchemaVersions`, dates, statuses and texts passed, `GET http://127.0.0.1:5180/api/board` returned `200 OK` with filled client fields for all `7` tasks and statistics for tickets.

## FAILED

- While preparing diagnostic scripts in `BUILD/T0109/`:
  1. The first run of `BUILD/T0109/inspect_data.py` ended with `sqlite3.OperationalError: no such column: Id` on the `Tickets` table, since the primary key of `Tickets` is `Number`. Fixed by using `ORDER BY rowid` / `ORDER BY Number`.
  2. The first run of `BUILD/T0109/dry_run.py` stopped at `Journal#65` and then at `Journal#128`/`#132` (`T0083`, `T0084`): in early `get_or_create_ticket` calls, tickets `T0065`–`T0074` were created without `taskId` (before task `#1` was created), while `T0083`–`T0084` were created with `taskId: 1` and later assigned to task `#4`. The matching rule for `get_or_create_ticket` was adjusted to `(Role, Name, |Δt| <= 2.0s)` keeping the `1-to-1` check; after the fix all `154` historical `Journal` rows matched unambiguously, before modification of the database began.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Backup beforehand (`BUILD/T0109/backup.py`):**
  - Ran `VACUUM INTO 'runtime\ARCHIVE\state-20261215-before-backfill.db'` with `busy_timeout = 30000` and a check of `PRAGMA integrity_check` = `ok` on the copy.
- **Source analysis and evidence-based matching (`BUILD/T0109/dry_run.py`, `BUILD/T0109/check_reverse.py`):**
  - All 6 call journals were checked:
    - Claude Code: `20261215T001423Z_18748.jsonl` (session `2ee30577...`), `20261215T011424Z_9504.jsonl` (session `e61746e9...`), `20261215T050246Z_22052.jsonl` (session `9bf3a160...`).
    - Antigravity (before `server-0003`): `20261215T032731Z_12192.jsonl` and `20261215T191121Z_29076.jsonl` (`agentId: "main"`, `sessionHash: null` at the top level; in lines `22..33` of file `29076` the `arguments` already carry `client: "antigravity"` and `sessionHash: "d597a046..."`, but the old server did not yet write them to the database).
    - Antigravity (`server-0003`): `20261216T013536Z_1396.jsonl` (`T0109`, already filled by the server).
  - The reverse check `check_reverse.py` confirmed: all `156` successful mutating calls in `calls/*.jsonl` correspond to `156` `Journal` rows (`Id 65..220`), and the only unmatched mutating call in `calls/` is the rejected `change_task_state(taskId=1, newState=DONE)` (`INVALID_TRANSITION` in `12192.jsonl:22`), which creates no `Journal` record.
- **Applying the backfill in one transaction (`BUILD/T0109/apply_backfill.py`):**
  - Inside `BEGIN IMMEDIATE ... COMMIT` (`busy_timeout = 30000`):
    - `Journal`: for `83` rows with a non-empty `SessionId` before `2026-12-16T01:35:00Z` and confirmation in the Claude Code logs, `Client = 'claude-code'` was set; for `71` rows with `SessionId IS NULL` and `Client IS NULL`, matched unambiguously with `12192.jsonl`/`29076.jsonl`, `Client = 'antigravity'` and `SessionId = 'd597a046'` were set. Rows `T0001`–`T0064` (`64` of them) were left `NULL`, rows of `T0109` (`2` of them) were not touched.
    - `Tasks`: synchronized `CreatedByClient`, `CreatedInSessionId` (by the `CREATED` event in `Journal`) and `ClaimedByClient`, `ClaimedInSessionId` (by the `STATE_CHANGED` `NEW -> IN_PROGRESS` event and keeping the already filled `ClaimedInSessionId` on tasks `#1`, `#2`, `#3`, `#5`) using `COALESCE` without overwriting non-`NULL` values and without violating `CHECK (State <> 'NEW' OR ClaimedInSessionId IS NULL)`.
    - `Tickets`: synchronized `CreatedByClient`, `CreatedInSessionId` by the `CREATED` event in `Journal` for `T0065`–`T0108` (`44` rows) through `COALESCE`; `T0001`–`T0064` were left `NULL`, `T0109` was not overwritten.

## FACTS

### Delivered

#### Tasks (`Tasks` and `GET http://127.0.0.1:5180/api/board`)

| # | Title | State | `createdByClient` | `createdInSessionId` (prefix) | `claimedByClient` | `claimedInSessionId` (prefix) | `lastMovedByClient` | `lastMovedInSessionId` (prefix) |
|---|---|---|---|---|---|---|---|---|
| 1 | Owner board | `DONE` | `claude-code` | `e61746e9` | `claude-code` | `e61746e9` | `antigravity` | `d597a046` |
| 2 | Storybook TypeScript 6 | `DONE` | `claude-code` | `e61746e9` | `claude-code` | `e61746e9` | `claude-code` | `e61746e9` |
| 3 | Owner board ticket viewer | `DONE` | `claude-code` | `e61746e9` | `claude-code` | `e61746e9` | `claude-code` | `e61746e9` |
| 4 | Owner board task tree | `IN_PROGRESS` | `antigravity` | `d597a046` | `antigravity` | `d597a046` | `antigravity` | `d597a046` |
| 5 | Import tasks from the old index | `DONE` | `claude-code` | `9bf3a160` | `claude-code` | `9bf3a160` | `claude-code` | `9bf3a160` |
| 6 | Ticket creator session tracking | `IN_PROGRESS` | `antigravity` | `d597a046` | `antigravity` | `d597a046` | `antigravity` | `d597a046` |
| 7 | General research | `IN_PROGRESS` | `antigravity` | `d597a046` | `antigravity` | `d597a046` | `antigravity` | `d597a046` |

#### Statistics for `Tickets` (`109` tickets in total; matches between `state.db` and `/api/board`)

| Client | Session (prefix) | Number of tickets | Range / note |
|---|---|---|---|
| `claude-code` | `2ee30577` | `9` | `T0065`–`T0073` |
| `claude-code` | `e61746e9` | `8` | `T0074`–`T0081` |
| `claude-code` | `9bf3a160` | `6` | `T0088`, `T0092`, `T0094`, `T0095`, `T0097`, `T0103` |
| **Total `claude-code`** | — | **`23`** | `createdByClient = 'claude-code'` (and `lastMovedByClient = 'claude-code'` for `23` tickets) |
| `antigravity` | `d597a046` | `22` | `T0082`–`T0087`, `T0089`–`T0091`, `T0093`, `T0096`, `T0098`–`T0102`, `T0104`–`T0108` (`21` updated) + `T0109` (`1` not overwritten) |
| `null` | `null` | `64` | Imported `T0001`–`T0064` without history in `calls/*.jsonl` |

#### Statistics for `Journal` (`220` rows in total)

| Client | Session (prefix) | Number of rows | Note |
|---|---|---|---|
| `claude-code` | `2ee30577` | `27` | Session `20261215T001423Z_18748.jsonl` |
| `claude-code` | `e61746e9` | `34` | Session `20261215T011424Z_9504.jsonl` |
| `claude-code` | `9bf3a160` | `22` | Session `20261215T050246Z_22052.jsonl` |
| **Total `claude-code`** | — | **`83`** | All `83` updated by `SessionId` and confirmed in `calls/*.jsonl` |
| `antigravity` | `d597a046` | `73` | `71` updated from `12192.jsonl`/`29076.jsonl` + `2` rows of `T0109` (`server-0003`) not touched |
| `null` | `null` | `64` | Imported `T0001`–`T0064` (`Id 1..64`) |

- The evidence log of the final checks is saved in [`RUNLOGS/T0109_20261215-2239_CODER_backfill-lab-clients_log.txt`](../../../RUNLOGS/T0109_20261215-2239_CODER_backfill-lab-clients_log.txt).

### Files

- `state.db` — only `NULL` client and session fields were updated: `Journal` (`154` rows), `Tasks` (`7` rows), `Tickets` (`44` rows).
- `ARCHIVE/state-20261215-before-backfill.db` — a consistent backup created through `VACUUM INTO` before the changes began (`208896` bytes).
- `RUNLOGS/T0109_20261215-2239_CODER_backfill-lab-clients_log.txt` — the log of the final cross-check was created (backup size, repeat dry-run `0/0/0`, diff invariants, `PRAGMA integrity_check`, SQL summary, response of `GET http://127.0.0.1:5180/api/board` and `git status --short` in `gray-factory-mcp`).
- `BUILD/T0109/backup.py`, `BUILD/T0109/apply_backfill.py`, `BUILD/T0109/verify_diff.py` — reproducible scripts for backup, transactional backfill and invariant checking were created.
- `BUILD/T0109/inspect_data.py`, `BUILD/T0109/dry_run.py`, `BUILD/T0109/check_reverse.py`, `BUILD/T0109/inspection.txt`, `BUILD/T0109/board_after.json` — auxiliary analysis materials and a snapshot of `/api/board` after the backfill in the temporary folder `BUILD/T0109/`.

### ChecksRun

- `python runtime\BUILD\T0109\backup.py` — created `ARCHIVE/state-20261215-before-backfill.db`, `Backup integrity_check: ok`.
- A trial run of `apply_backfill.py` and `verify_diff.py` on a temporary copy of the backup (the temporary file was then deleted) — `Journal=154, Tasks=7, Tickets=44`, a repeat run gave `0/0/0`, `PRAGMA integrity_check: ok`.
- `python runtime\BUILD\T0109\apply_backfill.py --apply` on the live `state.db` — `COMMITTED successfully: Journal=154, Tasks=7, Tickets=44`, `PRAGMA integrity_check: ok`.
- A repeat dry-run `python runtime\BUILD\T0109\apply_backfill.py` on the live `state.db` — `Planned updates (apply=False): Journal=0, Tasks=0, Tickets=0`.
- `python runtime\BUILD\T0109\verify_diff.py --check-board` — `Diff invariants verified OK!` confirmed (matching row counts, `SchemaVersions`, all non-client fields, no overwriting of previously filled fields, 64-hex hash format, `NULL` kept for `T0001`–`T0064`), `PRAGMA integrity_check: ok`, `GET http://127.0.0.1:5180/api/board` → `HTTP 200` (`ContentLength=123731`).
- `git -C gray-factory-mcp status --short` — the `gray-factory-mcp` code was not changed; the databases of other projects (`cryptan-one`, `ingestion-lab`) were not opened or changed; the running processes (`5180`, `5182`, `server-0003` PID `1396`) were not stopped.

## JUDGMENT

### IssuesAndRisks

- The HTTP API `GET /api/board` (`200 OK`) and the JSON structure for all 7 tasks and 109 tickets were checked; visual rendering of the icons on the board `http://127.0.0.1:5180/` in a browser was not checked.
- The attribution of the calls of process `20261215T032731Z_12192.jsonl` and the early calls of `20261215T191121Z_29076.jsonl` (before the hook was enabled in `probe`) to the Antigravity session `d597a046...` is based on the ticket's condition and the confirmation from `T0099`/`probe` that this is one and the same Antigravity main chat; for `T0001`–`T0064` authorship is historically absent from both sources and is left `NULL`.

### FollowUp

- `LEAD` / the owner may, if needed, visually check how the badges and tooltips are displayed in a browser at `http://127.0.0.1:5180/` and close ticket `T0109`.
