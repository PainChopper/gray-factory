# `T0032` — Reading tickets by task number

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0032_20261213-2300_CODER_tickets-by-task.md`

## Summary

`ITrackingStore.ListTicketsByTask(int taskId)` returns all tickets of the specified task in ascending number order. The query takes only `TaskId` into account. Foreign tickets and rows with `NULL` in `TaskId` are absent from the result. A task without tickets gives an empty list.

The integration test on a temporary SQLite checks three tasks, tickets of different roles and states and the sorting with reverse insertion order. The build finished with 0 warnings and 0 errors, 60 of 60 tests passed.

## FAILED

- A control run before the query was added returned an empty list for a task with two tickets. After the query was added the test passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- I added the read method `ListTicketsByTask` to `ITrackingStore` and to the test substitute. The implementation passes `taskId` to Dapper as the parameter `$taskId`, sorts by `Number ASC` and reuses `TicketColumns`, `TicketRow.ToRecord()` and materialization of the list within the lifetime of the connection.
- The test cross-checks whole records. For the first task it gets tickets 2 and 5 with the roles `CODER` and `REVIEWER` and the states `NEW` and `DONE`. Ticket 3 belongs to the second task, ticket 1 is not linked. The third task gives an empty list.

## FACTS

### Delivered

- A read query in the core per the [approved model](../../../PLANS/P2-model.md).
- [Build and test log](../../../RUNLOGS/T0032_20261213-2300_CODER_tickets-by-task_log.txt).

### Files

- In [ITrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ITrackingStore.cs) a method for reading by task number was added.
- In [SqliteTrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs) a parameterized query was added.
- In [ReadTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs) a test with a temporary SQLite was added.
- In [TrackingStoreFailureTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TrackingStoreFailureTests.cs) the interface substitute was updated.

### ChecksRun

- SDK 10.0.405. `dotnet build` of the `GrayFactory.Tracking.Tests` project with `-warnaserror` and artifacts in `BUILD/T0032` built the tests, the core and SQLite. 0 warnings, 0 errors, exit code 0.
- `dotnet test --no-build` for the same project and artifact directory. 60 passed, 0 skipped, 0 failed, exit code 0.
- A separate run of `ListTicketsByTask_ReturnsOnlyLinkedTicketsInNumberOrderAcrossRolesAndStates` passed, exit code 0.
- Cross-checked both `ITrackingStore` implementations in the current repository. The edits are in the interface, the storage, two test files and runtime artifacts.

## JUDGMENT

### IssuesAndRisks

- Custom `ITrackingStore` implementations have to add `ListTicketsByTask`. In the repository the SQLite storage and the test substitute are updated. The check was done through the core interface on a temporary database.

### FollowUp

none
