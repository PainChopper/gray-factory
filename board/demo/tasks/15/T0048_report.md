# `T0048` — Core fixes from review T0047

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0048_20261214-0206_CODER_core-review-fixes.md`

## Summary

- All five core fixes within `Scope` are made. The three projects build with 0 errors and 0 warnings, `GrayFactory.Tracking.Tests` passes 115/115. The last log entry is a full green run on the final code.
- `ExternalId` by the owner's decision, passed by lead already during the work: empty after trimming (an empty string, whitespace characters only) means "there is no number" and behaves like `null`; there is no `INVALID_ARGUMENT` refusal. A set value is trimmed, stored trimmed, compared exactly. `CHECK (ExternalId IS NULL OR ExternalId <> '')` is added to the schema.
- I did not do the `INVALID_ARGUMENT` variant: the change came before the code edit, there was nothing to redo.
- The test with real waiting is deleted. The 30-second waiting limit did not change; it is still caught by the 40-thread test through four storages.
- Tests of simultaneous `GetOrCreateTicket` and `GetOrCreateTask` with one key through two storages are added: both calls executed, one record, one `CREATED` row. Product code was not changed for them.
- The unreachable conflict branch in `TaskChange.Save` and `TicketChange.Save` is replaced by an `InvalidOperationException` with a text about violation of the storage contract. The class `TrackingStoreFailureTests` is replaced by `StoreContractViolationTests`.
- The trigger `Tasks_KeyFieldsImmutable` is added: a direct `UPDATE` of the `Title` or `ExternalId` field of a task is rejected by the database. The test that allowed renaming is replaced by the opposite one.
- Mutation experiments were not conducted: no return of a defect was shown.

## FAILED

- The first test build failed with `CA2100`: the test of task key immutability chose the SQL text through `switch`. The test is split into literal queries with parameters, there are no suppressions. Fixed.
- The first test run: one case (`ExternalId` of a task `null → null` on a task without a number) threw no exception, because it is not a change. The case was a mistake in the test; the test is moved to task 1 with number `GF-1`, values `GF-2` and `null`. Fixed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **`ExternalId`** (`GetOrCreateTask.cs`): `externalId = string.IsNullOrWhiteSpace(ExternalId) ? null : ExternalId.Trim()`. After that the trimmed value is used everywhere: comparison with the existing task, search for the owner of the number, insert, the `EXTERNAL_ID_MISMATCH` texts. The parameter documentation is updated. Schema: `CHECK` on the `ExternalId` column.
  - `TaskCommandTests` tests: an empty number, a number of spaces, a number of `\t\r\n` create a task without a number, a repeat returns it, a second task with another title and an empty number is also created without a number; a number with spaces at the edges is stored trimmed and finds the task by the trimmed and by the untrimmed value, and another title with this number gives `EXTERNAL_ID_MISMATCH`. The journal does not grow on repeats.
  - `DatabaseConstraintTests`: a direct `INSERT` with `ExternalId = ''` is rejected by the database (added to the task uniqueness test).
- **The lock wait test** is removed from `ConcurrencyTests`, along with unused `using`s. `DefaultTimeout = 30` is untouched.
- **Simultaneous `GetOrCreate*`** (`ConcurrencyTests`): `GetOrCreateTicket_SameKeyThroughTwoStoresAtOnce_...` and `GetOrCreateTask_SameKeyThroughTwoStoresAtOnce_...` through `Concurrently.RunAsync(2, ...)` and two `CommandRunner`s on one file. Checked: both results executed and equal, one record in the storage, one `CREATED` row in the journal.
- **Write conflict** (`TaskChange.cs`, `TicketChange.cs`): the `WHERE Version = ...` condition stayed, at `false` an `InvalidOperationException` is thrown ("... changed between the version check and the update inside one write transaction: the tracking store broke its contract."). The ordinary `VERSION_CONFLICT` by a stale version did not change, previous command tests and `ConcurrencyTests` check it. `StoreContractViolationTests` (a new file, the previous `TrackingStoreFailureTests.cs` removed with file system means): two tests that `ChangeTaskState` and `ChangeTicketState` throw `InvalidOperationException` on a write miss; the stub throws on any journal row, so no journal row is written.
- **Task key immutability** (`0001_CreateSchema.sql`): the trigger `Tasks_KeyFieldsImmutable BEFORE UPDATE ON Tasks WHEN NEW.Title IS NOT OLD.Title OR NEW.ExternalId IS NOT OLD.ExternalId`, the message "The task title and external ID cannot be changed.". `DatabaseConstraintTests` tests: changing `Title`, changing `ExternalId` to another value and to `NULL` are rejected (code 19, trigger text, the record did not change); rewriting the same values passes. The previous test `DirectUpdate_TaskIdUnchanged_AllowsUpdatingOtherFields` is replaced.

## FACTS

### Delivered

- Build and test log: [RUNLOGS/T0048_20261214-0206_CODER_core-review-fixes_log.txt](../../../RUNLOGS/T0048_20261214-0206_CODER_core-review-fixes_log.txt).

### Files

Paths are relative to `../gray-factory-mcp/`. The files were in the state after T0046 (without a commit); changes are only in the working copy.

- `src/GrayFactory.Tracking/GetOrCreateTask.cs` — the `ExternalId` rule, documentation.
- `src/GrayFactory.Tracking/TaskChange.cs`, `TicketChange.cs` — an exception instead of `VERSION_CONFLICT` in the conditional write branch.
- `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql` — `CHECK` and trigger, edited in place.
- `tests/GrayFactory.Tracking.Tests/TaskCommandTests.cs`, `ConcurrencyTests.cs`, `DatabaseConstraintTests.cs` — changed.
- `tests/GrayFactory.Tracking.Tests/StoreContractViolationTests.cs` — created; `TrackingStoreFailureTests.cs` — deleted.
- Not changed: `.csproj`, the solution file, `README.md`, `GrayFactory.Mcp.Probe*`.

### ChecksRun

- `dotnet build -c Release --no-incremental` for `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`, `GrayFactory.Tracking.Tests`: each has `0 Warning(s)`, `0 Error(s)`, exit code 0. Matched the expected. SDK 10.0.405, `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` in `BUILD/nuget/`.
- `dotnet test tests/GrayFactory.Tracking.Tests -c Release --no-build` on the final code: 115/115, 5 s. This is the last log entry. There were 107: minus one deleted test, plus eight new cases and tests.
- Search for `Task.Delay|Thread.Sleep|#pragma warning disable|NoWarn|SuppressMessage` over the three projects (`*.cs`, `*.csproj`): nothing found.
- `git status --short`: changes only in the three projects (the set after T0046 plus the files of this ticket); `git diff --cached --stat` is empty. `PackageReference` did not change.

## JUDGMENT

### IssuesAndRisks

- `string.Trim()` removes all Unicode whitespace characters, while the `CHECK` in the schema cuts off only an empty string: the database will accept a direct `INSERT` of a number of spaces. This is a limitation accepted by the review (the core guarantees trimming, the database insures against `''`), no test was written for it.
- It was not checked by mutation that the tests catch the return of defects (the ticket did not require it).
- A multi-process run was not performed (`UNCHECKED`), as before.
- The T0047 recommendations about `FakeTimeProvider` and a read-only interface are out of `Scope` and untouched.

### FollowUp

- LEAD: pass to review; before step 2 of P3 delete local `state.db` files created by the T0043 code (script `0001` is edited in place).
