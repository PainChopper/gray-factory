# `T0063` — A closed task frees its title

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0063_20261214-1543_CODER_task-title.md`

## Summary

`get_or_create_task` searches for the title only among unclosed tasks (all states except `DONE` and `CANCELLED`); for a closed task with the same title a new task with a new number is created.
- Search: `FindTaskByTitle` → `FindOpenTaskByTitle`. Schema `0001`: `UNIQUE` on `Tasks.Title` is removed, a partial unique index `Tasks_OpenTitle` is added for unclosed ones; there can be any number of closed ones with the same title.
- The tool description, the `title` parameter description and `README.md` describe the new rule in the same words as T0061 for tickets.
- Build: 0 errors, 0 warnings. All tests are green. Number of tests before/after: hook 21 / 21, server 70 / 71, core 105 / 114. The last journal entry is a full green run on the final code.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- The rules `../gray-factory/rules/lead.md` (finding F2 of the T0062 review) describe the `INVALID_TRANSITION` refusal on taking a task and the absence of a title uniqueness rule; after this change the part of F2 about closed tasks is outdated. The rules were not changed (out of scope), the fix is for a separate ticket.

## IMPLEMENTED

- Search: `ITrackingTransaction.FindOpenTaskByTitle` (`State NOT IN ('DONE','CANCELLED')`) instead of `FindTaskByTitle`; `GetOrCreateTask` uses it, the comparison is as before (trimming, exact, case-sensitive). The comments of the command and interface are updated.
- Schema: script `0001_CreateSchema.sql` edited in place; `Title TEXT NOT NULL`, index `Tasks_OpenTitle ON Tasks (Title) WHERE State NOT IN ('DONE', 'CANCELLED')`.
- Tool description (`ServerOptions.cs`), `title` parameter description (`TrackingLeadTools.cs`), `README.md` (the `get_or_create_task` item and the `Storage` section). No words remain saying that the title is unique forever.
- Core tests (`TaskCommandTests`): repeating a title returns the same task in each of the five unclosed states; after `DONE` and after `CANCELLED` a new task in `NEW` with a new number and the call's external number is created, it can be taken into work, the closed one does not change; tickets of a closed task stay with it and do not move to the new one.
- Storage tests (`DatabaseConstraintTests`): two unclosed tasks with one title are rejected by the schema in any unclosed state, closed ones are allowed and free the title for one new unclosed one.
- Server test (`TrackingToolsTests`): through the tools, a closed (`CANCELLED`) task, a new call gives a new task, it is taken into `IN_PROGRESS`, the next call returns it.
- Check that the tests catch the return of a defect: (1) the state filter in `FindOpenTaskByTitle` removed — 4 tests failed (3 core, 1 server); (2) the state condition removed from the index — 5 tests failed (4 core, including the storage test, 1 server). Both changes were rolled back, then a full run on the final code was done.

## FACTS

### Delivered

- The solution in the working copy `../gray-factory-mcp/`, branch `main`, base `a9f26d8`, without commits, the index is empty.
- Build and test journal: `RUNLOGS/T0063_20261214-1543_CODER_task-title_log.txt` (the first entry is an intermediate build, then the final build and tests).

### Files

Paths are relative to `../gray-factory-mcp/`; all are changed, there are no new and deleted ones.
- `src/GrayFactory.Tracking/`: `GetOrCreateTask.cs`, `ITrackingTransaction.cs`.
- `src/GrayFactory.Tracking.Sqlite/`: `SqliteTrackingTransaction.cs`, `Scripts/0001_CreateSchema.sql`.
- `src/GrayFactory.Mcp.Server/`: `ServerOptions.cs`, `TrackingLeadTools.cs`.
- `tests/GrayFactory.Tracking.Tests/`: `TaskCommandTests.cs`, `DatabaseConstraintTests.cs`.
- `tests/GrayFactory.Mcp.Server.Tests/`: `TrackingToolsTests.cs`.
- `README.md`.
- Line endings: LF, as they were; Git warns about replacing with CRLF, the former behavior of the repository.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES` = `BUILD/nuget`) — 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release` — `GrayFactory.Mcp.Hook.Tests` 21/21, `GrayFactory.Tracking.Tests` 114/114, `GrayFactory.Mcp.Server.Tests` 71/71. This is the last journal entry.
- `git diff --stat -- src/GrayFactory.Mcp.Hook tests/GrayFactory.Mcp.Hook.Tests` — empty.
- Search for `Task.Delay` and `Thread.Sleep` in `tests/` — not found.
- Search for `#pragma warning disable`, `NoWarn`, `SuppressMessage`, `PackageReference` in the added lines of the diff — not found.
- `git status --short -uall` — only paths from `WriteAllowlist` (listed above); `git diff --cached` is empty.
- A manual run with a real client, `../sandbox/`, publishing to `BUILD/` were not done per the spec.

## JUDGMENT

### IssuesAndRisks

- Existing databases with the old schema (`Title ... UNIQUE`) are not transferred: script `0001` is edited in place, there are no working databases (per the spec).

### FollowUp

- `LEAD`: bring `rules/lead.md` to the new task title rule (see `OUT_OF_SCOPE`), then repeat a lead run on a repeated `get_or_create_task` call with the title of a closed task.
