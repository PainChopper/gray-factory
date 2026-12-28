# `T0102` — Review of ticket creator client and session tracking and two C# hooks (T0101)

Role: `REVIEWER`
Task: `6`
SourceTicket: `MAIL/REVIEWER/IN/T0102_20261215-1648_REVIEWER_ticket-creator-session-review.md`

## Summary

- Did a full review of the uncommitted changes of ticket `T0101` in `gray-factory-mcp` from HEAD `9f2ce47`: DbUp migration `0002`, the ban on migrations and `SqliteTrackingStore.OpenExisting` in `GrayFactory.Board`, parsing and cleanup of the hidden hook arguments through `RequestContext` without `AsyncLocal` in `GrayFactory.Mcp.Server`, both C# hooks in `hooks/anthropic-hook/` and `hooks/anti-gravity-hook/`, the `plugins/antigravity/` templates, the `README.md` documentation and the automated tests in all five test projects.
- Verdict: **APPROVED** — no defects that must be fixed were found, the implementation matches the `T0101` task statement (taking into account the update of the owner's requirements to two C# hooks without `.mjs`) and the `review-csharp.md` rules.
- The control run of `dotnet build`, `dotnet test` and `npm --prefix board test` was not done by the reviewer: by agreement with `LEAD` the run requirement of `T0102` was dropped as contradicting the prohibitions of `rules/reviewer.md` (lines 16–17) in the absence of the owner's explicit permission; the conclusions on tests and build rest on a full reading of the diff, source code, tests and the run results from the `T0101` report.
- 4 optional recommendations are recorded in `Recommendations` (the `SqliteOpenMode.ReadWrite` mode in `OpenExisting`, behavior with an invalid non-empty `client` and `CLAUDE_CODE_SESSION_ID` set, synchronization of the list of 12 tools between `ServerOptions.cs` and `PreToolUseHook.cs`, isolating `JsonException.Message` on a `stdin` parse error).
- Next step: an independent control run and a live check on the Claude Code and Antigravity clients by the `TESTER` stage, then a rollout window with backup of the live `state.db` files.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The changes of ticket `T0101` in the `gray-factory-mcp` working copy (from commit `9f2ce47`) **can be accepted (`APPROVED`)**:

- The schema and core (`0002_AddTicketCreatorSession.sql`, `0001_CreateSchema.sql` unchanged, `TrackingIdentifiers`, `TicketRecord`, `GetOrCreateTicket`, `TicketIndexImporter`, `TicketRow`, `SqliteTrackingTransaction`) correctly implement writing `CreatedByClient` and `CreatedInSessionId` once when a new ticket is created, the immutability of these fields on repeated calls and state changes, `NULL` for old and imported tickets, and a full match between the validators in C# and the SQLite `CHECK`.
- `SqliteTrackingStore.OpenExisting` and `src/GrayFactory.Board/Program.cs` guarantee no creation of the database file, no migrations, unchanged `journal_mode`, `SchemaVersions` and database file bytes on an old, newer than expected or uninitialized schema (exit with code `2` and a message to `stderr`), and `board/src/` stayed untouched.
- `GrayFactory.Mcp.Server` (`HookCallIdentity`, `HookArguments`, `ToolCallFilter`, `CallJournal`, `ProbeResult`, `ProbeTool`, `TrackingLeadTools`, `TicketView`, `ServerOptions`) works through `RequestContext<CallToolRequestParams>` without `AsyncLocal` and without exposing the hidden arguments in `inputSchema`, correctly applies the paired fallback to `CLAUDE_CODE_SESSION_ID` without `ClientInfo`, removes `agentId`, `client`, `sessionHash` from `arguments` in `calls/*.jsonl` (including `LEAD_REQUIRED` refusals and invalid values) and completely replaces `claudeCodeSessionId` with `client` and `sessionHash` in `probe`.
- Both C# hooks (`hooks/anthropic-hook/` and `hooks/anti-gravity-hook/`) and `plugins/antigravity/` match the owner's updated decision: they use only the BCL without new dependencies, keep a single list of 12 tools in `PreToolUseHook.cs` in exact correspondence with `ServerOptions.cs`, protect other servers and bare names, forcibly overwrite forged hidden fields, contain no `.mjs` or local machine paths, write a `stdin` parse error to `stderr` without leaking `conversationId` with `{"decision":"allow"}` and code `0` (Antigravity) and check a single UTF-8 SHA-256 test vector (`96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f`).

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- The task statement of the review ticket `runtime\MAIL\REVIEWER\IN\T0102_20261215-1648_REVIEWER_ticket-creator-session-review.md`.
- The original task statement of the coder ticket `runtime\MAIL\CODER\IN\T0101_20261215-1628_CODER_ticket-creator-session.md`, the analysis `runtime\MAIL\ANALYST\OUT\T0098_20261215-1558_ANALYST_ticket-creator-session_report.md` and the assignee's report `runtime\MAIL\CODER\OUT\T0101_20261215-1628_CODER_ticket-creator-session_report.md`.
- Rules and documentation: `D:\.DEV\gray-factory\router.md`, `D:\.DEV\gray-factory\principles.md`, `D:\.DEV\gray-factory\rules\common.md`, `D:\.DEV\gray-factory\rules\reviewer.md`, `D:\.DEV\gray-factory\rules\review-csharp.md`, `D:\.DEV\gray-factory\templates\review-report.md`, `gray-factory-mcp\AGENTS.md`.
- The state of the `gray-factory-mcp` working copy relative to `HEAD` (`9f2ce47`) through `git status -uall -s`, `git diff HEAD`, `git show 9f2ce47:src/GrayFactory.Mcp.Hook/Program.cs` and a full reading of all changed and new files in `src/`, `hooks/`, `plugins/`, `tests/`, `GrayFactory.Mcp.slnx`, `README.md`.
- A check of the state of the rules repository `D:\.DEV\gray-factory` through `git status -s` (clean) and an independent recalculation of the SHA-256 of the UTF-8 string `"gray-factory-session-\u0442\u0435\u0441\u0442-é-01"` with .NET (`96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f`).

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Migration `0002` and `0001` unchanged | `src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql:1-4`, `0001_CreateSchema.sql:1-64`, `GrayFactory.Tracking.Sqlite.csproj:21` | Nullable columns `CreatedByClient` and `CreatedInSessionId` with `CHECK` constraints (`NOT GLOB '*[^a-z0-9-]*'` and `NOT GLOB '*[^0-9a-f]*'`) added; `0001` not changed | met |
| Creator written once, validation and importer | `src/GrayFactory.Tracking/{TrackingIdentifiers.cs:4-18, CommandRunner.cs:43-47, TicketRecord.cs:20-32, GetOrCreateTicket.cs:23-60, TicketIndexImporter.cs:165}`, `src/GrayFactory.Tracking.Sqlite/{TicketRow.cs:4-25, SqliteTrackingTransaction.cs:47-140}` | `GetOrCreateTicket` validates `CreatedByClient`, writes the pair only on `InsertTicket`; a repeated call, `CommitTicket`, `ChangeTicketState`, `UpdateTicket` do not change the creator fields; the importer writes `(null, null)` | met |
| `OpenExisting` and the ban on migrations in `GrayFactory.Board` | `src/GrayFactory.Tracking.Sqlite/{SqliteTrackingStore.cs:61-79,201-228, DatabaseSchemaTooOldException.cs:7-12}`, `src/GrayFactory.Board/Program.cs:14-25`, `tests/GrayFactory.Board.Tests/BoardStartupTests.cs:21-100`, `git diff HEAD -- board/` | `OpenExisting` does not create the file, does not call `Deploy()` or `SwitchToWriteAheadLog()`, does only two `SELECT`s, throws `DatabaseSchemaTooOldException` / `DatabaseSchemaTooNewException` without editing `SchemaVersions` or `journal_mode`; `Board` exits with code `2` and a message to `stderr`; `board/src/` is not affected | met |
| Hidden hook fields through `RequestContext` without `AsyncLocal`, paired fallback and `CallJournal` | `src/GrayFactory.Mcp.Server/{HookCallIdentity.cs:7, HookArguments.cs:28-65, ToolCallFilter.cs:26-62, CallJournal.cs:32-63, TrackingLeadTools.cs:17-82, ProbeResult.cs:8, ProbeTool.cs:10-14, ServerOptions.cs:27-100}`, search for `AsyncLocal` | `AsyncLocal` is absent; `Read` reads and validates `(agentId, client, sessionHash)` without `ClientInfo` and with a valid `client` does not take `CLAUDE_CODE_SESSION_ID`; with a missing/invalid `client` the pair `("claude-code", startupSessionHash)` or `(null, null)` is used; `StripFrom` unconditionally removes all 3 keys from the copy for `CallJournal` (incl. `LEAD_REQUIRED` and invalid values); `ProbeResult` uses `client` and `sessionHash` without `claudeCodeSessionId`; `ToolCatalogTests.cs:80-91` checks that the hidden fields are absent from `inputSchema` | met |
| Claude Code C# hook (`hooks/anthropic-hook`) | `hooks/anthropic-hook/{GrayFactory.Mcp.Hook.csproj, Program.cs:1-15, AgentIdHook.cs:13-135}`, `GrayFactory.Mcp.slnx:2-5`, `tests/GrayFactory.Mcp.Hook.Tests/{AgentIdHookTests.cs:9-118, HookProcessTests.cs:13-42}` | Moved from `src/`, without NuGet dependencies; missing/`null`/`""` `session_id` → `sessionHash: null`, not a string → error to `stderr` and code `1`, string → UTF-8 SHA-256; forcibly overwrites `agentId`, `client: "claude-code"`, `sessionHash` in `updatedInput` | met |
| Antigravity C# hook (`hooks/anti-gravity-hook`) and `plugins/antigravity/` | `hooks/anti-gravity-hook/{GrayFactory.AntiGravityHook.csproj, Program.cs:1-30, PreToolUseHook.cs:15-149}`, `plugins/antigravity/{plugin.json, hooks.example.json, mcp_config.example.json}`, `tests/GrayFactory.AntiGravityHook.Tests/{AntiGravityHookTests.cs:8-260, AntiGravityHookProcessTests.cs:12-92}` | BCL only; the single list of 12 tools in `PreToolUseHook.cs:27-42` matches `ServerOptions.cs:27-100` and is not duplicated in `hooks.example.json`; `call_mcp_tool` and the direct call are protected from other servers and bare names; forged fields are overwritten; an invalid/non-string `conversationId` → `null`; `stdin` parse errors go to `stderr` without the raw `conversationId` with `{"decision":"allow"}` and code `0`; `plugins/antigravity/` has only 3 template files without `.mjs` or local paths | met |
| Shared SHA-256 vector | `tests/GrayFactory.Mcp.Hook.Tests/AgentIdHookTests.cs:9-10`, `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs:8-9`, independent SHA-256 recalculation | The input `"gray-factory-session-\u0442\u0435\u0441\u0442-é-01"` and the hash `"96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f"` are identical in both test suites and mathematically exact | met |
| Compliance with `review-csharp.md`, `AGENTS.md`, `README.md` and no new dependencies | All `.csproj`, `README.md:1-274`, `rg` checks over `src/`, `hooks/`, `tests/` | No violations of `review-csharp.md` (type structure, `Program.cs`, resources, asynchrony, exceptions, tests, no suppressed diagnostics or secrets); no new NuGet/npm dependencies; `README.md` brought up to date | met |
| Ban on editing code and external directories/databases | `git status -s` in `gray-factory-mcp` and `gray-factory`, constraints of `T0102` | The source code, `D:\.DEV\gray-factory`, `D:\.DEV\gray-factory-2`, `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\`, the live `state.db` files and boards `5180`/`5182` were not touched | met |
| Control run of the build and tests (`dotnet build`, `dotnet test`, `npm --prefix board test`) | `D:\.DEV\gray-factory\rules\reviewer.md:16-17`, agreement with `LEAD`, report `T0101` (`ChecksRun`) | Under the direct prohibition of `rules/reviewer.md`, without the owner's explicit permission, the reviewer did not run them (dropped by `LEAD`); `T0101` records `0 Warning(s)`, `0 Error(s)`, 464/464 .NET tests and 29/29 JS tests | not checked |

### Recommendations

- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:75` — `OpenExisting` opens the connection with `SqliteOpenMode.ReadWrite`, although `GrayFactory.Board` uses the store only as `ITrackingReader`. When working with a WAL database next to a running MCP server the `ReadWrite` mode is practical (it allows `-wal`/`-shm` to be read correctly), but when trying to open a read-only database file without write permission, the open will fail with `SqliteException`; if support for read-only media is needed, this trade-off is worth noting in the documentation, or `ReadOnly` can be tried.
- `src/GrayFactory.Mcp.Server/HookArguments.cs:31-43` — currently, when the hook passes an invalid non-empty `client` (for example `"BAD_CLIENT"`) and `CLAUDE_CODE_SESSION_ID` is present, the server moves to the paired fallback `("claude-code", startupSessionHash)`. This is safe when running in Claude Code and is explicitly covered by tests (`ProbeToolTests.cs:113`, `TrackingToolsTests.cs:383-392`), but if it is ever necessary to strictly distinguish "missing `client` (old hook)" from "invalid `client` sent (broken new hook)", the branching should be refined so that an invalid non-empty `client` returns `(agentId, null, null)` without consulting `startupSessionHash`.
- `hooks/anti-gravity-hook/PreToolUseHook.cs:27-42` and `src/GrayFactory.Mcp.Server/ServerOptions.cs:27-100` — the list of 12 server tools is currently maintained by hand in two independent places (since the hook project does not reference the server). It makes sense to add to one of the test projects (or as a paired list in `ServerStartupTests` / a reminder comment in `ServerOptions.cs`) an automatic check that the list is in sync, so that when a 13th tool is added nobody forgets to update `PreToolUseHook.GrayFactoryTools`.
- `hooks/anti-gravity-hook/PreToolUseHook.cs:57-61` — the parse error message includes `exception.Message` from `System.Text.Json`. With an ordinary truncation or invalid JSON token the raw `conversationId` does not get into the error, but with a rare syntax defect inside the escape sequence of `conversationId` itself, `JsonReaderException.Message` can quote the offending character; for a full guarantee it is enough to build the error only from `exception.Path`, `LineNumber` and `BytePositionInLine` (or static text).

### FollowUp

- `TESTER`: do an independent control run of the build and tests (`dotnet build GrayFactory.Mcp.slnx -c Release`, `dotnet test GrayFactory.Mcp.slnx -c Release --no-build`, `npm --prefix board test`), and after the builds are published do a live check of `probe`, `get_or_create_ticket`, `show_ticket` and `calls/*.jsonl` in both clients (Claude Code CLI/Desktop and Antigravity).
- `LEAD` / owner: after acceptance and the `TESTER` stage, plan an atomic deployment window (stopping active sessions and boards `5180`/`5182`, backup of the live `state.db` files, publishing `GrayFactory.Mcp.Server`, `GrayFactory.Board`, `hooks/anthropic-hook`, `hooks/anti-gravity-hook` and updating the installed copy of the Antigravity plugin).
