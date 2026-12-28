# `T0106` — Migration `0003` (`Journal.Client`, client fields in `Tasks`) and the activity summary in `BoardSnapshot`

Role: `CODER`
Task: `6`
SourceTicket: `MAIL/CODER/IN/T0106_20261215-1818_CODER_task-journal-client-0003.md`

## Summary

- Added DbUp migration `0003_AddTaskAndJournalClient.sql` (`Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`, `Journal.Client`, index `Journal_Entity_Id (Entity, EntityKey, Id)`); scripts `0001` and `0002` were not changed.
- `Client` was added to the base `TrackingCommand<TRecord>` (validated centrally in `CommandRunner.Execute` through `TrackingIdentifiers.IsValidClient`), passed from `TrackingLeadTools` into all 5 mutating commands and written to `Tasks`, `Tickets` and every `Journal` row.
- Added a `ReadLastActivities()` method to `ITrackingReader` and `SqliteTrackingStore`, which with one SQL query using the covering index `Journal_Entity_Id` returns the last action (`EntityLastActivity`) for every task and ticket.
- Extended `TaskView` (`createdByClient`, `createdInSessionId`, `claimedByClient`), `BoardTask` (`createdByClient`, `createdInSessionId`, `claimedByClient`, `lastMovedByClient`, `lastMovedInSessionId`) and `BoardTicket` (`createdByClient`, `createdInSessionId`, `lastMovedByClient`, `lastMovedInSessionId`); `BoardSnapshotReader` fills them with one `ReadLastActivities()` call, keeping the ban on migrations in `GrayFactory.Board`.
- Updated `README.md` and extended tests in all affected projects; after the final fix `dotnet build -c Release` finished with `0 Warning(s)` and `0 Error(s)`, `dotnet test --no-build` passed completely (`505/505` tests in all 5 assemblies), `npm --prefix board test` passed (`29/29`), `board/src/`, `hooks/`, `plugins/` and the live `state.db` files were not changed.

## FAILED

- On the first attempt to build `GrayFactory.Mcp.slnx -c Release` the Roslyn analyzer reported 2 `CA2100` errors on the interpolated query `$"PRAGMA table_info({tableName})"` in the test helpers `SchemaDeploymentTests.ReadColumnNames` and `BoardStartupTests.ReadColumnNamesAsync`. The query was replaced with a parameterized `SELECT name FROM pragma_table_info($tableName)`, after which the build passed with `0 Warning(s)` and `0 Error(s)`.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Migration `0003` (`src/GrayFactory.Tracking.Sqlite/Scripts/0003_AddTaskAndJournalClient.sql`):**
  - Added columns `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`, `Journal.Client` with `CHECK` constraints for a valid client slug (`[a-z0-9-]`, `1..64`) and a 64-character hex SHA-256 session hash, plus the index `Journal_Entity_Id ON Journal (Entity, EntityKey, Id)`.
  - Scripts `0001_CreateSchema.sql` and `0002_AddTicketCreatorSession.sql` were left unchanged.
- **Passing and validating `Client` in the core (`GrayFactory.Tracking`):**
  - The architecture adopted instead of `internal CommandContext`: in the real codebase `internal sealed record CommandContext(TimeProvider TimeProvider, string RuntimeRoot)` is created once in the `CommandRunner` constructor and does not contain `SessionId`, and `CommandRunner` itself has no `Run` method (there is `Execute<TRecord>(TrackingCommand<TRecord>)`) and is shared between different chats of one process (for example, Antigravity). In line with section 1.3 of the `T0104` report and by analogy with `SessionId`, the property `string? Client = null` was added to the base `TrackingCommand<TRecord>(string? SessionId, string? Client = null)` (`src/GrayFactory.Tracking/TrackingCommand.cs:17`), which made it possible to keep `CommandContext` as the internal launch environment and not change the calls in existing tests.
  - In `CommandRunner.Execute` (`src/GrayFactory.Tracking/CommandRunner.cs:50-56`) a check of `command.Client` through `TrackingIdentifiers.IsValidClient` was added, returning `INVALID_ARGUMENT` for an invalid slug before the transaction is opened.
  - In `GetOrCreateTask`, `ChangeTaskState`, `GetOrCreateTicket`, `CommitTicket`, `ChangeTicketState` the parameter `string? Client = null` was added/unified (in `GetOrCreateTicket` the fifth positional parameter `CreatedByClient` was unified into the base command's `Client`, keeping positional compatibility and avoiding duplicate properties).
  - `TaskRecord` got the fields `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient` (`src/GrayFactory.Tracking/TaskRecord.cs:25-35`). When creating a new task, `GetOrCreateTask` writes `CreatedByClient = Client`, `CreatedInSessionId = SessionId`, `ClaimedByClient = null`, `ClaimedInSessionId = null`, and returns an existing open task unchanged. On the `NEW -> IN_PROGRESS` transition `ChangeTaskState` writes `ClaimedByClient = Client` next to `ClaimedInSessionId = SessionId` and does not change these fields on later transitions. `TicketIndexImporter` passes `null` into all client/session fields of tasks, tickets and journal rows.
  - In `ITrackingTransaction`, `TaskChange`, `TicketChange` and `SqliteTrackingTransaction` the `AppendJournalLine` method got a `string? client` parameter that saves `Journal.Client` on all events (`CREATED`, `STATE_CHANGED`, `PUBLISHED`) for tasks and tickets; `TaskRow` and `SqliteTrackingTransaction.InsertTask`/`UpdateTask` were updated for the new `Tasks` columns without overwriting `CreatedByClient`/`CreatedInSessionId` in `UpdateTask`.
- **Reading the journal summary and the ban on migrations in `GrayFactory.Board`:**
  - Added records `EntityLastActivity(string? Client, string? SessionId)` and `LastActivities(IReadOnlyDictionary<int, EntityLastActivity> Tasks, IReadOnlyDictionary<int, EntityLastActivity> Tickets)` and the method `ITrackingReader.ReadLastActivities()`.
  - `SqliteTrackingStore.ReadLastActivities` (`src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:154-186`) selects with one SQL query the last row by `MAX(Id)` for each `(Entity, EntityKey)` pair (using `COVERING INDEX Journal_Entity_Id`, verified with `EXPLAIN QUERY PLAN`) and materializes the result before the connection closes.
  - `SqliteTrackingStore.OpenExisting` as before does not create the file, does not apply migrations and does not change `SchemaVersions`, throwing `DatabaseSchemaTooOldException` on schemas `0001` and `0002` and `DatabaseSchemaTooNewException` on schemas newer than `0003`.
- **MCP server (`GrayFactory.Mcp.Server`):**
  - `TrackingLeadTools` (`src/GrayFactory.Mcp.Server/TrackingLeadTools.cs:15-89`) reads `HookCallIdentity` through `IdentityOf(context)` and passes `(identity.SessionHash, ..., identity.Client)` into all 5 mutating commands (`GetOrCreateTask`, `ChangeTaskState`, `GetOrCreateTicket`, `CommitTicket`, `ChangeTicketState`).
  - `TaskView` (`src/GrayFactory.Mcp.Server/TaskView.cs:6-30`) got the properties `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient` next to `ClaimedInSessionId`; `TaskView.From(...)` and the descriptions of `show_task` and `change_task_state` in `ServerOptions.cs` were updated.
- **Board backend (`GrayFactory.Board`):**
  - `BoardTask` (`src/GrayFactory.Board/BoardTask.cs:6-34`) got the fields `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`, `LastMovedByClient`, `LastMovedInSessionId`.
  - `BoardTicket` (`src/GrayFactory.Board/BoardTicket.cs:6-36`) got the fields `CreatedByClient`, `CreatedInSessionId`, `LastMovedByClient`, `LastMovedInSessionId`.
  - `BoardSnapshotReader.Read` (`src/GrayFactory.Board/BoardSnapshotReader.cs:12-30`) calls `reader.ReadLastActivities()` once per snapshot and fills the new fields of `BoardTask` and `BoardTicket` (`null` when there is no `Journal` entry or `NULL` in the database).
- **Documentation and tests:**
  - Updated `README.md` for schema `0003`, the `Tasks` fields, `Journal.Client` and `TaskView`.
  - Updated and added tests in `SchemaDeploymentTests`, `DatabaseConstraintTests`, `TaskCommandTests`, `TicketCommandTests`, `JournalTests`, `TicketIndexImporterTests`, `ReadTests`, `TrackingToolsTests`, `SharedDatabaseTests`, `ServerStartupTests`, `BoardSnapshotTests`, `BoardStartupTests`.

## FACTS

### Delivered

- DbUp migration: `src/GrayFactory.Tracking.Sqlite/Scripts/0003_AddTaskAndJournalClient.sql`.
- Core and SQLite: `TrackingCommand` with `(SessionId, Client)`, validation of `Client` in `CommandRunner.Execute`, writing of `Created*`/`Claimed*`/`Journal.Client` and one query `ITrackingReader.ReadLastActivities()` over `Journal_Entity_Id`.
- `TaskView` JSON contract (MCP `show_task`, `list_tasks`, `get_or_create_task`, `change_task_state`, camelCase): `id`, `externalId`, `title`, `createdByClient`, `createdInSessionId`, `claimedByClient`, `claimedInSessionId`, `state`, `createdAt`, `updatedAt`.
- `BoardTask` JSON contract (`/api/board`, camelCase, for ticket `T0107`): `id`, `externalId`, `title`, `claimedInSessionId`, `state`, `createdAt`, `updatedAt`, `createdByClient`, `createdInSessionId`, `claimedByClient`, `lastMovedByClient`, `lastMovedInSessionId`.
- `BoardTicket` JSON contract (`/api/board`, camelCase, for ticket `T0107`): `ticketId`, `taskId`, `role`, `name`, `state`, `outcome`, `ticketPath`, `createdAt`, `updatedAt`, `createdByClient`, `createdInSessionId`, `lastMovedByClient`, `lastMovedInSessionId`.

### Files

- `src/GrayFactory.Tracking.Sqlite/Scripts/0003_AddTaskAndJournalClient.sql` — created; DbUp script `0003` (`Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`, `Journal.Client`, index `Journal_Entity_Id`).
- `src/GrayFactory.Tracking/EntityLastActivity.cs` — created; record `EntityLastActivity(string? Client, string? SessionId)`.
- `src/GrayFactory.Tracking/LastActivities.cs` — created; record `LastActivities` with the `Tasks` and `Tickets` dictionaries.
- `src/GrayFactory.Tracking.Sqlite/LastActivityRow.cs` — created; internal Dapper type for a `Journal` summary row.
- `src/GrayFactory.Tracking/TrackingCommand.cs` — changed; added the parameter `string? Client = null`.
- `src/GrayFactory.Tracking/CommandRunner.cs` — changed; validation of `command.Client` through `TrackingIdentifiers.IsValidClient`.
- `src/GrayFactory.Tracking/TaskRecord.cs` — changed; added `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`.
- `src/GrayFactory.Tracking/GetOrCreateTask.cs` — changed; parameter `Client`, writing `CreatedByClient`/`CreatedInSessionId` on creation and `Client` into the journal.
- `src/GrayFactory.Tracking/ChangeTaskState.cs` — changed; parameter `Client`, writing `ClaimedByClient` on `NEW -> IN_PROGRESS` and `Client` into the journal.
- `src/GrayFactory.Tracking/GetOrCreateTicket.cs` — changed; the `Client` parameter unified with `TrackingCommand`, writing `Client` into the journal.
- `src/GrayFactory.Tracking/CommitTicket.cs` — changed; parameter `Client`, passed into `TicketChange.Save`.
- `src/GrayFactory.Tracking/ChangeTicketState.cs` — changed; parameter `Client`, passed into `TicketChange.Save`.
- `src/GrayFactory.Tracking/TaskChange.cs` — changed; `client` passed through to `AppendJournalLine`.
- `src/GrayFactory.Tracking/TicketChange.cs` — changed; `client` passed through to `AppendJournalLine`.
- `src/GrayFactory.Tracking/TicketIndexImporter.cs` — changed; import of tasks and journal rows with `null` in the new fields.
- `src/GrayFactory.Tracking/ITrackingTransaction.cs` — changed; added the `client` parameter to both `AppendJournalLine` methods.
- `src/GrayFactory.Tracking/ITrackingReader.cs` — changed; added the `ReadLastActivities()` method.
- `src/GrayFactory.Tracking.Sqlite/TaskRow.cs` — changed; reading `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs` — changed; insert/update of the new `Tasks` columns and writing `Journal.Client`.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — changed; implementation of `ReadLastActivities()`.
- `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs` — changed; `identity.Client` passed into all 5 mutating commands.
- `src/GrayFactory.Mcp.Server/TaskView.cs` — changed; added `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`.
- `src/GrayFactory.Mcp.Server/ServerOptions.cs` — changed; updated the descriptions of `show_task` and `change_task_state`.
- `src/GrayFactory.Board/BoardTask.cs` — changed; added `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`, `LastMovedByClient`, `LastMovedInSessionId`.
- `src/GrayFactory.Board/BoardTicket.cs` — changed; added `CreatedByClient`, `CreatedInSessionId`, `LastMovedByClient`, `LastMovedInSessionId`.
- `src/GrayFactory.Board/BoardSnapshotReader.cs` — changed; reading `ReadLastActivities()` with one call per snapshot and filling `BoardTask`/`BoardTicket`.
- `README.md` — changed; describes migration `0003`, the new `Tasks` fields, `Journal.Client` and `TaskView`.
- `tests/GrayFactory.Tracking.Tests/JournalRow.cs` — changed; added the `Client` field.
- `tests/GrayFactory.Tracking.Tests/TemporaryDatabase.cs` — changed; reading `Journal.Client` in `ReadJournal()`.
- `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs` — changed; checks of migrations `0001 -> 0002 -> 0003`, `0002 -> 0003` and of `OpenExisting` refusing schema `0002`.
- `tests/GrayFactory.Tracking.Tests/DatabaseConstraintTests.cs` — changed; `CHECK` tests for `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`, `Journal.Client`.
- `tests/GrayFactory.Tracking.Tests/TaskCommandTests.cs` — changed; tests of the `Client`/`SessionId` life cycle in `Tasks` and of rejecting an invalid slug.
- `tests/GrayFactory.Tracking.Tests/TicketCommandTests.cs` — changed; check that the ticket creator does not change and that `Journal.Client` is written when the client changes in `CommitTicket`/`ChangeTicketState` + rejection of an invalid slug.
- `tests/GrayFactory.Tracking.Tests/JournalTests.cs` — changed; check of `Journal.Client` for all commands.
- `tests/GrayFactory.Tracking.Tests/TicketIndexImporterTests.cs` — changed; check of `null` for the new task and journal fields on import.
- `tests/GrayFactory.Tracking.Tests/ReadTests.cs` — changed; `ReadLastActivities()` tests.
- `tests/GrayFactory.Mcp.Server.Tests/TemporaryDatabase.cs` — changed; added the `ReadJournalEntries()` method.
- `tests/GrayFactory.Mcp.Server.Tests/ServerStartupTests.cs` — changed; the name of the newer-version script updated to `0004_FromNewerServer.sql`.
- `tests/GrayFactory.Mcp.Server.Tests/SharedDatabaseTests.cs` — changed; check of `CreatedByClient` and `ClaimedByClient` with the paired fallback.
- `tests/GrayFactory.Mcp.Server.Tests/TrackingToolsTests.cs` — changed; an end-to-end scenario of client changes through all 5 MCP commands, `show_task`, `list_tasks` and `Journal`.
- `tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs` — changed; check of the new `BoardTask` and `BoardTicket` fields in `/api/board` for client changes and old/unmarked records with `null`.
- `tests/GrayFactory.Board.Tests/BoardStartupTests.cs` — changed; check that `GrayFactory.Board` exits with code `2` on schemas `0001` and `0002` without changing `SchemaVersions` or the bytes of the database file.

### ChecksRun

- `dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` (with `NUGET_PACKAGES=runtime/BUILD/nuget/`, after the final fix): Exit code `0`, `0 Warning(s)`, `0 Error(s)`.
- `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` (with `NUGET_PACKAGES=runtime/BUILD/nuget/`, after the final build):
  - `GrayFactory.Mcp.Hook.Tests`: `29/29` (Failed: 0, Skipped: 0).
  - `GrayFactory.AntiGravityHook.Tests`: `44/44` (Failed: 0, Skipped: 0).
  - `GrayFactory.Board.Tests`: `106/106` (Failed: 0, Skipped: 0).
  - `GrayFactory.Mcp.Server.Tests`: `90/90` (Failed: 0, Skipped: 0).
  - `GrayFactory.Tracking.Tests`: `236/236` (Failed: 0, Skipped: 0).
- `npm --prefix gray-factory-mcp\board test`: `29/29` (`pass 29`, `fail 0`, `skipped 0`).
- `EXPLAIN QUERY PLAN` in SQLite over the DDL of `0001` + `0003` confirmed the use of `COVERING INDEX Journal_Entity_Id` and a lookup by `INTEGER PRIMARY KEY (rowid=?)` without a full scan of the `Journal` table.
- `git -C gray-factory-mcp status -s`: confirmed there are no edits in `0001_CreateSchema.sql`, `0002_AddTicketCreatorSession.sql`, `board/src/`, `hooks/`, `plugins/` or the `.csproj`/`package.json` files.

## JUDGMENT

### IssuesAndRisks

- With only unit tests run and no live connection to Antigravity and Codex (there is no hook for `codex` in the repository yet), work with real IDE clients remains a matter for an integration check after deployment.
- After `0003` is rolled out, existing tasks and `Journal` rows in the live `state.db` files (`lab`, `cryptan-one`, `ingestion-lab`) will legitimately have `NULL` in the new fields until the first new action; `BoardTask` and `BoardTicket` serialize them as `null`.

### FollowUp

- `REVIEWER` — review the `T0106` backend diff in `gray-factory-mcp` against the `review-csharp.md` criteria and the `T0106` requirements.
- `CODER` (`T0107`) — update the TypeScript models in `board/src/model.ts` (`BoardTask`: `createdByClient`, `createdInSessionId`, `claimedByClient`, `lastMovedByClient`, `lastMovedInSessionId`; `BoardTicket`: `createdByClient`, `createdInSessionId`, `lastMovedByClient`, `lastMovedInSessionId`) and implement the client indicator UI from the Level 2 / Variant D mockup.
- `TESTER` — run an end-to-end check of `0002 + 0003` on temporary/copied databases and during the first rollout window into `D:\.DEV\gray-factory-2\`.
