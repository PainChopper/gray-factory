# `T0101` — Tracking the ticket creator's client and session, two C# hooks and DbUp migration 0002

Role: `CODER`
Task: `6`
SourceTicket: `MAIL/CODER/IN/T0101_20261215-1628_CODER_ticket-creator-session.md`

## Summary

- Implemented the DbUp migration `0002_AddTicketCreatorSession.sql` (columns `Tickets.CreatedByClient` and `Tickets.CreatedInSessionId` with `CHECK` constraints, `0001_CreateSchema.sql` not changed) and the mapping in `GrayFactory.Tracking` / `GrayFactory.Tracking.Sqlite` (written once when a new ticket is created in `GetOrCreateTicket`, unchanged on a repeated `GetOrCreateTicket`, `CommitTicket`, `ChangeTicketState`, `NULL` on import through `TicketIndexImporter`).
- Added to `SqliteTrackingStore` the method `OpenExisting(string databasePath)`, without applying migrations and without creating the database file (`DatabaseSchemaTooNewException` and the new `DatabaseSchemaTooOldException`); `GrayFactory.Board` was switched to `OpenExisting`, exiting with code `2` and a message to `stderr` without changing `SchemaVersions` or the database file.
- In `GrayFactory.Mcp.Server` implemented end-to-end passing of `(client, sessionHash)` through `RequestContext<CallToolRequestParams>` without `AsyncLocal` and a shared pure function `HookArguments.Read` / `HookArguments.StripFrom`: paired fallback to `CLAUDE_CODE_SESSION_ID` without `ClientInfo`, cleanup of `agentId` / `client` / `sessionHash` in `CallJournal` (including `LEAD_REQUIRED` refusals and invalid values), update of `TicketView` and replacement of `claudeCodeSessionId` with `client` + `sessionHash` in `ProbeResult` and `ProbeTool`.
- Following an urgent update of the owner's requirements, both `PreToolUse` hooks were implemented in C# without JS/`.mjs` and without new NuGet/npm dependencies: `GrayFactory.Mcp.Hook` was moved from `src/GrayFactory.Mcp.Hook` to `hooks/anthropic-hook/` (computing `sessionHash` from `session_id` and forcibly overwriting `agentId`, `client`, `sessionHash`), a project `hooks/anti-gravity-hook/` was created (`GrayFactory.AntiGravityHook`, a single list of 12 tools in `PreToolUseHook.cs`, protection against injecting into other servers, writing a `stdin` parse error to `stderr` without the raw `conversationId` with `{"decision":"allow"}` and code `0`), and only `plugin.json`, `hooks.example.json` and `mcp_config.example.json` were placed in `plugins/antigravity/`.
- Updated the `README.md` documentation and added/updated automated tests in all five test projects (including the `0001 -> 0002` migration, starting `GrayFactory.Board` on schema `0001`, and a single shared SHA-256 test vector for both hooks).
- All checks are green: `dotnet build -c Release` — `0 Warning(s)`, `0 Error(s)`; `dotnet test -c Release --no-build` — 464/464 tests passed (`29 + 44 + 104 + 197 + 90`); `npm --prefix board test` — 29/29 passed; the command `node --test plugins/antigravity/agent-id-hook.test.mjs` from the original task statement was not run, because under the owner's urgent update the JS hook and the `.mjs` tests were replaced by the C# project `hooks/anti-gravity-hook/` and `tests/GrayFactory.AntiGravityHook.Tests/`.
- Live `state.db` files, `D:\.DEV\gray-factory`, `D:\.DEV\gray-factory-2\`, `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\`, `board/src/` and the running boards `5180`/`5182` were not touched; the changes stayed in the working copy without commit or push.

## FAILED

- On the first build `dotnet build GrayFactory.Mcp.slnx -c Release` the Roslyn analyzers produced 13 compile errors: `CA1724` (the class name `AntiGravityHook` conflicted with the namespace `GrayFactory.AntiGravityHook`), `CS9007` (not enough `$` in an interpolated raw string in `HookProcessTests.cs`), `CA2100` (string interpolation in `SqliteCommand.CommandText` when creating the `0001` test database in `SchemaDeploymentTests.cs` and `BoardStartupTests.cs`), `CA1849` (synchronous calls `File.ReadAllBytes` / `SqliteConnection.Open` / `ExecuteNonQuery` inside `async Task` in `BoardStartupTests.cs`). Fixed by renaming the class to `PreToolUseHook`, `$$$"""..."""`, deploying schema `0001` through `DbUp` with an embedded script filter without string interpolation, and switching to `Async` methods in `BoardStartupTests.cs`.
- On the first `dotnet test` run, 2 tests checking a database without a `SchemaVersions` table failed (`SchemaDeploymentTests.OpenExisting_DatabaseWithoutSchemaVersions_ThrowsTooOldAndDoesNotCreateTable` and `BoardStartupTests.Start_DatabaseWithoutSchemaVersions_ExitsWithCode2AndCreatesNothing`): `SqliteTrackingStore.VerifyExistingSchema` passed `expectedScripts` instead of `[]` to `DatabaseSchemaTooOldException`, which selected the message branch with the script list and no mention of `SchemaVersions`. After passing `[]` when `SchemaVersions` is absent, both tests passed.

## BLOCKED

none

## OUT_OF_SCOPE

- After the acceptance and review of `T0101`, the owner/lead will need a separate rollout window (stopping active sessions and boards `5180`/`5182`, backing up the live `state.db` files, publishing `server`, `board`, `hooks/anthropic-hook`, `hooks/anti-gravity-hook`, updating the installed copy `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\` and the hook configs, plus a decision on the previously uncommitted state and a live `TESTER` run on Claude Code and Antigravity). Within `T0101`, publication and changing installed files were not done because of the ticket constraints.

## IMPLEMENTED

- **Core and SQLite (`GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`):**
  - Added the migration script `src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql` with columns `CreatedByClient TEXT NULL` (length `1..64`, `[a-z0-9-]`) and `CreatedInSessionId TEXT NULL` (length `64`, `[0-9a-f]`). The file `0001_CreateSchema.sql` was not changed.
  - Extracted a shared format check `TrackingIdentifiers.IsValidSessionHash` and `TrackingIdentifiers.IsValidClient` (`src/GrayFactory.Tracking/TrackingIdentifiers.cs`), used in `CommandRunner`, `GetOrCreateTicket` and `HookArguments`.
  - Added `string? CreatedByClient = null` and `string? CreatedInSessionId = null` to `TicketRecord`. Added to `GetOrCreateTicket`: `string? CreatedByClient = null`, slug validation (`INVALID_ARGUMENT` on a format violation), writing `(CreatedByClient, SessionId)` only when a new ticket is created; when an existing ticket is returned, and in `CommitTicket` and `ChangeTicketState`, the creator fields do not change. `TicketIndexImporter` passes `null, null`.
  - Updated `TicketRow` (`Columns`, `ToRecord()`) and `SqliteTrackingTransaction` (`InsertNumberedTicket`, `InsertTicket`; `UpdateTicket` not changed).
  - Added the exception `DatabaseSchemaTooOldException` and the method `SqliteTrackingStore.OpenExisting(string databasePath)`: it does not create the database file, does not call `Deploy()` and does not change `journal_mode`, checks `SchemaVersions` without modifying the database and throws `DatabaseSchemaTooNewException` or `DatabaseSchemaTooOldException` on a schema mismatch (and `FileNotFoundException` if there is no file).
- **Board (`GrayFactory.Board`):**
  - `src/GrayFactory.Board/Program.cs` switched to `SqliteTrackingStore.OpenExisting(arguments.DatabasePath)` with handling of `DatabaseSchemaTooNewException`, `DatabaseSchemaTooOldException` and `SqliteException`/`InvalidOperationException`/`IOException` (message to `stderr`, exit code `2`). `BoardTicket.cs`, `board/src/` and the frontend were not changed.
- **MCP server (`GrayFactory.Mcp.Server`):**
  - Deleted `AgentIdArgument.cs`, added `HookCallIdentity.cs` and `HookArguments.cs` (`Read` + `StripFrom`). Implemented the strict paired fallback logic without `ClientInfo`: if the hook sent a valid `client`, `CLAUDE_CODE_SESSION_ID` is not used even with `sessionHash: null`; if no valid `client` came, then with a non-empty `CLAUDE_CODE_SESSION_ID` the pair `("claude-code", sha256(env))` is used, otherwise `(null, null)`. Invalid `client` and `sessionHash` turn into `null` and are not written to `calls/*.jsonl`.
  - `ToolCallFilter` and `CallJournal` (`CallLine`, `Append`): the fields `agentId`, `client`, `sessionHash` are cleaned from the `loggedArguments` copy (including `LEAD_REQUIRED` refusals and invalid values), and the effective `client` and `sessionHash` are written into `CallLine`.
  - `TrackingLeadTools` and `ProbeTool` receive `RequestContext<CallToolRequestParams>` without `AsyncLocal` and call the shared function `HookArguments.Read`. `TrackingLeadTools` passes the effective `sessionHash` to all 5 core commands and the effective `client` to `GetOrCreateTicket`.
  - `TicketView` got the fields `CreatedByClient` and `CreatedInSessionId`. In `ProbeResult` and `ProbeTool`, `ClaudeCodeSessionId` is completely replaced by `Client` and `SessionHash`. Updated the descriptions of `probe` and `show_ticket` in `ServerOptions.cs`.
- **Two C# hooks and the Antigravity plugin directory (`hooks/`, `plugins/antigravity/`):**
  - The project for Claude Code was moved from `src/GrayFactory.Mcp.Hook/` to `hooks/anthropic-hook/`, keeping the name `GrayFactory.Mcp.Hook.csproj`. `AgentIdHook` reads `session_id` (missing/`null`/`""` → `sessionHash: null`; not a string → error and exit code `1`; non-empty string → 64-hex SHA-256 UTF-8) and forcibly overwrites `agentId`, `client: "claude-code"`, `sessionHash` in `updatedInput`.
  - Created a new C# project `hooks/anti-gravity-hook/GrayFactory.AntiGravityHook.csproj` (BCL only, no NuGet packages) with the class `PreToolUseHook`: a single list of 12 server tools in `GrayFactoryTools`, a `call_mcp_tool` match only with `ServerName` matching `/(?:^|[_-])gray-factory$/` and `ToolName` from the list (overwriting `agentId: "main"`, `client: "antigravity"`, `sessionHash` in `overwrite.Arguments`), a direct call only when there is a `gray-factory` segment by `/(?:^|[_-])gray-factory[_-]+([a-z_]+)$/` and a name from the list (no firing on bare names or other servers), handling a missing/empty/non-string `conversationId` as `sessionHash: null`, forced overwriting of forged fields, `{"decision":"allow"}` without `overwrite` for other tools, and writing a `stdin` parse error to `stderr` (without the raw `conversationId`) with output `{"decision":"allow"}` and code `0`.
  - Only `plugin.json`, `hooks.example.json` (matcher `"^call_mcp_tool$|gray-factory"`, placeholder `D:/path/to/anti-gravity-hook/GrayFactory.AntiGravityHook.exe`, without duplicating the tool list) and `mcp_config.example.json` (with path placeholders) were placed in `plugins/antigravity/`. No JS `.mjs` files were created in the repository.
  - Added to `GrayFactory.Mcp.slnx` the folder `/hooks/` (`hooks/anthropic-hook/GrayFactory.Mcp.Hook.csproj`, `hooks/anti-gravity-hook/GrayFactory.AntiGravityHook.csproj`) and a new test project `tests/GrayFactory.AntiGravityHook.Tests/GrayFactory.AntiGravityHook.Tests.csproj`; updated the reference in `tests/GrayFactory.Mcp.Hook.Tests/GrayFactory.Mcp.Hook.Tests.csproj` and the `README.md` documentation.
- **Shared SHA-256 test vector (checked in `AgentIdHookTests.cs`, `HookProcessTests.cs`, `AntiGravityHookTests.cs`, `AntiGravityHookProcessTests.cs`):**
  - UTF-8 input: `"gray-factory-session-\u0442\u0435\u0441\u0442-é-01"`
  - Expected 64-hex SHA-256 (lowercase): `96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f`

## FACTS

### Delivered

- `GrayFactory.Tracking.Sqlite`: DbUp migration `0002_AddTicketCreatorSession.sql` and the `OpenExisting` mode without migrations with the exception `DatabaseSchemaTooOldException`.
- `GrayFactory.Board`: startup through `OpenExisting` with exit code `2` on a schema older or newer than expected (confirmed by the process tests `BoardStartupTests`, including on schema `0001` without changing `SchemaVersions` or the bytes of the database file).
- `GrayFactory.Mcp.Server`: single pure handling of the hidden hook fields through `RequestContext` without `AsyncLocal`, paired fallback to `CLAUDE_CODE_SESSION_ID`, end-to-end writing into `Tickets` / `Tasks` / `Journal` / `CallJournal`, updated contract of `probe` (`client`, `sessionHash`) and `TicketView` (`createdByClient`, `createdInSessionId`).
- `hooks/anthropic-hook/` and `hooks/anti-gravity-hook/` + `plugins/antigravity/` + the tests `GrayFactory.Mcp.Hook.Tests` and `GrayFactory.AntiGravityHook.Tests` with a shared SHA-256 test vector.

### Files

- Changed in the root and `src/`:
  - `GrayFactory.Mcp.slnx` — moving `GrayFactory.Mcp.Hook` into `/hooks/`, adding `GrayFactory.AntiGravityHook` and `GrayFactory.AntiGravityHook.Tests`.
  - `README.md` — bringing up to date the schema `0002`, the migration rules (`Server` vs `Board`), `probe`, `TicketView`, `CallJournal`, both C# hooks and `plugins/antigravity/`.
  - `src/GrayFactory.Tracking/TrackingIdentifiers.cs` (new) — validators of the client slug and the 64-hex SHA-256.
  - `src/GrayFactory.Tracking/CommandRunner.cs` — uses `TrackingIdentifiers.IsValidSessionHash`.
  - `src/GrayFactory.Tracking/TicketRecord.cs` — fields `CreatedByClient`, `CreatedInSessionId`.
  - `src/GrayFactory.Tracking/GetOrCreateTicket.cs` — parameter `CreatedByClient`, slug validation, creator written only on creation.
  - `src/GrayFactory.Tracking/TicketIndexImporter.cs` — explicit passing of `null, null` for imported tickets.
  - `src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql` (new) — DbUp migration.
  - `src/GrayFactory.Tracking.Sqlite/DatabaseSchemaTooOldException.cs` (new) — exception for an outdated/uninitialized schema.
  - `src/GrayFactory.Tracking.Sqlite/TicketRow.cs` — mapping of `CreatedByClient`, `CreatedInSessionId`.
  - `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs` — writing `CreatedByClient`, `CreatedInSessionId` in `InsertTicket` and `InsertNumberedTicket`.
  - `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — `OpenExisting` added.
  - `src/GrayFactory.Board/Program.cs` — switch to `OpenExisting` and handling of `DatabaseSchemaTooOldException` / `DatabaseSchemaTooNewException` / `IOException`.
  - `src/GrayFactory.Mcp.Server/AgentIdArgument.cs` (deleted).
  - `src/GrayFactory.Mcp.Server/HookCallIdentity.cs` (new) — DTO `(AgentId, Client, SessionHash)`.
  - `src/GrayFactory.Mcp.Server/HookArguments.cs` (new) — shared function for reading/validating the hidden fields and cleaning the arguments.
  - `src/GrayFactory.Mcp.Server/CallJournal.cs` — `Client` added to `CallLine` and `Append`.
  - `src/GrayFactory.Mcp.Server/ToolCallFilter.cs` — cleanup of `agentId`, `client`, `sessionHash` and writing `Client`/`SessionHash` into the call journal.
  - `src/GrayFactory.Mcp.Server/ProbeResult.cs` — replacement of `ClaudeCodeSessionId` with `Client` and `SessionHash`.
  - `src/GrayFactory.Mcp.Server/ProbeTool.cs` — reading `(Client, SessionHash, AgentId)` through `HookArguments.Read`.
  - `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs` — receiving `RequestContext<CallToolRequestParams>` and passing the effective `SessionHash` and `Client` to the core commands.
  - `src/GrayFactory.Mcp.Server/TicketView.cs` — fields `CreatedByClient`, `CreatedInSessionId`.
  - `src/GrayFactory.Mcp.Server/ServerOptions.cs` — updated descriptions of `probe` and `show_ticket`.
- Moved / created in `hooks/` and `plugins/`:
  - `src/GrayFactory.Mcp.Hook/{AgentIdHook.cs, Program.cs, GrayFactory.Mcp.Hook.csproj}` (removed from `src/`).
  - `hooks/anthropic-hook/{GrayFactory.Mcp.Hook.csproj, Program.cs, AgentIdHook.cs}` (moved and updated for `sessionHash` and `client`).
  - `hooks/anti-gravity-hook/{GrayFactory.AntiGravityHook.csproj, Program.cs, PreToolUseHook.cs}` (new C# hook for Antigravity).
  - `plugins/antigravity/{plugin.json, hooks.example.json, mcp_config.example.json}` (new template/example plugin files without `.mjs`).
- Changed and added in `tests/`:
  - `tests/GrayFactory.Tracking.Tests/{SchemaDeploymentTests.cs, DatabaseConstraintTests.cs, TicketCommandTests.cs, TicketIndexImporterTests.cs}`.
  - `tests/GrayFactory.Board.Tests/BoardStartupTests.cs` (new).
  - `tests/GrayFactory.Mcp.Server.Tests/{ServerHarness.cs, ToolCatalogTests.cs, ProbeToolTests.cs, TrackingToolsTests.cs, CallJournalTests.cs, ServerStartupTests.cs}`.
  - `tests/GrayFactory.Mcp.Hook.Tests/{GrayFactory.Mcp.Hook.Tests.csproj, AgentIdHookTests.cs, HookProcessTests.cs}`.
  - `tests/GrayFactory.AntiGravityHook.Tests/{GrayFactory.AntiGravityHook.Tests.csproj, AntiGravityHookTests.cs, AntiGravityHookProcessTests.cs}` (new test project).

### ChecksRun

All checks were run after the final code edit, with the environment variable `$env:NUGET_PACKAGES = "runtime/BUILD/nuget/"` set:

1. `dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release`
   - Result: `Build succeeded. 0 Warning(s) 0 Error(s)` (exit code `0`).
2. `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build`
   - Result (all 464 tests green, exit code `0`):
     - `GrayFactory.Mcp.Hook.Tests.dll`: `Passed: 29, Failed: 0, Skipped: 0, Total: 29`
     - `GrayFactory.AntiGravityHook.Tests.dll`: `Passed: 44, Failed: 0, Skipped: 0, Total: 44`
     - `GrayFactory.Board.Tests.dll`: `Passed: 104, Failed: 0, Skipped: 0, Total: 104` (including `BoardStartupTests` on the old schema `0001` and on a schema newer than `0002` without changing `SchemaVersions` or the database file)
     - `GrayFactory.Tracking.Tests.dll`: `Passed: 197, Failed: 0, Skipped: 0, Total: 197` (including the `0001 -> 0002` migration on a database with data and the `OpenExisting` tests)
     - `GrayFactory.Mcp.Server.Tests.dll`: `Passed: 90, Failed: 0, Skipped: 0, Total: 90`
3. `npm --prefix gray-factory-mcp\board test`
   - Result: `tests 29, pass 29, fail 0, skipped 0` (exit code `0`).
4. `node --test gray-factory-mcp\plugins\antigravity\agent-id-hook.test.mjs`
   - Not run: under the owner's urgent update of the requirements the JS hook and `agent-id-hook.test.mjs` were cancelled; instead the C# hook `hooks/anti-gravity-hook` and its 44 tests in `GrayFactory.AntiGravityHook.Tests` were implemented (including the shared SHA-256 vector and the check of `stderr` on a `stdin` parse error).
5. `git -C gray-factory-mcp status -s`
   - Shows only the expected changes in `GrayFactory.Mcp.slnx`, `README.md`, `src/`, `hooks/`, `plugins/` and `tests/`.
6. `git -C D:\.DEV\gray-factory status -s`
   - Empty (the rules repository is untouched).

## JUDGMENT

### IssuesAndRisks

- A live check in real clients (Claude Code CLI/Desktop and Antigravity 2.0/IDE with the `GrayFactory.AntiGravityHook.exe` binary) was not done within `T0101` — this is the job of the `TESTER` stage after the builds are published.
- Until the rollout into `D:\.DEV\gray-factory-2\` and the update of the installed Antigravity plugin, the installed copies work under the old contract; after the server applies migration `0002`, the old `GrayFactory.Mcp.Server` and `GrayFactory.Board` binaries will reject the database with `DatabaseSchemaTooNewException` on a new launch.

### FollowUp

- `REVIEWER`: check the diff over all changes of ticket `T0101` (including the rebuild of both hooks in C# in `hooks/` and the move of the plugin into `plugins/antigravity/`).
- `LEAD` / owner: after review acceptance, plan an atomic publication window (`server`, `board`, `hooks/anthropic-hook`, `hooks/anti-gravity-hook`, update of the installed plugin and hook configs with a backup of the live `state.db` files beforehand) and assign `TESTER` a live check of `probe`, `get_or_create_ticket` and `calls/*.jsonl` in both clients.
