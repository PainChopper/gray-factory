# `T0098` — Design of tracking the client and session of the ticket creator

Role: `ANALYST`
Task: `6`
SourceTicket: `MAIL/ANALYST/IN/T0098_20261215-1558_ANALYST_ticket-creator-session.md`

## Summary

- Checked the `gray-factory-mcp` codebase, early reports/plans (`T0005`–`T0073`, `P0`–`P4`), the Antigravity plugin `.agents/plugins/gray-factory-lab/`, the `agy-customizations` documentation, the Claude Code documentation and the `calls/*.jsonl` journals.
- In **Antigravity** there is no session variable at the level of the MCP server process, and one and the same server process (`PID 12192` in `calls/20261215T032731Z_12192.jsonl`) is reused by different chats (the morning one 03:28Z–06:46Z and the evening one 18:58Z). The only reliable source of `client` and `session` in Antigravity is the per-call `PreToolUse` hook `agent-id-hook.mjs` (`conversationId` from `stdin`).
- In **Claude Code** `CLAUDE_CODE_SESSION_ID` is in the server environment at startup (one process per CLI process), but it diverges from the real session after `--continue` / `/clear`, whereas the `PreToolUse` hook `GrayFactory.Mcp.Hook` gets the current `session_id` on every tool call (and is already mandatory for all mutating calls).
- SHA-256 (lowercase hex, 64 characters) was introduced from the start (`P0`, `T0005`, `T0006`, `T0008`, `README.md`) so that raw chat/session identifiers are never stored in the database, returned in responses or written to logs.
- **Option 1 is recommended:** two nullable columns in `Tickets` (`CreatedByClient` and `CreatedInSessionId` with a 64-character SHA-256), two matching fields in `TicketView`, a single way of passing them through hidden arguments from both `PreToolUse` hooks (the hook computes the SHA-256 itself and overwrites the fields, ruling out forgery by the model) with a fallback to `CLAUDE_CODE_SESSION_ID` from env, and end-to-end substitution of the effective `sessionHash` (and `client`) into `Tasks.ClaimedInSessionId`, `Journal.SessionId`, `CallJournal` and `probe`.
- **Critical risk of DbUp migration `0002`:** `SqliteTrackingStore.Open()` checks `SchemaVersions` when any binary starts; as soon as the new server or board applies `0002`, any **new launch of an old** `GrayFactory.Mcp.Server.exe` or `GrayFactory.Board.exe` will crash with `DatabaseSchemaTooNewException` (exit code 2). Since `D:\.DEV\gray-factory-2\` is shared by `lab`, `cryptan-one` and `ingestion-lab`, `server/`, `hook/` and `board/` must be updated atomically in a window when all active sessions and boards are stopped (with a backup of `state.db` beforehand and with the uncommitted `T0097` in the board preserved).
- The owner's decisions on 5 questions are needed (field format, end-to-end fix of `null` in `Tasks`/`Journal`/`CallJournal`, updating `GrayFactory.Mcp.Hook`, the constraint on `CreatedByClient`, the fate of `T0097` and `BoardTicket`) before a `CODER` ticket is issued.

## FAILED

- The first overall file listing of `D:\.DEV\gray-factory` and `gray-factory-mcp` was truncated by output length because of the `.git`, `.claude/worktrees` and `node_modules` subdirectories; the listing was repeated in a targeted way without `bin`/`obj`/`node_modules`.
- An `rg` search over paths with the mask `HANDOFF*.md` returned a Windows path syntax error (`os error 123`), after which `HANDOFF.md` was read directly with `read_file`. The truncated partial `rg` outputs for `src/` and `tests/` were read to the end with targeted filters. The failures did not affect the completeness of the conclusions.

## BLOCKED

none

## OUT_OF_SCOPE

- **Uncommitted `T0097` in `gray-factory-mcp/board/src/`:** at the time of the analysis, 5 board files in the `gray-factory-mcp` working copy (`App.tsx`, `TaskDetail.tsx`, `TicketTreeView.tsx`, `styles.css`, `TaskDetail.stories.tsx`) are not committed to `main` (`3c829d9`), while the published board `D:\.DEV\gray-factory-2\board\` is already built with `T0097` (`15.12.2026 15:55`). If `GrayFactory.Board` is rebuilt from a clean clone of `3c829d9` for compatibility with migration `0002`, the `T0097` functionality (`Full screen`) will be lost unless `T0097` is committed beforehand or the board is published from the working copy.
- **Outdated published `server/` and `hook/` in `D:\.DEV\gray-factory-2\`:** the binaries were built on `14.12.2026 16:20` (commit `73e389d`), while `main` already contains `bb9b42e` (`--import-index` with tasks). The update for T0098 will also carry `bb9b42e` into the publication.
- **Subagents in the Antigravity plugin:** `agent-id-hook.mjs` hard-codes `agentId: "main"`, because the documentation `agy-customizations/docs/hooks.md` does not describe `agent_id` / `agent_type` fields for subagents (although every subagent in Antigravity gets its own `conversationId`). Separating the rights of lead and subagents in Antigravity remains a separate task.
- **Showing client and session in the board UI (`board/src/`):** adding client and session badges/tooltips to the ticket card on the React board is better moved into a separate board ticket once the backend is ready.
- **Client in `Tasks` and `Journal`:** right now `Tasks` has only `ClaimedInSessionId`, and `Journal` only `SessionId`. If the owner later needs to know which client took a task or performed an action, that will require adding `ClaimedByClient` / `Client` (it can be done in the same migration `0002` by a separate decision, but it goes beyond the T0098 task statement about the `Tickets` table).

## CONCLUSIVE

- **Sources of client and session in Antigravity:** the MCP server process gets no session variable from Antigravity and is **shared between different conversations** (`20261215T032731Z_12192.jsonl`: one `PID 12192` served two different sessions with `sessionHash: null`). The conversation identifier `conversationId` is passed only per call in the `stdin` of the `PreToolUse` hook (`agy-customizations/docs/hooks.md:162-175`). So passing it through the `agent-id-hook.mjs` hook is the only working way for Antigravity.
- **Sources of client and session in Claude Code:** `CLAUDE_CODE_SESSION_ID` is passed in the env of the MCP server process, but is not updated on `--continue` / `/clear` within the process (`T0008`, `T0015`). Meanwhile the `PreToolUse` hook gets the current `session_id` on every call, and the `GrayFactory.Mcp.Hook` hook is already mandatory for all mutating tools (`ToolCallFilter.cs:32`).
- **Reason for SHA-256:** introduced since `P0` (`T0005`, `T0006`, `T0008`, `README.md:10-11`, `P2-model.md` decisions 19, 27) for privacy, so that raw chat identifiers are never written to the database, tool responses or call journals. The current schema (`0001_CreateSchema.sql:11-12, 55-56`) and `CommandRunner.cs:45` are standardized on a 64-character lowercase hex SHA-256.
- **Trust model:** the model cannot forge hidden fields (`agentId`, `client`, `sessionId`) if they are not declared in the tools' JSON `inputSchema`, and the `PreToolUse` hooks of both clients forcibly overwrite them on every call (by analogy with `agentId`, confirmed by `AgentIdHookTests.cs:40-49`, `T0023` and decision 62). Computing the SHA-256 directly inside the hook (rather than on the server) guarantees that the raw `session_id` / `conversationId` never leaves the client at all and does not end up in the JSON-RPC arguments.
- **Semantics of the field in `Tickets`:** the creator fields are filled once, when a new ticket is inserted in `GetOrCreateTicket` (`TicketRecord` / `InsertTicket`), stay `NULL` for old and imported (`TicketIndexImporter`) tickets and do not change on a repeated `GetOrCreateTicket`, `CommitTicket` or `ChangeTicketState`.
- **Compatibility with `GrayFactory.Board` and old binaries:** the current `GrayFactory.Board` uses `SqliteTrackingStore.Open()` (`Program.cs:14`) and an explicit column list `TicketRow.Columns`. Already running `Server` and `Board` processes will keep reading/writing the database migrated to `0002`, but any **new** launch of an old binary will crash at startup with `DatabaseSchemaTooNewException` (exit code 2). A safe rollout requires stopping all `Server` and `Board` processes that use `D:\.DEV\gray-factory-2\` and updating `server/`, `hook/` and `board/` at the same time, with a backup of `state.db` beforehand.

## INCONCLUSIVE

- **`UNCHECKED` — the value of `McpServer.ClientInfo` from Antigravity:** `context.Server?.ClientInfo` is neither read nor logged in the server code, and the documentation `agy-customizations/docs/mcp_servers.md` says nothing about which client name/version and protocol revision the Antigravity Language Server sends. Without a live check, `ClientInfo` can only be used as an optional fallback.
- **`UNCHECKED` — the actual `conversationId` payload in `agent-id-hook.mjs` for `call_mcp_tool` calls:** `agy-customizations/docs/hooks.md:166` documents `conversationId` as a common field of all hooks in all Antigravity interfaces (`antigravity/`, `antigravity-cli/`, `antigravity-ide/`), and the hook working is confirmed by `agentId` switching to `"main"` in `calls/20261215T032731Z_12192.jsonl:3`, but the `agent-id-hook.mjs` script itself currently does not read `conversationId` — a live `probe` test is needed after the hook is reworked.
- **`UNCHECKED` — the value of `session_id` in the Claude Code `PreToolUse` hook after `--continue` and `/clear`:** `T0015` checked `CLAUDE_CODE_SESSION_ID` in the server env (a mismatch with `session_id` from `stream-json` on `--continue` was recorded), but the contents of the `session_id` field on the `stdin` of the `PreToolUse` hook in the `--continue` and `/clear` scenarios were not tested separately.
- **`UNCHECKED` — `ClientInfo` of the Claude Desktop desktop application:** `P4.md:183` and `calls/20261215T001423Z_18748.jsonl` record that the desktop application worked with the same `GrayFactory.Mcp.Hook.exe`, but its `clientInfo.name` string was not recorded in the logs (`HYPOTHESIS`: through the hook both Claude interfaces are correctly marked as `claude-code`).
- **`UNCHECKED` — the current contents of `state.db` in `lab`, `cryptan-one` and `ingestion-lab`:** per the ticket constraints, the `state.db` files were not opened.

## FACTS

### Delivered

#### 1. Facts on the sources of client and session

| Property | Claude Code (CLI / Desktop) | Antigravity (2.0 / CLI / IDE) |
|---|---|---|
| **Lifecycle of the MCP server process** | One `GrayFactory.Mcp.Server.exe` process per client process (`T0015`, logs `calls/20261215T001423Z_18748.jsonl`, `9504.jsonl`, `22052.jsonl`: one `sessionHash` in each file). Subagents share the process and connection with the parent (`T0015`). | A shared long-lived process at the Language Server level (`docs/mcp_servers.md:50-51`). **Proven by the log `calls/20261215T032731Z_12192.jsonl`:** one process `PID 12192` served the morning chat `03:28Z–06:46Z` (lines 1–44) and the evening chat `18:58Z` (lines 45–49). |
| **Env of the MCP server process** | `CLAUDE_CODE_SESSION_ID`, `CLAUDECODE=1`, `CLAUDE_PROJECT_DIR` (`T0008`, `Program.cs:35`). After `--continue` and `/clear` `CLAUDE_CODE_SESSION_ID` remains the startup one (`T0008`, `T0015`). | No special session variables are passed (`mcp_config.json` contains only `command` and `args`; in `calls/20261215T032731Z_12192.jsonl` it is `sessionHash: null` everywhere). A static `env` section in `mcp_config.json` does not solve the problem because the process is shared. |
| **MCP `ClientInfo` (`_meta` / `initialize`)** | In CLI 2.1.346 (MCP revision `2026-07-28`) `_meta["io.modelcontextprotocol/clientInfo"]` = `claude-code` / `2.1.346` is passed (`T0015:83`). For the Desktop App — `UNCHECKED`. | The `ClientInfo` value is not read by the server and is not documented in `agy-customizations/docs/mcp_servers.md` (`UNCHECKED`). In any case it contains no session ID. |
| **`stdin` input to the `PreToolUse` hook** | Snake_case JSON (`T0021:65`, `AgentIdHookTests.cs:10`): `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`, `tool_name`, `tool_input`, `tool_use_id`, plus `agent_id`, `agent_type` for subagents. Wired up globally in `C:/Users/<user>/.claude/settings.json` (`P4.md:181`). | CamelCase JSON (`docs/hooks.md:160-175`, `195-209`): `conversationId`, `workspacePaths`, `transcriptPath`, `artifactDirectoryPath`, `modelName`, `lastUserInput`, `hookEventName`, `cwd`, `stepIdx`, `toolCall`. Wired up by the plugin `.agents/plugins/gray-factory-lab/` (`hooks.json:1-16`, `agent-id-hook.mjs:1-62`). |
| **Passing modified arguments out of the hook** | `hookSpecificOutput.updatedInput` replaces the arguments object completely (`AgentIdHook.cs:64-75`). On an error/exit code 1 the call still goes without `agentId` and is rejected by the server with `LEAD_REQUIRED`. | `overwrite` performs a shallow top-level merge into `toolCall.args` (`docs/hooks.md:230-234`): for `call_mcp_tool` the hook rebuilds `overwrite.Arguments`, for direct calls it passes the keys in `overwrite` (`agent-id-hook.mjs:29-52`). Errors in user/workspace hooks **fail open** (`docs/hooks.md:152-158, 473-475`), but without `agentId` the server will return `LEAD_REQUIRED`. |
| **What the hook knows about the client** | `GrayFactory.Mcp.Hook` (`AgentIdHook.cs`) itself is a Claude Code hook — the client is unambiguously `"claude-code"`. | `agent-id-hook.mjs` itself is part of the Antigravity plugin — the client is unambiguously `"antigravity"` (if needed, `artifactDirectoryPath` in `stdin` even distinguishes `antigravity/`, `antigravity-cli/`, `antigravity-ide/`). |

#### 2. Why SHA-256 was introduced and why the former `CreatedInSessionId` was removed

1. **Reason for introducing SHA-256:** the reports `T0005`, `T0006`, `T0008` and the contract `README.md:10-11` record a privacy requirement: raw session identifiers and the client environment must never be returned by tools, logged to journal files or stored in the database. `SHA-256` of the UTF-8 bytes in lowercase is used (64 hex characters).
2. **Consistency of the current schema (`0001_CreateSchema.sql`):**
   - `Tasks.ClaimedInSessionId` (`0001_CreateSchema.sql:11-12`): 64 lowercase hex (`length(...) = 64 AND ... NOT GLOB '*[^0-9a-f]*'`) or `NULL`.
   - `Journal.SessionId` (`0001_CreateSchema.sql:55-56`): the same 64 lowercase hex or `NULL`.
   - `CommandRunner.cs:44-48`: checks `sessionId` for length 64 and `char.IsAsciiHexDigitLower`, otherwise rejecting with code `INVALID_ARGUMENT`.
3. **Why `Tickets.CreatedInSessionId` was removed earlier and why it is needed again:**
   - In `P2-model.md` (decisions 19 and 27) the field `Tickets.CreatedInSessionId` was present, but by decision 54 (`T0054:14, 250-251`) it was removed before `0001_CreateSchema.sql` was implemented, because it was considered a duplicate of `Journal.SessionId` for the `CREATED` event.
   - In practice this left two gaps: (a) no MCP tool reads the `Journal` table, so through `show_ticket` / `list_tickets` you cannot see the session that created a ticket; (b) `Journal` has no client field (`claude-code` / `antigravity`), and for Antigravity `NULL` was written there.

#### 3. Trust model

- **Current protection mechanism (`AgentIdArgument.cs:6-24`, `ToolCallFilter.cs:26-36`, `ToolCatalogTests.cs:78-88`):** hidden fields are not declared in the tools' `inputSchema`, so the model does not see them; the `PreToolUse` hook forcibly overwrites these fields on every call (`AgentIdHookTests.cs:40-49`), and `ToolCallFilter` removes them before `arguments` are written to `CallJournal` (`ToolCallFilter.cs:29`).
- **How to apply it to `client` and `sessionId`:**
  1. Neither `client` nor `sessionId` is declared as a parameter of the MCP tools (a check is added to `ToolCatalogTests` that these fields are not in `InputSchema` either).
  2. The hooks `GrayFactory.Mcp.Hook` and `agent-id-hook.mjs` compute SHA-256 **on the hook side** (`.NET SHA256.HashData` and `node:crypto` `createHash('sha256')`) and forcibly overwrite the fields in `updatedInput` / `overwrite` (if the session identifier in the hook input is missing/empty, the hook sets `null` or explicitly deletes the key, so that the model cannot push through its own value in the call).
  3. Computing SHA-256 in the hook also protects against leaking the raw `conversationId` / `session_id`: according to `docs/hooks.md:245-248`, when `overwrite` fires, Antigravity adds a notice about the overwritten keys to the tool result, and over the JSON-RPC transport only the irreversible hash goes to the server anyway.
  4. If the hook did not fire (no `agentId == "main"`), `ToolCallFilter` already blocks all 5 mutating tools with code `LEAD_REQUIRED` before the core is reached (`ToolCallFilter.cs:32-36`). As a reminder, by decision 62 (`P2-model.md:232`) the environment is considered non-hostile (no protection is built against the model itself deliberately disabling the hook).
  5. **Fallback for the transition period or tests:** if the hook passed `agentId: "main"` but did not pass `sessionId` / `client` (for example, the old hook `73e389d` or a direct `ServerHarness` call in tests), the server can take `startupSessionHash` (from `CLAUDE_CODE_SESSION_ID`) and `ClientInfo?.Name` (if non-empty).

#### 4. Comparison of schema and contract design options

3 options were considered:

| Criterion | Option 1 (Recommended): 2 columns, full SHA-256, both hooks + end-to-end context | Option 2: 1 composite column (`<client>:<hash>`), `Tickets` only | Option 3: 2 columns, Antigravity hook only (in Claude — the previous env + `ClientInfo`) |
|---|---|---|---|
| **Columns in `Tickets`** | `CreatedByClient TEXT NULL` + `CreatedInSessionId TEXT NULL` (64 hex SHA-256) | `CreatedInSession TEXT NULL` (`"<client>:<12-hex>"` or `"<client>:<64-hex>"`) | `CreatedByClient TEXT NULL` + `CreatedInSessionId TEXT NULL` (64 hex SHA-256) |
| **Fields in `TicketView`** | `createdByClient`, `createdInSessionId` | `createdInSession` | `createdByClient`, `createdInSessionId` |
| **Source in Claude Code** | Hook `GrayFactory.Mcp.Hook` (`"claude-code"`, `sha256(session_id)`) + fallback to env `CLAUDE_CODE_SESSION_ID` | The same hook or env | Only env `CLAUDE_CODE_SESSION_ID` + MCP `ClientInfo` (`UNCHECKED` for Desktop) |
| **Source in Antigravity** | Hook `agent-id-hook.mjs` (`"antigravity"`, `sha256(conversationId)`) | Hook `agent-id-hook.mjs` | Hook `agent-id-hook.mjs` (`"antigravity"`, `sha256(conversationId)`) |
| **Closing `NULL` in `Tasks`, `Journal`, `CallJournal`, `probe` in Antigravity** | **Yes, right away** (through a common per-call context in `ToolCallFilter`) | **No** (with a short/composite format it is incompatible with the `CHECK` in `Tasks` and `Journal`) | Yes, if `sessionId` is passed from `agent-id-hook.mjs` |
| **SQL search and `JOIN` with `Tasks` / `Journal`** | Direct exact comparison `Tickets.CreatedInSessionId = Tasks.ClaimedInSessionId` and `Journal.SessionId` | Requires string parsing (`SUBSTR`/`LIKE`), with a short hash exact matching is lost | Direct exact comparison |
| **Handling partial data** | The client can be known while the session is unknown (`NULL`), and the other way round — without surrogate strings | Stubs like `"unknown:<hash>"` have to be glued together, or the known half is lost | As in Option 1 |
| **Behavior on `--continue` / `/clear` in Claude Code** | Uses the current `session_id` of the call (see `INCONCLUSIVE` on the live check) | Depends on the source | Inherits the known bug of `CLAUDE_CODE_SESSION_ID` diverging (`T0015`) |
| **Amount of edits beyond Option 3** | +~15 lines in `AgentIdHook.cs` and updating 2–3 hook tests | — | Saves ~15 lines at the price of two different mechanisms for the clients and a dependency on the `UNCHECKED` `ClientInfo` |

**Recommendation: Option 1.** It gives a single, predictable, normalized contract across the whole database schema (`Tasks`, `Tickets`, `Journal`, `CallJournal`), works through a single trusted channel (`PreToolUse` hooks with a fallback to env), needs no string parsing on the board or in SQL, resolves the `null` of the Antigravity session in all tables and logs at once, and costs only ~15 additional lines in `GrayFactory.Mcp.Hook`.

Details of the recommended contract (Option 1):
- **DDL of migration `0002_AddTicketCreatorSession.sql`:**
  ```sql
  ALTER TABLE Tickets ADD COLUMN CreatedByClient TEXT NULL
      CHECK (CreatedByClient IS NULL OR (length(CreatedByClient) BETWEEN 1 AND 64 AND CreatedByClient NOT GLOB '*[^a-z0-9-]*'));
  ALTER TABLE Tickets ADD COLUMN CreatedInSessionId TEXT NULL
      CHECK (CreatedInSessionId IS NULL OR (length(CreatedInSessionId) = 64 AND CreatedInSessionId NOT GLOB '*[^0-9a-f]*'));
  ```
- **JSON response `TicketView`:**
  - `createdByClient`: `"claude-code"` | `"antigravity"` | `null`
  - `createdInSessionId`: `"<64 lowercase hex>"` | `null`
  It appears automatically in all 4 ticket reading tools (`show_ticket`, `list_tickets`, `list_task_tickets`, `search_tickets`) and in 3 mutating responses (`get_or_create_ticket`, `commit_ticket`, `change_ticket_state`).
- **Hidden arguments from the hooks (not part of `InputSchema`, removed in `ToolCallFilter`):**
  - `agentId`: `"main"` | `<subagent_id>` (as now)
  - `client`: `"claude-code"` | `"antigravity"`
  - `sessionId`: `<64 lowercase hex SHA-256>` (or not passed / `null`, if the source ID is empty)
- **Passing inside the server:** `ToolCallFilter` computes `(effectiveClient, effectiveSessionHash)` and forwards them through a per-call context (`AsyncLocal<CallSession?>` or `RequestContext<CallToolRequestParams>`), so that `TrackingLeadTools`, `ProbeTool` and `CallJournal` get the current values of the call without changing the public signature of the `TrackingLeadTools` methods for MCP.

#### 5. Matrix of affected components and scope of the `CODER` ticket

| Component / File | What changes under Option 1 | Risk assessment / note |
|---|---|---|
| `src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql` (new) | `ALTER TABLE Tickets ADD COLUMN CreatedByClient ...`, `ADD COLUMN CreatedInSessionId ...` | Picked up automatically through `EmbeddedResource Include="Scripts\*.sql"` (`.csproj:21`). Do not touch `0001_CreateSchema.sql`. |
| `src/GrayFactory.Tracking.Sqlite/TicketRow.cs` | Add `CreatedByClient`, `CreatedInSessionId` to the record, `Columns` and `ToRecord()` | All 5 read methods in `SqliteTrackingStore`/`Transaction` use `TicketRow.Columns`. |
| `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs` | Write `CreatedByClient` and `CreatedInSessionId` in `InsertTicket` and `InsertNumberedTicket` | Do not change `UpdateTicket` — the creator fields are immutable. |
| `src/GrayFactory.Tracking/TicketRecord.cs` | Add `string? CreatedByClient = null, string? CreatedInSessionId = null` | Positional constructors in tests (`TicketCommandTests.cs`, `TicketIndexImporterTests.cs:494`) will need updating or default parameters. |
| `src/GrayFactory.Tracking/GetOrCreateTicket.cs` | Add `string? CreatedByClient = null` to the record; when inserting a new ticket pass `CreatedByClient` and `SessionId`; when an existing one is found, do not change them; check the format of `CreatedByClient` | Validation of `SessionId` already exists in `CommandRunner.cs:45`. `CommandContext.cs` does not have to change. |
| `src/GrayFactory.Tracking/TicketIndexImporter.cs` | In `ToTicket` (`:165`) create the `TicketRecord` with `CreatedByClient: null, CreatedInSessionId: null` | Imported tickets keep `NULL`. |
| `src/GrayFactory.Mcp.Server/AgentIdArgument.cs` (or a new `HookArguments.cs`) | Read `agentId`, `client` (slug), `sessionId` (a valid 64-hex SHA-256), do not declare them in the schema | Protection: drop an invalid `client`/`sessionId` to `null` or reject it (for `agentId` as now). |
| `src/GrayFactory.Mcp.Server/ToolCallFilter.cs` | Read `client` and `sessionId`, remove them together with `agentId` from `loggedArguments`, compute `effectiveClient` and `effectiveSessionHash` (`hook ?? startup`), set the per-call context (`AsyncLocal`), write to `CallJournal` | Guarantees that the format of `arguments` in `calls/*.jsonl` stays unchanged and that raw/service fields are hidden. |
| `src/GrayFactory.Mcp.Server/CallJournal.cs` | Add `string? Client` to `CallLine` and `Append(...)` | Antigravity lines will get `"client":"antigravity"` and a non-null `"sessionHash"`. |
| `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs` | Take `(effectiveClient, effectiveSessionHash)` of the current call; pass `effectiveSessionHash` to all 5 commands and `effectiveClient` to `GetOrCreateTicket` | The `TrackingLeadTools` constructor can keep `startupSessionHash` as a fallback. |
| `src/GrayFactory.Mcp.Server/TicketView.cs` | Add `string? CreatedByClient`, `string? CreatedInSessionId` to the record and `From(...)` | Will automatically update all 4 reading and 3 mutating ticket tools. |
| `src/GrayFactory.Mcp.Server/ProbeTool.cs` & `ProbeResult.cs` | Optionally: add `Client` and `SessionHash` (or keep `ClaudeCodeSessionId` = effective hash and add `Client`) | Requires pinning down the `ProbeResult` contract (`ProbeToolTests.cs:60-77` checks exactly 3 fields). |
| `src/GrayFactory.Mcp.Server/ServerOptions.cs` | Update the description of `show_ticket` / `probe` | Reflect the new fields in the tool descriptions. |
| `src/GrayFactory.Mcp.Hook/AgentIdHook.cs` | Read `session_id`, compute SHA-256 (UTF-8, lowercase hex), always set/overwrite `client: "claude-code"` and `sessionId` (or `null` if absent) in `updatedInput` | Without new NuGet packages (`System.Security.Cryptography.SHA256` is part of the BCL). |
| `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs` | Read `conversationId`, compute SHA-256 via `node:crypto`, add `client: "antigravity"` and `sessionId` to `overwrite` / `overwrite.Arguments` | Without external npm dependencies. |
| `src/GrayFactory.Board/BoardTicket.cs` (+ rebuilding `GrayFactory.Board`) | Must be rebuilt and republished with the new `GrayFactory.Tracking.Sqlite` (otherwise it will crash on `0002`); optionally forward `CreatedByClient`, `CreatedInSessionId` into `BoardTicket` | The frontend `board/src/` does not break from new JSON fields. Do not overwrite the uncommitted `T0097`! |
| `tests/` (`Tracking.Tests`, `Mcp.Server.Tests`, `Mcp.Hook.Tests`, `Board.Tests`) | Update `SchemaDeploymentTests.AssertDeployedOnce`, add a test of the `0001 -> 0002` migration on a database with data; tests `DatabaseConstraintTests`, `TicketCommandTests`, `TrackingToolsTests`, `CallJournalTests`, `ToolCatalogTests`, `AgentIdHookTests`, `ProbeToolTests` | A medium amount of test edits; the whole solution stays without new NuGet/npm packages. |
| `gray-factory-mcp/README.md` | Update the documentation of the schema, `TicketView`, hooks and `CallJournal` | In the same `CODER` ticket. |

**Scope estimate for the `CODER` ticket:** a medium, homogeneous ticket (~12–16 files in `src/`, 1 plugin file `agent-id-hook.mjs`, ~8 test files, `README.md`), without new dependencies. After the `CODER` implementation a live `TESTER` run in both clients (Claude Code + Antigravity) is mandatory to close the `UNCHECKED` items.

#### 6. Risks of DbUp migration `0002` (including `GrayFactory.Board` and `DatabaseSchemaTooNewException`)

1. **Mechanism that blocks old binaries:**
   - `SqliteTrackingStore.Open()` (`SqliteTrackingStore.cs:56, 169-173`) calls `Deploy()`, which checks `upgrader.GetExecutedButNotDiscoveredScripts()`.
   - As soon as any new process (`Server` or `Board`) opens `state.db`, DbUp will apply `0002_AddTicketCreatorSession.sql` in a `BEGIN IMMEDIATE` transaction and record it in `SchemaVersions`.
   - After that, any **new start** of an old `GrayFactory.Mcp.Server.exe` (`Program.cs:16-22`) or old `GrayFactory.Board.exe` (`Board/Program.cs:14-20`) will throw `DatabaseSchemaTooNewException` and exit with exit code `2` (the server will not connect in a new session, the board will not start).
2. **Already running processes (before restart):**
   - `Deploy()` runs **only** at startup in `Open()`, not on every request. Since all `SELECT`/`INSERT`/`UPDATE` use an explicit column list (`TicketRow.Columns`, `SqliteTrackingTransaction.cs`), already running old `Server` and `Board` processes will keep working with the database after `0002` without crashing on the new nullable columns.
   - However, while the old processes are running, Windows **blocks overwriting** `D:\.DEV\gray-factory-2\server\*` and `board\*` during `dotnet publish` (`HANDOFF.md:84`).
3. **Shared infrastructure for `lab`, `cryptan-one` and `ingestion-lab`:**
   - All three projects use **the same** binaries in `D:\.DEV\gray-factory-2\`. You cannot update the schema only in `lab` and update `gray-factory-2/server/` partially: any new session start in `cryptan-one` will also automatically apply `0002` to `D:\.DEV\cryptan-one-runtime\state.db`, and any board start on `5180`/`5182` must already come from the updated `D:\.DEV\gray-factory-2\board\`.
4. **Risk of losing `T0097` in the board:**
   - The `gray-factory-lab/gray-factory-mcp/board/src/` working copy holds 5 uncommitted `T0097` files that are already published to `D:\.DEV\gray-factory-2\board\`. If `board/` is republished during rollout from the clone `D:\.DEV\gray-factory-2\gray-factory-mcp` (`3c829d9`), the `Full screen` button will disappear.
5. **Risk of changing the behavior of `AgentIdHook` / `agent-id-hook.mjs` on the fly:**
   - If the hook is updated first, so that it starts sending `client` and `sessionId`, while the old `GrayFactory.Mcp.Server.exe` is not updated yet: the old server's `ToolCallFilter` checks only `agentId`, but the unknown properties `client` / `sessionId` in `CallToolRequestParams.Arguments` will end up in `loggedArguments` in `calls/*.jsonl`, and in the MCP SDK `AIFunctionMcpServerTool` ignores extra keys with no parameters in the delegate when binding parameters of C# methods (but such a mismatch is still worth avoiding, and the server and hooks should be updated in one window).

#### 7. Safe rollout plan for `lab` and `cryptan-one`

1. **Preparation (before the stop window):**
   - Get the owner's decisions on the open questions (including committing/preserving `T0097`).
   - Carry out the `CODER` tickets (implementation + automated tests, including the `0001 -> 0002` migration on a copy of a database with data) and `REVIEWER`.
   - Run a preliminary test in a sandbox/on a database copy (you can publish into a temporary directory `runtime/BUILD/<ticket>/` and run `ServerStartupTests` / a manual check on a copy of `state.db`, to confirm the migration and the reading of `conversationId`/`session_id` without risk to the live `state.db` files).
2. **Deployment window (stopping the shared binaries of `D:\.DEV\gray-factory-2\`):**
   - Close all open Claude Code sessions in `gray-factory-lab`, `D:\.DEV\gray-factory` and `cryptan-one`.
   - Disable/restart the `gray-factory` MCP server in the Antigravity IDE (free the long-lived `GrayFactory.Mcp.Server.exe` process, similar to `PID 12192`).
   - Stop both running `GrayFactory.Board.exe` processes (ports `5180` for `lab` and `5182` for `ingestion-lab`).
   - Make sure that the `GrayFactory.Mcp.Server`, `GrayFactory.Mcp.Hook`, `GrayFactory.Board` processes are not running.
3. **Database backup (with the processes stopped):**
   - Copy `runtime\state.db` → `runtime\ARCHIVE\state-20261215-before-0002.db`.
   - Copy `D:\.DEV\cryptan-one-runtime\state.db` → `D:\.DEV\cryptan-one-runtime\ARCHIVE\state-20261215-before-0002.db` (and, if needed, the `ingestion-lab` database, if board `5182` is going to be started).
4. **Publication:**
   - Commit and push the changes (including the agreed status of `T0097`), run `git pull` in `D:\.DEV\gray-factory-2\gray-factory-mcp`.
   - Rebuild `board/` (`npm ci && npm run build`) and publish all three components with `dotnet publish -c Release --self-contained false`:
     - `GrayFactory.Mcp.Server` → `D:\.DEV\gray-factory-2\server\`
     - `GrayFactory.Mcp.Hook` → `D:\.DEV\gray-factory-2\hook\`
     - `GrayFactory.Board` → `D:\.DEV\gray-factory-2\board\`
   - Update `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs`.
5. **Start and check in `lab`:**
   - Start a session in `lab` (first in Antigravity or Claude Code): startup will automatically apply `0002` to `lab/runtime/state.db`.
   - Check `probe`, `list_tickets` (old tickets have `createdByClient: null, createdInSessionId: null`), create a check/working ticket and check `show_ticket` + `calls/*.jsonl` (for both clients — Antigravity and Claude Code).
   - Bring up board `5180` (`lab`) and `5182` (`ingestion-lab`) from the updated `D:\.DEV\gray-factory-2\board\`, check `/api/board` (200 OK).
6. **Start and check in `cryptan-one`:**
   - Open a new lead session in `cryptan-one` (it will automatically apply `0002` to `cryptan-one-runtime/state.db`), call `probe` and `list_tickets` (check that T0377, T0421, T0528, T0529 are intact).
7. **Rollback plan (in case of failure):**
   - If a problem is found right after the update: stop all running `Server` and `Board`, roll back `gray-factory-2/server`, `hook`, `board` and `agent-id-hook.mjs` to the previous revision, restore `state.db` from `ARCHIVE/state-20261215-before-0002.db` (deleting `-wal` and `-shm`).
   - If records made after `0002` already need to be kept, the schema can be rolled back through `ALTER TABLE Tickets DROP COLUMN ...` (supported by the SQLite version built into `Microsoft.Data.Sqlite` 11.0.1) and deleting the `0002_...` record from `SchemaVersions`, but the regular backup is more reliable.

### ChecksRun

- Read the task statement of ticket `T0098` (`MAIL/ANALYST/IN/T0098_20261215-1558_ANALYST_ticket-creator-session.md`), the rules `D:\.DEV\gray-factory\{router.md,principles.md,rules/common.md,rules/analyst.md,templates/analyst-report.md}`, `gray-factory-mcp/AGENTS.md`, `gray-factory-mcp/README.md`, `HANDOFF.md`.
- Read the early reports and plans (`T0003`, `T0005`, `T0006`, `T0008`, `T0015`, `T0019`, `T0021`, `T0034`, `T0054`, `PLANS/P2.md`, `PLANS/P2-model.md`, `PLANS/P3.md`, `PLANS/P4.md`).
- Read the sources and tests of `gray-factory-mcp`:
  - `src/GrayFactory.Tracking.Sqlite/{Scripts/0001_CreateSchema.sql, SqliteTrackingStore.cs, SqliteTrackingTransaction.cs, DatabaseSchemaTooNewException.cs, TicketRow.cs, TaskRow.cs, GrayFactory.Tracking.Sqlite.csproj}`
  - `src/GrayFactory.Tracking/{CommandContext.cs, CommandRunner.cs, GetOrCreateTicket.cs, TicketRecord.cs, TaskRecord.cs, ChangeTaskState.cs, CommitTicket.cs, ChangeTicketState.cs, GetOrCreateTask.cs, TrackingCommand.cs, TicketChange.cs, TicketIndexImporter.cs, ITrackingTransaction.cs, ModelNames.cs}`
  - `src/GrayFactory.Mcp.Server/{Program.cs, SessionHashReader.cs, ToolCallFilter.cs, AgentIdArgument.cs, CallJournal.cs, DatabaseCalls.cs, ProbeTool.cs, ProbeResult.cs, ServerOptions.cs, ServerArguments.cs, TrackingLeadTools.cs, TrackingReadTools.cs, TicketView.cs, TaskView.cs, IssuedTicketResponse.cs, GrayFactory.Mcp.Server.csproj}`
  - `src/GrayFactory.Mcp.Hook/{AgentIdHook.cs, Program.cs, GrayFactory.Mcp.Hook.csproj}`
  - `src/GrayFactory.Board/{Program.cs, BoardHost.cs, BoardSnapshotReader.cs, BoardTicket.cs, BoardTask.cs, GrayFactory.Board.csproj}` and `board/src/{model.ts, api.ts}`
  - `tests/{SchemaDeploymentTests.cs, DatabaseConstraintTests.cs, TicketCommandTests.cs, ToolCatalogTests.cs, ProbeToolTests.cs, TrackingToolsTests.cs, RoleCheckTests.cs, CallJournalTests.cs, ServerStartupTests.cs, SharedDatabaseTests.cs, ServerHarness.cs, BoardSnapshotTests.cs, AgentIdHookTests.cs, HookProcessTests.cs}`
- Read the plugin files `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab/{plugin.json, mcp_config.json, hooks.json, agent-id-hook.mjs}` and the Antigravity documentation `C:\Users\<user>\.gemini\antigravity\builtin\skills\agy-customizations/{SKILL.md, docs/hooks.md, docs/mcp_servers.md, docs/plugins.md, docs/json_configs.md}`.
- Read the call journals `runtime/calls/{20261215T001423Z_18748.jsonl, 20261215T011424Z_9504.jsonl, 20261215T032731Z_12192.jsonl, 20261215T050246Z_22052.jsonl}`.
- Checked `git status -s` and `git log -n 8` in `gray-factory-lab/gray-factory-mcp` and `gray-factory-2/gray-factory-mcp`, as well as the DLL metadata in `D:\.DEV\gray-factory-2\{server, hook, board}`.
- Ran two web searches over `code.claude.com/docs/en/hooks` and `code.claude.com/docs/en/mcp` to re-check the behavior of `PreToolUse` (`session_id`, `updatedInput`) and `CLAUDE_CODE_SESSION_ID`.
- The `state.db` files, product code, rules and plugin were not modified or opened.

### EvidenceAndArtifacts

- `gray-factory-mcp/src/GrayFactory.Mcp.Server/Program.cs:35` — one-time reading of `CLAUDE_CODE_SESSION_ID` at server startup; `:16-22` — handling of `DatabaseSchemaTooNewException` with code 2.
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/ToolCallFilter.cs:16-51` — reading and clearing `agentId`, the `LEAD_REQUIRED` check, writing to `CallJournal`.
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/SessionHashReader.cs:13-14` — the SHA-256 rule (UTF-8, lowercase hex).
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/TrackingLeadTools.cs:12-69` — passing the process `sessionHash` to 5 core commands.
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/TicketView.cs:6-28` and `TaskView.cs:6-17` — the current DTOs of MCP responses.
- `gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql:6-64` — the current `CHECK` constraints for `Tasks.ClaimedInSessionId` and `Journal.SessionId`, the structure of `Tickets`.
- `gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:36-59, 154-184` — opening, DbUp `Deploy()`, throwing `DatabaseSchemaTooNewException`.
- `gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/TicketRow.cs:4-22` and `SqliteTrackingTransaction.cs:47-136` — explicit SQL mapping of the `Tickets` columns.
- `gray-factory-mcp/src/GrayFactory.Tracking/GetOrCreateTicket.cs:15-50`, `CommandRunner.cs:44-49`, `TicketIndexImporter.cs:165` — creation/import of `TicketRecord` and the 64-hex `SessionId` check.
- `gray-factory-mcp/src/GrayFactory.Mcp.Hook/AgentIdHook.cs:11-98` — the contract of the Claude Code hook.
- `gray-factory-mcp/src/GrayFactory.Board/Program.cs:11-25`, `BoardSnapshotReader.cs:6-28`, `BoardTicket.cs:6-28` — the board's dependency on `SqliteTrackingStore.Open()` and `TicketRecord`.
- `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs:1-62` and `hooks.json:1-16` — the current Antigravity hook (`call_mcp_tool` + direct calls).
- `C:\Users\<user>\.gemini\antigravity\builtin\skills\agy-customizations\docs\hooks.md:149-248, 473-475` and `mcp_servers.md:48-58` — the contract of `conversationId`, `overwrite`, fail-open and the Language Server stdio server.
- `RUNTIME_ROOT\calls\20261215T032731Z_12192.jsonl:1-49` — proof of the shared Antigravity process (`PID 12192`) between different sessions and of the current `sessionHash: null`.
- `RUNTIME_ROOT\MAIL\ANALYST\OUT\{T0005, T0006, T0008, T0021, T0054}` and `RUNTIME_ROOT\PLANS\{P2-model.md, P4.md}` — the history of SHA-256 and of the decisions on `CreatedInSessionId`.

## JUDGMENT

### LimitsOfAnalysis

- The conclusions about `conversationId` in Antigravity and `session_id` in the Claude Code `PreToolUse` after `--continue`/`/clear` are based on documentation and tests of previous versions; no live calls of the updated hooks were made because changing the code and plugin was forbidden.
- The exact value of `McpServer.ClientInfo` from Antigravity was not checked because the current server does not log `ClientInfo`.
- The state of the live `state.db` databases was not inspected directly (the ban was observed).

### IssuesAndRisks

- **Risk of a crash with an out-of-sync update (`DatabaseSchemaTooNewException`):** on a new launch the old binaries in `D:\.DEV\gray-factory-2\` will not open a migrated `state.db` in `lab` or `cryptan-one`; all sessions and boards must be stopped before publication.
- **Risk of losing `T0097` on boards `5180`/`5182`:** rebuilding `GrayFactory.Board` from `D:\.DEV\gray-factory-2\gray-factory-mcp` without committing `T0097` first will overwrite the published build that has the `Full screen` button with the old version of the frontend.
- **Risk of the old hook and the new server getting out of sync:** if `GrayFactory.Mcp.Hook` in `C:\Users\<user>\.claude\settings.json` or `agent-id-hook.mjs` stay on the old version, new tickets from Antigravity will keep being created with `NULL` in session/client (and for Claude Code the fallback to `CLAUDE_CODE_SESSION_ID` will save only `CreatedInSessionId`, but not `CreatedByClient`).
- **Notice anti-pattern in Antigravity:** because of `docs/hooks.md:245-248` the model in Antigravity will see that the hook overwrote the keys `agentId, client, sessionId`, but thanks to SHA-256 hashing in the hook itself the raw `conversationId` will not get into the arguments or the trajectory; a live `TESTER` check must make sure the model is not confused by the mention of the new hidden keys in the notice.

### FollowUp

- The owner approves 5 design decisions (see `## Recommendations`) before the `CODER` ticket is issued.
- After the `CODER` implementation and the `REVIEWER` review, a `TESTER` ticket must check on live clients:
  1. `probe` and `get_or_create_ticket` in **Antigravity** (through `call_mcp_tool` and a direct call, in two different chats with one MCP server process): the two chats have different `createdInSessionId` (`client = "antigravity"`), not `null`, the raw `conversationId` does not get into `calls/*.jsonl` or responses.
  2. `probe` and `get_or_create_ticket` in **Claude Code**: `client = "claude-code"`, `createdInSessionId` matches `SHA-256(session_id)`, a repeated `get_or_create_ticket` from another client/session does not overwrite the creator.
  3. The behavior of `GrayFactory.Board` on a database migrated with `0002` (including old tickets with `NULL` and new ones with a filled creator) and the preservation of `T0097`.

## Recommendations

### Recommended option for `CODER`

**Option 1** is recommended:
1. DbUp migration `0002_AddTicketCreatorSession.sql`: two nullable columns `CreatedByClient` (lowercase slug `[a-z0-9-]+`, 1..64) and `CreatedInSessionId` (64-hex lowercase SHA-256) in the `Tickets` table.
2. Update `TicketRecord`, `TicketRow`, `SqliteTrackingTransaction`, `GetOrCreateTicket`, `TicketIndexImporter`, `TicketView` (returning `createdByClient` and `createdInSessionId` in all ticket read and mutation methods).
3. Passing `client` and the `sessionId` hashed on the hook side in both `PreToolUse` hooks (`GrayFactory.Mcp.Hook/AgentIdHook.cs` and `.agents/plugins/gray-factory-lab/agent-id-hook.mjs`), with the hidden fields cleared in `ToolCallFilter` and a fallback to `CLAUDE_CODE_SESSION_ID` from the process env.
4. End-to-end use of the effective `(client, sessionHash)` in `TrackingLeadTools`, `CallJournal` and `ProbeTool` — this immediately closes the Antigravity `NULL` in `Tasks.ClaimedInSessionId`, `Journal.SessionId` and `calls/*.jsonl`.
5. Mandatory rebuild and publication of `GrayFactory.Board` (with `T0097` preserved/committed) and of all the `gray-factory-2/` projects following the safe rollout plan from the `Delivered` section.

### Questions with options for the owner's approval

1. **Storage and output format in `Tickets` / `TicketView`:**
   - **A (Recommended):** Two fields — `createdByClient` (`"claude-code"`, `"antigravity"`, `null`) and `createdInSessionId` (full 64-character SHA-256 hex, as in `Tasks` and `Journal`, or `null`).
   - **B:** One composite field `createdInSession` (for example `"claude-code:9bf3a16098aa"` or `"claude-code:<64-hex>"`).
   - **C:** Two fields, but with a shortened hash in the database (for example 12 characters instead of 64).
2. **Whether to close the Antigravity `NULL` end to end (`Tasks`, `Journal`, `calls/*.jsonl`, `probe`):**
   - **A (Recommended):** Yes — forward the session (and client) from the hook into `Tasks.ClaimedInSessionId`, `Journal.SessionId`, `calls/*.jsonl` and `probe` right in this ticket.
   - **B:** No — write client and session only to `Tickets` and `TicketView`, leaving `Tasks` and `Journal` as they are.
3. **Source in Claude Code (`GrayFactory.Mcp.Hook` vs env):**
   - **A (Recommended):** Unified — update `GrayFactory.Mcp.Hook` so that it takes `session_id` from `PreToolUse` and passes `"claude-code"` + SHA-256 (with the server falling back to the `CLAUDE_CODE_SESSION_ID` env).
   - **B:** Update only the Antigravity hook (`agent-id-hook.mjs`), and for Claude Code keep only the `CLAUDE_CODE_SESSION_ID` env + `ClientInfo`.
4. **Constraint on the values of `CreatedByClient` in the SQL `CHECK`:**
   - **A (Recommended):** Any non-empty lowercase slug `[a-z0-9-]+` up to 64 characters long (new clients are added without a new database migration).
   - **B:** A hard list `IN ('claude-code', 'antigravity')` in the `CHECK`.
5. **Fate of `T0097` and the `GrayFactory.Board` board during rollout:**
   - **A (Recommended):** Commit the accepted `T0097` to `main` before updating `gray-factory-2`, and when republishing `GrayFactory.Board` in the same ticket only update the `Tracking.Sqlite` dependency (and optionally add `createdByClient`/`createdInSessionId` to the `BoardTicket` API); move the UI rendering on cards into a separate ticket.
   - **B:** Also add to this same scope the visual display of client/session on ticket cards on the React board.
