# `T0026` — Review of the T0024 core

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0026_20261213-2201_REVIEWER_core.md`

## Summary

I looked through all files of `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite` (including `Scripts/0001_CreateTasksAndTickets.sql`) and `tests/GrayFactory.Tracking.Tests`, and the three `Project` lines in `GrayFactory.Mcp.slnx`; cross-checked against `PLANS/P2-model.md`, the ticket and the T0024 report. I did not run the build or tests (forbidden by the role rules and the ticket).

Verdict: `CHANGES_REQUIRED`, one required note, and it is not about a runtime defect but about a rule of `review-csharp.md` (section "Abstractions"):
- `ITrackingStore` has one implementation and is not substituted in any test; because of this three code branches are not covered by tests (storage failure in the queue, refusal of the conditional write in `TaskChange.Save` and `TicketChange.Save`).

Direct answers:
- The core transitions (`TransitionRules`) and the schema triggers match for all pairs: 49 task pairs and 25 ticket pairs, including the diagonal. I cross-checked line by line from the text, not by a run. The only divergence is intentional, at command level: `ChangeTaskState` rejects `NEW → IN_PROGRESS` (only `ClaimTask` does that), while the trigger allows such an `UPDATE` if a lead is recorded. The test checks all pairs along both paths, but for 10 task pairs it does not isolate the trigger (Recommendations, item 1).
- I found no races or lost commands in the queue on shutdown. An accepted command is either executed or gets a refusal recorded in the journal; a new one after shutdown gets `ObjectDisposedException`. The reasoning is in `JUDGMENT`.
- `Pooling=false`: not a requirement of the ticket or of the model. It is needed so that the database file is released after every call: otherwise on Windows `TemporaryDatabase.Dispose` would not delete the test directory, and in the daemon the file would stay held until the end of the process (the storage has no `Dispose`). Keep it; details below.
- The items waiting for the owner's decision are not included in the required fixes; I found no defects with evidence in them.

Significant recommendations: isolate the transition trigger in the database test; split `ITrackingStore` into reading and writing; decide whether `Tasks.Id` needs immutability at the database level. Not checked: behaviour when several processes write to the file, and compatibility of `dbup-sqlite` 6.0.4 (compiled against `Microsoft.Data.Sqlite.Core` 9.0.10) with version 11.0.1 beyond what the CODER build and tests showed.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `Scripts/0001_CreateTasksAndTickets.sql`: the trigger protection works only on `UPDATE`. `DELETE` and a repeated `INSERT` (including `INSERT OR REPLACE`; `Recursive Triggers` are not enabled in the connection string, and according to the [documentation](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/connection-strings) they are off by default) bypass the checks of transitions and field immutability. The test `CreateTicket_AfterLastTicketWasDeleted_DoesNotReuseItsNumber` shows that deleting a row is considered acceptable. The model and the ticket require protection only against `UPDATE`, so this is not a note; I record it as a known limit of the double check.

## APPROVED

Apart from the note below, the change can be accepted: the model, transitions, immutable fields, commands, reading, numbering, ticket path, queue, deployment and time match ticket T0024 and `P2-model.md`. The only required note does not point to incorrect behaviour of the code; acceptance is blocked only by the rule's requirement on tests.

## CHANGES_REQUIRED

- [src/GrayFactory.Tracking/ITrackingStore.cs:7](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ITrackingStore.cs) — `ITrackingStore` has a single implementation, `SqliteTrackingStore`, and is not substituted in any test. The only mention in the tests is the parameter `ReadUntilCancelled(ITrackingStore store, ...)` in `CommandQueueTests.cs:91`, where the real storage is passed. Violated: `rules/review-csharp.md`, section "Abstractions" (an interface with one implementation that is not substituted in tests). The interface itself is justified: ticket T0024 in `Scope` requires "storage interfaces" in `GrayFactory.Tracking` without a reference to SQLite, so it does not need to be removed. Fix: add at least one test with a fake `ITrackingStore`, and it is needed for more than form — with the real storage these branches are unreachable; they are described in `IMPLEMENTED` of the T0024 report but not tested:
  - `src/GrayFactory.Tracking/CommandQueue.cs:90-95` — a storage exception goes to the caller through the task, the queue keeps working. Test: the storage throws on the first command, the second command is executed.
  - `src/GrayFactory.Tracking/TaskChange.cs:14-18` and `src/GrayFactory.Tracking/TicketChange.cs:11-15` — the conditional write returned `false` ("changed outside the queue"): the response is a refusal with a fresh record. Test: `UpdateTask`/`UpdateTicket` in the fake storage returns `false`.
  Consequence without the fix: behaviour on storage failure and on writes to the file bypassing the queue can break unnoticed during refactoring. It is related to the current change, not an incidental finding. I found no runtime defect here; it blocks acceptance by the rule, not by behaviour.

## FACTS

### Inputs

- Ticket T0026; the T0024 ticket and report; `PLANS/P2-model.md`; `PLANS/P2.md` (step 4, decisions after T0019); the ANALYST report T0003 (line 71: "Start with the standard journal. If readers delay writing, consider WAL … check that native SQLite is ≥3.51.3").
- Rules: `router.md`, `principles.md`, `rules/common.md`, `rules/reviewer.md`, `rules/review-csharp.md`, `templates/review-report.md`.
- Code as files (not as a diff): `src/GrayFactory.Tracking/*.cs`, `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs`, `Scripts/0001_CreateTasksAndTickets.sql`, `tests/GrayFactory.Tracking.Tests/*.cs`, `GrayFactory.Mcp.slnx`. For style — `src/GrayFactory.Mcp.Probe/LeadBindingStore.cs`.
- Package cache: in `BUILD/nuget/packages` the native package `sqlite` is version 3.53.4 (above 3.51.3 from T0003), `dbup-sqlite` 6.0.4 depends on `Microsoft.Data.Sqlite.Core` 9.0.10.
- Documentation: [Connection strings — Microsoft.Data.Sqlite](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/connection-strings) (section Pooling).
- `git status --short`: changed are `GrayFactory.Mcp.slnx`, `README.md`, two Probe files (another assignee's edits) and new directories; the three projects contain no files other than sources, projects and the script.
- Search across the three projects: `#pragma`, `NoWarn`, `SuppressMessage`, `.Result`, `.Wait(`, `async void`, `Thread.Sleep`, `Task.Delay`, `DateTime(Offset).(Utc)Now`, reflection — not found. There are no empty `catch` blocks (`SqliteTrackingStore.cs:290` rethrows the exception). There are no files with several top-level types; all types are in a namespace.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Model: tables, fields, roles, `CHECK` on values | `Scripts/0001...sql:1-67`, `TaskRecord.cs`, `TicketRecord.cs` | Fields and values match `P2-model.md`; `Number BETWEEN 1 AND 9999`; `TaskId` is optional; the database has no report paths or hashes | met |
| Task transitions: core and trigger | `TransitionRules.cs:9-16`, `Scripts/0001...sql:17-26` | The sets match: NEW→{IN_PROGRESS, CANCELLED}; IN_PROGRESS→{PAUSED, BLOCKED, IN_REVIEW, CANCELLED}; PAUSED, BLOCKED→{IN_PROGRESS, CANCELLED}; IN_REVIEW→{IN_PROGRESS, DONE, CANCELLED}; DONE, CANCELLED are final; same as the model. A transition to the same state is forbidden in both (`UPDATE OF State` fires even when the value does not change) | met |
| Ticket transitions: core and trigger | `TransitionRules.cs:18-23`, `Scripts/0001...sql:48-55` | They match: NEW→{IN_PROGRESS, CANCELLED}; IN_PROGRESS→{DONE, REJECTED, CANCELLED}; the rest are final | met |
| The test checks all pairs along both paths | `TransitionTests.cs:36-76`, `99-121` | `AllPairs` gives 49 and 25 pairs, each goes through `Queue.SubmitAsync` and a direct `UPDATE`; the results are compared with the model's set. The pair NEW→IN_PROGRESS goes through `ClaimTask` in the core, and with a lead in the database. The limit of trigger isolation is in Recommendations, item 1 | met |
| Immutable ticket fields, invalid states rejected by the database | `Scripts/0001...sql:57-67`, `DatabaseConstraintTests.cs:29-74` | The `Tickets_FixedFields` trigger covers `Number`, `TaskId`, `Role`, `Title`, `TicketPath`, `CreatedAt`; a per-column test with a positive control; unknown states are rejected by `CHECK`. The lead is written once: `Tasks_LeadNameWrittenOnce` (sql:28-33) | met |
| Lead, unknown number, role, version | `ClaimTask.cs:14-38`, `ChangeTaskState.cs:16-36`, `ChangeTicketState.cs:23-44` | The order is "record exists → role → version → transition"; a refusal returns a fresh record; a wrong role and an unknown number give a refusal without a write | met |
| Numbering and ticket path | `CreateTicket.cs:38-57`, `SqliteTrackingStore.cs:121-127` | Number = `sqlite_sequence` + 1 (survives row deletion), the limit T9999 is enforced by refusal and `CHECK`; the path is `MAIL/<ROLE>/IN/<TicketId>_<yyyyMMdd-HHmm>_<ROLE>_<slug>.md` by `TimeProvider.LocalTimeZone`, `InvariantCulture`; the core does not create the file | met |
| Queue: single writer, order "database → journal → response" | `CommandQueue.cs:18-19, 53-66, 83-117` | A channel with `SingleReader`, one loop; `ExecuteAsync`: `Execute` (check and write) → `journal.WriteAsync` → `SetResult`; caller continuations are asynchronous (`RunContinuationsAsynchronously`), the writer is not blocked by other code | met |
| Queue: shutdown, refusal to waiting callers, lost commands | `CommandQueue.cs:37-51, 57-64` | See "Queue" below | met |
| Queue: races on claim and version | `ClaimTask.cs:14-38`, `CommandQueue.cs:55` | Commands go one at a time, check and write are inside one step of the writer; on top of that `UPDATE ... WHERE Version = $expected` (`SqliteTrackingStore.cs:180, 199`) protects against writes bypassing the queue | met |
| Storage: DbUp, SQL parameters, UTC, letter case | `SqliteTrackingStore.cs:30-62, 104-119, 262-267`, `csproj` | DbUp with `WithTransactionPerScript`, embedded scripts by number, a failure turns into `InvalidOperationException` with `InnerException`; all values are parameters, SQL text is constants; time is stored as ISO 8601 UTC from `TimeProvider`; search goes through `CreateFunction` with `OrdinalIgnoreCase` (SQLite itself folds only ASCII) — a standard provider facility | met |
| Transactions | `SqliteTrackingStore.cs` | Each write is a single statement, there are no explicit transactions and they are not needed; composite commands (check → write) are protected by the queue and the conditional `UPDATE` | met |
| Package references; core without SQLite | `*.csproj` | `GrayFactory.Tracking` has no packages; `Sqlite`: `dbup-sqlite` 6.0.4 and `Microsoft.Data.Sqlite` 11.0.1; tests — same as in Probe.Tests | met |
| Functionality beyond the ticket, home-made mechanisms | The whole code | I found no extra features: every command, the reading, `JournalFailure`, `ModelNames` are in the ticket, the model or the accepted decisions. There is nothing home-made where the platform has a facility (`Channels`, `TimeProvider`, `FrozenDictionary`, `CreateFunction`, DbUp) | met |
| `review-csharp.md` rules: structure, resources, diagnostics, async, errors, tests, secrets | search across the three projects | No violations; the exception is the "Abstractions" section (`ITrackingStore`), see `CHANGES_REQUIRED`. `UpdateTask`/`UpdateTicket` return `false` on the version condition: that is the outcome of a conditional write, which turns into a refusal, not a swallowed error | not met (one note) |
| Merging of checks into `slnx`; other projects untouched | `GrayFactory.Mcp.slnx`, `git status` | Three `Project` lines added; the Daemon/Ipc/Proxy/Probe/README edits are not mine and not from this ticket | met |
| Product code not changed | — | I did not change product files; only this report was written | met |

#### Queue: races and lost commands on shutdown

- `SubmitAsync` (`CommandQueue.cs:37-44`) writes to the channel synchronously. `DisposeAsync` (46-51) sets `_stopping` and closes writing before the first `await`. So any command either made it into the channel before closing or gets `ObjectDisposedException`; there is no intermediate state.
- Everything that got into the channel is read to the end by the `ReadAllAsync` loop after closing. Each such command gets either execution (started before shutdown) or the `StoppingRejection` refusal with a journal record. The `_completion.SetResult` call is on every path (`CompleteAsync`), storage exceptions go to `SetException`, a journal exception goes to `JournalFailure`; there are no other exits from `ExecuteAsync` and `RejectAsync`, so the caller's task does not hang when the storage and journal are healthy.
- A command that the writer has already taken and for which `_stopping` is still false runs to the end — that is exactly "a started one is finished". The window between checking `_stopping` and execution is safe: the command is either executed completely or not started.
- A repeated and a parallel `DisposeAsync` are safe (the same task is awaited).
- The test `DisposeAsync_WhileCommandRuns_...` (`CommandQueueTests.cs:54-80`) is deterministic: the waiting command is put into the channel before `DisposeAsync`, the waiting is built on `TaskCompletionSource`, without `Delay`.
- A limit, not a defect: if the journal itself never returns, the queue and `DisposeAsync` wait for it; there is no cancellation in `SubmitAsync` — the ticket does not require it.

#### `Pooling=false`

- The ticket and the model do not require it; the T0024 report names no reason. The parameter was copied from the accepted `LeadBindingStore.cs:29` together with the comment "so that the file is released after the call". The storage has the same comment (`SqliteTrackingStore.cs:37`).
- What is not met without it. According to the [documentation](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/connection-strings), with the pool enabled (by default since version 6.0) closing a connection returns it to the pool and does not release the file handle; it can be released with `ClearPool`/`ClearAllPools` or `Pooling=False`. Consequences: (1) `TemporaryDatabase.Dispose` (`TemporaryDatabase.cs:133`, `Directory.Delete`) on Windows would not delete a directory with held `state.db`, `-wal`, `-shm`; (2) the storage has no `Dispose` to call `ClearPool`, and the database file would stay held by the daemon process as long as it lives. `HYPOTHESIS`: I did not reproduce the exact test failure without the parameter (running is forbidden); the conclusion rests on the documentation and on `Directory.Delete` in `TemporaryDatabase`.
- Cost: every operation opens and closes a connection (closing the last connection in WAL performs a checkpoint). For the server's rare commands this is acceptable.
- Conclusion: the parameter is needed and not superfluous; keep it. An improvement is one line of comment in `Open` explaining that without it the file stays held by the pool.

#### Items waiting for the owner's decision

- WAL instead of the standard journal: no defect. T0003 itself allows WAL if readers delay writing, and requires native SQLite no lower than 3.51.3; the package cache has native 3.53.4. The code sets no explicit `synchronous`; T0003 advises `FULL`, and I did not check what the default of the bundled e_sqlite3 is (`UNCHECKED`). If the owner accepts WAL, it is worth fixing `PRAGMA synchronous` explicitly with one line in `Open`.
- Lead = `Caller` (`ClaimTask.cs:33`): no defect; the risk is the same one CODER named — the transport must pass the lead's name in `Caller`. A basic "lead or not lead" check is outside the ticket's scope.
- `NEW → IN_PROGRESS` only through `ClaimTask` (`ChangeTaskState.cs:27-30`): no defect, the behaviour is consistent with the model ("the lead claims a task" is one operation) and described in a test.
- Journal failure through `CommandResult.JournalFailure` (`CommandResult.cs:32`, `CommandQueue.cs:110-114`): no defect; the database is not rolled back, the caller does not lose the issued number. The risk is that the transport may not read the field; protection against that lies on step 4.
- Refusals without reason codes: no defect.

### Recommendations

1. `tests/GrayFactory.Tracking.Tests/TransitionTests.cs:116-121` — for tasks in state `NEW` (pairs NEW→PAUSED, BLOCKED, IN_REVIEW, DONE) and for the pairs "from any except NEW into NEW" (10 pairs in total) the database refusal is also caused by `Tasks_LeadNameWrittenOnce` and the lead `CHECK`, not only by `Tasks_StateTransition`. The test would not notice a weakening of the transition trigger in these pairs. Proposal: in the direct `UPDATE` run `PRAGMA ignore_check_constraints = ON` on the connection and change only `State`, leaving `LeadName` alone; then the trigger alone decides. The benefit is that the test really proves that the trigger keeps the rule, not just "the database refused". The ticket's acceptance criterion is formally met all the same.
2. `src/GrayFactory.Tracking/ITrackingStore.cs:7-39` — reading and writing methods are in one interface: a transport that only needs reading has access to `InsertTask`, `UpdateTask` and so on, that is, a write path past the queue. Proposal: `ITrackingReader` for reading and `ITrackingStore : ITrackingReader` for the queue (ISP); the cost is one interface with no implementation beyond the existing one. This also combines naturally with replacing the storage in the tests from `CHANGES_REQUIRED`.
3. `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateTasksAndTickets.sql:17` — the model says that `Tasks.Id` "does not change". There is no trigger on the task `Id` (tickets have one), and `UPDATE Tasks SET Id = ...` for a task without tickets goes through. Question for the owner: is such protection needed; ticket T0024 did not require it, so it is not included in the required fixes.
4. `src/GrayFactory.Tracking/CommandQueue.cs:105` — the journal gets the `command.ToString()` of the record with all arguments, including the arbitrary text of `Title` and `Outcome`. The format depends on the names of record properties; the shape of the journal is defined by step 3 of plan P2 anyway, and it is worth replacing this there with an explicit description of the command.
5. `src/GrayFactory.Tracking/CreateTicket.cs:38-47` and `ITrackingStore.cs:24-27` — the task number is issued by the storage (`RETURNING Id`), the ticket number is computed by the core (`ReadLastTicketNumber() + 1`) and passed to the storage. The reason is clear: the path with the number is stored in the same row and is immutable. Correctness rests on the single writer and on key uniqueness. Proposal: explain this in a comment on `InsertTicket`.
6. `src/GrayFactory.Tracking/CreateTicket.cs:18,27` — the `slug` check through `Path.GetInvalidFileNameChars()` depends on the platform: on Linux a backslash is allowed. For a Windows project this is not a defect; if the core is to run on other systems, set the character set explicitly.
7. `src/GrayFactory.Tracking/ClaimTask.cs:14-23`, `ChangeTaskState.cs:16-25`, `ChangeTicketState.cs:23-38` — a repeat of the block "find the record → check the version". Moving it into a common method is worth it only if new change commands appear; for now three copies of five lines each are tolerable.

### FollowUp

- LEAD: return to CODER for one test with a fake `ITrackingStore` (`CHANGES_REQUIRED`), then a repeated short review of only the added tests.
- To the owner: confirm the decisions from `Inputs` (WAL, lead = `Caller`, `NEW → IN_PROGRESS` only through `ClaimTask`, `JournalFailure`, refusals without codes) and answer the question about the immutability of `Tasks.Id` (Recommendations, item 3).
- Step 3 of plan P2: define the journal shape and remove the dependency on the records' `ToString()` (Recommendations, item 4).
