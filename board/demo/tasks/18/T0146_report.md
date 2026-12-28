# `T0146` — A tool for renaming a task

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0146_20261216-1918_CODER_rename-task-tool.md`

## Summary

The tool `rename_task` is added: lead names the task number and the new title, only the title changes. The number, state, tickets, `UpdatedAt` and the `Journal` stay as before. A title taken by an open task, an empty title and a nonexistent task are rejected with the needed code, a closed task is renamed. All tests pass, no build warnings. The order "failing tests first" was not followed (see FAILED).

## FAILED

- The order "tests first" was not followed: the command code was written before the tests, the failure of tests without the tool was not observed. A check by code mutation that the tests catch a violation was not done.
- Nothing outside the assignment was changed.

## BLOCKED

- No.

## OUT_OF_SCOPE

- No.

## IMPLEMENTED

- Command `RenameTask`: the title is trimmed and compared exactly; empty → `INVALID_ARGUMENT`, no task → `NOT_FOUND`; the same title → success without a write; the title taken by another open task (for an open one being renamed) → `INVALID_ARGUMENT` with that task's number; for a closed task there is no restriction. `UpdatedAt` and `Journal` are not touched, the reason is named in the command comment. Confirmed by tests.
- Storage: `ITrackingTransaction.UpdateTaskTitle` and the implementation in `SqliteTrackingTransaction` (`UPDATE Tasks SET Title`, without `UpdatedAt`).
- Server: `rename_task` in `TrackingLeadTools` and `ServerOptions`, both arguments required, only lead, the description in English about a change of the task's goal as work goes on.
- Antigravity hook: `rename_task` added to `PreToolUseHook.GrayFactoryTools`.
- README: 13 tools (6 modifying), description of `rename_task` and refusals, a note that who and when renamed is preserved only by the call journal `calls/`; in the paragraph about the journal of records an exception for `rename_task` is made.

## FACTS

### Delivered

- The `rename_task` tool is visible in the list, the behavior matches `Inputs`.

### Files

All paths relative to `../gray-factory-mcp/`.

- Created `src/GrayFactory.Tracking/Commands/RenameTask.cs`.
- Changed `src/GrayFactory.Tracking/Storage/ITrackingTransaction.cs`, `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs`, `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs`, `src/GrayFactory.Mcp.Server/ServerOptions.cs`, `hooks/anti-gravity-hook/PreToolUseHook.cs`.
- `README.md` changed pointwise; the edit of the CODER of `T0145` (the paragraph about the board poll) is preserved.
- Created `tests/GrayFactory.Tracking.Tests/RenameTaskTests.cs`; changed `tests/GrayFactory.Mcp.Server.Tests/TrackingToolsTests.cs`, `ToolCatalogTests.cs`, `RoleCheckTests.cs`, `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs`.
- The `T0145` files were not changed. Test log: `RUNLOGS/T0146-tests.log`.

### ChecksRun

- `dotnet test -c Release` with `NUGET_PACKAGES=runtime/BUILD/nuget` and `--artifacts-path .../BUILD/T0146/artifacts`: AntiGravityHook 61, ClaudeCodexHook 37, Mcp.Server 102, Board 106, Tracking 261, no errors, no build warnings. The build ran together with the `T0145` edits and passed. After the README edit the tests were not rerun, as ordered.
- `git -C ../gray-factory-mcp diff --check`: no errors, only Git warnings about line endings.
- Proven by tests: only the title changes; a taken, empty title and no task are rejected with the needed code; a closed task is renamed; `UpdatedAt` and the number of `Journal` rows are as before; a subagent gets `LEAD_REQUIRED`; `get_or_create_task` finds the task by the new title.

## JUDGMENT

### IssuesAndRisks

- The tests are not checked by code mutation for their ability to catch a violation.

### FollowUp

- No.
