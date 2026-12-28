# `T0047` — Review of the core after T0043 and T0046

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0047_20261214-0155_REVIEWER_core.md`

## Summary

- All files of `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite` (including `Scripts/0001_CreateSchema.sql`) and `tests/GrayFactory.Tracking.Tests` in the working copy on top of `af32f1f` were read in full. Cross-checked with model P2, decisions 14–44, plan P3, tickets T0024, T0043, T0046 and the rules `review-csharp.md`.
- Verdict: `CHANGES_REQUIRED`, two fixes, both small and not touching transactions, uniqueness and deployment.
- Fix 1: an `ExternalId` that is empty or consists of spaces is a defect. The value `""` occupies a unique place, and the next task with `""` gets `EXTERNAL_ID_MISMATCH` with someone else's task. The value `" GF-1"` passes next to `"GF-1"` as a different number. The proposed rule: `null` — "not stated"; a set value is trimmed at the edges, like the title (decision 34); empty after trimming — `INVALID_ARGUMENT`; in the schema — `CHECK (ExternalId IS NULL OR ExternalId <> '')`. Lead must approve the rule.
- Fix 2: the lock wait test waits real time through `Task.Delay(5.5 s)` (`ConcurrencyTests.cs:71`). By `review-csharp.md` this is a required note: the test is slow, its result depends on load. If the command thread did not start within 5.5 s, the test passes although the command did not wait. The false success is removed by measuring the time of the command itself. The delay itself can be kept only by an explicit exception of the owner: the wait happens inside SQLite, `TimeProvider` does not see it.
- Writing without a queue is correct by the code. Reading, check, write and journal row go in one `BEGIN IMMEDIATE` transaction. Two simultaneous `GetOrCreateTicket` or `GetOrCreateTask` with one key from different storages give one record. A version conflict and a task claim by two competitors give one success and `VERSION_CONFLICT` with a fresh record. I found no races, losses or duplicates at writing from several storages and processes; a multi-process run was not performed (`UNCHECKED`, running is forbidden by the role).
- The protection of simultaneous first deployment is correct by the code, including for several processes. The schema cross-check, the DbUp scripts and the `SchemaVersions` entry go under one write lock taken before the first read of the DbUp journal. WAL is enabled after. The test of 8 simultaneous openings does not prove this protection: it passed the previous T0043 code too (CODER's reservation is confirmed).
- The core rules and database constraints match for all task and ticket transitions and for unchangeable ticket fields. For a task the database protects `Id` and `LeadName`. `Title`, `ExternalId` and `CreatedAt` of a task are not changed by the core, but the database does not protect them. The model does not require their immutability; the question for lead is in `FollowUp`.
- There is no functionality beyond the tickets. No leftovers of the queue, `JournalFailure`, `ICommandJournal`, `Outbox` and the previous commands. There is a conditional write conflict branch that is unreachable under the current `Write` contract (recommendation).
- Significant recommendations: a test of simultaneous `GetOrCreate*` with one key through two storages; narrow the public write surface `ITrackingStore.Write` (only core code protects the journal, decision 44); delete local `state.db` files created by the T0043 code: the script name is the same, DbUp will not update them.
- Not checked: build and tests (running is forbidden by the role, the CODER log cross-checked by lead was used); I did not read the DbUp source; behavior across several processes.
- `OUT_OF_SCOPE`: none.

## FAILED

- The first Bash command combined `cd` into a foreign directory with reading files; the classifier rejected it. After that files were read with the Read tool by absolute paths, and Git was called only through `git -C`. This did not affect the result.

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The change as a whole is not approved: the two fixes below are required. On the merits of the review I approve without fixes the following:
- transaction boundaries;
- uniqueness by business key;
- deployment and schema cross-check;
- the match of transitions and unchangeable ticket fields in the core and in the database;
- the journal in one transaction with the change.

Neither of the two fixes changes these parts.

## CHANGES_REQUIRED

- **Empty and untrimmed `ExternalId`.** `src/GrayFactory.Tracking/GetOrCreateTask.cs:27`, `:35`, `:44`; `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql:7`. Related to the current change (T0046).
  - What happens. `ExternalId` is not checked and not trimmed. `""` and `"   "` are considered a set number and are saved: `UNIQUE` in the database allows them. Consequences by the code:
    - `GetOrCreateTask("B", ExternalId: "")` when task `A` has `""` answers `EXTERNAL_ID_MISMATCH` with task `A` (lines 35–40), and task `B` with `""` cannot be created;
    - a repeat of `GetOrCreateTask("A", ExternalId: "")` for a task created without a number answers `EXTERNAL_ID_MISMATCH` ("has external ID none, not ''", lines 27–32);
    - `" GF-1"` is created next to `"GF-1"`, that is one external number ends up on two tasks.
  - Violated requirements. Decision 22: `ExternalId` is "optional and unique when set". An empty string is not a number in an external system (`TaskRecord.cs:5`), and spaces at the edges bypass uniqueness. Decision 14: the server holds the invariants, and an LLM agent plausibly passes `""` into an optional string field. One more inconsistency: the core rejects an empty `Title` and `Caller` with `INVALID_ARGUMENT` (`GetOrCreateTask.cs:18`, `CommandRunner.cs:42`) but accepts an empty `ExternalId`.
  - The proposed rule:
    - `null` — "not stated", as now;
    - a set value is trimmed at the edges the same way as the title (decision 34) and then compared exactly;
    - empty after trimming — `INVALID_ARGUMENT` with the explanation "do not pass the number if there is none";
    - in the schema — `CHECK (ExternalId IS NULL OR ExternalId <> '')`.

    I do not propose a full whitespace check in SQL: SQLite's `trim()` removes only a space by default, while `string.Trim()` removes all Unicode whitespace characters, and the core and database checks would diverge. Instead of a refusal an empty value could be turned into `null`, but then the server silently substitutes the caller's argument. This agrees worse with the spirit of decision 20.
  - Tests: an empty number, a number of spaces, a number with spaces at the edges; a direct `INSERT` with `''` is rejected by the database.
  - Blocks acceptance: yes, this is behavior of a public command before connecting to the server. Lead chooses the rule.
- **Real waiting in a test.** `tests/GrayFactory.Tracking.Tests/ConcurrencyTests.cs:70-73`. Related to the current change (T0046). Rule `rules/review-csharp.md`, section Tests: "a test waits for real time via `Thread.Sleep` or `Task.Delay`".
  - Consequences:
    - 5.5 s is about half of a 10–12 s run (`RUNLOGS/T0046_20261214-0121_CODER_core-getorcreate_log.txt:23-29`);
    - the result depends on load, and this gives a false success. If `Task.Run` did not start the command within 5.5 s (a busy thread pool with parallel xUnit classes), `Assert.False(waiting.IsCompleted)` passes although the command did not wait for the lock. After `CommitAsync` it will execute at once.
  - What to fix:
    - inside the task remember `Stopwatch.GetTimestamp()` right before `Execute`;
    - start it through `Task.Factory.StartNew(..., TaskCreationOptions.LongRunning)`, as in `Concurrently`;
    - after releasing the lock check that no less than 5 s passed from the start of the command to its completion.

    Then the test proves waiting rather than just non-completion. Removing real time entirely is impossible: the wait happens in the provider's retry loop, not through `TimeProvider`. So for this one test an explicit owner exception from the rule is needed. Without the exception there is nothing to check the "at least 5 s" requirement with (lead's clarification).
  - Blocks acceptance: the false success — yes. The delay itself — only if the owner does not give the exception.

## FACTS

### Inputs

- The reviewed change: the working copy `../gray-factory-mcp/` on `main` without a commit on top of `af32f1f`. The set is visible in `git status --short`: 30 modified or deleted files and 19 new ones in the three projects. I read the files in full, not only the diff. To compare the deployment, `af32f1f:src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` was read.
- Requirements: `PLANS/P2-model.md` (model, decisions 1–44, clarifications of lead and CODER), `PLANS/P3.md`, the T0043 and T0046 tickets and reports, ticket T0024, report T0003.
- Rules: `router.md`, `principles.md`, `rules/common.md`, `rules/reviewer.md`, `rules/review-csharp.md`, template `templates/review-report.md`.
- Build and test results — from the CODER log `RUNLOGS/T0046_20261214-0121_CODER_core-getorcreate_log.txt`, lines 23–29: three runs 107/107. I ran nothing myself (`rules/reviewer.md`, Prohibitions).
- Searches over the three projects:
  - `queue|channel|outbox|daemon|proxy|JournalFailure|ICommandJournal|JournalEntry|RecordingJournal|Submit|HoldingStore|CreateTicket|CreateTask` without `GetOr` found only the test titles `"Command queue"` and `"Proxy run"` (`ReadTests.cs:109,115-116`) and the comment `ConcurrencyTests.cs:8`; these are data and an explanation, not leftovers of mechanisms;
  - `#pragma|NoWarn|SuppressMessage|DateTime.Now|UtcNow|Thread.Sleep|Task.Delay|.Result|.Wait(|GetResult(` found only `ConcurrencyTests.cs:71` (see `CHANGES_REQUIRED`) and a `catch` with a repeated `throw` in `SqliteTrackingStore.cs:202-206`; the second is not a violation;
  - `git diff HEAD --stat -- *.csproj *.slnx README.md` is empty.

### Analysis by ticket items

- **Write transactions.**
  - `CommandRunner.Execute` (`CommandRunner.cs:38-45`) calls `store.Write`. Inside `Write` each command first reads the current record through `ITrackingTransaction` (for example, `ClaimTask.cs:14`, `CommitTicket.cs:21`, `GetOrCreateTicket.cs:43`), then checks, writes and adds a journal row (`TaskChange.cs:21-29`, `TicketChange.cs:26-34`, `GetOrCreateTask.cs:44-45`, `GetOrCreateTicket.cs:70-71`).
  - `Write` opens `BeginTransaction(deferred: false)`, that is `BEGIN IMMEDIATE` (`SqliteTrackingStore.cs:136`). The commit goes only after the delegate returns, at an exception — rollback on disposal (`:137-139`).
  - The write lock is taken before the first read, so in WAL what was read stays current until the commit.
  - Lock waiting is `DefaultTimeout = 30` (`:20`, `:52`); the provider retries a busy statement up to this limit, including `BEGIN IMMEDIATE`.
- **Simultaneous `GetOrCreate*` with one key.**
  - Both transactions are `IMMEDIATE`, so the second starts only after the first commits. It finds the record by the `FindTicketByTitle` or `FindTaskByTitle` search (`SqliteTrackingTransaction.cs:17-30`) and returns it without inserting.
  - The insurance in the database: `Tasks.Title UNIQUE`, the partial indexes `Tickets_TaskIdTitle` and `Tickets_TitleWithoutTask` (`0001_CreateSchema.sql:8,67,69`).
  - The ticket number: `ReadLastTicketNumber() + 1` inside the same transaction (`GetOrCreateTicket.cs:60`) — without a race and without reuse (`sqlite_sequence`).
  - There is no separate test for the same key from two storages (see `Recommendations`).
- **Version conflict and task claim by two competitors.**
  - The version is compared before state checks in all four commands on an existing record (`ClaimTask.cs:20`, `ChangeTaskState.cs:22`, `ChangeTicketState.cs:35`, `CommitTicket.cs:32`). This is decision 20.
  - The losing `ClaimTask` gets `VERSION_CONFLICT` with a fresh record; this is checked by the test `ConcurrencyTests.cs:44-59` through two storages.
- **Deployment.**
  - `Open` calls `Deploy`, then `SwitchToWriteAheadLog` (`SqliteTrackingStore.cs:56-57`).
  - `Deploy` (`:147-177`) executes `BEGIN IMMEDIATE` on its own connection before creating `UpgradeEngine`. After that go: `GetExecutedButNotDiscoveredScripts` with the `DatabaseSchemaTooNewException` exception, then `PerformUpgrade` in `WithoutTransaction()` mode through `SharedConnection`, then `COMMIT`. At an exception, closing the connection rolls the transaction back.
  - That all DbUp commands go inside this transaction is visible from the behavior the tests showed. If DbUp closed the connection or committed by itself, the final `COMMIT` would fail in all 107 tests, as in mutation 20 from the CODER log, where 104 tests failed. I did not read the DbUp source myself.
  - In the previous code (`af32f1f`, `WithTransactionPerScript()`) the list of applied scripts was read outside the script transaction. Two openings could both see an empty database, and the second failed on `CREATE TABLE`. This is derived from the arrangement and agrees with CODER's conclusion.
  - In the current code the check and the application go under one write lock of the file. For SQLite this is the same OS file lock for connections of one process and for different processes, so the reasoning carries over to processes.
  - `PRAGMA journal_mode = WAL` outside a transaction (`:182-192`): at a busy database the provider retries it up to the waiting limit, on an already converted database it is a no-op.
  - The schema cross-check happens only at opening. A running process of the old version will not notice a new schema; this is closed by decision 40 (publishing with sessions closed).
- **Core and database.**
  - Transitions: `TransitionRules.cs:9-23` and the triggers `Tasks_StateTransition`, `Tickets_StateTransition` (`0001_CreateSchema.sql:27-36,71-78`) match. The test `TransitionTests.cs:40-88` runs all pairs through the core and separately through `UPDATE` in the database and compares both results with the model. `NEW → IN_PROGRESS` goes through `ClaimTask` and `CommitTicket` (`:101-103`, `:111-124`).
  - Publication. In the core: `CommitTicket` and the ban on `ChangeTicketState NEW → IN_PROGRESS` (`ChangeTicketState.cs:40-45`). In the database: the `CHECK` of the path by state (`:61-62`) and the trigger `Tickets_PathSetOnPublication` (`:80-85`). Tests: `DatabaseConstraintTests.cs:84-130`.
  - Unchangeable ticket fields: `Number`, `TaskId`, `Role`, `Title`, `CreatedInSessionId`, `CreatedAt` (`:87-97`); test `DatabaseConstraintTests.cs:34-81`.
  - Task: `Id` (`:20-25`), `LeadName` once (`:38-43`), `CHECK` of the lead by state (`:15-16`). The database allows changing `Title`, `ExternalId` and `CreatedAt` of a task; the test `DatabaseConstraintTests.cs:211-226` states this directly.
  - The session hash format: `char.IsAsciiHexDigitLower` and length 64 in the core (`GetOrCreateTicket.cs:34-35`) equal the `CHECK` in the database (`:54-55`).
  - Number limit: `MaxNumber = 9999` and `CHECK (Number BETWEEN 1 AND 9999)`.
- **Tests.**
  - The journal is checked row by row for six commands, for ten refusal codes and for reads, plus atomicity for six commands (`JournalTests.cs`).
  - `CommitTicket`: 10 kinds of path and 4 codes.
  - Time is set through `ManualTimeProvider`.
  - Except for `ConcurrencyTests.cs:71`, the tests do not depend on real time.
  - The 40-thread test through 4 storages catches a deferred transaction: with it the numbers would diverge or a write would fail.
  - The simultaneous deployment test (`SchemaDeploymentTests.cs:43-50`) catches only deployment without a transaction at all (mutation 21), not the previous race.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Verdict given | this report | `CHANGES_REQUIRED`, two fixes | met |
| Required notes with a reference to code and requirement | `CHANGES_REQUIRED` | `GetOrCreateTask.cs:27,35,44` and `0001_CreateSchema.sql:7` — decisions 14, 22, 34; `ConcurrencyTests.cs:70-73` — `review-csharp.md`, Tests | met |
| Things decided by the owner or lead are not included without evidence of a defect | `Inputs` of the ticket; `CHANGES_REQUIRED` | journal without triggers, synchronous call for 30 s, fix of `0001` in place, `IssuedTicket`, record at `ROLE_MISMATCH`, session `CHECK`, slug rule, absence of a multi-process test — not included | met |
| Read, check, write and journal row in one `BEGIN IMMEDIATE` transaction | `SqliteTrackingStore.cs:132-140`; commands; `TaskChange.cs`, `TicketChange.cs` | yes, for all six commands | met |
| Two simultaneous `GetOrCreate*` with one key give one record | `SqliteTrackingStore.cs:136`; `GetOrCreateTicket.cs:43-72`; `GetOrCreateTask.cs:24-46`; indexes `0001_CreateSchema.sql:8,67,69` | by the code one record; there is no separate test | met (by code) |
| Version conflict and task claim by two competitors | `ClaimTask.cs:20-23`; `ConcurrencyTests.cs:44-59` | one success, `VERSION_CONFLICT` with a fresh record | met |
| Races, losses, duplicates at writing from several storages and processes | the whole `Write` path | none found; several processes were not run | met (by code), processes `UNCHECKED` |
| Schema cross-check and DbUp under one transaction, WAL after | `SqliteTrackingStore.cs:147-192` | yes | met |
| Simultaneous first deployment, including several processes | `SqliteTrackingStore.cs:154-176`; `SchemaDeploymentTests.cs:43-50` | the protection is correct by the code; the test does not prove it | met (by code), the test is weak |
| Exception for a database newer than the build | `SqliteTrackingStore.cs:162-166`; `DatabaseSchemaTooNewException.cs`; `SchemaDeploymentTests.cs:52-75` | thrown before changes, the database does not change | met |
| Core transitions and database triggers match, the test compares both paths | `TransitionRules.cs`; `0001_CreateSchema.sql:27-36,71-78`; `TransitionTests.cs` | they match; the test compares both paths with the model | met |
| Publication and unchangeable ticket fields in the core and in the database | `CommitTicket.cs`; `0001_CreateSchema.sql:59-97`; `DatabaseConstraintTests.cs` | match | met |
| Unchangeable task fields | `0001_CreateSchema.sql:20-43`; `DatabaseConstraintTests.cs:211-226` | `Id`, `LeadName` — yes; `Title`, `ExternalId`, `CreatedAt` are not protected by the database, the model does not require it | met (question in `FollowUp`) |
| Empty `ExternalId` | `GetOrCreateTask.cs`; `0001_CreateSchema.sql:7` | a defect, a rule is proposed | not met |
| Tests do not depend on time and give no false successes | all tests | `ConcurrencyTests.cs:71` — real waiting and a possible false success | not met |
| Functionality beyond the tickets, leftovers of removed mechanisms | searches in `Inputs`; code reading | nothing beyond the tickets; no leftovers; an unreachable conflict branch — recommendation | met |
| Home-made solutions instead of platform facilities | the whole code | none in the product; in tests `ManualTimeProvider` instead of `FakeTimeProvider` (was there before the change) — recommendation | met |
| File = one top-level type, all types in a namespace | all `.cs` of the three projects | observed | met |
| Interface with one implementation without substitution | `ITrackingStore`, `ITrackingTransaction` | the second implementation is `StoreStub` in `TrackingStoreFailureTests.cs:76` | met |
| Suppressions, `DateTime.Now`, blocking calls, empty `catch` | search in `Inputs` | none | met |
| `git status` of the product after the review did not change, the index is empty | `git -C ... status --short`, `git diff --cached --stat` | see the last entry of `FollowUp` | met |
| Build and tests | CODER log, lines 23–29 | 107/107 three times; I did not run them | not checked (forbidden by the role) |

### Recommendations

- **A test of simultaneous `GetOrCreate*` with one key.** `tests/GrayFactory.Tracking.Tests/ConcurrencyTests.cs`: add a test following the pattern of `ClaimTask_TwoLeadsThroughTwoStoresAtOnce` — `Concurrently.RunAsync(2, ...)` with identical `GetOrCreateTicket` (and `GetOrCreateTask`) through two storages. Expected: both executed, one record, one `CREATED` row. No need to change working code. The benefit: the main invariant of decision 18 under competition is fixed by a test, not only by reasoning.
- **Narrow write surface.** `src/GrayFactory.Tracking/ITrackingStore.cs:28` and `ITrackingTransaction.cs`: `Write` and `ITrackingTransaction` are public, so any code with `ITrackingStore` can write past the rules and without a journal row (CODER noted this in T0043). By decision 44 only core code protects the journal, so this matters more than before. I propose giving the server tools at step 2 of P3 a read-only interface, for example by separating the reads from `ITrackingStore` into a separate interface, and passing `ITrackingStore` with `Write` only to `CommandRunner`. The benefit: bypassing the core becomes visible at the type level. A new abstraction is justified by a change that is already expected (step 2).
- **Unreachable conflict branch.** `src/GrayFactory.Tracking/TaskChange.cs:21-26` and `TicketChange.cs:26-31`. By the `ITrackingStore.Write` contract ("No other writer comes in between", `ITrackingStore.cs:24-27`) a conditional write after a version check in the same transaction cannot return `false`. The text "changed by another writer while the command ran" describes an impossible situation, and `StoreStub` in `TrackingStoreFailureTests.cs` models a contract violation. Options:
  - keep `WHERE Version = $expectedVersion` as protection, but at `false` throw `InvalidOperationException` about a violation of the storage contract;
  - leave as is if lead considers a refusal safer than an exception.

  The benefit: less code and tests describing impossible behavior. The `TrackingStoreFailureTests` class checks a write conflict, not a storage failure; the name should be fixed in any option.
- **`FakeTimeProvider`.** `tests/GrayFactory.Tracking.Tests/ManualTimeProvider.cs` is a home-made replacement of `FakeTimeProvider` from the standard extension `Microsoft.Extensions.TimeProvider.Testing`: it has `Advance` and `SetLocalTimeZone`. The class existed before the change, and a new package requires the owner's decision. The benefit is small, the decision is up to the owner.
- **Old test databases.** `Scripts/0001_CreateSchema.sql` is edited in place under the same name as in T0043. A database created by the T0043 code is already deployed for DbUp. It will open without an error, but without `CreatedInSessionId` and partial indexes, and will fail only on the first command with `no such column`. By decision 28 this is acceptable; before step 2 all `state.db` files created after T0043 should be deleted.

### FollowUp

- LEAD: choose a rule for `ExternalId` (the proposal is in `CHANGES_REQUIRED`) and give CODER a fix of both notes in one ticket.
- The owner via LEAD: give or not give an exception from the real time rule for the lock wait test. Without the exception there is nothing to check the "at least 5 s" requirement with by a test.
- LEAD: decide whether `Title` (the task business key by decision 22) and `ExternalId` of a task must be unchangeable in the database, like the ticket key (`Tickets_FixedFields`). Now `DatabaseConstraintTests.cs:211-226` directly allows renaming a task bypassing the core; after such a renaming `GetOrCreateTask` with the old title will create a new task.
- Step 2 of P3: when connecting the core to the server, pass the reading tools only the read interface (see `Recommendations`).
- Product state after the review: `git -C ../gray-factory-mcp status --short` matches the set from `Inputs` (30 ` M`/` D` entries, 19 `??`), `git diff --cached --stat` is empty. The product code is not changed.
