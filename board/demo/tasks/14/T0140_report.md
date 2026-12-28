# T0140 — fixes from the T0139 review

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0140_20261216-1835_CODER_required-task-review-fixes.md`

## Summary

Required fixes 1 and 2 and recommendations 2, 3, 4, 6, 7 from T0139 are done. All Checks pass: .NET 543 tests (60 + 37 + 106 + 97 + 243), no build warnings; the board 42 tests, typecheck and vite build clean; `git diff --check` with no notes; no new suppressions. `0001`–`0004` were not changed. No commit, push or publication.

## FAILED

- The first version of the check in the filter treated `null` as missing for any argument and broke 5 existing tests `Tools_NullInAStringArgument_RejectedWithInvalidArgumentAndAllowedValues`: for string arguments (role, state, name) the tool itself answers `INVALID_ARGUMENT` with the list of allowed values, this is documented in the README. I narrowed the rule: `null` counts as missing only if the argument is not a string one (like `taskId`); an absent argument is always refused. A deviation from the letter of Inputs ("null instead of it"), the meaning is kept: for strings the refusal is already explanatory and stays as before.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/components/TicketTreeView.tsx:451` contains the same `taskId !== null` check for `ref.target?.taskId`; there the target can be absent, the file is outside WriteAllowlist, I did not touch it.

## IMPLEMENTED

- `ToolCallFilter.cs`: after the `LEAD_REQUIRED` check and before the tool call, the arguments are compared with `required` of the input schema. Refusal: an ordinary tool answer with `rejectionCode = INVALID_ARGUMENT`, the argument name and the description from the schema; written to the call journal as `rejected`/`INVALID_ARGUMENT`. It works for all tools. `Refusal` now takes a code and a text. The tool list, signatures and `required` were not changed.
- The exact answer to `get_or_create_ticket` without `taskId` and with `taskId: null`: `rejectionCode` `INVALID_ARGUMENT`, `rejection`:
  `The argument 'taskId' is required and was not given. Number of the task the ticket belongs to. Get the task first with get_or_create_task.`
  No ticket is created, only the record about the task remains in the database journal.
- `SchemaDeploymentTests.cs`: `#pragma warning disable CA2100` removed; the helpers now use Dapper (`Execute`, `ExecuteScalar<T>`), there is no other suppression.
- `SqliteTrackingStore.cs`: the migration failure message got the reason: `... script '<name>' failed: <SQLite message>`.
- Tests: `GetOrCreateTicket_TaskIdMissingOrNull_...` (both cases, exact text), `OtherTools_RequiredArgumentMissing_...`, `GetOrCreateTicket_UnknownTask_...` (NOT_FOUND), `ChangingTool_SubagentWithoutRequiredArgument_GetsLeadRequiredNotTheMissingArgument` (order of checks), `Call_RequiredArgumentMissing_LeavesOneLineRejectedAsInvalidArgument` (call journal), `Open_Failure0004On0003_RollsBack...`, `Open_ManyStoresAtOnceOn0003WithAnUnassignedTicket_...`.
- `TicketCard.tsx`, `TicketDialog.tsx`: the always true `taskId !== null` checks were removed (in `model.ts` the type is `number`, a search for `taskId: null` in `board/src` found nothing). The comment in `TicketIndexImporter.cs` was fixed. README: in the `INVALID_ARGUMENT` refusals, a missing required argument and the order after `LEAD_REQUIRED` were added.

Why the tests cannot pass falsely:
- Rollback of `0004`: in the 0003 database there are two tickets, one without a task, the other with a nonexistent task 999 (written with keys disabled). The script first creates a task, attaches the orphan, writes the journal and the new table, and only the copy of the second ticket fails on the foreign key. If there were no rollback, the schema (it would contain `TicketsRequired` and a record in `SchemaVersions`), the number of tasks and the journal would differ from the "before" snapshot; the test compares all four and also requires the script name and `FOREIGN KEY constraint failed` in the message, that is, the failure happened exactly there.
- Simultaneous start: 8 servers on a 0003 database with one orphan. Without the `BEGIN IMMEDIATE` lock parallel launches would give either an error, or a second task "(2)", or a second journal line; the test requires exactly one task with the exact title, one journal line `CREATED TASK` for its number, the ticket attached to it and all four scripts applied.
- Refusal without `taskId`: the test compares the full text and an empty ticket list, the SDK's general text does not satisfy it.

## FACTS

### Delivered

- Log: `RUNLOGS/T0140-tests.log`. Board build: `BUILD/T0140/vite`.

### Files

Changed in `../gray-factory-mcp/`: `src/GrayFactory.Mcp.Server/ToolCallFilter.cs`, `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs`, `src/GrayFactory.Tracking/Import/TicketIndexImporter.cs` (the comment only), `board/src/components/TicketCard.tsx`, `board/src/components/TicketDialog.tsx`, `README.md`, `tests/GrayFactory.Mcp.Server.Tests/{TrackingToolsTests,RoleCheckTests,CallJournalTests}.cs`, `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs`. The rest of the uncommitted work is the T0136 code, preserved.

### ChecksRun

- `dotnet test -c Release` with NUGET_PACKAGES=BUILD/nuget: all green, no `warning`/`error` in the output.
- `npm test` 42/42, `npm run typecheck` without errors, `npx vite build --outDir BUILD/T0140/vite` built without errors.
- `git diff --check` empty; the search `pragma warning|SuppressMessage` in `src/` and `tests/` empty; `0004` was not changed in this ticket.

## JUDGMENT

### IssuesAndRisks

- The `required` check is general: any future tool with a required argument will get the same behaviour. For strings with `null` the tool's own previous answer remains.
- Live databases were not opened.

### FollowUp

- LEAD: a repeat review of the fixes is not needed for `0004` (the script did not change); decide on the commit. Take the database backup before the first start of the new server through `VACUUM INTO` or with the sessions closed (recommendation 1 from T0139, outside this ticket).
