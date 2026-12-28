# `T0028` — Queue failures, write conflicts and the transition trigger

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0028_20261213-2243_CODER_failure-tests.md`

## Summary

Three new tests check that a storage exception is passed to the caller, that the next command is executed, and that fresh records are returned on task and ticket update conflicts.

All 49 pairs of task states were cross-checked against the model through the core and directly through `Tasks_StateTransition`. The direct test changes only `State` and checks the trigger message for each refusal.

The build finished with 0 warnings and 0 errors. The full set passed, 47 of 47 tests.

## FAILED

- The first read of `AGENTS.md` by a relative path from the source chat's directory gave a file search error. Then I read the file from the lab directory.
- A Context7 query to `/dotnet/runtime` for `Task<TResult>.WaitAsync(TimeSpan)` returned documentation about asynchrony without the needed overload. I confirmed the signature and behaviour with the [.NET 10 reference](https://learn.microsoft.com/en-us/dotnet/api/system.threading.tasks.task-1.waitasync?view=net-10.0#system-threading-tasks-task-1-waitasync(system-timespan)).

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The substitute `ITrackingStore` models an insert failure and two conditional update conflicts through the public method `CommandQueue.SubmitAsync`. The test checks the instance of the original exception and the successful result of the next command. In both conflict scenarios the primary read returns the original record, the update changes the visible record and returns `false`, and the refusal contains a full snapshot of the fresh record.
- For a direct `UPDATE` without `LeadName` the write-once lead trigger does not fire. `PRAGMA ignore_check_constraints = ON` is applied to a separate test connection without a pool after inserting the initial row. Success requires one row to be changed. A refusal must contain the `Tasks_StateTransition` message. The build and the other tests use the working schema. The behaviour was checked with Context7 `/websites/sqlite_docs` and the SQLite documentation. [PRAGMA](https://www.sqlite.org/pragma.html#pragma_ignore_check_constraints) · [CREATE TRIGGER](https://www.sqlite.org/lang_createtrigger.html)

## FACTS

### Delivered

- The three branches from the T0026 `CHANGES_REQUIRED` and the recommendation on trigger isolation were checked.
- The [build and test log](../../../RUNLOGS/T0028_20261213-2243_CODER_failure-tests_log.txt) was saved.

### Files

- Added [TrackingStoreFailureTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TrackingStoreFailureTests.cs) with three tests and a local substitute.
- In the existing [TransitionTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TransitionTests.cs) the way of checking a direct task transition was replaced.
- In the existing [TemporaryDatabase.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TemporaryDatabase.cs) the helper direct task `UPDATE` was replaced.

### ChecksRun

- SDK 10.0.405. `dotnet build` of the `GrayFactory.Tracking.Tests` project with `-warnaserror` and artifacts in `BUILD/T0028` built the test project, the core and SQLite. 0 warnings, 0 errors, exit code 0.
- `dotnet test --no-build` for the same project and artifact directory. 47 passed, 0 skipped, 0 failed, exit code 0.
- A separate run of `TrackingStoreFailureTests`, `TransitionTests` and `DatabaseConstraintTests` with names printed. 15 passed out of 15, exit code 0.
- Reread the changes in the tests and cross-checked the state of the files in Git. The ticket's edits are limited to three test files and runtime artifacts.

## JUDGMENT

### IssuesAndRisks

- The conflict scenarios model a refusal of the conditional write through `ITrackingStore`. A competing process with a separate SQLite connection was not run in this ticket.

### FollowUp

none
