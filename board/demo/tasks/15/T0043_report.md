# `T0043` — Core: change journal in one transaction with the change

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0043_20261214-0058_CODER_core-journal.md`

## Summary

- The core is moved to decisions 29, 30 and 32: every executed changing command writes its change and exactly one row to the `Journal` table of the same database in one `BEGIN IMMEDIATE` transaction. If the row was not written, the transaction is rolled back and the caller gets a storage exception; the queue continues to work.
- The transaction boundary is moved into the storage: `ITrackingStore` kept the reads and got one write method `Write(Func<ITrackingTransaction, TResult>)`. A command does everything inside the transaction: reading the current state, the check, the write and the journal row.
- `CommandResult.JournalFailure`, `ICommandJournal`, `JournalEntry`, the journal write in `CommandQueue` and the fake journal `RecordingJournal` in tests are removed. Rejected commands, including `QUEUE_STOPPING`, and reads leave no rows.
- Scripts `0001` and `0002` are merged into one `Scripts/0001_CreateSchema.sql` with the `Journal` table; the old schema update test is removed (decision 28).
- Checks: the three projects build in Release with 0 errors and 0 warnings; 58 of 58 tests are green in three runs in a row; the search for forbidden names and suppressions finds nothing; `PackageReference` did not change. Four mutations are caught by tests.
- A failure along the way: I mistakenly staged the deletion of four files (`git rm --cached`) and returned the index entries to `HEAD` via `git update-index`; the index matches `HEAD` again, there are no commits (see `FAILED`).
- Outside the task: the `Journal` table is protected from `UPDATE` and `DELETE` only by code, there are no triggers; the section "Queue and write" in `PLANS/P2-model.md` describes the old order (see `OUT_OF_SCOPE`).
- Lead confirmation is needed: the set of journal columns and the new stored values `CREATED`, `CLAIMED`, `STATE_CHANGED`, `TASK`, `TICKET` (see `JUDGMENT`).

## FAILED

- While deleting files, I called `git rm -q --cached` for four paths: `ICommandJournal.cs`, `JournalEntry.cs`, `RecordingJournal.cs`, `0002_ProtectTaskId.sql`. This staged their deletion, while edits must stay only in the working copy. I did not use forbidden commands (`reset`, `restore` and others): for each of the four paths I returned the index entry to the value from `HEAD` with the command `git update-index --add --cacheinfo <mode>,<blob>,<path>`, the data was taken from `git ls-tree HEAD`. After that `git diff --cached --stat` is empty, `git status` shows these files as unstaged ` D`. Other index entries were not affected: before my mistake the index matched `HEAD`, all others' changes were unstaged or untracked.
- The first test build failed with `CS8631`: `Assert.Equal` did not accept an array of `string?[]`. The `RejectionCodeOfAsync` helper now checks `Assert.NotNull` and returns `string`. Fixed. The tests launched by the same call with `--no-build` ran the old build (44 tests, a failure of the old `JournalFailure` test); this run does not count.
- The first mutation "ticket state change does not write a journal row" did not build: `IDE0060` considered the `caller` parameter unused. The tests in this step ran the binaries of the previous mutation, so the result does not count. The mutation was repeated in a form that builds (`_ = caller;`), and was caught by two tests. Both runs are in the check log.
- The search from `Checks` with the `-i` switch found the substring `JournalFailure` in the name of my test helper `AssertJournalFailureAsync`. The helper was renamed to `AssertWriteFailsAsync`, the repeated search finds nothing.

## BLOCKED

none

## OUT_OF_SCOPE

- Decision 29 says journal rows are not deleted. Now only the code holds this: in `0001_CreateSchema.sql` there are no triggers forbidding `UPDATE` and `DELETE` of the `Journal` table, and direct SQL will let them through. For `Tasks` and `Tickets` immutability is checked by both the core and the database. Proposal: add two triggers `BEFORE UPDATE`/`BEFORE DELETE ON Journal` with `RAISE(ABORT, ...)` in the next ticket, which edits this script anyway. A decision of lead or the owner is needed: it was not part of `Scope`.
- `PLANS/P2-model.md`, section "Queue and write", still describes the order "check → write to the database → write to the journal → response" and calls the journal a core interface. After decisions 29 and 30 and this ticket the order is: check, change and journal row in one transaction, then the response. Lead should fix the section; T0040 already noted this divergence.

## IMPLEMENTED

- **The shape of `ITrackingStore` and why it is so.** The storage keeps the reads (`FindTask`, `ListTasks`, `FindTicket`, `ListTickets`, `ListTicketsByTask`, `SearchTickets`), they go past the queue, each on its own connection. All writes go through `TResult Write<TResult>(Func<ITrackingTransaction, TResult> change)`. The storage opens a connection and a `BEGIN IMMEDIATE` transaction, passes an `ITrackingTransaction` object to the delegate and commits only if the delegate returned without an exception; at an exception the transaction is rolled back on disposal and the exception goes to the caller (decision 32). `ITrackingTransaction` contains what a command needs inside one transaction: `FindTask`, `FindTicket`, `ReadLastTicketNumber`, `InsertTask`, `InsertTicket`, the conditional `UpdateTask` and `UpdateTicket`, and two overloads `AppendJournalLine(caller, JournalEvent, before, after)` for a task and for a ticket. Why so:
  - **Rejected options.** Write methods with a "built-in" journal row (for example, `UpdateTask(..., caller, event)`) do not solve the main thing: the read and the check would stay outside the write transaction. An automatic journal inside the storage (by the kind of method) would force the storage to guess the event kind: claiming a task and changing its state are the same `UPDATE`.
  - **Why a unit of work.** It moves into one transaction the whole path "read — check — write — journal row", as `Inputs` requires (the T0040 conclusion, item 2). The storage stays thin: SQL and the row format. The model decisions and the meaning of the event (`Created`, `Claimed`, `StateChanged`) stay in the core.
  - **How the core guarantees the journal.** `TaskChange.Save` and `TicketChange.Save` write a row only after a successful conditional write, the creation commands right after the insert.
  - **Dependencies.** `GrayFactory.Tracking` still does not reference SQLite.
  - **Why an `ITrackingTransaction` interface.** It has two implementations: SQLite and a stub in write conflict tests. So the interface meets the rule "an interface when there are two implementations or a substitution in a test".
- **The `Journal` table** (decisions 29 and 20, the `Inputs` requirements on row content): `Id INTEGER PRIMARY KEY AUTOINCREMENT` (execution order), `At` (UTC, ISO 8601 with `Z`, as in the other tables), `Caller`, `Event` (`CREATED`, `CLAIMED`, `STATE_CHANGED`), `Entity` (`TASK`, `TICKET`), `EntityKey` (`Tasks.Id` or `Tickets.Number`), `StateBefore`, `StateAfter`, `VersionBefore`, `VersionAfter`, `Outcome`, `TicketPath`.
  - **How the columns are filled.** The "before" ones are empty for a created entity, `Outcome` and `TicketPath` are empty for a task; for a ticket these are the values after the change. The row time is `UpdatedAt` of the changed record, that is the same `now` from `TimeProvider` with which the command marked the change.
  - **Why separate columns rather than JSON.** The set of fields is short and set by the ticket, columns are read with simple SQL, and JSON and `System.Text.Json` were not needed.
  - **Why the event kind and the entity are separate columns.** This way the values do not duplicate each other (`TaskCreated` / `TicketCreated`).
  - **Constraints.** `CHECK` on the values of `Event` and `Entity` — in the style of the rest of the schema.
- **Only actual changes** (decision 20). A check refusal writes nothing; a conflict of a conditional write returns `VERSION_CONFLICT` without a row. `QUEUE_STOPPING` is given by the queue without going to the storage.
- **Removal of the previous mechanism** (decision 30). Removed:
  - the files `ICommandJournal.cs`, `JournalEntry.cs` and the test `RecordingJournal.cs`;
  - the property `CommandResult.JournalFailure`;
  - the journal parameter of the `CommandQueue` constructor and the asynchronous journal write in the queue.

  The queue now: execute the command or refuse at stop, answer. The tests of journal failure via `JournalFailure` and "the journal also receives rejected commands" were removed together with the requirement.
- **Schema by one script** (decision 28): `0001_CreateTasksAndTickets.sql` and `0002_ProtectTaskId.sql` are replaced by `0001_CreateSchema.sql`. It contains the tables, `CHECK` and all triggers of the previous two files, including `Tasks_IdImmutable`, and the `Journal` table. The name is changed because the script now creates not only tasks and tickets.
- **Rebuild of the storage.** For the sake of a common transaction the write SQL moved to `SqliteTrackingTransaction`. Every Dapper call gets the transaction object. The rows `TaskRow`, `TicketRow` and the time parsing `StoredTime` are moved out of nested types into separate internal types: both the storage reads and the transaction use them.
- **Journal tests** (`JournalTests`):
  - Six commands (create task, claim, change state, create ticket, two ticket state changes with `Outcome`) give exactly six rows; each row is compared in full.
  - Eight rejected commands with eight core codes and six kinds of reading do not change the journal.
  - Atomicity: a test trigger breaks the insert of the journal row. Five changing commands in turn end with `SqliteException`, `Tasks`, `Tickets` and the journal do not change. After the trigger is removed the next command is executed, and the number of the rolled-back ticket is not spent.
- **Queue tests.**
  - The 40-thread test is supplemented with a check that journal rows in `Id` order go by increasing ticket numbers. Numbers are issued in execution order, so the journal order matches the execution order.
  - The queue stop test now holds the writer inside the first write through a nested test class `HoldingStore` instead of the fake journal. It checks that a `QUEUE_STOPPING` refusal leaves no row.
- **The previous behavior from `Inputs`** is confirmed by the previous tests without changing their checks: double check of transitions, `VERSION_CONFLICT` with a fresh record, one success at a claim by two competitors, execution one at a time, reading during a write, `NEW → IN_PROGRESS` only via `ClaimTask`, numbers are not reused, time from `TimeProvider`.

## FACTS

### Delivered

- The core with a change journal in one transaction, the schema as one script and tests in the three `Scope` projects.
- Check log: [RUNLOGS/T0043_20261214-0058_CODER_core-journal_log.txt](../../../RUNLOGS/T0043_20261214-0058_CODER_core-journal_log.txt).

### Files

Paths are relative to `../gray-factory-mcp/`. Before the work these files matched `af32f1f`. The changes are in the working copy, not committed.

- `src/GrayFactory.Tracking/ITrackingStore.cs` — changed: the writes are replaced by the `Write` method.
- `src/GrayFactory.Tracking/ITrackingTransaction.cs`, `src/GrayFactory.Tracking/JournalEvent.cs` — created.
- `src/GrayFactory.Tracking/TrackingCommand.cs`, `CreateTask.cs`, `ClaimTask.cs`, `ChangeTaskState.cs`, `CreateTicket.cs`, `ChangeTicketState.cs`, `TaskChange.cs`, `TicketChange.cs` — changed: work through the transaction, journal row.
- `src/GrayFactory.Tracking/CommandQueue.cs`, `CommandResult.cs` — changed: the journal and `JournalFailure` removed.
- `src/GrayFactory.Tracking/ModelNames.cs` — changed: `ToText(JournalEvent)` added.
- `src/GrayFactory.Tracking/ICommandJournal.cs`, `src/GrayFactory.Tracking/JournalEntry.cs` — deleted.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — changed: reads and `Write`.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs`, `TaskRow.cs`, `TicketRow.cs`, `StoredTime.cs` — created.
- `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql` — created; `Scripts/0001_CreateTasksAndTickets.sql` and `Scripts/0002_ProtectTaskId.sql` — deleted.
- `tests/GrayFactory.Tracking.Tests/JournalTests.cs`, `JournalRow.cs` — created; `RecordingJournal.cs` — deleted.
- `tests/GrayFactory.Tracking.Tests/CommandQueueTests.cs`, `TrackingStoreFailureTests.cs`, `SchemaDeploymentTests.cs`, `ReadTests.cs`, `TemporaryDatabase.cs`, `TrackingHarness.cs` — changed.
- `.csproj` of the three projects, the solution file, `README.md`, the `GrayFactory.Mcp.*` projects — not changed.

### ChecksRun

- Environment: .NET SDK 10.0.405, Release, `NUGET_PACKAGES` = `BUILD/nuget/packages`, `NUGET_HTTP_CACHE_PATH` = `BUILD/nuget/http-cache`. Build and tests only by the paths of the three projects, not the solution.
- `dotnet build -c Release --no-incremental` for `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite` and `GrayFactory.Tracking.Tests` → each has `0 Warning(s)`, `0 Error(s)`, exit code 0. Matched the expected.
- `dotnet test tests/GrayFactory.Tracking.Tests -c Release --no-build`, three runs → 58/58, about 2 s. Matched the expected. There were 60: five tests of cancelled requirements were removed (old schema update, journal of rejected commands, two `JournalFailure` tests, exception propagation through a stub — replaced by the atomicity test on a real database), three were added in `JournalTests`.
- A run with names for `JournalTests`, `CommandQueueTests`, `TrackingStoreFailureTests` and `SchemaDeploymentTests` → 10/10 passed.
- Mutations, each reverted with a byte-for-byte match check against a copy:
  - `Write` commits at an exception too → the atomicity test fails.
  - Ticket state change does not write a row → the per-command rows test and the atomicity test fail.
  - The task row is written before checking the result of the conditional write → `SubmitAsync_TaskWriteConflicts_RejectsWithFreshTask` fails.
  - A wrong "before" version is written into the task row → the per-command rows test fails.
- What the provider puts on a transaction: in `Microsoft.Data.Sqlite.dll` 11.0.1 there are only `BEGIN` and `BEGIN IMMEDIATE`; per the documentation ([Transactions](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/transactions)) a transaction is deferred only with `deferred: true`. `Write` calls `BeginTransaction(deferred: false)`.
- Search for `JournalFailure|ICommandJournal|JournalEntry|RecordingJournal|Outbox` over the three projects without `bin`/`obj` → nothing found, including case-insensitively (after renaming the helper, see `FAILED`).
- Search for `#pragma warning disable|NoWarn|SuppressMessage` → nothing found. Search for `sqlite` case-insensitively in `src/GrayFactory.Tracking` → nothing found.
- `git diff HEAD -- '*.csproj'` → empty, `PackageReference` did not change. The `Scripts` directory has one file — `0001_CreateSchema.sql`.
- `git status --short` → besides my files from `WriteAllowlist`, only the previous uncommitted transport changes (`GrayFactory.Mcp.slnx`, `README.md`, two `Probe` files, new `Daemon`, `Ipc`, `Proxy`, `Daemon.Tests`). `git diff --cached` is empty.

## JUDGMENT

### IssuesAndRisks

- **New stored values.** The values `CREATED`, `CLAIMED`, `STATE_CHANGED`, `TASK` and `TICKET` were chosen by me: the ticket left the set of columns and the format to CODER's choice and requires "event kind" and "entity". These are new stored values; if lead prefers other names, the fix touches `ModelNames`, the script and two tests.
- **What a journal row does not contain.** The row has no title, `ExternalId`, task and role of the ticket: they are kept by the immutable rows of `Tasks` and `Tickets`, which are not deleted. If the journal must be self-sufficient, additional columns are needed.
- **A write without a journal row is possible.** `Write` is public: anyone who is given `ITrackingStore` can write a change without a journal row. The row is guaranteed by the core commands and their tests, not by the storage. Read tests use this deliberately, to insert tickets directly.
- **A rejected command holds the write lock.** A rejected command is executed inside `Write` and commits an empty `BEGIN IMMEDIATE` transaction: for the time of the check it takes the write lock but writes nothing. With one writer this does not affect others; readers in WAL do not wait.
- **Old databases will not open.** The script is renamed, so a database created by the `af32f1f` code will get the new `0001` on top of the old tables at opening, and DbUp will end with an error. By decision 28 there are no working databases, test ones are deleted; any `state.db` from the previous version has to be deleted by hand.
- **Verified only by core tests.** The daemon does not use the core yet; behavior under `taskkill /F` and WAL durability were not checked, this is also noted in T0040.

### FollowUp

- LEAD: confirm the set of columns and the names of journal values; decide on protecting `Journal` with triggers (`OUT_OF_SCOPE`); fix the "Queue and write" section of the model.
- REVIEWER: review of the changes of the three projects by `rules/review-csharp.md`.
- CODER, next ticket: `GetOrCreateTicket`, `GetOrCreateTask`, `CommitTicket`, `CreatedInSessionId` in the same script `0001`. Publishing a ticket (`CommitTicket`) will require deciding which event kind it writes: `STATE_CHANGED` with a path or a separate value.
