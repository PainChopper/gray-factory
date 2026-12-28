# `T0049` — Renaming the server to `GrayFactory.Mcp.Server` and cleanup of the P0 leftovers

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0049_20261214-0216_CODER_server-rename.md`

## Summary

- The server project and the test project are renamed to `GrayFactory.Mcp.Server` and `GrayFactory.Mcp.Server.Tests` (folders, project files, namespaces, assembly `GrayFactory.Mcp.Server.exe`, `GrayFactory.Mcp.slnx`, the reference from the test project).
- The `--lab` argument and all the listed `probe` response fields are removed. The `probe` response contains exactly `processId`, `instanceId`, `claudeCodeSessionId`, `boundLead`; this is fixed by a test.
- The code reading `_meta` (`MetaFieldReader.Read`) and the client/protocol information is removed together with its tests. Number of server tests: was 42, now 21.
- `bind_lead`, the binding storage and reading `CLAUDE_CODE_SESSION_ID` did not change; their tests pass without changes to expectations.
- Chosen names: `ProbeServerOptions` -> `ServerOptions`, `ProbeServerHarness` -> `ServerHarness`. `ProbeTool`, `ProbeResult`, `ProbeToolTests` are kept.
- Build: 0 errors, 0 warnings. Tests are green: server 21, `GrayFactory.Tracking.Tests` 115. The last entry of the log is a full green run on the final code.
- The name `gray-factory-probe` remains in the server's `ServerInfo` (see OUT_OF_SCOPE).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Mcp.Server/ServerOptions.cs`: `ServerInfo.Name` remains `gray-factory-probe`, version `0.1.0`. The ticket does not require this and does not mention the server name in the protocol; if `gray-factory-server` is needed, that is a separate edit (the name is visible to the client).
- The folders `BUILD/probe/` and `../sandbox/` were not touched; their contents are built from the former name and are outdated.

## IMPLEMENTED

- Renaming of projects, files, namespaces, `slnx`, the project reference. The `Probe` folders are deleted (the `bin`/`obj` of the old folders too). Requirement: renaming.
- `Program.cs`: `--lab` removed; only `--db` is required; usage line `Usage: GrayFactory.Mcp.Server --db <path>`. `--lab` is handled like any unknown argument (checked: launching with `--lab x` without `--db` ends with code 2 and a message about `--db`).
- `ProbeResult` and `ProbeTool`: four fields, the `Probe()` method without context parameters.
- `ServerOptions.Create(MetaField, LeadBindingStore)`: without the `lab` parameter; the description of the `probe` tool is brought in line with the new set.
- `MetaFieldReader`: `Read(JsonObject?, string)` is removed (nobody called it), `Classify` remains. The comments of `MetaFieldStatus` no longer mention `_meta`.
- Tests: `ServerHarness` without `lab`, `protocolVersion`, client information, `meta` and `arguments`; `ProbeToolTests` changed (below). In `BindLeadToolTests` the parameters `sessionId` -> `startupSessionValue` are renamed (for the check by word search); expectations did not change.
- `README.md`: the new name, the set of the `probe` response, launching only with `--db`; nothing is written about the core and future tools.

## FACTS

### Delivered

- Build and test log: `RUNLOGS/T0049_20261214-0216_CODER_server-rename_log.txt`.

### Files

- `../gray-factory-mcp/GrayFactory.Mcp.slnx` — changed (project paths).
- `../gray-factory-mcp/README.md` — changed.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Server/` — renamed from `src/GrayFactory.Mcp.Probe/`; changed `Program.cs`, `ProbeResult.cs`, `ProbeTool.cs`, `ServerOptions.cs` (formerly `ProbeServerOptions.cs`), `MetaFieldReader.cs`, `MetaFieldStatus.cs` (comments); the other files — only the namespace.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Server.Tests/` — renamed from `tests/GrayFactory.Mcp.Probe.Tests/`; changed `ServerHarness.cs` (formerly `ProbeServerHarness.cs`), `ProbeToolTests.cs`, `BindLeadToolTests.cs`; `MetaFieldReaderTests.cs` deleted; the others — only the namespace.
- Git was not used to make changes; the renames were done by means of the file system, the index is empty. In `git status` the old paths show as deleted, the new ones as untracked.

### Removed tests (42 -> 21)

All 21 removed ones relate to the removed behavior (reading `_meta`, client, protocol, `lab`, `callId`):

- `MetaFieldReaderTests` (12 cases: 3 + 6 + 3 rows) — tested only the removed `MetaFieldReader.Read`. The behavior of `Classify` is still checked by `Probe_ClaudeCodeSessionIdFromStartup_ReportsStatusAndHash`.
- `Probe_CallWithIdsThenCallWithoutMeta_SecondCallIsMissingWithoutHash` — `threadId`/`sessionId` from `_meta` are removed.
- `Probe_DifferentThreadIdAndSessionId_EachHashMatchesItsOwnValue` — the same.
- `Probe_ConcurrentCallsWithDifferentThreadIds_EachResponseHasItsOwnHash` — checked the `threadId` hash per call and the uniqueness of `callId`; both are removed.
- `Probe_ThreadIdInModelArguments_DoesNotInfluenceResult` — `threadId`/`sessionId` are removed.
- `Probe_MetaKeys_AreSortedOrdinallyWithoutValues`, `Probe_WithoutMeta_ReturnsEmptyMetaKeys` — `metaKeys` is removed.
- `Probe_ToolUseIdInMeta_ReportsStatusAndHash` — `toolUseId` is removed.
- `Probe_ClientInfo_ReportsClientNameAndVersion` (2 cases) — `clientName`/`clientVersion` are removed.

Changed (not removed):

- `Probe_TwoCalls_HaveNewCallIdButSameInstanceIdAndProcessData` -> `Probe_TwoCalls_HaveSameInstanceIdAndProcessId` (without `callId`, `lab`, `protocolVersion`).
- `Probe_StructuredJson_HasNestedIdentityObjectsAndNoFlatKeys` -> `Probe_StructuredJson_HasExactlyFourFieldsAndNestedSessionIdObject` — checks exactly four field names, `processId`, `boundLead`, the status and hash of `claudeCodeSessionId`.

Left unchanged: `Catalog_...`, `Probe_BeforeAndAfterBindLead_...`, `Probe_ClaudeCodeSessionIdFromStartup_...`, all `BindLeadToolTests` and `LeadBindingStoreTests` tests.

### ChecksRun

- Before the edits: `dotnet test tests/GrayFactory.Mcp.Probe.Tests -c Release` -> 42 passed; `GrayFactory.Tracking.Tests` -> 115 (.NET SDK 10, `NUGET_PACKAGES=BUILD/nuget`).
- `dotnet build GrayFactory.Mcp.slnx -c Release` -> 0 errors, 0 warnings, code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` -> `GrayFactory.Mcp.Server.Tests` 21/21, `GrayFactory.Tracking.Tests` 115/115, code 0. This is the last entry of the log.
- `git grep -n "Mcp\.Probe"` and a search over untracked files (`git ls-files -o --exclude-standard`) -> nothing found.
- A search for the words `lab`, `threadId`, `sessionId`, `toolUseId`, `metaKeys`, `callId`, `protocolVersion`, `clientName`, `clientVersion` in `src/GrayFactory.Mcp.Server/`, `tests/GrayFactory.Mcp.Server.Tests/`, `README.md` (without `bin`/`obj`) -> only occurrences in `claudeCodeSessionId` remain (and the case-insensitive `SessionId`, `ClaudeCodeSessionId`, `startupSessionValue`).
- A search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in the server project and its tests -> nothing found. `PackageReference` entries did not change; there is no `ProjectReference` to `GrayFactory.Tracking*` in the server project.
- `git status --short -uall`: only `GrayFactory.Mcp.slnx`, `README.md`, `src/GrayFactory.Mcp.{Probe,Server}/`, `tests/GrayFactory.Mcp.{Probe,Server}.Tests/` are touched. `git diff --cached` is empty.
- Launching `GrayFactory.Mcp.Server.exe --lab x --db` -> code 2, message `Missing or empty --db <path>. Usage: GrayFactory.Mcp.Server --db <path>`. The build produces `src/GrayFactory.Mcp.Server/bin/Release/net10.0/GrayFactory.Mcp.Server.exe`.
- UNCHECKED: launching the server with a real Claude Code client was not performed; the behavior is checked by tests over the in-memory transport.

## JUDGMENT

### IssuesAndRisks

- All client configurations and scripts outside the repository (for example, `.mcp.json` in sandboxes, launching `BUILD/probe/`) that pass `--lab` or refer to `GrayFactory.Mcp.Probe.exe` will stop working: `--lab` without a `--db` pair does not interfere, but the path to the exe has changed. This is expected per the ticket (compatibility is not kept).
- Consumers of the old `probe` response format (the `threadId` fields and others) will get missing fields.

### FollowUp

- `LEAD`: decide whether to rename `ServerInfo.Name` (`gray-factory-probe`) and whether to publish the build to `BUILD/` under the new name (a separate ticket).
