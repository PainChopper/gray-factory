# `T0139` — Review of the mandatory ticket task and migration 0004 (T0136)

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0139_20261216-1829_REVIEWER_required-ticket-task-review.md`

## Summary

The uncommitted T0136 changes were checked: migration `0004`, a mandatory `TaskId` in the model, storage, MCP and import, tests, README.

**Verdict: `CHANGES_REQUIRED`.** There are two required fixes, both small. They do not touch the migration script.

- **Migration `0004`**: no data-loss defects were found, the script does not need to be changed. It can be applied to the live databases given a properly taken backup.
- **Commit**: after the two fixes below. Install the new server into projects after them too: the migration is applied on its first start.
- **Fix 1.** A call to `get_or_create_ticket` without `taskId` answers with an error without a reason. Before T0136 such a call was normal, and `lead.md` still describes tickets without a task.
- **Fix 2.** The tests gained an analyzer suppression `#pragma warning disable CA2100`. The project rules forbid this without permission in the ticket.

Significant recommendations:

- Take the backup through `VACUUM INTO` or with the sessions and the board closed. The `state.db` file alone may not be enough while the server is running: fresh records sit in `-wal`.
- When the migration fails, the server prints only the script name, the reason from SQLite is lost. This is worth fixing before moving the live databases.
- There are no tests for a rollback on a `0004` failure and for a simultaneous start of two servers on a `0003` database. By the code both cases are safe.

Limitations: the code, tests and migration were not run, the live databases and their copies were not opened.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `../../gray-factory-core/gray-factory/rules/lead.md:54-55`: it says to create a task "only when the owner asks for it", and a ticket name is described as taken "among the tickets without a task". With the new server a ticket without a task cannot be created. The owner has decided not to change `lead.md`, so this is not a note on T0136. But because of this discrepancy a call without `taskId` becomes an expected honest mistake (see fix 1).
- Other tools with a mandatory number (`change_task_state`, `show_task`, `list_task_tickets`) are declared the same way, so a missing `taskId` in them probably gives the same general text (`HYPOTHESIS`, there are no tests for it). The behaviour existed before T0136. The proposed way of fix 1 will close these cases too.

## APPROVED

Migration `0004_RequireTicketTask.sql`, the mandatory `TaskId` in the model, storage and on the board, the import and the README can be accepted without changes. The required fixes concern only the MCP entry and a test file.

## CHANGES_REQUIRED

1. **No refusal reason when `taskId` is missing**: `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs:45`, the place to fix is `src/GrayFactory.Mcp.Server/ToolCallFilter.cs:44`. Related to the current change.
   - Condition: the lead calls `get_or_create_ticket` without `taskId`, for example following `lead.md:55`.
   - Consequence: the answer `An error occurred invoking 'get_or_create_ticket'.` does not say what is missing. It is indistinguishable from an internal failure, and `lead.md:64` says after a failure to check the ticket and repeat the call. This contradicts the owner's requirement "errors must be explanatory" (`PLANS/P2-model.md`, decision 50) and the server's behaviour for a missing role or state value (`README.md:195`).
   - Fix: in `ToolCallFilter.Wrap`, after the `LEAD_REQUIRED` check and before `next`, take the names from `required` of the tool's input schema. If a name is not in the arguments, return an ordinary `INVALID_ARGUMENT` refusal with a text like "The argument 'taskId' is required." and the parameter description from the schema. It already contains the hint "Get the task first with get_or_create_task". `Refusal` already builds the needed response form, it is enough to pass it the code and text. The tool signature and `required` do not change, no new type is needed.
   - Check: in `TrackingToolsTests.cs:185` expect `INVALID_ARGUMENT` and the word `taskId`. The test harness `ServerHarness` allows this, production code will not have to be changed for the sake of the test.
   - Does it block acceptance: it does not harm data, but it must be fixed before installing the server into projects.

2. **Diagnostic suppression**: `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs:461` (`#pragma warning disable CA2100`, restored on line 476). Related to the current change: there were no suppressions in the repository at `4e0fa6f`.
   - Condition: the rule `rules/review-csharp.md`, section `Diagnostics`; ticket T0136 does not permit a suppression.
   - Consequence: the first precedent of bypassing the analyzer appears. Inside this section it would not notice even a real SQL concatenation.
   - Fix: remove the `pragma` and the helpers `ExecuteSql` and `Scalar`, call `connection.Execute(...)` and `connection.ExecuteScalar<long>(...)` from Dapper. Dapper already comes into the tests through the reference to `GrayFactory.Tracking.Sqlite`, as does DbUp. Another option is to assign the literal directly to `CommandText`, as in the neighbouring tests. That the analyzer will accept the Dapper variant will be confirmed by a build: `UNCHECKED`.
   - Does it block acceptance: it does not affect the migration, fix it before the commit.

## FACTS

### Inputs

- `git -C ../gray-factory-mcp diff HEAD` and the new `0004_RequireTicketTask.sql` in full. During the review LEAD committed T0137, `HEAD` moved from `4e0fa6f` to `35f4dea`. The T0136 files stayed uncommitted.
- The T0136 ticket and report, `PLANS/P2-model.md`, `PLANS/P4.md`, the rules `review-csharp.md`, `csharp-coding.md`, `lead.md`.
- `RUNLOGS/T0136-tests-final.log`: 60 + 37 + 106 + 241 + 92 = 536 tests, none failed. The log was written at 18:28:41, the last edit of the T0136 files in `src/` and `tests/` was at 18:28:21, that is, the run belongs to the reviewed code.
- SQLite documentation: [changes](https://www.sqlite.org/c3ref/changes.html), [last_insert_rowid](https://www.sqlite.org/c3ref/last_insert_rowid.html), [ALTER TABLE](https://www.sqlite.org/lang_altertable.html), [foreign keys](https://www.sqlite.org/foreignkeys.html), [AUTOINCREMENT](https://www.sqlite.org/autoinc.html), [copying a database](https://www.sqlite.org/howtocorrupt.html).
- The XML documentation of the `ModelContextProtocol.Core` 2.4.1 package from `BUILD/nuget`.

### Answers to the questions

Line numbers without a file name refer to `src/GrayFactory.Tracking.Sqlite/Scripts/0004_RequireTicketTask.sql`.

**1. Data safety: yes, everything is carried over.**

| Old definition | New (`0004`) | Result |
|---|---|---|
| `Number`: key, `AUTOINCREMENT`, `CHECK` 1–9999 (`0001:24`) | line 27 | same |
| `TaskId INTEGER NULL` + foreign key (`0001:25`) | line 28, `NOT NULL` + the same key | intentional change |
| `Role`, `Name`, `State` with `CHECK` (`0001:26-29`) | lines 29–31 | same |
| `Outcome`, `TicketPath`, `CreatedAt`, `UpdatedAt` (`0001:30-33`) | lines 32–35 | same |
| Two `CHECK` on path and state (`0001:36-37`) | lines 40–41 | same |
| `CreatedByClient`, `CreatedInSessionId` with `CHECK` (`0002:1-4`) | lines 36–39 | same |
| Index `Tickets_TaskIdName` (`0001:43`) | line 55 | the condition `TaskId IS NOT NULL` removed as redundant |
| Index `Tickets_NameWithoutTask` (`0001:45`) | none | removed correctly: such rows no longer exist |

- The copy lists all 11 columns in the order of the new table (lines 44–46). The `UpdatedAt` of tickets does not change.
- The counter is carried over unconditionally (lines 50–51), including for an empty table. SQLite allows writing directly into `sqlite_sequence`. If there were never any tickets, there is no counter row and numbering correctly starts from 1.
- `Journal` is not recreated, it changes only by adding a line about the container task. Its index from `0003:9` is not affected.
- No foreign key refers to `Tickets`: `Journal` has only `EntityKey` without a reference (`0001:59`).
- `0001`–`0003` are unchanged relative to `HEAD`.

**2. Reliability of execution: correct.**

- Failure halfway. `BEGIN IMMEDIATE` and `COMMIT` cover the version check, the script and the record in `SchemaVersions` (`SqliteTrackingStore.cs:215-232`). On an error an exception is thrown, the connection closes, the transaction is rolled back. The server exits with code 2, the database stays at `0003`. This is not covered by a test for `0004`.
- Two servers at once. The second waits for the lock for up to 30 seconds and reads the script list already under it, so `0004` will not run again. If it had to wait longer, it will finish with an error, the data will not suffer.
- `DROP` with keys enabled first implicitly deletes the rows. `Tickets` is a child table, there is nothing to violate. `RENAME` goes in the order SQLite recommends: create the new one, copy, drop the old one, rename. Disabling keys from the general instructions is not needed here: nothing refers to the table.
- `last_insert_rowid()` in line 20 points to the created task: there are no other inserts between the insert and the `UPDATE`. `UPDATE` does not change this value, so it is also correct in line 24.
- `changes()` in line 24 is the number of rows of the last completed statement, that is, the `UPDATE` from line 20. Without orphans it is 0, and the journal does not change. If there are no orphans, `last_insert_rowid()` can be anything, but the `UPDATE` will not affect any row.

**3. The container task: correct, the unique index will not be violated.**

- State: `IN_PROGRESS` if there are `NEW` or `IN_PROGRESS`, otherwise `DONE` (line 12). From `IN_PROGRESS` the lead will close it through `IN_REVIEW` (`TransitionRules.cs`).
- Time: creation is the earliest of the orphans. Update is the time of the migration in UTC with seven fractional digits, as in `StoredTime`.
- Title: ` (2)`, ` (3)` and so on are tried until the title is free among all tasks, including closed ones (lines 3–9). Someone else's task is not used.
- Journal: one `CREATED` line without client and session, with the time and state of the task.
- Orphans with the same names of open tickets are impossible in a `0003` database: `Tickets_NameWithoutTask` (`0001:45`) forbade them with the same exact comparison. Closed ones may repeat, the new index does not count them. There are no other tickets in the new task before the move. So the `UPDATE` and line 55 will not fail because of this.
- A consequence for the two projects with open orphans: after the migration the key of such a ticket is the name and the container number. A repeated `get_or_create_ticket` with the same name but a different task will create a second ticket.

**4. Compatibility: safe.**

| Case | What happens |
|---|---|
| The old server starts on a `0004` database | Refusal `DatabaseSchemaTooNewException`, code 2, the database does not change |
| The old server was already running during the migration | Keeps working: columns and queries are compatible. It will create a ticket with a task, without a task it will get a database error with the SQLite text (`DatabaseCalls.cs:15-17`). No data corruption |
| The old board starts on a `0004` database | Refusal "schema is newer", code 2 |
| The old board is already open | Keeps reading |
| The new board on a `0003` database | Refusal `DatabaseSchemaTooOldException` with advice to start the server; it does not change the database |

The README describes starting the board with an older or newer schema (`README.md:259-263`) and the refusal of the old server at startup (lines 265–266). Nothing is said there about already running old processes and a backup before the upgrade.

**5. MCP: an explicit refusal is needed.** `required` and the description help beforehand, but after an error they do not name the reason. Because of the text of `lead.md` such a call is likely. The simplest way that does not lose `required` is a check in `ToolCallFilter` (fix 1). The `int? taskId` variant without a default value may keep `required` and allow refusing on `null`. Whether a call with a completely missing argument reaches the method depends on the internal implementation of the SDK: `UNCHECKED`. It does not affect the conclusion, fix 1 does not depend on it.

**6. Import: consistent with the migration.**

- The state, creation time, title suffixes and the journal line without authorship match (`TicketIndexImporter.cs:101-137`). The import goes only into an empty database, so checking titles against the index itself is enough.
- The title is written twice: in SQL and in C# (`TicketIndexImporter.cs:128`). No common source is needed: an applied migration script is no longer changed. The copies can diverge only with a deliberate edit of the C#, and then the import tests will fail.
- `TaskId = 0` (`TicketIndexImporter.cs:179`) lives only in memory and is always replaced before writing (line 93). If the replacement is forgotten, the foreign key will reject the row. The same technique is already used for the `Id` of a new task.

**7. Code and test quality: good, except for fix 2.**

- There are no extra layers or types, the change mostly simplifies the code. The query `TaskId = $taskId` instead of `IS` is correct for a mandatory field.
- The `CHECK` constraints of the new table are verified: `DatabaseConstraintTests` works on a database that has gone through `0004`.
- A weak spot: `TrackingToolsTests.cs:185-186` expects only the tool name in the error and will pass on any internal failure. It will be fixed together with fix 1.
- `SchemaDeploymentTests.cs:436`: the last two `Assert.Throws<SqliteException>` do not distinguish the reason for the refusal. There is no false pass now: the same prohibitions are checked separately by `DatabaseConstraintTests` together with a successful insert.
- Not covered are a rollback on a `0004` failure and a simultaneous start of two servers on a `0003` database that has orphans.

### ChecksRun

- `git status --short -uall` before and after: the T0136 files are the same. Only the T0137 files in `board/src/` disappeared, LEAD committed them (`35f4dea`), which it warned about during the review.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Every ticket refers to a task: `NOT NULL` and a foreign key | `0004:28`, `TicketRecord.cs`, `GetOrCreateTicket.cs:43` | Mandatory in the database, the model and the command | met |
| Old tickets are kept under a separate task | `0004:3-24`, `0004:44-46` | All fields, numbers and the journal are preserved | met |
| No auto-substitution for new tickets | `TrackingLeadTools.cs:45`, `GetOrCreateTicket.cs:43-46` | Without a task no ticket is created, a nonexistent task gives `NOT_FOUND` | met |
| Task state rules are not tightened | `GetOrCreateTicket.cs`, `TransitionRules.cs` | A task in any state is suitable, transitions were not changed | met |
| Errors explain the reason (P2, decision 50) | `TrackingLeadTools.cs:45`, `ToolCallFilter.cs:44-59` | With a missing `taskId` there is no reason | not met |
| No diagnostic suppressions | `SchemaDeploymentTests.cs:461` | `#pragma warning disable` added | not met |
| The other rules of `review-csharp.md` | the whole diff | No violations found | met |
| Tests | `RUNLOGS/T0136-tests-final.log` | 536 of 536, the run came after the last code edit | met |
| Behaviour on live databases | — | The databases were not opened, as the ticket required | not checked |

### Recommendations

In descending order of usefulness:

1. **Database backup.** Take it through `VACUUM INTO` or with the project's sessions and board closed. If there is a `state.db-wal` next to it, copy it together with the database. When restoring, do not leave the `-wal` and `-shm` of the new database. Benefit: the backup will be complete.
2. **`src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:227-229`**: add the text of `upgrade.Error.Message` to the message. Now `Program.cs:25` prints only the outer message, and on a failure on a live database only the script name is visible. The shortcoming existed before T0136.
3. **A test of the `0004` rollback.** In a `0003` database with an orphan, disable foreign keys and insert a ticket with `TaskId = 999`. `Open` must fail, and the schema, tickets, tasks and journal must stay as before. No product code needs to change.
4. **A simultaneous start test.** Repeat `Open_ManyStoresAtOnceOnEmptyDirectory_...` on a `0003` database with an orphan and check that one task and one journal line are created.
5. **`README.md`, section `Storage`**: say in one sentence that a backup is needed before the upgrade, and that old sessions and the board have to be restarted on the new build.
6. **`board/src/components/TicketCard.tsx:43`, `TicketDialog.tsx:173`**: remove the `taskId !== null` checks, after the type change in `model.ts` they are always true.
7. **`src/GrayFactory.Tracking/Import/TicketIndexImporter.cs:209-210`**: the comment speaks of names "with one name and no task" and "unique indexes"; now records without a task go into a common task, and there is one index.
8. **`tests/GrayFactory.Tracking.Tests/TrackingHarness.cs:67`**: the property `DefaultTaskId` writes to the database on first read. A method `GetDefaultTaskId()` would make that noticeable.

### FollowUp

- CODER: fixes 1 and 2, at LEAD's decision recommendations 2–4; then a full run of the .NET tests.
- LEAD: check the two fixes against the diff. A repeat review of the migration is not needed if `0004` does not change.
- LEAD: before the first start of the new server in each project, take a backup. After the start call `list_tasks` and `list_tickets`: check the task "Tickets before the migration" and the numbers of open tickets. In the two projects with open orphans, continue them by number rather than creating them again by name.
