# `T0112` — Restricting Antigravity subagents by `rootConversationId` in `hooks/anti-gravity-hook`

Role: `CODER`
Task: `8`
SourceTicket: `MAIL/CODER/IN/T0112_20261215-2336_CODER_antigravity-hook-subagent.md`

## Summary

- The C# hook `hooks/anti-gravity-hook/PreToolUseHook.cs` is reworked: the `agentId` field is computed strictly by three branches based on `conversationId` and `rootConversationId` (`"main"` on an exact `Ordinal` match of non-empty strings, `"subagent:" + sessionHash[..12]` when they do not match, `null` when either field is missing/empty/of a non-string type), with forced overwriting of `agentId`, `client: "antigravity"` and `sessionHash` for all calls of the Gray Factory MCP server.
- Both fixes from the `T0102` recommendations are implemented: sterile formatting of the `JsonException` error in `stderr` using only `Path`, `LineNumber` and `BytePositionInLine` (without `exception.Message`) with the answer `{"decision":"allow"}` and code `0`, and an autotest for keeping the list of 12 tools in sync between `ServerOptions` and `PreToolUseHook.GrayFactoryTools` in `tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs`.
- Unit and process tests in `tests/GrayFactory.AntiGravityHook.Tests/` and documentation in `README.md` are updated and extended.
- The build of `GrayFactory.Mcp.slnx` in the `Release` configuration passed with `0 Warning(s)` and `0 Error(s)`; all 522 tests in all 5 test projects (`29 + 60 + 106 + 91 + 236`) passed without failures or skips.
- The changes are left in the `gray-factory-mcp` working copy; the live `state.db` databases, `src/`, `board/`, `hooks/anthropic-hook/`, `plugins/` and the rules directories were not touched, publication and a live check of the hook in Antigravity were not performed (the next step is for `REVIEWER`, `TESTER` and `LEAD`).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **`hooks/anti-gravity-hook/PreToolUseHook.cs` (lines 27–31, 48–160):**
  - The requirement to separate lead and subagents is fulfilled: added reading of `rootConversationId` from the root JSON object next to `conversationId` through `ReadNonEmptyString` without logging raw identifiers (`SetHookFields`, `ResolveAgentId`).
  - Exactly three branches of `agentId` computation are implemented: `"main"` on an exact match (`StringComparison.Ordinal`) of non-empty strings `conversationId` and `rootConversationId`; `$"subagent:{sessionHash[..12]}"` when they differ; `null` (fail-closed) in all other cases (`conversationId` or `rootConversationId` is missing, `null`, `""` or not a string).
  - The computation of `sessionHash` as lowercase hex SHA-256 of the UTF-8 `conversationId` (or `null`) independently of `rootConversationId` is kept, as is the forced overwriting of `agentId`, `client: "antigravity"` and `sessionHash` in `overwrite.Arguments` (`call_mcp_tool`) and `overwrite` (direct call), which wipes any values put there by the model.
  - The `T0102` recommendation on sterile `stderr` is fulfilled: in `FormatJsonError` the message on `JsonException` is built only from `Path` (default `"$"`), `LineNumber` and `BytePositionInLine` with `CultureInfo.InvariantCulture`, without accessing `exception.Message`; `stdout` still receives `AllowDecisionJson` with exit code `0`.
  - The `T0102` recommendation on the sync of the tool list is fulfilled: `GrayFactoryTools` is opened as `public static readonly FrozenSet<string>` with XML documentation for a direct check from the server tests.
- **`tests/GrayFactory.Mcp.Server.Tests/GrayFactory.Mcp.Server.Tests.csproj` (line 23) and `tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs` (lines 2, 95–110):**
  - Added a `<ProjectReference>` to `..\..\hooks\anti-gravity-hook\GrayFactory.AntiGravityHook.csproj` only in the server test project (without new NuGet packages).
  - Added the test `Catalog_MatchesAntiGravityHookGrayFactoryTools`, which starts `ServerHarness` (which creates `McpServerOptions` through `ServerOptions.Create(...)`) and checks exact equality of the sorted list of the 12 server tool names and `PreToolUseHook.GrayFactoryTools`.
- **`tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs` and `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookProcessTests.cs`:**
  - Main chat scenarios are updated to pass equal `conversationId` and `rootConversationId` (for `call_mcp_tool`, direct calls and overwriting of forged hidden fields, including the single UTF-8 SHA-256 test vector `"gray-factory-session-\u0442\u0435\u0441\u0442-é-01"` → `96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f`).
  - Added unit and process tests for a subagent (`conversationId !== rootConversationId`, including a difference in letter case only to check `Ordinal`, and wiping of a forged `agentId: "main"` with the value `"subagent:96a1c9ab5c16"`).
  - Added and updated parameterized tests of the fail-closed branch for a missing, `null`, empty-string and non-string `rootConversationId` or `conversationId` (checked `agentId = null`, preservation of `sessionHash` with a valid `conversationId` and wiping of a forged `agentId: "main"`).
  - Updated the unit and process tests of broken JSON (including an invalid escape sequence `\q` inside the `conversationId` value): confirmed the presence of the position (`line`, `byte position`) in `error` / `stderr`, the absence of raw identifiers and `JsonException.Message` fragments, the output of `{"decision":"allow"}` to `stdout` and exit code `0`.
- **`README.md` (lines 88–105):**
  - The section `Antigravity (hooks/anti-gravity-hook and plugins/antigravity)` is brought up to date in English in accordance with `AGENTS.md`: it describes the three-branch rule of `agentId` (`"main"`, `"subagent:" + sessionHash[..12]`, `null`), the overwriting of hidden fields and the sterile error format on invalid JSON.

## FACTS

### Delivered

In the working repository `gray-factory-mcp`:
- Filtering of lead and subagents is implemented in `hooks/anti-gravity-hook/PreToolUseHook.cs` (lines `31–160`), along with a sterile message on `JsonException`.
- Added a sync test of the 12 tools between the server and the Antigravity hook in `tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs` (lines `95–110`).
- Updated the tests in `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs` and `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookProcessTests.cs`, and the documentation in `README.md` (lines `86–106`).

### Files

- `hooks/anti-gravity-hook/PreToolUseHook.cs` — changed (added constants `SubagentPrefix`/`SubagentHashLength`, `GrayFactoryTools` made `public`, implemented `SetHookFields`, `ResolveAgentId`, `FormatJsonError`, `ReadNonEmptyString`).
- `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs` — changed (updated the cases of the main chat and a missing/invalid `conversationId`, added tests of a subagent, a missing/invalid `rootConversationId`, `Ordinal` comparison and the sterile JSON parse error).
- `tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookProcessTests.cs` — changed (updated the process tests of the main chat and broken JSON, added process tests of a subagent and a missing `rootConversationId`).
- `tests/GrayFactory.Mcp.Server.Tests/GrayFactory.Mcp.Server.Tests.csproj` — changed (added a `ProjectReference` to `..\..\hooks\anti-gravity-hook\GrayFactory.AntiGravityHook.csproj`).
- `tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs` — changed (added `Catalog_MatchesAntiGravityHookGrayFactoryTools`).
- `README.md` — changed (updated the `Antigravity` section).

### ChecksRun

- Baseline run before the edits (`$env:NUGET_PACKAGES = "runtime/BUILD/nuget/"`):
  - `dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` → `0 Warning(s)`, `0 Error(s)`.
  - `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` → `29/29` (`Mcp.Hook.Tests`), `44/44` (`AntiGravityHook.Tests`), `106/106` (`Board.Tests`), `90/90` (`Mcp.Server.Tests`), `236/236` (`Tracking.Tests`) — `505/505` green in total.
- Check of reproducing the failure before editing `PreToolUseHook.cs`:
  - `dotnet test gray-factory-mcp\tests\GrayFactory.AntiGravityHook.Tests\GrayFactory.AntiGravityHook.Tests.csproj -c Release` → `Failed: 25, Passed: 35, Total: 60` (expected failures: the old implementation returned `agentId: "main"` instead of `"subagent:96a1c9ab5c16"` and `null`, and on broken JSON with `\q` it printed the text of `JsonReaderException.Message` to `stderr`).
- Final run after all edits (`$env:NUGET_PACKAGES = "runtime/BUILD/nuget/"`):
  - `dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` → exit code `0`, `Build succeeded. 0 Warning(s), 0 Error(s)`.
  - `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` → exit code `0`, all 522 tests passed without skips:
    - `GrayFactory.Mcp.Hook.Tests`: `Passed: 29, Failed: 0, Skipped: 0, Total: 29`
    - `GrayFactory.AntiGravityHook.Tests`: `Passed: 60, Failed: 0, Skipped: 0, Total: 60`
    - `GrayFactory.Board.Tests`: `Passed: 106, Failed: 0, Skipped: 0, Total: 106`
    - `GrayFactory.Mcp.Server.Tests`: `Passed: 91, Failed: 0, Skipped: 0, Total: 91`
    - `GrayFactory.Tracking.Tests`: `Passed: 236, Failed: 0, Skipped: 0, Total: 236`
- Check of the cleanliness of the change boundaries:
  - `git -C gray-factory-mcp status -s` → exactly the 6 files listed above are changed (`M README.md`, `M hooks/anti-gravity-hook/PreToolUseHook.cs`, `M tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookProcessTests.cs`, `M tests/GrayFactory.AntiGravityHook.Tests/AntiGravityHookTests.cs`, `M tests/GrayFactory.Mcp.Server.Tests/GrayFactory.Mcp.Server.Tests.csproj`, `M tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs`); `src/`, `board/`, `hooks/anthropic-hook/`, `plugins/` are not touched.
  - `git -C D:\.DEV\gray-factory status -s` → empty output (clean).

## JUDGMENT

### IssuesAndRisks

- Due to the ticket's restrictions, the build of `hooks/anti-gravity-hook` was not published into the installed Antigravity plugin and was not checked on a live client after the edit; until a new publication is rolled out, the previous binary hook will keep working in the production setup.

### FollowUp

- `REVIEWER`: perform a code review of the changes in `gray-factory-mcp` relative to `HEAD` `7558266` per `rules/review-csharp.md` and the `T0112` acceptance criteria.
- `TESTER` / `LEAD`: after the review, publish `hooks/anti-gravity-hook` (`dotnet publish hooks/anti-gravity-hook -c Release --self-contained false -o <antigravity-hook-output-dir>`) into the Antigravity plugin setup and check on live calls that the main chat gets `agentId: "main"`, and a subagent gets `"subagent:<12-hex>"` and is cut off by the server with `LEAD_REQUIRED` on modifying tools.
