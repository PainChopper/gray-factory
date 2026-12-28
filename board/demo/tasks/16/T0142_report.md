# `T0142` — list_tasks without arguments and a hint against duplicates

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0142_20261216-1854_CODER_list-open-tasks.md`

## Summary

`list_tasks` without `state` (and with `state: null`) returns all open tasks by number; with a given and with an unknown state the behavior is as before. The descriptions of both tools and README are updated. All tests pass, no build warnings. A deviation from the spec in the storage signature is described in OUT_OF_SCOPE.

## FAILED

- First attempt: changed `ITrackingReader.ListTasks(TaskState)` to `ListTasks(TaskState?)` following `ListTickets`. The build failed: `GrayFactory.Board/BoardSnapshotReader.cs(17)` passes `reader.ListTasks` as `Func<TaskState, ...>`. The board file is outside WriteAllowlist and outside Scope, so I rolled back that signature and introduced a separate method `ListOpenTasks()` (see OUT_OF_SCOPE). No edits outside Scope remain.
- I accidentally sent the command `git checkout -p -- ` to Bash (the form forbidden in the ticket). The classifier blocked it, nothing executed, no files changed.

## BLOCKED

- none

## OUT_OF_SCOPE

- The ticket assumes `ListTasks(TaskState? state)`, like `ListTickets`. This breaks compilation of `src/GrayFactory.Board/BoardSnapshotReader.cs` (the method group `reader.ListTasks` does not convert to `Func<TaskState, ...>`). To avoid touching the board, the method `ITrackingReader.ListOpenTasks()` was added, and `ListTasks(TaskState)` did not change. If lead wants a single signature with `null`, a one-line edit in `BoardSnapshotReader` (a lambda instead of the method group) is needed as a separate ticket with the board in WriteAllowlist.
- The definition of "task is not closed" exists in the code only as the SQL fragment `State NOT IN ($done, $cancelled)` in `SqliteTrackingTransaction.FindOpenTaskByTitle`. There is no common element to reuse (different classes and connections), so the same predicate is repeated in `ListOpenTasks`. Extracting it into a common constant can be done separately.

## IMPLEMENTED

- `ITrackingReader`: new `ListOpenTasks()`; `SqliteTrackingStore.ListOpenTasks` — one query `State NOT IN (DONE, CANCELLED) ORDER BY Id`.
- `TrackingReadTools.ListTasks`: `state` became `string? state = null` (not in `required`); `null` or omission calls `ListOpenTasks`; an unknown state gives `INVALID_ARGUMENT` with the list of allowed ones, as before. The parameter description is extended.
- `ServerOptions`: the description of `list_tasks` explains the call without arguments; the phrase from the ticket is added to `get_or_create_task` verbatim.
- README: `list_tasks` (optional `state`) and the advice in `get_or_create_task`.
- Tests: `ListTasks_WithoutStateOrWithNull_...` (Server, a theory for omission and `null`, seven states, order by number, `DONE` and `CANCELLED` excluded, filter by state as before); `ListOpenTasks_ReturnsOnlyUnclosedTasksInNumberOrder` (Tracking); `Catalog_TaskToolsPointTheLeadToTheListOfOpenTasks` and an addition to `Catalog_OptionalArgumentsAreNotRequired` (`state` not required, the only property). The `list_tasks` case is removed from the theory `NullArguments`, since `null` is now allowed.
- The tests before editing the code failed for the expected reason (`state` was required, the list empty/null).

## FACTS

### Delivered

- The `gray-factory-mcp` working copy with edits, without commit.

### Files

- `../gray-factory-mcp/README.md` — changed.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Server/ServerOptions.cs`, `TrackingReadTools.cs` — changed.
- `../gray-factory-mcp/src/GrayFactory.Tracking/Storage/ITrackingReader.cs`, `../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — changed.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs`, `TrackingToolsTests.cs`, `../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs` — changed.
- `RUNLOGS/T0142-tests.log` — the run log.

### ChecksRun

- `dotnet test -c Release` with `NUGET_PACKAGES=runtime/BUILD/nuget`: AntiGravityHook 60, ClaudeCodexHook 37, Board 106, Mcp.Server 99, Tracking 244 — all passed, no build warnings in the log. Log — `RUNLOGS/T0142-tests.log`.
- `git -C ../gray-factory-mcp diff --check` — exit code 0 (git only reports a future replacement of LF with CRLF, this is not an error).
- I did not introduce a deliberate violation of the requirement to check the tests: the failure before the edit showed that the tests catch both the required `state` and the empty answer without arguments.

## JUDGMENT

### IssuesAndRisks

- The number of tools, the database schema and the board did not change. The only difference from the spec is the separate method `ListOpenTasks` instead of `TaskState?` (reason above).

### FollowUp

- `LEAD`: decide whether to keep `ListOpenTasks` or to issue a separate ticket for a single signature with an edit of `BoardSnapshotReader`.
