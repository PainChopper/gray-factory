# `T0053` — Remove lead names: a session hash instead of a name

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0053_20261214-0639_CODER_no-lead-names.md`

## Summary

- The lead name and the binding are removed from the core, the schema, the server and the tests; instead of a name the command, the task and the journal line store the session hash or empty.
- Core: a command has `SessionId` (optional, 64 hex in lower case; a wrong format — `INVALID_ARGUMENT`, the check is in `CommandRunner.Execute` for all commands). `GetOrCreateTicket` takes one hash: it is also `CreatedInSessionId`. A task stores `ClaimedInSessionId`, the journal — `SessionId`.
- The schema `0001_CreateSchema.sql` is edited in place: `Tasks.ClaimedInSessionId` (format check, empty in `NEW`, trigger "written once, at claiming"), `Journal.SessionId` (`NULL` allowed, format check). The check "for a claimed task the field is filled" is removed.
- Server: removed `bind_lead`, `BindLeadTool`, `BindLeadResult`, `LeadBindingStatus`, `LeadBindingStore`, the `LeadBindings` table, `boundLead` in `probe`, the error "call `bind_lead` first". Catalog — 13 tools; `probe` returns exactly `processId`, `instanceId`, `claudeCodeSessionId`. Mutating tools pass the session hash of the process or `null` and work in both cases. Responses have `claimedInSessionId` instead of `leadName`.
- `CommitTicket`: the `INVALID_TRANSITION` refusal for a ticket not in `NEW` names the states reachable from the current one, by the same method as `ChangeTicketState` (the `AllowedMoves` method is made `internal`, there is no second list).
- Release build: 0 errors, 0 warnings. Tests: server 36 (was 58), core 134 (was 117), all green; the last entry of the log is a full green run on the final code.
- Mutations to check the tests are done (see ChecksRun); after them the code is restored from copies and the final run is done.
- Not checked (UNCHECKED): launch with a real client (outside `Scope`).

## FAILED

- The "the test catches the return of a defect" experiments: no failures, all five mutations were caught (see ChecksRun).
- The first version of the test `DirectUpdate_SessionOfTaskClaimedWithoutSession_RefusedByDatabase` with the hash substituted into the SQL text did not build (the CA2100 analyzer); replaced with parameters. Product code is not affected.
- No edit outside `WriteAllowlist` was made in the working copy.

## BLOCKED

none

## OUT_OF_SCOPE

- `.idea/.idea.GrayFactory.Mcp/.idea/workspace.xml:17` (in the product repository, not in Git per `git status`) contains an entry about `LeadBindingStore.cs`. This is IDE state, not a product file; I did not touch it.
- `src/GrayFactory.Tracking/*.cs`: the documentation comments still have the ordinary word "caller" in the meaning "calling code" (`CommandResult.cs`, `CommandRunner.cs`, `IssuedTicket.cs`, `ITrackingStore.cs`). This is not a lead name and not the concept "caller name"; there is no word `Caller` with a capital letter in the product.
- `README.md` still says "There is no check yet that the caller is a lead and not an assignee" — this is step 3 of plan P3 (outside `Scope`), left as is.

## IMPLEMENTED

Paths relative to `../gray-factory-mcp/`.

- Core, session hash instead of a name (decision 52):
  - `TrackingCommand<TRecord>(string? SessionId)`; all commands are moved to it. The "name is required" check is removed, in its place is a hash format check in `CommandRunner.Execute` (before opening the transaction; the same for all commands).
  - `GetOrCreateTicket(SessionId, Role, Title, TaskId)` — there is no `CreatedInSessionId` parameter; its value is `SessionId`, written only on creation.
  - `ClaimTask` writes `ClaimedInSessionId = SessionId`; `TaskRecord.LeadName` → `ClaimedInSessionId`; `ITrackingTransaction.AppendJournalLine(string? sessionId, ...)`; `TaskChange.Save` and `TicketChange.Save` pass `sessionId`.
- Schema and storage: `Scripts/0001_CreateSchema.sql`, `TaskRow.cs`, `SqliteTrackingTransaction.cs` (columns `ClaimedInSessionId`, `SessionId`; the trigger is renamed `Tasks_ClaimedInSessionIdWrittenOnce`, the `NEW` check is left, "claimed — filled" is removed).
- Server: four types and their files, the binding table and opening `LeadBindingStore` in `Program.cs` are removed; `ProbeTool(SessionHash)` does not go to the database; `TrackingLeadTools(SessionHash, CommandRunner)` — the methods `RunTask` and `RequireLead` are removed, commands get `sessionHash.Sha256` (`null` if there is no hash: status `missing` or `invalid`); `TaskView.ClaimedInSessionId`; `ServerOptions.Create(SessionHash, ITrackingReader, CommandRunner)` with 13 tools. The descriptions of the mutating ones still end with "For leads only."; in `claim_task`, `show_task`, `get_or_create_task`, `commit_ticket` the descriptions are brought to the new behavior (`commit_ticket` reports that the response lists the allowed states).
- Refusal explanation: `CommitTicket.cs` — `Ticket T0001 is IN_PROGRESS: only a NEW ticket is published. From IN_PROGRESS the ticket can move to DONE, REJECTED, CANCELLED.`; for final states — `... CANCELLED is a final state: the ticket cannot move any further.`
- `README.md`: thirteen tools, `probe` of three fields, the `bind_lead` sections and the `LeadBindings` table are removed, described what a task and the journal store, that mutating tools work without a hash, the `commit_ticket` explanation.
- Core tests (117 → 134): lead names are replaced with hashes (`TrackingHarness.SessionA/B/C`, `SessionOf(index)`); `JournalRow.SessionId`; telling two leads apart is replaced with telling two sessions apart (`ConcurrencyTests` — two storages, different hashes, checked that the journal stores the winner's hash). New and changed:
  - `GetOrCreateTask_SessionIdNotASha256Hash_RejectedAndNothingStored` (6 cases: empty, not a hash, upper case, 63, 65 characters, not hex) instead of three rows about the name and three rows about the hash in the ticket test;
  - `ClaimTask_WithoutSession_...`, `ChangeTaskState_FromAnotherSession_KeepsTheSessionThatClaimed`;
  - in `JournalTests` a journal line with a `null` session;
  - `DatabaseConstraintTests`: `DirectUpdate_SessionOfClaimedTask_...`, `DirectUpdate_SessionOfTaskClaimedWithoutSession_...`, `DirectInsert_TaskSession_CheckedByDatabase` (6 cases, including `NEW` with a hash is rejected), `DirectInsert_JournalSession_CheckedByDatabase` (5 cases);
  - `CommitTicket_TicketInWork_RejectedNamingTheStatesItCanMoveTo` and the updated refusal string for `CANCELLED`.
- Server tests (58 → 36): `ProbeToolTests` — exactly three fields; `ToolCatalogTests` — exactly 13 tools without `bind_lead`; the full scenario became a theory "with a hash / without a hash" (in both cases without a binding, `claimedInSessionId`, `createdInSessionId` and all seven journal lines equal the hash or are empty); `SharedDatabaseTests` — two servers with different sessions, the second gets `VERSION_CONFLICT` and a record with the first one's hash, the journal stores only the first one's hash. `ServerHarness` without binding methods; `TemporaryDatabase`: `DropLeadBindings`, `ReadBindings`, `ReadJournalMode` are removed, `ReadJournalSessionIds` is added.

## FACTS

### Delivered

- Edits in the working copy `../gray-factory-mcp/` without commits and without the index.
- Build and test log: `RUNLOGS/T0053_20261214-0639_CODER_no-lead-names_log.txt`.

### Files

Paths relative to `../gray-factory-mcp/`; everything is changed unless stated otherwise. 46 files, `git diff --stat`: 447 insertions, 929 deletions.

- Deleted: `src/GrayFactory.Mcp.Server/{BindLeadResult,BindLeadTool,LeadBindingStatus,LeadBindingStore}.cs`; `tests/GrayFactory.Mcp.Server.Tests/{BindLeadToolTests,LeadBindingStoreTests}.cs`.
- Product, core: `src/GrayFactory.Tracking/{TrackingCommand,CommandRunner,ClaimTask,GetOrCreateTask,GetOrCreateTicket,CommitTicket,ChangeTaskState,ChangeTicketState,TaskRecord,TaskChange,TicketChange,JournalEvent,ITrackingTransaction}.cs`.
- Product, storage: `src/GrayFactory.Tracking.Sqlite/{Scripts/0001_CreateSchema.sql,TaskRow.cs,SqliteTrackingTransaction.cs}`.
- Product, server: `src/GrayFactory.Mcp.Server/{ProbeResult,ProbeTool,Program,ServerOptions,TaskView,TrackingLeadTools}.cs`; `README.md`.
- Core tests: `tests/GrayFactory.Tracking.Tests/{ConcurrencyTests,DatabaseConstraintTests,JournalRow,JournalTests,ReadTests,StoreContractViolationTests,TaskCommandTests,TemporaryDatabase,TicketCommandTests,TrackingHarness,TransitionTests}.cs`.
- Server tests: `tests/GrayFactory.Mcp.Server.Tests/{ProbeToolTests,ServerHarness,SharedDatabaseTests,TemporaryDatabase,ToolCatalogTests,TrackingToolsTests}.cs`. `ProbeToolTests.cs` had CRLF line endings, they are preserved.
- Not changed: `ServerArguments.cs`, `*.csproj` (`git diff -- '*.csproj'` is empty), `ServerStartupTests.cs`, `SchemaDeploymentTests.cs`.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES=BUILD/nuget`) → 0 errors, 0 warnings, exit code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` → server 36/36 (was 58), core 134/134 (was 117), exit code 0. This is the last entry of the log `RUNLOGS/T0053_20261214-0639_CODER_no-lead-names_log.txt`, a run on the final code after all mutations.
- Mutations (product files are restored from copies after each mutation; the final run was done after the restore):
  - `ClaimTask` writes `ClaimedInSessionId = null` → 6 tests fail: `ClaimTask_NewTask_RecordsSessionAndStartsWork`, `ChangeTaskState_FromAnotherSession_...`, `DirectUpdate_SessionOfClaimedTask_...`, `ConcurrencyTests.ClaimTask_TwoSessions...`, `SharedDatabaseTests.ClaimTask_TwoServers...`, the scenario through the tools with a hash.
  - The hash format check in `CommandRunner` disabled → all 6 cases of `GetOrCreateTask_SessionIdNotASha256Hash_...` fail.
  - The trigger "written once" and the check "empty in `NEW`" removed from the schema → `DirectUpdate_SessionOfClaimedTask_...`, `DirectUpdate_SessionOfTaskClaimedWithoutSession_...`, `DirectInsert_TaskSession_CheckedByDatabase(NEW, hash)` fail.
  - The list of states removed from `CommitTicket` → `CommitTicket_TicketInWork_...` and the `CANCELLED` row of the theory `CommitTicket_UnknownOtherRoleStaleOrNotNew_...` fail.
  - `get_or_create_task` passes `null` instead of the hash → the scenario through the tools with a hash (journal) and `SharedDatabaseTests` (journal) fail.
- A search for `LeadName|Caller|bind_lead|LeadBinding|boundLead` in product files outside `bin`, `obj`, `.git` → found only in `.idea/.idea.GrayFactory.Mcp/.idea/workspace.xml` (IDE state, not in Git, not a product file); nothing found in `src/`, `tests/`, `README.md`.
- A search for `Task.Delay` and `Thread.Sleep` in `tests/` → nothing found. A search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in `src/` and `tests/` (`.cs`, `.csproj`) → nothing found. `git diff -- '*.csproj'` is empty, `PackageReference` entries did not change.
- `git status --short -uall` → only changed and deleted files from `src/`, `tests/`, `README.md`; there are no untracked ones; `git diff --cached` is empty.

Removed server tests (counting theory cases: 23 removed, 1 case of the scenario without a hash added; 58 − 23 + 1 = 36):

- `BindLeadToolTests.cs`, the whole class, 11 cases (checked `bind_lead`: input schema, failure without a hash, binding, repeat, conflict, name errors, database failure) — the tool does not exist.
- `LeadBindingStoreTests.cs`, the whole class, 3 tests (checked the binding table) — the table does not exist.
- `ProbeToolTests.Probe_BeforeAndAfterBindLead_...` — `boundLead` does not exist.
- `SharedDatabaseTests.Open_BothStoresInEitherOrderOnNewAndExistingFile_...` and `Open_BothStoresFromSeveralThreadsAtOnceOnNewFile_...` — checked opening two storages together in one file; there is one storage, parallel opening of one storage and the WAL mode are checked by the core's `SchemaDeploymentTests` (`Open_ManyStoresAtOnceOnEmptyDirectory_...`, `Open_EmptyDirectory_...`).
- `TrackingToolsTests.LeadTools_ChatWithoutBinding_FailWithCallErrorAndStoreNothing` (2 cases), `LeadTool_RejectedWithoutBindingThenBound_SameCallSucceeds`, `BindingTools_DatabaseFailure_...` (2 cases: `bind_lead` and `probe`; `probe` now does not access the database) — checked the error "`bind_lead` first" and a failure of the binding database; database failure in mutating and reading tools is checked by `LeadTool_DatabaseFailure_...` and `ReadTool_DatabaseFailure_...`.
- `TrackingToolsTests.Scenario_BindClaimIssueCommitCloseAndFinish_...` is reworked into a theory without a binding (2 cases instead of one).

Removed and replaced core tests: the theory `GetOrCreateTask_InvalidInput_...` (the caller name is required) is replaced with `GetOrCreateTask_BlankTitle_...` and `GetOrCreateTask_SessionIdNotASha256Hash_...`; three rows about a wrong hash are removed from `GetOrCreateTicket_InvalidInputOrMissingTask_...` (now it is `GetOrCreateTicket_BlankTitleOrMissingTask_...`), since the format is checked by the runner for all commands.

## JUDGMENT

### IssuesAndRisks

- UNCHECKED: the server's behavior in a real client (Claude Code CLI) without `CLAUDE_CODE_SESSION_ID`: checked only through the in-process client (`ServerHarness`) with `null` and an empty string.
- The session hash of the process gets into task, ticket and journal data; there is no "is it the same session changing the task" check yet (by the owner's decision there is none) and no "lead or assignee" check (step 3 of plan P3).
- `CommandRunner` rejects a wrong hash before the transaction, the database repeats the check; a hash from `SessionHashReader` always passes both (SHA-256, lower case), so a refusal from the server is impossible while the format does not change.
- The schema is edited in place (decision 28): an already created database with the old schema will not match the new script; there are no working databases by the ticket's condition.

### FollowUp

- `LEAD`: step 3 of plan P3 (the "lead or assignee" check, `LEAD_REQUIRED`, the call journal) is next; if desired, the check "the session changing the task is the one that claimed it" remains a separate decision.
