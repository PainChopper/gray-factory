# `T0164` — Fixes after the server review

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0164_20261222-2340_CODER_task-content-review-fixes.md`

## Summary

The four fixes from review `T0162` are made. Build without warnings, 664 of 664 tests pass, both breakages on copies are caught by the new checks. The behavior of the cycle check did not change, there is no commit.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `LinkTasks.cs`: "none of its tasks could ever be started" removed from the comment; it says that a cycle is rejected also through a closed task that no longer holds anyone. The code is not changed.
- `ServerOptions.cs`, `link_tasks`: added "There is no BLOCKED_BY kind here: to record that a task waits for another one, give the blocking task first, as taskId."
- `TaskLinkTests.cs`: `LinkTasks_CycleThroughRelated_Accepted` became a theory of two orders: `BLOCKS` or `RELATED` comes last.
- `ToolCatalogTests.cs`: a new test `Catalog_LinkTasksTellsWhichTaskWaits` pins the phrase about the direction together with the numbers.

## FACTS

### Delivered

- The four fixes from the ticket in the working copy.

### Files

- `../gray-factory-mcp/src/GrayFactory.Tracking/Commands/LinkTasks.cs` — only the comment changed (the file is new, not committed, from `T0160`).
- `../gray-factory-mcp/src/GrayFactory.Mcp.Server/ServerOptions.cs` — one phrase on top of the `T0160` edits.
- `../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TaskLinkTests.cs` — one test extended.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs` — one test added.
- `BUILD/T0164/build.log`, `test.log` — build and tests of the working copy; `mutA.log`, `mutB.log` and copies `mutA/`, `mutB/` — breakage checks.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx`, `NUGET_PACKAGES=BUILD/nuget`: code 0, warnings 0, errors 0.
- `dotnet test GrayFactory.Mcp.slnx --no-build`: code 0, 664 of 664 (61, 37, 127, 117, 322).
- Copy `mutA` without `Kind == TaskLinkKind.Blocks &&`: 1 of 322 failed — `LinkTasks_CycleThroughRelated_Accepted(second: Blocks, last: Related)`.
- Copy `mutB` with swapped numbers in the `link_tasks` phrase: 1 of 117 failed — `Catalog_LinkTasksTellsWhichTaskWaits`.
- By modification time after the task statement, only four files in the project (without `bin`, `obj`, `node_modules`) were touched. `HEAD` stayed `255a9ee`.

## JUDGMENT

### IssuesAndRisks

- The TypeScript board tests were not run: the page did not change.
- The test instance on 5188 and the running servers were built from other folders and do not contain the new phrase in `link_tasks`.

### FollowUp

- `LEAD`: acceptance; commit at the owner's command.
