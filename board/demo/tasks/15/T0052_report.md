# `T0052` — Server fixes per the T0051 review and explanatory refusals

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0052_20261214-0628_CODER_server-review-fixes.md`

## Summary

- All items of the ticket are done; `ServerArguments.cs` is not touched (fix 1 of the review is rejected by the owner, decision 51).
- `bind_lead` and `probe` access the database through `DatabaseCalls.Run`; a database failure gives the call error `The tracking database failed the call`.
- `list_task_tickets` for a nonexistent task answers `NOT_FOUND`, explanation `Task 5 does not exist.`, `items` is empty; for a task without tickets — an empty list without a code.
- `null` in `role`, `state`, `newState`, `ticket` gives `INVALID_ARGUMENT` with the list of allowed values.
- The `INVALID_TRANSITION` explanation in `ChangeTaskState` and `ChangeTicketState` names the states reachable from the current one; the list is built from `TransitionRules`, not as a second list.
- A storage opening failure at launch (`SqliteException`, `InvalidOperationException`) — a message to stderr without a trace, code 2.
- The two-server test became sequential, without rounds and without the word "simultaneously".
- The process tests have a 2-minute wait limit and terminate the process tree in `finally`.
- The tool descriptions and `README.md` name the refusal codes, the meaning of "empty `items` with a code" and the slug rule.
- Release build: 0 errors, 0 warnings. Tests: server 58 (was 40), core 117 (was 115), all green; the last entry of the log is a full green run on the final code.
- Not checked: a failure to open with `--db` pointing to a folder and to a folder without write permission (only a file that is not an SQLite database is checked).

## FAILED

- The "the test catches the return of a defect" experiment: the first mutation of the `null` check in `ModelArguments` did not build (CS8604, the nullable analyzer), and the other mutations did not run along with it. I repeated the mutation with `text!`; the core and server tests caught all mutations (see ChecksRun). After the experiments the product code is restored from copies, the final run was done after the restore.

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Mcp.Server/BindLeadTool.cs:21`: `null` in the `name` of the `bind_lead` tool will give a `NullReferenceException` on `name.Trim()` and the generic SDK text. The ticket names only `role`, `state`, `newState`, `ticket`. Proposal: a refusal or a call error with a clear text as a separate edit.
- `src/GrayFactory.Tracking/CommitTicket.cs:39-43`: the `INVALID_TRANSITION` explanation on publishing a non-`NEW` ticket does not name the allowed states, the text was not changed (outside `Scope`: the ticket ordered to change only `ChangeTaskState` and `ChangeTicketState`). Proposal: say that only a ticket in `NEW` is published, and name its states further on.
- `src/GrayFactory.Mcp.Server/ServerArguments.cs`: the behavior noted in the review (an empty or unpaired `--db`, unknown options give the default database) is left per decision 51.

## IMPLEMENTED

Paths relative to `../gray-factory-mcp/`.

- Required fix 2 (decision 32): `src/GrayFactory.Mcp.Server/BindLeadTool.cs` (`store.Bind`) and `ProbeTool.cs` (`store.FindLeadName`) go through `DatabaseCalls.Run`. The successful responses did not change; the former `probe` and `bind_lead` tests pass without changes to expectations.
- Required fix 3: `tests/GrayFactory.Mcp.Server.Tests/SharedDatabaseTests.cs` — the test `ClaimTask_TwoServersOnOneDatabaseWithDifferentLeads_SecondWithTheSameVersionGetsVersionConflictAndFirstLead`: the first server claims the task, the second with the same version gets `VERSION_CONFLICT` and a record with the first one's lead, `show_task` matches the winner's record. There are no rounds and no storage decorator. The former two tests of the class did not change.
- Decisions 49 and 50: `TrackingReadTools.ListTaskTickets` first looks up the task (`reader.FindTask`, through `DatabaseCalls.Run`) and if it is missing answers `NOT_FOUND` with the explanation `Task <N> does not exist.` and empty `items`.
- Item 6, `INVALID_TRANSITION`: `src/GrayFactory.Tracking/TransitionRules.cs` got `TargetsFrom` for tasks and tickets (the states for which `IsAllowed` is true, in enumeration order); `ChangeTaskState.cs` and `ChangeTicketState.cs` add the list to the refusal text. Examples:
  - `Task 1 cannot move from IN_PROGRESS to DONE. From IN_PROGRESS the task can move to PAUSED, BLOCKED, IN_REVIEW, CANCELLED.`
  - `Task 1 cannot move from NEW to PAUSED. From NEW the task can move to CANCELLED. It is taken into work by claiming it.`
  - `Ticket T0001 cannot move from NEW to DONE. From NEW the ticket can move to CANCELLED. It is taken into work by publishing its statement.`
  - For `DONE`, `REJECTED`, `CANCELLED`: `<STATE> is a final state: the task|ticket cannot move any further.`
  - From `NEW` the list does not include `IN_PROGRESS`: this command cannot move there, the added phrase about claiming and publication says so. The texts of `CLAIM_REQUIRED` and of the `NEW → IN_PROGRESS` refusal for a ticket did not change.
- Recommendation 1: `ModelArguments` accepts `string?`; `null` — an `INVALID_ARGUMENT` refusal of the form `The role is required. Allowed values: ...` or `The ticket number is required: write the letter T and four digits, for example T0049.`
- Recommendation 2: `Program.cs` opens both storages in one `try`; `DatabaseSchemaTooNewException` as before, `SqliteException` and `InvalidOperationException` — `Cannot open the database '<path>': <message>` to stderr and code 2.
- Recommendation 3: `ServerStartupTests.RunAsync` — a `CancellationTokenSource` for 2 minutes (a safety net, not a pause) for reading the streams and waiting for exit; in `finally` `Kill(entireProcessTree: true)` if the process has not ended. A test of a file that is not an SQLite database is added.
- Recommendation 4: the descriptions of all fourteen tools in `ServerOptions.cs` name the refusal codes (for `probe` and `bind_lead` it is said that there are no codes); for list tools (`list_tickets`, `search_tickets`, `list_task_tickets`, `list_tasks`) it is added that a filled `rejectionCode` with empty `items` means a refusal; in the `ticketPath` description (`TrackingLeadTools.cs`) the slug rule; `ListResponse.cs` with the same explanation in a comment. `README.md`: codes by tool, the list of all codes, the meaning of empty `items` with a code, the slug rule, the behavior of `list_task_tickets`, the error of `probe` and `bind_lead` as a call error, launch with a file that is not a database.
- Recommendation 5 and item 11: tests in `TrackingToolsTests.cs` (see ChecksRun).

## FACTS

### Delivered

- Edits in the working copy `../gray-factory-mcp/`, without commits and without the index; the T0050 changes are preserved.
- Build and test log: `RUNLOGS/T0052_20261214-0628_CODER_server-review-fixes_log.txt`.

### Files

Paths relative to `../gray-factory-mcp/`.

- Changed (already had the T0050 changes, only the listed was added): `README.md`; `src/GrayFactory.Mcp.Server/{BindLeadTool,ProbeTool,Program,ServerOptions}.cs`; `src/GrayFactory.Tracking/{ChangeTaskState,ChangeTicketState,TransitionRules}.cs` (only the `INVALID_TRANSITION` text and `TargetsFrom`); `tests/GrayFactory.Mcp.Server.Tests/TemporaryDatabase.cs` (the methods `DropTickets` and `DropLeadBindings`); `tests/GrayFactory.Tracking.Tests/{TaskCommandTests,TicketCommandTests}.cs` (one expected `INVALID_TRANSITION` string each) and `TransitionTests.cs` (two new tests).
- Created by T0050, changed here: `src/GrayFactory.Mcp.Server/{ModelArguments,TrackingReadTools,TrackingLeadTools,ListResponse}.cs`; `tests/GrayFactory.Mcp.Server.Tests/{SharedDatabaseTests,ServerStartupTests,ToolCatalogTests,TrackingToolsTests}.cs`.
- Not changed: `src/GrayFactory.Mcp.Server/ServerArguments.cs`, `GrayFactory.Tracking.Sqlite`, `PackageReference` in the projects.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES=BUILD/nuget`) → 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release` → server 58/58 (was 40), core 117/117 (was 115); this is the last entry of the log, a run on the final code after all mutations.
- New server tests (18): `Tools_NullInAStringArgument_...` (11 cases: `show_ticket`, `list_tickets` role and state, `list_tasks`, `get_or_create_ticket`, `change_task_state`, `commit_ticket` ticket and role, `change_ticket_state` ticket, role and new state; the code `INVALID_ARGUMENT` and the list of values); `ListTaskTickets_UnknownTask_...` (`NOT_FOUND`, `Task 5 does not exist.`, empty `items`); `ListTaskTickets_TaskWithoutTickets_...` (an empty list without a code); `LeadTool_RejectedWithoutBindingThenBound_SameCallSucceeds`; `ReadTool_DatabaseFailure_...` (the ticket table is dropped, `show_ticket`); `BindingTools_DatabaseFailure_...` (the binding table is dropped, `bind_lead` and `probe`, the text `The tracking database failed the call`); `Start_DbIsNotASqliteDatabase_...` (code 2, `Cannot open the database`, no `   at ` in stderr). In `ToolCatalogTests` checks are added that the description of each tool names the refusals, and for the list ones — the meaning of `rejectionCode`. The two-server test is replaced, the number of tests did not change. Total server 40 → 58.
- New core tests (2): `TaskTransitionRejection_...` and `TicketTransitionRejection_...` in `TransitionTests.cs` — for each pair of states that is not in the test's independent transition model, the `INVALID_TRANSITION` refusal ends with a list from the same model (enumeration order), for `NEW` without `IN_PROGRESS` and with the phrase about claiming or publication, for final states with the phrase "final state". Two former tests are updated to the new string.
- Mutations to check the tests (after them the code is restored from copies and a full run is done):
  - `bind_lead` and `probe` without `DatabaseCalls.Run` → `BindingTools_DatabaseFailure_...` fail for both (the text `An error occurred invoking '...'`).
  - The `null` check in `ModelArguments` disabled → 8 cases of `Tools_NullInAStringArgument_...` fail (`list_tickets` role and state, `list_tasks`, `get_or_create_ticket`, `change_task_state`, `commit_ticket` role, `change_ticket_state` role and new state); the `ticket` cases do not fail, because `TryTicketNumber` was not mutated.
  - The task existence check in `ListTaskTickets` disabled → `ListTaskTickets_UnknownTask_...` fails.
  - The exclusion of `IN_PROGRESS` from the list from `NEW` in `ChangeTaskState` disabled → `ChangeTaskState_NewTaskToPaused_...` and `TaskTransitionRejection_...` fail.
  - Mutations for the timeout and `Kill` of the process tests were not done (UNCHECKED: the behavior with a hung server was not reproduced, checked only by reading the code).
- A search for `Task.Delay` and `Thread.Sleep` in `tests/` → nothing found. A search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in `src/` and `tests/` (`.cs`, `.csproj`) → nothing found. `git diff -- '*.csproj'`: no lines with `PackageReference` added or removed.
- `git status --short -uall`: only paths from `WriteAllowlist` are touched; `git diff --cached --name-only` is empty.

## JUDGMENT

### IssuesAndRisks

- UNCHECKED: a launch failure with `--db` pointing to a folder and with a folder without write permission was not run; it is caught by the same `catch` by exception type. A file that is not an SQLite database is checked.
- UNCHECKED: the 2-minute process wait limit and `Kill` in `finally` are not tried on a hung server.
- A decision on the form: for `NEW` the list does not contain `IN_PROGRESS` (the only transition that `TransitionRules` allows but a command does by another way), although `TargetsFrom` contains it. This is the only place where the text does not repeat the rule literally.
- `ListTaskTickets` does two reads (the task, then the tickets) without a common transaction: if the task was created between them, the response is still correct; the model has no task deletion.
- The test `Start_DbIsNotASqliteDatabase_...` relies on SQLite giving a `SqliteException` when opening a file of 512 `x` characters; on the current provider version it is so.

### FollowUp

- `LEAD`: a check against the log and by search is enough per the `FollowUp` of the T0051 review (no storage decorator was introduced), a repeated review is needed only by `LEAD`'s decision for the `INVALID_TRANSITION` texts in the core.
- `LEAD`: decide whether separate edits from `OUT_OF_SCOPE` are needed (`null` in the `name` of `bind_lead`, a list in the `commit_ticket` refusal).
- Step 3 of plan P3 (roles and the call journal) remains next.
