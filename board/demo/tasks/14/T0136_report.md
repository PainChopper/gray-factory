# T0136 — a mandatory task for a ticket

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0136_20261216-1814_CODER_required-ticket-task.md`

## Summary

Tickets.TaskId is now mandatory: NOT NULL and FK in the schema (migration 0004), `int` in the model/storage/boards, a required `taskId` in `get_or_create_ticket` (in `required` of the MCP schema). Old tickets without a task are moved to the task "Tickets before the migration"; the old import groups such records the same way. Final .NET Release run: 536 tests, 0 failed. `git diff --check` is clean. The skill `agent-powershell-hygiene` is not available in my client, I worked without it. I did not check the board (TS): I did not touch the T0137 files.

## FAILED

- The only failing test in the previous log (`Import_SecondTime_IsRejectedBecauseTheDatabaseIsNotEmpty`, 2 journal lines) — it was the expectation that was outdated, not the code: the import now also creates the migration task. The expectation (2 lines) had already been fixed by the previous assignee; it is green in the final run.
- I found my own defect in the draft of 0004 (see IMPLEMENTED): the number counter was reset. Fixed.

## BLOCKED

- None.

## OUT_OF_SCOPE

- When `taskId` is missing, the caller sees only the SDK's general text: `An error occurred invoking 'get_or_create_ticket'.` (IsError=true, without the word taskId and without a refusal code). The same with `taskId: null`. No ticket is created, the journal does not change. A client learns it more clearly from the schema (`taskId` in `required` and the description "Get the task first with get_or_create_task"). If an explicit INVALID_ARGUMENT refusal with text is needed, the parameter has to be made optional at the C# level and checked by hand, but then `required` would disappear from the schema. That is a contract change, I did not do it.
- There is someone else's `board/src/age.test.ts` (T0137) in the tree, I did not touch it.

## IMPLEMENTED

The previous assignee (gpt-6.3-astra), accepted after reading the whole diff:
- `0004_RequireTicketTask.sql`: a container task only if there are orphans (state IN_PROGRESS if there are active ones, otherwise DONE; the title gets a suffix (2), (3)… if taken, including by closed tasks; it is not mixed with someone else's), a journal line CREATED without authorship, Tickets recreated with NOT NULL + FK, the index `Tickets_TaskIdName` without the IS NOT NULL condition, `Tickets_NameWithoutTask` removed.
- `TaskId: int` in TicketRecord, TicketRow, BoardTicket, TicketView, ITrackingTransaction.FindOpenTicketByName, GetOrCreateTicket (mandatory, a nonexistent task gives NOT_FOUND), TrackingLeadTools; the import groups records without a task into "Tickets before the migration" (with title collision handling); README; tests updated.

By me:
- Fixed a defect in 0004: the `sqlite_sequence` counter was updated only if the new table already had a row; with an empty table (all tickets deleted) numbers would start being issued from 1. Now the counter is carried over unconditionally (DELETE + INSERT from the old one).
- New tests in `SchemaDeploymentTests`: 0003 without orphans; 0003 with all tickets deleted; the structure after the migration (NOT NULL, FK, `foreign_key_check`, unique index, the old index removed, a direct insert with NULL and with a nonexistent task is refused).
- At LEAD's request: the description of `taskId` in `get_or_create_ticket` is "Number of the task the ticket belongs to. Get the task first with get_or_create_task." This text is not repeated in the tests or the README. I did not change the `lead.md` rules.
- Added a check to `TrackingToolsTests` that a call without `taskId` and with `null` gives IsError with the tool name.

## FACTS

### Delivered

- Log of the final run: `RUNLOGS/T0136-tests-final.log` (after the description fix).

### Files

- Changed by the previous assignee: 29 files in src/, tests/, README.md, among them board/src/model.ts and TicketCard.stories.tsx (types, they belong to the T0137 change, I did not touch them); a new `src/GrayFactory.Tracking.Sqlite/Scripts/0004_RequireTicketTask.sql` (I fixed the sqlite_sequence block).
- By me: `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs` (description), `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs`, `tests/GrayFactory.Mcp.Server.Tests/TrackingToolsTests.cs`.

### ChecksRun

`dotnet test -c Release` with NUGET_PACKAGES=runtime/BUILD/nuget: AntiGravityHook 60, ClaudeCodexHook 37, Board 106, Mcp.Server 92, Tracking 241 — all green. Synthetic databases only. Correspondence to Checks:
- Empty 0003 → 0004, no task is created, OpenExisting before the migration refuses: `Open_Empty0003_OnlyServerUpgradesAndNoTaskIsCreated`.
- Mixed 0003 (all fields, numbers, the next number after deleted ones, journal, title collision with "(2)", closed/open, reopening, a duplicate name of an open ticket in different tasks): `Open_Mixed0003_PreservesTicketsHistoryAndSequenceAndGroupsOnlyUnassignedTickets`.
- No orphans: `Open_0003WithoutUnassignedTickets_...` (new). All tickets deleted: `Open_0003WhereEveryTicketWasDeleted_...` (new).
- Migration from 0001 and 0002 with data: `Open_DatabaseAt0001/0002WithRealData_MigratesTo0004...`.
- FK, NOT NULL, index, NULL banned directly: `Open_Mixed0003_LeavesARequiredCheckedTaskReference...` (new), `DatabaseConstraintTests.DirectInsert_TicketOfMissingOrUnknownTask_RefusedByDatabase`, `DirectInsert_DuplicateOpenTicketNameInTask_...`.
- MCP: `taskId` in required — `ToolCatalogTests`; missing/null/nonexistent task — `GetOrCreateTicket_MissingNullOrUnknownTask_DoesNotIssueTickets`.
- Old import: `TicketIndexImporterTests` (shared migration task, title collision, journal, existing link, a repeated import is rejected), `IndexImportRunTests`, `ServerStartupTests`.
- Board compatibility: `BoardSnapshotTests`, `TicketLinkIndexTests`, `BoardHarness` (C#). I did not run the TS part of the board.
- `git diff --check`: no notes.

## JUDGMENT

### IssuesAndRisks

- The migration does not take `UpdatedAt` from TimeProvider: it uses the SQLite `now` time (UTC), which is acceptable for an SQL script.
- For live databases the server will apply the migration at startup; it is worth having a copy of the database before that. It was not checked on live data (65 orphans), as the conditions required.
- The message about a missing `taskId` is general (see OUT_OF_SCOPE).

### FollowUp

- LEAD: independent review; a decision on an explicit refusal text for a missing `taskId`; update HANDOFF. Checking the TS board is part of T0137.
