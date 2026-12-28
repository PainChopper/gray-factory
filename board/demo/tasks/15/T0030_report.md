# `T0030` — Stable command refusal codes

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0030_20261213-2244_CODER_rejection-codes.md`

## Summary

The result of a rejected command contains one of nine stable codes and the former explanation. The command passes the code explicitly at the refusal point. On success the code is `null`, including on a journal failure.

The tests check the exact strings of all codes, fresh records on a task and a ticket conflict, passing of a storage exception to the caller and the separate `JournalFailure` field.

The build finished with 0 warnings and 0 errors. The full Tracking set passed, 57 of 57 tests.

## FAILED

- A control run with the new property before the codes were assigned gave 22 expected failures. The checks expected one of the nine codes, the result contained `null`. After the codes were assigned all 32 tests of that run passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- I added the nullable string `CommandResult<TRecord>.RejectionCode` and the named string constants `RejectionCodes`. The `Rejected` factory takes mandatory `code` and `reason`, as well as the former optional current record.
- Validation returns `INVALID_ARGUMENT`, a missing record `NOT_FOUND`, a role mismatch `ROLE_MISMATCH`. A stale version and a refusal of the conditional write of a task or ticket return `VERSION_CONFLICT` with a fresh record.
- An attempt to claim a task by changing the status returns `CLAIM_REQUIRED`, an attempt to claim a task outside `NEW` returns `NOT_CLAIMABLE`, other forbidden transitions `INVALID_TRANSITION`. Running out of numbers returns `TICKET_NUMBERS_EXHAUSTED`. A waiting command at shutdown gets `QUEUE_STOPPING`.
- The journal gets the text from `Rejection`. A journal failure is recorded separately in `JournalFailure`. The tests check that the result is preserved on a journal failure and that a new command after shutdown still gets `ObjectDisposedException`.

## FACTS

### Delivered

- The core result contract per [item 12 of the model](../../../PLANS/P2-model.md) and regression checks.
- [Log of the build, the control run and the successful runs](../../../RUNLOGS/T0030_20261213-2244_CODER_rejection-codes_log.txt).

### Files

- I added [RejectionCodes.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/RejectionCodes.cs) and extended [CommandResult.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CommandResult.cs).
- I assigned codes in [TrackingCommand.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/TrackingCommand.cs), [CreateTask.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CreateTask.cs), [CreateTicket.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CreateTicket.cs), [ClaimTask.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ClaimTask.cs), [ChangeTaskState.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ChangeTaskState.cs), [ChangeTicketState.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ChangeTicketState.cs), [TaskChange.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/TaskChange.cs), [TicketChange.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/TicketChange.cs) and [CommandQueue.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CommandQueue.cs).
- I added checks of the code and the text in [TaskCommandTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TaskCommandTests.cs), [TicketCommandTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TicketCommandTests.cs), [CommandQueueTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/CommandQueueTests.cs) and [TrackingStoreFailureTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TrackingStoreFailureTests.cs).

### ChecksRun

- SDK 10.0.405. `dotnet build` of the `GrayFactory.Tracking.Tests` project with `-warnaserror` and artifacts in `BUILD/T0030` built the tests, the core and SQLite. 0 warnings, 0 errors, exit code 0.
- `dotnet test --no-build` for the same project and artifact directory. 57 passed, 0 skipped, 0 failed, exit code 0.
- A separate run of the four changed test classes with names printed. 32 passed out of 32, exit code 0. The checks use the literal code values from the model.
- I looked through all calls of `Rejected` and confirmed the explicit choice of code. The changes are limited to the core, its tests and runtime artifacts.

## JUDGMENT

### IssuesAndRisks

- Callers of the public factory `CommandResult<TRecord>.Rejected` now have to pass the code as the first argument. All calls in the current repository are updated. The conditional update conflict of both entities was checked through a substitute `ITrackingStore`.

### FollowUp

none
