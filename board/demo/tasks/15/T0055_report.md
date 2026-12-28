# `T0055` — Simplifying the server per decisions 54–60

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0055_20261214-0657_CODER_simplify.md`

## Summary

- The expected version, the role at the ticket number, separate task claiming, database triggers, uniqueness of the external number, `instanceId`, session hash statuses, manual ticket number counting and `Tickets.CreatedInSessionId` are removed from the core, schema, server and tests. There are no new mechanisms; the only addition to the text is the phrase "already IN_PROGRESS" in the refusal explanation, see IssuesAndRisks.
- Mutating tools accept only what the agent knows without accounting: the number and the new state. The catalog is twelve tools, there is no `claim_task`. `commit_ticket` and `change_ticket_state` are without a role. `list_tickets` without arguments returns all tickets in `NEW` and `IN_PROGRESS` across all roles.
- A task is claimed by the transition `NEW → IN_PROGRESS` through `change_task_state`: it writes the session hash of the command into `ClaimedInSessionId`, other transitions do not change the field. The second one moving the same task to `IN_PROGRESS` gets `INVALID_TRANSITION` with the current record and the list of allowed states. Checked by two servers on one file and two storages at the same time: exactly one success.
- The schema `0001_CreateSchema.sql` is edited in place: there are no triggers, `CHECK`, unique indexes and the foreign key remain; the version columns and the `CLAIMED` event are removed from the journal.
- Release build: 0 errors, 0 warnings. Tests: server 36 (was 36), core 104 (was 134), all green. The last entry of the log is a full green run on the final code.
- The ten-thousandth ticket: the database issues number 10000, `CHECK (Number BETWEEN 1 AND 9999)` rejects the insert, the command fails with a `SqliteException` (code 19, "CHECK constraint failed"), the transaction rolls back, neither a ticket nor a journal line remains. Fixed by a core test. Through the server the same turns into the tool error `The tracking database failed the call: ...` (`DatabaseCalls`); this is not fixed by a server test (UNCHECKED).
- Not checked (UNCHECKED): launch with a real client (outside `Scope`).

## FAILED

- The "the test catches the return of a defect" experiments: the first two mutations did not build (the IDE0059 analyzer: the local variable `takenIntoWork` turned out unused). The mutations are rewritten so that the variable stays in the expression. Product code is not affected, the files are restored from copies.
- The first build `dotnet build src/GrayFactory.Mcp.Server -c Release` was done without `NUGET_PACKAGES=BUILD/nuget`: the variable was not set in the shell. The restore wrote only `obj/project.assets.json` of the product projects; the shared package cache (`~/.nuget/packages`) did not change (checked by modification time). All later builds and tests went with `NUGET_PACKAGES=BUILD/nuget`.
- No edit outside `WriteAllowlist` was made in the working copy.

## BLOCKED

none

## OUT_OF_SCOPE

- README and the tool descriptions still say that there is no "the lead calls, not the assignee" check; this is step 3 of plan P3 (outside `Scope`), left as is.
- `.idea/` in the product repository is not in Git and was not touched.

## IMPLEMENTED

Paths relative to `../gray-factory-mcp/`.

- Decision 55, no versions:
  - Removed `ExpectedVersion` from commands, `Version` from `TaskRecord` and `TicketRecord`, the `Version` columns in `Tasks` and `Tickets`, `VersionBefore` and `VersionAfter` in `Journal`, the `VERSION_CONFLICT` refusal, `TaskChange.Stale` and `TicketChange.Stale`.
  - `ITrackingTransaction.UpdateTask` and `UpdateTicket` are now `void` without a version condition; the exception about a storage contract violation and the tests for it are removed (`StoreContractViolationTests.cs` is deleted entirely).
  - A command still reads the record, checks the rules and writes in one writing transaction.
- Decision 56: `CommitTicket(SessionId, Number, TicketPath)` and `ChangeTicketState(SessionId, Number, TargetState, Outcome)` without a role; `TicketChange.OtherRole` is removed. `ROLE_MISMATCH` stayed only in `GetOrCreateTicket`.
- Decision 57:
  - Removed `ClaimTask.cs`, the `claim_task` tool, the codes `CLAIM_REQUIRED` and `NOT_CLAIMABLE`, the journal event `Claimed` (`CLAIMED` in `ModelNames` and in the journal `CHECK`).
  - `ChangeTaskState` allows `NEW → IN_PROGRESS` and only in it writes the command's `SessionId` into `ClaimedInSessionId`; `AllowedMoves` for a task no longer hides this transition.
  - The ticket transition `NEW → IN_PROGRESS` is still done only by `commit_ticket`.
- Decision 59: all seven triggers are removed from `0001_CreateSchema.sql`. What remains: `CHECK` on values, consistency of ticket state and path, "in `NEW` the session hash is empty", hash format, the unique indexes `Tasks.Title`, `Tickets_TaskIdTitle`, `Tickets_TitleWithoutTask` and the foreign key `Tickets.TaskId`. `TransitionRules` no longer refers to triggers.
- Decision 60: `ExternalId` is a plain field on creation; `UNIQUE` on the column is dropped, `CHECK (ExternalId <> '')` remained; `EXTERNAL_ID_MISMATCH`, `FindTaskByExternalId` are removed. `GetOrCreateTask` with an existing title returns the task as is, the external number of the request is ignored; trimming and "empty means none" are preserved.
- Decision 54:
  - `probe` without `instanceId`; `SessionHash.cs` and `SessionHashStatus.cs` are removed; `SessionHashReader.Hash(string?)` returns the hash or `null` (an empty string is also `null`); `ProbeResult(ProcessId, ClaudeCodeSessionId)`. `ServerOptions.Create`, `ProbeTool`, `TrackingLeadTools` accept `string?`.
  - Removed `TICKET_NUMBERS_EXHAUSTED`, `ReadLastTicketNumber`, `TicketRecord.MaxNumber`. `InsertTicket` returns the record with the number issued by the database (like `InsertTask`); `Number` in the argument is ignored. The 9999 limit in `CHECK` remained.
  - Removed `Tickets.CreatedInSessionId` and `createdInSessionId` in responses; the command's session hash is still written into the journal line.
- Decision 58: `ITrackingReader.ListTickets(TicketRole? role, TicketState? state)`; without a state — `NEW` and `IN_PROGRESS`. The `list_tickets` tool with optional `role` and `state`; the description says this directly.
- Tool descriptions and `README.md` name only the remaining arguments and codes; `README.md` describes task claiming, the not-found number limit and the absence of triggers.
- Tests:
  - Core: `TrackingHarness.CreateClaimedTask` is renamed to `CreateTaskInProgress`; `TemporaryDatabase`: `TryUpdate*StateWithTrigger` and the versions in `INSERT` and `ReadJournal` are removed; breaking the journal in tests is now done via `ALTER TABLE Journal RENAME` instead of a test trigger (otherwise `CREATE TRIGGER` would remain in the tests).
  - Server: `ServerHarness`, `ToolCatalogTests` (twelve tools, no property with "version", `commit_ticket` and `change_ticket_state` have no `role`, both `list_tickets` arguments are optional), `SharedDatabaseTests` (two servers, the second gets `INVALID_TRANSITION`; another server moves the task further — the first session's hash stays), `TrackingToolsTests` (scenario "task → `IN_PROGRESS` → ticket → publication → closing → repeated closing `INVALID_TRANSITION` → task `DONE`", `list_tickets` without arguments), `ProbeToolTests` (exactly two fields, `null` when there is no session).

## FACTS

### Delivered

- Edits in the working copy `../gray-factory-mcp/` without commits; the Git index is empty.
- Build and test log: `RUNLOGS/T0055_20261214-0657_CODER_simplify_log.txt`.

### Files

Paths relative to `../gray-factory-mcp/`; `git diff HEAD --shortstat`: 50 files, 584 insertions, 1256 deletions.

- Deleted: `src/GrayFactory.Tracking/ClaimTask.cs`, `src/GrayFactory.Mcp.Server/SessionHash.cs`, `src/GrayFactory.Mcp.Server/SessionHashStatus.cs`, `tests/GrayFactory.Tracking.Tests/StoreContractViolationTests.cs`.
- Core: `src/GrayFactory.Tracking/{ChangeTaskState,ChangeTicketState,CommitTicket,GetOrCreateTask,GetOrCreateTicket,ITrackingReader,ITrackingTransaction,JournalEvent,ModelNames,RejectionCodes,TaskChange,TaskRecord,TicketChange,TicketRecord,TransitionRules}.cs`.
- Storage: `src/GrayFactory.Tracking.Sqlite/{Scripts/0001_CreateSchema.sql,SqliteTrackingStore,SqliteTrackingTransaction,TaskRow,TicketRow}.cs`.
- Server: `src/GrayFactory.Mcp.Server/{ProbeResult,ProbeTool,Program,ServerOptions,SessionHashReader,TaskView,TicketView,TrackingLeadTools,TrackingReadTools}.cs`; `README.md`.
- Core tests: `ConcurrencyTests, DatabaseConstraintTests, JournalRow, JournalTests, ReadTests, SchemaDeploymentTests, TaskCommandTests, TemporaryDatabase, TicketCommandTests, TrackingHarness, TransitionTests` in `tests/GrayFactory.Tracking.Tests/`.
- Server tests: `ProbeToolTests` (CRLF line endings preserved), `ServerHarness`, `SharedDatabaseTests`, `ToolCatalogTests`, `TrackingToolsTests` in `tests/GrayFactory.Mcp.Server.Tests/`.
- Not changed: `ServerArguments.cs`, `*.csproj` (`git diff -- '*.csproj'` is empty), `ServerStartupTests.cs`, `TicketFileName.cs`, `CommandRunner.cs`, `DatabaseCalls.cs`.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES=BUILD/nuget`) → 0 errors, 0 warnings, exit code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` → server 36/36 (was 36), core 104/104 (was 134), exit code 0. This is the last entry of `RUNLOGS/T0055_20261214-0657_CODER_simplify_log.txt`, a run on the final code after all mutations.
- Mutations to check the tests (files are restored from copies after each mutation, the match is checked with `diff`; the final run was done after the restore):
  - the hash is written on every transition except claiming → 6 tests fail (`ChangeTaskState_NewToInProgress_RecordsSessionOfTheCommand`, `ChangeTaskState_FromAnotherSession_...`, `ConcurrencyTests.ChangeTaskState_TwoSessions...`, both `SharedDatabaseTests` tests, the scenario through the tools);
  - claiming does not write the hash → the same 6 tests fail;
  - the transition `IN_PROGRESS → IN_PROGRESS` is allowed → 6 tests fail, among them `ConcurrencyTests.ChangeTaskState_TwoSessions...` (two win), `SharedDatabaseTests.ChangeTaskState_TwoServers...`, `TransitionTests.TaskTransitions_CoreAllowsExactlyTheModelOnes`, `TaskCommandTests.ChangeTaskState_TaskAlreadyInProgress_...`;
  - `list_tickets` without a state is not limited to `NEW` and `IN_PROGRESS` → `ReadTests.ListTickets_WithoutRoleOrState_...` and `TrackingToolsTests.ListTickets_WithoutArguments_...` fail.
- A search for `expectedVersion`, `VERSION_CONFLICT`, `claim_task`, `CLAIM_REQUIRED`, `NOT_CLAIMABLE`, `EXTERNAL_ID_MISMATCH`, `TICKET_NUMBERS_EXHAUSTED`, `instanceId`, `CreatedInSessionId`, `CREATE TRIGGER` over the product repository outside `bin`, `obj`, `.git`, `.idea` → nothing found. Additionally case-insensitive: `ExpectedVersion`, `VersionBefore`, `ClaimTask`, `ExternalIdMismatch`, `SessionHashStatus`, `Classify` in `src`, `tests`, `README.md` → nothing found.
- A search for `Task.Delay` and `Thread.Sleep` in `tests/` → nothing found. A search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in `src/` and `tests/` (`.cs`, `.csproj`) → nothing found. `PackageReference` entries did not change.
- `git status --short -uall` → only `src/`, `tests/`, `README.md` are touched; there are no untracked files; `git diff --cached` is empty.
- A call of the server as a process without `CLAUDE_CODE_SESSION_ID` (JSON-RPC over stdin): the `probe` response is `{"processId":1560,"claudeCodeSessionId":null}`; the field is present and equals `null`. Fixed by a test.

Number of tests by core class (`Fact` and `InlineData`), before → after: `ConcurrencyTests` 4 → 4, `DatabaseConstraintTests` 44 → 24, `JournalTests` 3 → 3, `ReadTests` 9 → 9, `SchemaDeploymentTests` 5 → 5, `TaskCommandTests` 28 → 23, `TicketCommandTests` 35 → 32, `TransitionTests` 4 → 4, `StoreContractViolationTests` 2 → 0; total 134 → 104.

Removed tests and the reason:

- `StoreContractViolationTests` (2 tests: a miss of the conditional update of a task and a ticket) — there are no more version conditions and storage contract violation exceptions.
- `ReadTests.Update_WithStaleVersion_LeavesStoredTaskAndTicketUnchanged` — the same.
- `DatabaseConstraintTests` (44 → 24: 22 cases removed, 2 moved ones added): `DirectUpdate_TicketFixedField_...` (8 cases), `DirectUpdate_TicketPathAlone_...` (3), `DirectUpdate_SessionOfClaimedTask_...`, `DirectUpdate_SessionOfTaskClaimedWithoutSession_...`, `DirectUpdate_TaskIdWithoutTickets_RefusedByIdTrigger` (2), `DirectUpdate_TaskTitle_...`, `DirectUpdate_TaskExternalId_...` (2), `DirectUpdate_TaskKeyFieldsRewrittenUnchanged_Accepted` — checked the triggers of immutability and write-once; two cases of the theory `DirectInsert_TicketPathAndSession_...` — about `CreatedInSessionId`; the case `(2, CANCELLED, DraftPath, false)` of the theory about path and state — a trigger rule, `CHECK` accepts it. Two "pure" cases from `DirectUpdate_TicketPathAlone_...` are moved into the theory `DirectUpdate_TicketStateWithPath_...` (`CHECK` rejects them). The test `DirectInsert_DuplicateTaskTitleOrExternalId_...` is rewritten: the title is unique, the external number repeats, an empty number is rejected.
- `TransitionTests`: the "through the database" parts of the two tests of all transition pairs (`TaskTransitions_...`, `TicketTransitions_...`) — the cross-check of the core against triggers; the tests of core rules remained.
- `TaskCommandTests`: `GetOrCreateTask_ConflictingExternalId_...` (3 cases), `ClaimTask_WrongVersion_...`, `ClaimTask_AlreadyClaimed_...`, `ChangeTaskState_StaleVersion_...`, `ChangeTaskState_NewTaskToInProgress_RejectedBecauseOnlyClaimStartsWork` — the refusals `EXTERNAL_ID_MISMATCH`, `VERSION_CONFLICT`, `NOT_CLAIMABLE`, `CLAIM_REQUIRED`. Instead: `ChangeTaskState_TaskAlreadyInProgress_...`, `GetOrCreateTask_..._TwoTasksMayShareIt`, the `GF-2` case in the theory of a repeated `GetOrCreateTask`.
- `TicketCommandTests`: two cases (role, version) of the theory `CommitTicket_...`, `ChangeTicketState_StaleVersion_...`, the role case in `ChangeTicketState_UnknownNumberOrOtherRole_...`, `GetOrCreateTicket_AfterT9999_...` (the `TICKET_NUMBERS_EXHAUSTED` refusal; replaced with `..._AfterT9999_DatabaseRefusesTheNumber...`). `ChangeTicketState_ClosedTicketClosedAgain_...` is added.
- Server tests: 36 → 36. `Catalog_HasExactlyThirteenTools_...` became `..._Twelve...`; `Probe_TwoCalls_HaveSameInstanceIdAndProcessId` — without `instanceId`; three cases of the theory `Probe_..._ReportsStatusAndHash` (statuses) → three cases `..._ReportsHashOrNull`; the rows about `list_tickets` (arguments are optional) and about the role in `commit_ticket`, `change_ticket_state` are removed from `NullArguments`; `TaskTools_Rejections_...` (`EXTERNAL_ID_MISMATCH`, `VERSION_CONFLICT`) is rewritten. Added: `Catalog_NoToolTakesAVersionAndTicketChangesTakeNoRole`, a second `SharedDatabaseTests` test, `ListTickets_WithoutArguments_...`, `Probe_NoSessionId_...`.

## JUDGMENT

### IssuesAndRisks

- The refusal explanation for a task that is already in the target state contains a separate phrase `Task N is already IN_PROGRESS.` (the general "already in the target state" case, not a special branch for `IN_PROGRESS`); the refusal code is the former `INVALID_TRANSITION`. This is a literal fulfillment of "the explanation says that the task is already in work"; tickets have no such phrase.
- The ten-thousandth ticket gives no explanatory refusal with a code: the agent will see a database error. The number is not rolled back and not reused (`AUTOINCREMENT`). By the ticket's condition (`CHECK` stays) this is accepted.
- The losses named by the owner in decisions 55 and 59 are in effect: the case "the state left and came back, and the call came from an old read" is not caught; a direct write into the database bypassing the server is not blocked (among other things, the key fields and the ticket path are not protected from `UPDATE`).
- Old databases with the schema before this edit will not match the script (decision 28: edit in place); there are no working databases by the ticket's condition.
- UNCHECKED: the behavior in a real client (Claude Code CLI); the refusal of the ten-thousandth ticket at the server tool level.

### FollowUp

- `LEAD`: step 3 of plan P3 (the "lead or assignee" check, `LEAD_REQUIRED`, the call journal, `agentId`) is next; after it, it is worth deciding in a separate ticket whether the check "the task is moved by the same session that claimed it" is needed (now there is none, by the owner's decision).
