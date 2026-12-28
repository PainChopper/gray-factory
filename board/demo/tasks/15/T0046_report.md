# `T0046` — Core: `GetOrCreate`, ticket publication, work without a queue

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0046_20261214-0121_CODER_core-getorcreate.md`

## Summary

- The core is moved to decisions 14–43 within `Scope`. `CreateTask` and `CreateTicket` are replaced by `GetOrCreateTask` and `GetOrCreateTicket`, `CommitTicket` is added. `CommandQueue` and `QUEUE_STOPPING` are removed.
- The new entry point is `CommandRunner.Execute(command)`. It is synchronous, keeps no state, executes each command in its own `BEGIN IMMEDIATE` transaction. `RUNTIME_ROOT` is passed to the `CommandRunner` constructor.
- The lock waiting limit is 30 s: this is `DefaultTimeout` in the storage connection string. The provider's default is the same, now it is set explicitly.
- Schema: in the script `0001_CreateSchema.sql` uniqueness of keys (for tickets also without a task), the ticket path is optional, `CHECK` keeps the path consistent with the state, a trigger allows writing the path only at publication, `CreatedInSessionId` is unchangeable, the journal got the event kind `PUBLISHED`.
- The first deployment is protected by a lock: `Open` performs the cross-check and all DbUp scripts inside one `BEGIN IMMEDIATE` transaction on its own connection.
- Schema cross-check at opening: if the database has a script unknown to the build, `Open` throws `DatabaseSchemaTooNewException` with an instruction to restart the session.
- Checks:
  - the three projects build in Release with 0 errors and 0 warnings;
  - tests pass 107/107 in three runs in a row;
  - the search for forbidden names and suppressions finds nothing;
  - `PackageReference` did not change;
  - `Scripts` has one file.
- Mutations: 21 variants. The tests caught 19 of them. Mutations 10 and 20 in the first form were bad and were repeated in a fixed form, the fixed ones are caught.
- Limitation: the test of simultaneous first deployment does not catch the previous T0043 code. Before the fix it passed 30 times out of 30, because the provider's retries in practice line up the openings. The test catches deployment without a transaction at all. I derived the race in the previous code from the arrangement of DbUp, I could not reproduce it (see `JUDGMENT`).
- Lead needs to confirm several of my decisions:
  - the `IssuedTicket` type;
  - the record in the `ROLE_MISMATCH` response from `GetOrCreateTicket`;
  - the `CHECK` of the session format in the database;
  - the slug rule;
  - the synchronous call.

  Details are in `JUDGMENT`.
- Outside the task: `GrayFactory.Mcp.slnx` was marked as changed even before the work started, the difference is only in line endings. I did not touch it.

## FAILED

- The first build of `GrayFactory.Tracking.Sqlite` failed with `CA2100`: a helper method assigned `CommandText` from a parameter. The method is removed, `BEGIN IMMEDIATE` and `COMMIT` are executed through `connection.Execute` from Dapper, like the rest of the storage SQL. Fixed.
- The first test build failed:
  - `CA1849` in `ConcurrencyTests`: synchronous `BeginTransaction` and `Commit` inside an asynchronous test. Replaced with `BeginTransactionAsync` and `CommitAsync`.
  - `CA2100` in three places: in `TemporaryDatabase.TryExecute(string)`, in a ternary choice of SQL in `DatabaseConstraintTests` and in theories with SQL text in `InlineData`. The tests are rewritten to literal SQL with parameters, and `TryExecute` now takes a ready command.

  There are no suppressions. Fixed.
- Mutation 10 ("beginning of the name in UTC") in its first form did not build: `IDE0060` considered the `localTimeZone` parameter unused. It was repeated in the form `.ToUniversalTime()`, the tests caught it.
- Mutation 20 in its first form removed only `BEGIN IMMEDIATE`. Because of this `COMMIT` failed, and 104 tests failed: this is a broken build, not a model of the race. It was repeated as mutation 21: both `BEGIN IMMEDIATE` and `COMMIT` removed. It was caught by the simultaneous deployment test.
- I first named a test helper method `CreateTicket`. The search from `Checks` would find this name, so the method was renamed to `IssueTicket` before the final runs.
- Several `Write` calls during the work were rejected by the tool: the files had not been read by the same tool. After reading, the edits passed, this did not affect the result.
- Experiment before the fix:
  - I temporarily turned the new simultaneous deployment test into a theory of 30 cases and added time measurement. The run was on the T0043 code.
  - It passed 30 times out of 30: the openings were executed one at a time with a step of about 150 ms.
  - The experiment code is removed, the file is restored from a copy.
  - So the test does not serve as proof of protection against the previous race (see `JUDGMENT`).

## BLOCKED

none

## OUT_OF_SCOPE

- `GrayFactory.Mcp.slnx` has been listed as changed in `git status` since before the work started. `git diff --ignore-cr-at-eol` is empty: only line endings differ. The file is outside `WriteAllowlist`, I did not touch it. If by decision 42 it must match `af32f1f`, lead should give it back the original line endings.
- `LeadBindingStore` in `GrayFactory.Mcp.Probe` waits for the lock through `PRAGMA busy_timeout = 5000`, the core through `DefaultTimeout = 30`. When the server connects the core (step 2 of P3), one waiting rule should be chosen for both storages.
- The "Tables" section in `PLANS/P2-model.md` still describes `TicketPath` as a path known at creation and does not mention `CreatedInSessionId`. The section should be aligned with decisions 16 and 19.

## IMPLEMENTED

- **Entry point without a queue** (decisions 37, 38). `CommandRunner(ITrackingStore store, TimeProvider timeProvider, string runtimeRoot)` with the method `CommandResult<TRecord> Execute<TRecord>(TrackingCommand<TRecord> command)`.
  - Checks `Caller`, then calls `store.Write`, inside which the command reads, checks and writes.
  - There is no state, it can be called from any threads. Several instances, including in different processes, get their order from the SQLite lock.
  - Why synchronous: there is no queue any more, and the provider works synchronously (Dapper, `sqlite3_step`). An asynchronous wrapper would be fake.
  - A write failure, including an expired lock wait, goes to the caller as a `SqliteException` (decision 32).
  - The `TrackingCommand.Execute` method is now `internal abstract`, so inheriting commands outside the assembly is still impossible.
- **`RUNTIME_ROOT`** is passed to the `CommandRunner` constructor. The path is brought to full form; if the directory does not exist — `DirectoryNotFoundException`, following the pattern of the database directory check in `Open`. It reaches the commands through the internal `CommandContext(TimeProvider, RuntimeRoot)`.
- **Lock waiting limit** (decision 32, lead's clarification "at least 5 s").
  - `DefaultTimeout = 30` in the `SqliteTrackingStore` connection string. The provider retries a busy statement up to this limit ([Database errors](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/database-errors)), including the implicit `BeginTransaction` command.
  - A test holds the write lock for 5.5 s: the command waits and then is executed. With a 3 s limit mutation 19 fails this test and the 40-thread test.
- **Protection of the first deployment.**
  - `Open` opens its own connection and executes `BEGIN IMMEDIATE`. Inside this transaction DbUp, through `SharedConnection` with the `WithoutTransaction()` mode, cross-checks and applies the scripts and the `SchemaVersions` entry, after which `COMMIT` is executed.
  - Storages opening a new file simultaneously wait for the lock. The first applies the scripts, the others find them applied.
  - Why the transaction begins in SQL rather than through `BeginTransaction`: the provider would then require a transaction object on every DbUp command. This is explained in a comment in the code.
  - At an exception, closing the connection rolls the transaction back.
  - The switch to WAL, as before, goes after deployment, outside a transaction: it cannot be done in a transaction.
- **Schema cross-check** (decision 39). Before applying scripts `Open` takes `UpgradeEngine.GetExecutedButNotDiscoveredScripts()`. If the list is not empty, `DatabaseSchemaTooNewException` is thrown. The text names the file, the unknown scripts and says that a newer server updated the database and the session needs to be restarted. The database does not change. A newer build, as before, applies the missing scripts.
- **Schema** (decisions 16, 18, 19, 22, 27, 28, 34, 35; the script is edited in place).
  - `Tasks.Title` is `UNIQUE`, `Tasks.ExternalId` is `NULL UNIQUE` (`NULL`s do not conflict).
  - Tickets: partial unique indexes `Tickets_TaskIdTitle (TaskId, Title) WHERE TaskId IS NOT NULL` and `Tickets_TitleWithoutTask (Title) WHERE TaskId IS NULL`. The second is needed because `UNIQUE` considers `NULL`s distinct.
  - `TicketPath` is now `NULL`. Two `CHECK`s: `NEW` has no path; `IN_PROGRESS`, `DONE` and `REJECTED` have a path; `CANCELLED` allows either.
  - The trigger `Tickets_PathSetOnPublication` allows changing the path only from `NULL` on the transition `NEW → IN_PROGRESS`.
  - `TicketPath` is removed from `Tickets_FixedFields`, `CreatedInSessionId` is added there.
  - A new column `CreatedInSessionId`: `NULL` or 64 characters `0-9a-f` (`CHECK`).
  - `Journal.Event` allows `PUBLISHED`.
- **`GetOrCreateTask(Caller, Title, ExternalId?)`** (decisions 22, 34, 35 and lead's clarification).
  - The title is trimmed and compared exactly, the trimmed one is stored.
  - The task exists, `ExternalId` not set or matching — return as is, without a journal row.
  - The task exists, `ExternalId` different — `EXTERNAL_ID_MISMATCH` with this task.
  - The task does not exist, but `ExternalId` is taken by a task with another title — `EXTERNAL_ID_MISMATCH` with that task.
  - Otherwise the task is created in `NEW` with a `CREATED` row.
- **`GetOrCreateTicket(Caller, Role, Title, TaskId?, CreatedInSessionId?)`** (decisions 18, 19, 26, 27, 34).
  - Returns `CommandResult<IssuedTicket>`, where `IssuedTicket(TicketRecord Ticket, string? FileNamePrefix)`.
  - Checks in order:
    - empty title — `INVALID_ARGUMENT`;
    - session not `null` and not 64 lowercase hexadecimal characters — `INVALID_ARGUMENT`;
    - search by `TaskId IS ? AND Title = ?`.
  - Record found: role matches — return as is, without a number, changes or a journal row; role differs — `ROLE_MISMATCH` with the found record.
  - No record:
    - unknown task — `NOT_FOUND`;
    - number above `T9999` — `TICKET_NUMBERS_EXHAUSTED`;
    - otherwise insert in `NEW` without a path, with `CreatedInSessionId` and a `CREATED` row.
  - `FileNamePrefix` is `MAIL/<ROLE>/IN/<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_`, where the creation time is brought to `TimeProvider.LocalTimeZone`. It is issued while the ticket has no path, otherwise `null`. The internal `TicketFileName.Prefix` computes it; there are no new fields in the database.
- **`CommitTicket(Caller, Number, Role, ExpectedVersion, TicketPath)`** (decisions 16, 20, 25 and lead's clarifications).
  - Checks in order:
    1. `NOT_FOUND`.
    2. `ROLE_MISMATCH`.
    3. `VERSION_CONFLICT` with a fresh record.
    4. Not `NEW` — `INVALID_TRANSITION`.
    5. The path does not equal "beginning of the name + non-empty slug + `.md`" — `INVALID_ARGUMENT`. The explanation names the expected `'<beginning><slug>.md'`. The slug may not contain whitespace characters, `/`, `\` and characters invalid in a file name.
    6. The file is not under `RUNTIME_ROOT` — `INVALID_ARGUMENT`.
  - Then by one conditional write: path, `IN_PROGRESS`, version + 1, a `PUBLISHED` journal row with the path.
  - Going outside `RUNTIME_ROOT` is excluded by the format itself: the beginning of the name is relative (`MAIL/...`), and the slug has no separators. The tests check `../<directory>/...` and an absolute path to the same existing file: both give `INVALID_ARGUMENT`.
- **`ChangeTicketState`**: the transition `NEW → IN_PROGRESS` gives `INVALID_TRANSITION` with an explanation that a ticket is taken into work by publication. `NEW → CANCELLED` passes without a path. `TransitionRules` did not change: the model still allows `NEW → IN_PROGRESS`, but only through `CommitTicket`, just like `ClaimTask` for a task.
- **Decision 20, cross-check of commands.** All commands on an existing record (`ClaimTask`, `ChangeTaskState`, `ChangeTicketState`, `CommitTicket`) compare the version before checking state and arguments. On mismatch they answer `VERSION_CONFLICT` with the current record and write nothing. There are no exceptions for a matching state. `GetOrCreate*` are operations by business key and take no version. The text of the fallback branch of a conditional write conflict is changed from "outside the command queue" to "by another writer while the command ran".
- **Refusal codes:** `QueueStopping` removed, `ExternalIdMismatch = "EXTERNAL_ID_MISMATCH"` added. Nine codes from `Inputs` in total.
- **Storage:**
  - `TicketRow`: `TicketPath` became nullable, `CreatedInSessionId` added.
  - `ITrackingTransaction` got `FindTaskByTitle`, `FindTaskByExternalId`, `FindTicketByTitle`.
  - `UpdateTicket` writes the path too (the trigger lets an unchanged path through).
  - `InsertTicket` writes `CreatedInSessionId`.
- **Tests.**
  - Removed: `CommandQueueTests`, the queue stop and `QUEUE_STOPPING` tests.
  - New classes:
    - `ConcurrencyTests`: 40 threads through 4 storages on one file with a reader; a task claim by two competitors through two storages; a lock wait longer than 5 s.
    - The `Concurrently` helper.
  - Rewritten for `CommandRunner` and the new commands:
    - `TaskCommandTests`, `TicketCommandTests`, `JournalTests`;
    - `DatabaseConstraintTests`, `TransitionTests`, `ReadTests`;
    - `SchemaDeploymentTests`: added simultaneous opening of 8 storages and an unknown script;
    - `TrackingStoreFailureTests`.
  - New cases per `Acceptance`:
    - a repeat of `GetOrCreateTicket` in the states `NEW`, `IN_PROGRESS`, `DONE` and `CANCELLED`, with a task and without, by another lead and another session, with spaces around the title;
    - `CommitTicket` refusals: 10 kinds of path and 4 codes;
    - direct `UPDATE` and `INSERT` bypassing the core for path, session and uniqueness;
    - atomicity for all six changing commands.

## FACTS

### Delivered

- The core on decisions 14–43 in the three `Scope` projects, the script `0001_CreateSchema.sql`, tests.
- Check log: [RUNLOGS/T0046_20261214-0121_CODER_core-getorcreate_log.txt](../../../RUNLOGS/T0046_20261214-0121_CODER_core-getorcreate_log.txt). It has the builds, three test runs, a run with test names, the searches, `git status`, the experiment before the fix and all mutations.

### Files

Paths are relative to `../gray-factory-mcp/`. Before the work the files were in the state after T0043 (without a commit). All changes are only in the working copy.

- `src/GrayFactory.Tracking/`:
  - created: `CommandRunner.cs`, `CommandContext.cs`, `GetOrCreateTask.cs`, `GetOrCreateTicket.cs`, `CommitTicket.cs`, `IssuedTicket.cs`, `TicketFileName.cs`;
  - deleted: `CommandQueue.cs`, `CreateTask.cs`, `CreateTicket.cs`;
  - changed:
    - `TrackingCommand.cs` — the execution point;
    - `ITrackingStore.cs`, `ITrackingTransaction.cs` — documentation and three searches by key;
    - `TicketRecord.cs` — nullable path, `CreatedInSessionId`;
    - `ChangeTicketState.cs`, `ChangeTaskState.cs`, `ClaimTask.cs` — context, the ban on `NEW → IN_PROGRESS` for a ticket;
    - `TaskChange.cs`, `TicketChange.cs` — common refusals, event kind, conflict text;
    - `RejectionCodes.cs`, `JournalEvent.cs`, `ModelNames.cs` — codes and `PUBLISHED`.
- `src/GrayFactory.Tracking.Sqlite/`:
  - created `DatabaseSchemaTooNewException.cs`;
  - changed:
    - `SqliteTrackingStore.cs` — waiting limit, deployment under lock, schema cross-check;
    - `SqliteTrackingTransaction.cs`, `TicketRow.cs` — new searches and columns;
    - `Scripts/0001_CreateSchema.sql` — edited in place.
- `tests/GrayFactory.Tracking.Tests/`:
  - created: `ConcurrencyTests.cs`, `Concurrently.cs`;
  - deleted `CommandQueueTests.cs`;
  - changed: `TrackingHarness.cs`, `TemporaryDatabase.cs`, `TaskCommandTests.cs`, `TicketCommandTests.cs`, `JournalTests.cs`, `DatabaseConstraintTests.cs`, `TransitionTests.cs`, `ReadTests.cs`, `SchemaDeploymentTests.cs`, `TrackingStoreFailureTests.cs`.
- Not changed:
  - `.csproj` of the three projects;
  - the solution file;
  - `README.md`;
  - `GrayFactory.Mcp.Probe*`.
- Outside the repository, in the session `scratchpad`, lie the mutation script and raw logs; their results are moved into the check log.

### ChecksRun

- Environment:
  - .NET SDK 10.0.405, Release;
  - `NUGET_PACKAGES` = `BUILD/nuget/packages`, `NUGET_HTTP_CACHE_PATH` = `BUILD/nuget/http-cache`;
  - build and tests by the paths of the three projects, not the solution.
- `dotnet build -c Release --no-incremental` for `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite` and `GrayFactory.Tracking.Tests`: each has `0 Warning(s)`, `0 Error(s)`, exit code 0. Matched the expected.
- `dotnet test tests/GrayFactory.Tracking.Tests -c Release --no-build`, three runs: 107/107, 10–12 s. Matched the expected. About 5.5 s of it is taken by the lock wait test.
- Baseline run before the edits: 58/58.
- Searches over the three projects without `bin` and `obj` found nothing:
  - `CommandQueue|QUEUE_STOPPING|QueueStopping|(?<!GetOr)CreateTicket|(?<!GetOr)CreateTask`;
  - `#pragma warning disable|NoWarn|SuppressMessage`;
  - `sqlite` case-insensitively in `src/GrayFactory.Tracking`.
- `Scripts` has one file — `0001_CreateSchema.sql`.
- `git diff HEAD --stat -- '*.csproj'` is empty: `PackageReference` did not change.
- `git diff --cached` is empty.
- `git status --short`: besides the files of the three projects, only `GrayFactory.Mcp.slnx`. It was changed before the work started, the difference is only in line endings.
- Mutations. Each was applied separately, after it came a build and a full test run, then a return with a byte-for-byte check (`restored: identical` for all).

  | # | Mutation | What failed |
  |---|---|---|
  | 1 | do not trim the ticket title | 6 tests |
  | 2 | case-insensitive ticket key | the different case test |
  | 3 | a repeat of `GetOrCreateTicket` writes a journal row | 7 tests |
  | 4 | ignore the role of an existing ticket | the `ROLE_MISMATCH` test |
  | 5 | accept a session in upper case | a case in a theory |
  | 6 | ignore another `ExternalId` | 4 tests |
  | 7 | do not check the file exists | the missing file case |
  | 8 | allow a space in the slug | the space case |
  | 9 | allow a separator in the slug | the separator case |
  | 10 | beginning of the name in UTC | 17 tests |
  | 11 | `STATE_CHANGED` instead of `PUBLISHED` | the journal rows test |
  | 12 | allow `ChangeTicketState` `NEW → IN_PROGRESS` | the test of this ban |
  | 13 | `CommitTicket` without a version check | the `VERSION_CONFLICT` case |
  | 14 | without the index of titles of tickets without a task | the uniqueness test |
  | 15 | without the publication trigger | 2 tests |
  | 16 | `CreatedInSessionId` not in the list of unchangeable fields | 2 cases |
  | 17 | without the `CHECK` "a path for a state in work" | 2 cases |
  | 18 | without the schema cross-check | the unknown script test |
  | 19 | a 3 s waiting limit | the wait test and the 40-thread test |
  | 20 | only `BEGIN IMMEDIATE` removed | 104 tests: `COMMIT` without a transaction, a bad form |
  | 21 | without `BEGIN IMMEDIATE` and `COMMIT` | the simultaneous deployment test |

- Experiment on the T0043 code: the test of simultaneous opening of 8 storages, 30 cases, passed 30/30. The openings lined up one at a time with a step of about 150 ms.
- How the provider begins a transaction: in Microsoft.Data.Sqlite a transaction is immediate by default, deferred only with `deferred: true` ([Transactions](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/transactions); the same was established in T0043). The wait test is based on this: it holds the lock through `BeginTransactionAsync()`.
- Behavior of `SharedConnection` in dbup-sqlite: it does not close or dispose an open connection (source code of `DbUp/dbup-sqlite`, `Helpers/SharedConnection.cs`). How DbUp keeps the journal: `GetExecutedScripts` does not create the table, `StoreExecutedScript` creates it if needed (`DbUp/DbUp`, `TableJournal.cs`).

## JUDGMENT

### IssuesAndRisks

- **The first deployment race in the previous code is not reproduced.**
  - Why I consider it possible: DbUp reads the list of applied scripts in one transaction and applies a script in another. Between them another storage may read an empty list and then try to create the tables again.
  - Why the test does not catch it: in one process the provider's retries with a 150 ms step almost always skip this window.
  - What the test catches: deployment without a transaction at all (mutation 21).
  - A multi-process check per plan P3 is at step 2. `HYPOTHESIS`: under the lock there is no race across several processes either; `UNCHECKED` on processes.
- **The deployment relies on DbUp behavior.** The `WithoutTransaction` mode opens no transactions of its own, and `SharedConnection` does not close the connection. This is verified by tests and the source code of dbup-sqlite 6.0.4. A future schema script must not contain `BEGIN`, `COMMIT` or statements not allowed inside a transaction (for example, `PRAGMA journal_mode`): it is executed inside an outer transaction. When the DbUp version changes this has to be rechecked.
- **CODER decisions that need confirmation:**
  - The result type of `GetOrCreateTicket` is a new public `IssuedTicket(Ticket, FileNamePrefix)`. `FileNamePrefix` is issued while the ticket has no path, including `CANCELLED` without a path.
  - `ROLE_MISMATCH` from `GetOrCreateTicket` returns the found record with the beginning of the name (decision 14: the current record where applicable). `ChangeTicketState` and `CommitTicket`, as before, do not return a record on `ROLE_MISMATCH`.
  - The session hash is accepted only in lower case, as from `Convert.ToHexStringLower` in Probe. The same format is additionally checked by a `CHECK` in the database: the ticket did not explicitly require this.
  - The slug, besides spaces and separators, may not contain characters from `Path.GetInvalidFileNameChars()`, as before in `CreateTicket`. The set depends on the OS.
  - There is no separate resolution of the path relative to `RUNTIME_ROOT`: going outside the root is excluded by the format, and this is verified by tests.
  - `CommandRunner.Execute` is synchronous and may occupy a thread for up to 30 s of lock waiting.
- **Empty `ExternalId`.** `""` and a string of spaces are considered a set `ExternalId`, are saved and occupy a unique value. The ticket does not stipulate this case. If an empty value should mean "not stated", a decision of lead is needed.
- **Rejected commands and repeats of `GetOrCreate*` take the write lock** for the time of the check and commit an empty transaction, as in T0043. At a small load this does not get in the way, readers in WAL do not wait.
- **The lock wait test takes 5.5 s of real time.** Otherwise the requirement "at least 5 s" cannot be checked: the wait happens in SQLite, not through `TimeProvider`.
- **Old databases will not open.** Script `0001` is changed in place (decision 28): a database created by the previous version will get a DbUp error or a wrong schema. By decision 28 there are no working databases; test `state.db` files have to be deleted by hand.

### FollowUp

- LEAD:
  - confirm the decisions from `IssuesAndRisks`: `IssuedTicket`, the record on `ROLE_MISMATCH`, the session `CHECK`, the slug rule, the synchronous call, the empty `ExternalId`;
  - settle the question of the `GrayFactory.Mcp.slnx` line endings;
  - fix the "Tables" section in `PLANS/P2-model.md`.
- REVIEWER: review of the three projects by `rules/review-csharp.md`.
- Step 2 of P3 (CODER or TESTER): a multi-process check of simultaneous deployment and writing on the core connected to the server; a single lock waiting rule for the core and `LeadBindingStore`.
