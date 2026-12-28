# `T0103` — Live check of ticket creator tracking in Claude Code and rollout readiness

Role: `TESTER`
Task: `6`
SourceTicket: `MAIL/TESTER/IN/T0103_20261215-1751_TESTER_creator-session-claude-live.md`
TestedVersion: `base commit 9f2ce47b3439b892c85ca55fd294792ac7bfad51 plus the uncommitted T0101 changes (34 files in the diff, 18 new files). Diff: RUNLOGS/T0103_20261215-1751_TESTER_creator-session-claude-live_version.diff (SHA-256 37cf38f0…9938). Hashes of the changed and new files: RUNLOGS/T0103_..._version_modified.sha256, RUNLOGS/T0103_..._version_newfiles.sha256, overall snapshot: RUNLOGS/T0103_..._version_snapshot.txt. Claude Code 2.1.346, .NET SDK 10.0.405. Old builds — a copy of D:/.DEV/gray-factory-2/{server,hook,board}.`

## Summary

- The new build of the server, board and Claude Code hook from the working copy was built in `BUILD/T0103/new/`, the old builds were copied to `BUILD/T0103/old/`. All checks were done on copies of two working databases (lab: 103 tickets, 6 tasks, 200 journal rows; ingestion-lab: 826 tickets, 68 tasks, 894 journal rows). Both copies passed `integrity_check` and `foreign_key_check`.
- Migration `0002` on both copies: `0002` appeared in `SchemaVersions`, the row counts and content hash of the old columns of all tables are the same, `integrity_check` and `foreign_key_check` are clean, all old tickets have both new columns `NULL`. PASS.
- Live Claude Code CLI (haiku, new server, new hook): `createdByClient=claude-code`, `createdInSessionId` matched the SHA-256 of the real `session_id` (computed in the runner from the `stream-json` stream) in the original session, after `/clear`, on `--resume` and `--continue`. A repeated request and a state change from another session do not change the creator. Subagent: `probe` shows its `agentId`, `get_or_create_ticket` was rejected with `LEAD_REQUIRED`, no ticket was created. `calls/*.jsonl` are correct, there are no hidden fields in `arguments`. PASS.
- New board: on schema `0001` it exits with code 2 and a clear message; on a migrated copy the numbers and ticket contents match the database. The old board does not start on a migrated database (code 2, clear message); the old board started before the migration keeps working after it and sees new tickets. PASS, with one note about WAL (see `IssuesAndRisks`).
- Compatibility during rollout:
  - new hook + old server: ticket creation works, the creator is not written (the database has no columns), in the old server's call journal `client` and `sessionHash` remain in `arguments`;
  - old hook + new server: creation works, the creator is written from the server's `CLAUDE_CODE_SESSION_ID` and is correct only while the session has not changed; after `/clear` in the same Claude Code session a stale hash is silently written into the ticket (FAIL relative to the goal "creator = the real session", an effect expected and described in the task statement, confirmed live here);
  - the old server started before the migration keeps reading and writing after the migration, but new tickets have no creator;
  - the old server does not start on an already migrated database, code 2, database unchanged.
- There is no FAIL on `Checks`. No discrepancies between expected and actual behavior of the new code were found. A rollout order follows: server first (migration), then board and hook; details in `JUDGMENT`.
- Not checked: Antigravity, Claude Code Desktop, the board frontend (not rebuilt), live databases and live processes (deliberately not touched), a Windows rollout with real plugin paths.

## FAILED

- A raw `session_id` got into my own log `RUNLOGS/T0103_..._scenV_stream.txt`: the runner wrote the `claude` argument line with `--resume <session_id>` into the run header. It cleaned the output and events, but not the arguments. Found during the final search for raw identifiers (the search covered the database, WAL, `calls/` and the `T0103_*` logs). Fixed right away: the identifier in the file was replaced with `sid#<12 characters of SHA-256>`, a repeated search by UUID pattern in all `RUNLOGS/T0103_*` finds nothing. There were no raw identifiers in the database copy or in `calls/`. A mistake in my runner, not in the product. The sandbox sessions were deleted together with the directory `C:/Users/<user>/.claude/projects/D---DEV-gray-factory-lab-runtime-BUILD-T0103-sandbox`.

## BLOCKED

none

## OUT_OF_SCOPE

- The old server does not cut `client` and `sessionHash` out of `arguments` in its `calls/*.jsonl` journal (confirmed in the live run G1 and in script G5). In a rollout of "new hook before new server", old servers' journals will contain session hashes (not raw identifiers). There is nothing to fix, the old code is not changing; it does not affect the rollout, but is worth knowing.
- Proposal: write explicitly in the rollout section of the documentation the order "server, then board and hook" and a warning about a stale creator with the old hook; this will save a mistake during deployment.

## PASS

Conditions of all items: new builds from `BUILD/T0103/new/`, database copies in `BUILD/T0103/work/`, `claude -p --input-format stream-json --output-format stream-json --verbose --model haiku --setting-sources project --settings <sandbox file> --strict-mcp-config --mcp-config <sandbox file> --tools Write,Agent --permission-mode bypassPermissions`, `cwd` in the sandbox `BUILD/T0103/sandbox`, the parent's `CLAUDE_CODE_SESSION_ID` removed from the environment. The hook is wired up only through the sandbox settings file, user settings were not read.

### Scenario A, migration

- Both copies (lab and ingestion-lab): start of the new server (initialize, `probe`, closing stdin, exit code 0, stderr empty). Expected: `0002` applied, old data the same. Got:
  - `SchemaVersions` 1 row → 2 rows, the second `0002_AddTicketCreatorSession.sql`;
  - `Tasks`/`Tickets`/`Journal` rows and content hashes over the old columns match: lab 6/103/200, ingestion-lab 68/826/894;
  - `integrity_check` = ok, `foreign_key_check` empty, `CreatedByClient`/`CreatedInSessionId` not `NULL` in no ticket (0 rows);
  - `Tickets` got two new columns.
- Evidence: `RUNLOGS/T0103_..._scenA.txt`.

### Scenario B, board

- New board on a `0001` copy: code 2, message: "has an older schema than this build requires: it is missing the schema scripts …0002_AddTicketCreatorSession.sql. Start the Gray Factory MCP server to upgrade the database." The ingestion-lab database file did not change byte for byte; for the lab one see `IssuesAndRisks` (WAL). Logically the database did not change (`SchemaVersions` 1 row, the same old columns); on a copy with the WAL merged beforehand the file is unchanged too.
- New board on a migrated copy (ports 5301–5304, unused): `/api/board` returned tasks, tickets, ticket-to-task links and a hash (number, task, role, name, state) exactly as in the database: lab 6/103/39, ingestion-lab 68/826/826.
- Old board started on a migrated copy: code 2, message "has a newer schema than this server knows … restart the session to use that version." The database is unchanged (file hash).
- Old board started before the migration: on `0001` serves the data correctly. Then the new server migrated the same database and created the ticket `b4-migrate-write` (with `createdByClient=claude-code` from the passed arguments). The running old board answers without errors after the migration, the numbers and hash match the database, the new ticket is visible (lab 103→104, ingestion-lab 826→827), the second request succeeds too.
- Evidence: `RUNLOGS/T0103_..._scenB.txt`, `RUNLOGS/T0103_..._scenB1_control.txt`.

### Scenario V, live Claude Code (new server, new hook, migrated lab copy)

The expected hash was computed in the runner with Python's `hashlib.sha256(session_id from the stream-json stream)`, independently of the hook and the server. Checked for the event of every tool call.

- Original session (hash with prefix `d2eb0e337889`): `probe` (`client=claude-code`, `sessionHash` equals the expected one, `agentId=main`), `get_or_create_task`, `get_or_create_ticket` (T0104, `createdByClient=claude-code`, `createdInSessionId` equals the expected one), writing the ticket file, `commit_ticket`, `show_ticket`, `change_task_state` (the task's `claimedInSessionId` equals the expected one). PASS.
- After `/clear` in the same process (new session, prefix `0e9881d82b40`): `probe` shows the new hash (the server environment variable is stale, but the server does not use it), T0105 `live-clear` created with `createdInSessionId=0e9881d8…` = SHA-256 of the real new `session_id`. PASS.
- `--resume <id>`: the session stayed `d2eb0e337889`; T0106 created with `createdInSessionId=d2eb0e33…`, `probe` matches. PASS.
- `--continue`: the same session `d2eb0e337889` continued; T0107 with the same expected hash. PASS. Note: with `--resume` and `--continue` in this version `session_id` does not change, so a "new session after resume/continue" did not happen; it was checked that the hash equals the real `session_id` of the process.
- From another session (`0e9881d8…`, after `/clear`): a repeated `get_or_create_ticket` for the open `live-one` with the same role, task and name returned the same T0104 with the former creator `d2eb0e33…`; then `change_ticket_state` T0104 → DONE: the creator stayed `d2eb0e33…`, in `Journal` the state change record has `SessionId=0e9881d8…`. PASS.
- Subagent (Agent/Task, `general-purpose`, new session `7b7dfc094015`): `probe` returned `agentId=a83772873e17732c9` (not `main`), `client=claude-code`, `sessionHash` equals the hash of the parent session; `get_or_create_ticket` returned `rejectionCode=LEAD_REQUIRED`, there is no ticket `sub-attempt` in the database, the record in `calls/` has `outcome.result=rejected, code=LEAD_REQUIRED`. PASS.
- `calls/*.jsonl` (4 files, 15 lines): `client=claude-code`, `sessionHash` equals the expected one for every line, `agentId` is correct (`main` or `a83772873e17732c9`), `arguments` contain no `agentId`, `client`, `sessionHash`. PASS.
- Search for the raw `session_id` of the three sessions in `state.db`, `state.db-wal` and `calls/*` of the copy: not found. The hashes in the database: `Tickets.CreatedInSessionId`, `Tasks.ClaimedInSessionId`, `Journal.SessionId` equal the expected ones. PASS.
- Evidence: `RUNLOGS/T0103_..._scenV_stream.txt` (cleaned event stream), `RUNLOGS/T0103_..._scenV_console.txt`, `RUNLOGS/T0103_..._scenV_eval.txt` (calls, responses, database and call journal rows).

### Scenario G, compatibility during rollout

- G1, new hook + old server (live Claude Code, `0001` copy): `probe` and `get_or_create_ticket`/`show_ticket` work. The old `probe` returns `claudeCodeSessionId` (the hash of the real session) and `agentId=main`. Ticket T0104 is created, there is no creator in the database (no columns). The server ignores the extra `client` and `sessionHash`, but writes them into `arguments` of its journal. Creation does not break. PASS.
- G2, old hook + new server (live Claude Code, migrated copy): `probe` returned `client=claude-code`, `sessionHash` equals the SHA-256 of the real session, `agentId=main`. T0104 is created, `createdByClient=claude-code`, `createdInSessionId` is correct (`eb34c7e1b1bd…`). Creation does not break. PASS.
- G3, the old server is started before the migration, then the new server migrates the same database (stdio script, both databases): before the migration the old server created `g3-before`; after the migration it keeps working: `show_ticket`, `list_tickets`, `get_or_create_ticket` (including with the new hook's arguments), `get_or_create_task` succeed, `change_ticket_state` honestly answers `INVALID_TRANSITION`. New tickets are written with `CreatedByClient`/`CreatedInSessionId` = `NULL`. PASS.
- G4, old server on an already migrated database (both databases): the server exits with code 2 before the protocol, stderr: "has a newer schema than this server knows … restart the session to use that version." The database is unchanged. PASS.
- G5, new hidden arguments on the old server (stdio): `probe` and `get_or_create_ticket` work, the extra fields do not break anything. PASS.
- G6, old hook arguments (only `agentId`) on the new server (stdio, both databases): with `CLAUDE_CODE_SESSION_ID` in the server environment the pair equals `(claude-code, SHA-256(value))`; without the variable — `(null, null)`, the ticket is created with `NULL`. PASS.
- Evidence: `RUNLOGS/T0103_..._scenG_live_stream.txt`, `..._scenG_live_console.txt`, `..._scenG_stdio.txt`.

## FAIL

- Old hook + new server + `/clear` in the same session (live Claude Code, one run, `RUNLOGS/T0103_..._scenG2clear_console.txt`, `..._scenG2clear_stream.txt`). Steps: ticket `stale-a`, `/clear`, ticket `stale-b`. Expected (the goal of the task): `createdInSessionId` equals the SHA-256 of the real session of each ticket. Got: both tickets were written with the hash of the first session `84fa27612810…`; the real session of the second, `63fac37dd794…`, did not get into the ticket. The cause is established: the server takes the hash from the `CLAUDE_CODE_SESSION_ID` read at startup, and after `/clear` the server process stays the same (identical `processId` in both `probe`s). This is the very effect mentioned in the task statement ("with `--continue` and after `/clear` the server variable goes stale"); there is no refusal error, the write is silent. Repeats: 1 of 1. This is not a defect of the new code, but a consequence of the rollout window with the old hook; the `Checks` item ("The new hook with the old server and the old hook with the new server must not break ticket creation") is satisfied, but data quality in this window is not guaranteed.

## FACTS

### Delivered

- Builds for repeat checks: `BUILD/T0103/new/{server,board,hook}/` (from the version above) and `BUILD/T0103/old/{server,board,hook}/`.
- Database copies and scenario results: `BUILD/T0103/data/{lab,ing}/` (untouched copies with the lab WAL), `BUILD/T0103/work/*` (working copies per scenario, including `calls/`).
- Check scripts: `BUILD/T0103/mcp.py` (stdio MCP client), `dbsnap.py`, `dbinfo.py`, `boardlib.py`, `claude_run.py` (launching `claude` with the event stream and identifier cleanup), `scenA.py`, `scenB.py`, `scenB1ctl.py`, `scenV.py`, `evalV.py`, `scenG.py`, `scenGlive.py`, `scenG2clear.py`, `snap.sh`.

### ChecksRun

1. Version: `git diff HEAD`, file hashes → `RUNLOGS/T0103_..._version*`; the cross-check of `BUILD/T0103/snap.sh` after the check matched ("UNCHANGED"), the SHA-256 of the current `git diff HEAD` equals the saved one.
2. `NUGET_PACKAGES=runtime/BUILD/nuget/ dotnet publish <project> -c Release --self-contained false -o BUILD/T0103/new/<name> --artifacts-path BUILD/T0103/artifacts` for the server, board, hook; successful (`RUNLOGS/T0103_..._publish.txt`). The frontend was not rebuilt.
3. Copies: `cp state.db` and `state.db-wal` of the lab, `cp state.db` of ingestion-lab; `integrity_check` = ok, `foreign_key_check` empty. The live databases were opened only for reading by copying. The live ingestion-lab `state.db`: modification time did not change (2026-12-15 03:25:15).
4. Scenarios A, B, V, G — with scripts from `BUILD/T0103/` (the list above), outputs in `RUNLOGS/T0103_..._scen*`. 7 `claude` processes on haiku were started: P1 (three turns, including `/clear`), P2 (`--resume`), P3 (`--continue`), P4 (subagent), G1, G2, G2clear (three turns, including `/clear`).
5. Final checks: `RUNLOGS/T0103_..._final_checks.txt` — the working copy is unchanged, the hash of `C:/Users/<user>/.claude/settings.json` before and after matches (e6844053…1df9), ports 5180, 5182, 6006 are occupied not by me, my processes are stopped (a `Win32_Process` search for `T0103` is empty), the sandbox project directory in `C:/Users/<user>/.claude/projects/` (`D---DEV-gray-factory-lab-runtime-BUILD-T0103-sandbox`) was deleted after checking the name.

### EvidenceAndArtifacts

- `RUNLOGS/T0103_20261215-1751_TESTER_creator-session-claude-live_version.diff`, `_version_modified.sha256`, `_version_newfiles.sha256`, `_version_snapshot.txt` — the checked version.
- `..._publish.txt` — publication of the builds.
- `..._scenA.txt` — migration of both databases: numbers and hashes before and after.
- `..._scenB.txt`, `..._scenB1_control.txt` — board: exit codes, messages, cross-check with the database, WAL control.
- `..._scenV_stream.txt`, `..._scenV_console.txt`, `..._scenV_eval.txt` — live Claude Code, confirm the creator records, the call journal, the subagent, the repeated request and the state change from another session.
- `..._scenG_live_stream.txt`, `..._scenG_live_console.txt`, `..._scenG_stdio.txt`, `..._scenG2clear_stream.txt`, `..._scenG2clear_console.txt` — compatibility.
- `..._final_checks.txt` — state of the working copy, Claude Code settings, processes and sandbox directory.

## JUDGMENT

### ResultBasis

- Recording of the creator: confirmed by live Claude Code sessions. The expected hashes were computed in the runner from the `session_id` of the `stream-json` stream, not from the hook and not from the server. The match in the database, in tool responses and in the call journal for each of the four checked situations (original session, `/clear`, `--resume`, `--continue`) gives grounds to believe that the "new hook + new server" pair works as intended.
- Immutability of the creator: a repeated request and a state change from another session do not change the fields; the creator is written only on creation (one record from another session, one ticket).
- The migration is safe on copies of both working databases: rows and contents of the old columns are unchanged, integrity constraints are intact.
- Compatibility during rollout, what breaks and what does not:
  - The hook, server and board do not have to be updated simultaneously; ticket creation does not break in any pair of "new/old hook" and "new/old server".
  - The old board and old servers started before the migration keep working after it. They do not write the creator.
  - What breaks: any old server or old board started after the migration does not start (code 2, clear message). An old board process restarted after the migration will not come up until it is replaced.
  - What gets corrupted silently: old hook + new server after `/clear` writes a stale creator; the same goes for `--resume`/`--continue`, if the session changes with them.
- The rollout order that follows from this:
  1. Stop the boards and old servers (or prepare their replacement) and make a backup of the live databases.
  2. Deploy the new server; it will perform the migration on first start. After that, all old servers and boards started later do not start, so replace the boards right after the migration.
  3. Deploy the new board right after the first migration, before anyone restarts the old one.
  4. Deploy the new hook as soon as possible after the server: the hook is shared by all projects, and while the old one remains, the creator after `/clear` is written wrong. The new hook with the old server is harmless (the old server ignores its fields), so the order "hook before server" is acceptable, but there will be no creator at all during that time.
  5. Treat tickets created in the window with the old hook as created with an unreliable creator (the hash could have been stale).

### ScopeCompliance

- The product working copy was not changed: the cross-check before and after via `git ls-files -m -o --exclude-standard` with hashes and the SHA-256 of `git diff HEAD` matched. The build went with `--artifacts-path` inside `BUILD/T0103/`, the `bin/` and `obj/` of the repository were not used.
- Live databases were only copied; live boards (5180, 5182), the 6006 server and their processes were not touched; the ingestion database did not change by modification time. The `mcp__gray-factory__*` tools of my own session were not called for writing. Tickets and tasks were created only on copies.
- `C:/Users/<user>/.claude/settings.json` was not changed (the hash before and after matched); the old hook did not fire in the sandbox thanks to `--setting-sources project`.
- Writes only to `BUILD/T0103/`, `BUILD/nuget/` (package cache, via `NUGET_PACKAGES`), `RUNLOGS/T0103_*`, this report and the temporary Claude Code projects directory (deleted).
- Ports 5301–5304 do not overlap with 5180, 5182, 6006. My processes are stopped.
- No raw `session_id` got into the report or the final `RUNLOGS/` (one case in my log was fixed, see `FAILED`).
- Model limit: only `haiku`; one `claude` launch per scenario, except P1–P4 and the additional G2clear. There were no repeats of failed scenarios.

### IssuesAndRisks

- Note about WAL: on the lab copy, starting the new board on schema `0001` changed `state.db` byte for byte and removed `state.db-wal`: SQLite, on closing the last connection, moves the WAL into the main file. Control: an ordinary open and close of the database without the board (python, `select`) gives the same file hash; on a copy with the WAL merged beforehand the board does not change the file. Logically the database did not change (`SchemaVersions` 1 row, the same old columns). This should be no worse for live databases, where connections are open, but the check "database file unchanged" byte for byte is only possible on a database without an unmerged WAL.
- `--resume` and `--continue` in Claude Code 2.1.346 keep `session_id`, so the scenario "hash of a new session after resume" does not reproduce on this version. If in another version `session_id` changes on resume, the hook still takes the real one (T0100), but this path was not checked live.
- The subagent was started in the background (`Async agent launched`), the main session finished before getting the answer. The result of the subagent's calls was checked against the database and the call journal, not against the subagent's answer in the stream.
- Old servers write `client` and `sessionHash` into `arguments` of their call journal (see `OUT_OF_SCOPE`).
- The scenario old hook + new server after `/clear` silently writes a stale creator (see `FAIL`).
- Not checked: Antigravity (by condition), Claude Code Desktop and IDE mode, the user settings file with the shared hook (the sandbox uses `--setting-sources project`), a real rollout on live databases, the board frontend (the page working, not only the API), parallel load (two servers at once on one database during migration).

### FollowUp

- `LEAD`/owner: decide on commit and rollout taking into account the order above. No blocking discrepancies in the new code were found.
- Assign a separate check of Antigravity in a live client (planned by the lead).
- If desired, close the open question: repeat scenario V with real `--resume` and `--continue` on a Claude Code version where `session_id` changes on resume; and also check the race of two servers during the first migration on one database.
