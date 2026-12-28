# `T0057` — Write lock test and three small fixes from the T0056 review

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0057_20261214-0731_CODER_lock-test.md`

## Summary

- All five items are done. A write lock test is added; the `deferred: true` mutation brings it down; the storage code is restored, the storage `git diff` is empty.
- Departure from the ticket text: "zero wait time" for the second connection is impossible. In `Microsoft.Data.Sqlite` `DefaultTimeout = 0` means "wait without limit" (provider documentation), and the first version of the test hung. The test has `DefaultTimeout = 1` (the provider's minimum): the refusal arrives after a second of waiting inside the provider. There are no threads, `Task.Delay` or `Thread.Sleep` in the test; the result is deterministic, because the lock is held for the whole duration of the call.
- The ticket's `NEW → IN_PROGRESS` refusal now names the allowed states (`CANCELLED`) and publication; the test is updated.
- A foreign key test is added: inserting a ticket with a nonexistent task is rejected by the database.
- The `ServerOptions.Create` parameter is renamed to `sessionHash`; the `claudeCodeSessionId` field in the `probe` response did not change, the `probe` tests are unchanged.
- Build: 0 errors, 0 warnings. Tests: server 36 (was 36), core 106 (was 104); all green, the last journal entry is a full green run.

## FAILED

- The first version of the lock test with `DefaultTimeout = 0` hung (the test host did not finish for more than 6 minutes, one of the processes was stopped by me, `Stop-Process`, it was my `testhost`; then a rerun with `--blame-hang-timeout` showed the hung test). The cause is established: zero for the provider means no wait limit, not no waiting. Fixed to `DefaultTimeout = 1`; the test and the helper method are renamed to match the actual behavior. Item 1 of the ticket ("zero wait time") is done with this departure.
- Side trace: the run with `--blame-hang-timeout` created `tests/GrayFactory.Tracking.Tests/TestResults/` (dump and xml). The directory is deleted, `git status` does not show it.
- The first `deferred: true` mutation was done with the zero-wait version of the test; before handing in, the mutation was repeated with the final test (the result below refers to it).

## BLOCKED

none

## OUT_OF_SCOPE

- Recommendation 5 of the review (ignored `Id`/`Number` fields in `InsertTask`/`InsertTicket`) was not touched per the ticket's condition.
- `ProbeTool` names the constructor parameter `claudeCodeSessionId` (`ProbeTool.cs:4-7`) and stores a hash in it; the review pointed only at `ServerOptions.Create`, the file is outside `WriteAllowlist`. It can be renamed in a separate ticket.

## IMPLEMENTED

- Item 1, lock test: `ConcurrencyTests.Write_WhileChangeRuns_HoldsWriteLockFromTheStart`. Inside a change passed to `Store.Write`, a second connection to the same file starts a writing transaction (`BeginTransaction(deferred: false)`) and gets a `SqliteException` with code 5 (busy); after `Write` completes the same attempt goes through. Product code was not changed.
- Item 2, mutation: `SqliteTrackingStore.cs:143` `deferred: false` → `deferred: true`. Result: the test failed (`Expected: 5, Actual: null`, `ConcurrencyTests.cs:107`), the second connection started a transaction inside someone else's change. The code is restored from a copy, `git diff -- src/GrayFactory.Tracking.Sqlite` is empty.
- Item 3: the refusal in `ChangeTicketState.cs:26-31` is now "Ticket T0001 is new and cannot move to IN_PROGRESS. From NEW the ticket can move to CANCELLED. It is taken into work by publishing its statement." The allowed states are given by `AllowedMoves`, as in the other refusals. The test `ChangeTicketState_NewToInProgress_RejectedBecauseOnlyPublishingStartsWork` is updated.
- Item 4: `DatabaseConstraintTests.DirectInsert_TicketOfUnknownTask_RefusedByDatabase`: an insert with `TaskId = 999` is rejected, with an existing task accepted.
- Item 5: `ServerOptions.Create(string? sessionHash, ...)`; the call in `Program.cs` is positional, it needed no fix.

## FACTS

### Delivered

- Journal: `RUNLOGS/T0057_20261214-0731_CODER_lock-test_log.txt` (mutation, build, full run; the last entry is a green run).

### Files

- `../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ConcurrencyTests.cs` — changed: lock test, method `TryBeginWrite`, constant `SqliteBusy`, `using Microsoft.Data.Sqlite`.
- `../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/DatabaseConstraintTests.cs` — changed: foreign key test.
- `../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TicketCommandTests.cs` — changed: expected refusal text.
- `../gray-factory-mcp/src/GrayFactory.Tracking/ChangeTicketState.cs` — changed: refusal text.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Server/ServerOptions.cs` — changed: parameter name.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (`NUGET_PACKAGES=BUILD/nuget`, SDK 10.0.405): 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release`: server 36/36, core 106/106; before the fixes 36 and 104.
- Mutation `deferred: true`: the new test failed; after restoring, the full run is green.
- Search for `Task.Delay`, `Thread.Sleep` in `tests/`: 0 matches. Search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in the changed files: 0. `PackageReference` did not change.
- `git diff -- src/GrayFactory.Tracking.Sqlite`: empty. `git diff --cached`: empty. `git status --short -uall`: only five paths from `WriteAllowlist`.

## JUDGMENT

### IssuesAndRisks

- The lock test spends about a second of waiting inside the provider on each refusal check (total test time on the order of 1 s). The provider does not allow zero waiting.
- The test confirms in practice the `BEGIN IMMEDIATE` behavior of `BeginTransaction(deferred: false)` (code 5 inside `Write`), thereby closing the `UNCHECKED` from the T0056 review for the provider version in the solution.

### FollowUp

- `LEAD`: if desired, rename the `ProbeTool` parameter in a separate ticket; recommendation 5 of the review stays for step 3 of plan P3.
