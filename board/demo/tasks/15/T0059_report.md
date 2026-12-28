# `T0059` — Hook with an agent marker, refusal to the assignee, call journal

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0059_20261214-0751_CODER_hook-roles-calls.md`

## Summary

Everything the ticket asks for is done; the last full run on the final code is green.

- A new hook project `GrayFactory.Mcp.Hook` (without packages) and its tests; both in `GrayFactory.Mcp.slnx`.
- The server reads `agentId` from the raw arguments, refuses the five modifying tools with the code `LEAD_REQUIRED` if the marker is not `main`, and writes a journal line after every call of any of the twelve tools. All of this stands in one place — the tool call filter `ToolCallFilter`.
- The MCP package facility: the standard request filter `McpServerOptions.Filters.Request.CallToolFilters` (package `ModelContextProtocol.Core` 2.4.1). No other way was needed; there is no homemade protocol parsing.
- `probe` also returns `agentId` (a string or `null`).
- `README.md` describes the hook, connecting it in `.claude/settings.json`, the "only the main chat changes" rule and the call journal; the descriptions of the five modifying tools say the same.
- Build: 0 errors, 0 warnings. Tests: hook 21 (was 0, the project is new), server 64 (was 36), core 106 (was 106, not changed).
- The core, the database schema and `ServerArguments.cs` are not changed; there are no suppressions and new packages; the Git index is empty; there are no commits.
- Not checked with a real client (outside `Scope`): `UNCHECKED`.

## FAILED

- The first build with tests did not pass: `RoleCheckTests.cs` had no `using System.Text.Json` (CS0103), and synchronous `File.ReadAllLines`/`ReadAllText` in asynchronous tests triggered the analyzer CA1849. Fixed: the `using` added, the tests now use `File.ReadAllLinesAsync`/`ReadAllTextAsync`. After the fix 0 errors and 0 warnings.
- A `--no-build` test right after the failed build ran old test builds and showed red tests on the former description text. Reason: the build had failed, the run was stale. No new conclusions come from it; the final run was done after a clean build.
- Two tests failed on the first run and were fixed in the code or the test:
  - in the journal line of a successful outcome there were extra `"code":null,"message":null`; in `CallOutcome` `Code` and `Message` are set to skip `null`;
  - the test of a real server process assumed that the journal lines follow the order of requests, but calls go in parallel; the test now looks lines up by tool name.

## BLOCKED

none

## OUT_OF_SCOPE

- The change journal lines in the database (`Journal`) store the session hash but not `agentId`. Decision 53 asks for `agentId` in the call journal (it is there), not in the database. If it is needed to know the agent for every database record, that is a change of schema and core; a separate ticket by the owner's decision.
- The filter reads the marker only for calls of tools found in `ToolCollection`. A call of an unknown tool is passed by the filter without writing to the journal (the server has only these twelve tools, there are no other handlers).
- An `agent_id` that is not a string (for example a number) the hook refuses to process (exit code 1, empty output): this covers the case "an unclear marker gets the lead's rights". The ticket does not describe this directly; the decision was made by me, it is in the hook code and tests.

## IMPLEMENTED

Paths are relative to `../gray-factory-mcp/`.

- Hook `src/GrayFactory.Mcp.Hook/`:
  - `AgentIdHook.TryBuildReply(input, out reply, out error)` — a pure function: parses the `PreToolUse` input and builds the `hookSpecificOutput` response (`hookEventName` = `PreToolUse`, `permissionDecision` = `allow`, `updatedInput` = the call arguments plus `agentId`).
  - `agentId` = the input's `agent_id`; if the field is absent, is `null` or empty — `main`; the field is always overwritten.
  - Not `PreToolUse`, no `tool_input` object, invalid JSON or a non-string `agent_id` — `false`.
  - `Program.cs` reads standard input and writes the response to standard output in UTF-8 without BOM; on `false` it writes a message to standard error and returns 1, nothing to standard output. It does not write to disk, does not read the environment, has no packages or references to the core and the server.
- Server `src/GrayFactory.Mcp.Server/`:
  - `AgentIdArgument.cs` — the only place where `agentId` is read; `main` — the main chat, another non-empty string — a subagent, no field, not a string or an empty string — the marker is unknown (`null`).
  - `ToolCallFilter.cs` — the `CallToolFilters` filter: reads the marker, checks the role, writes the journal. A modifying tool is determined by the annotation `ReadOnlyHint != true` on the registered tool, not by a second list of names. On refusal it returns an ordinary tool response: the fields are taken from the tool's output schema (all `null`), `rejectionCode` = `LEAD_REQUIRED` and `rejection` are filled in. The core is not called. The explanations are as in the ticket: to a subagent "only the lead's main chat…, the attempt is written to the journal, no need to repeat"; for an unknown marker — "the call is not marked by the Gray Factory hook, check that the hook is connected in the project settings".
  - `ServerRejectionCodes.LeadRequired` — a server code, not added to the core's `RejectionCodes`.
  - `CallJournal.cs`, `CallOutcome.cs` — the journal: the `calls` directory next to the database file (`DirectoryNextTo`), created on the first write; the file `<yyyyMMddTHHmmssZ>_<process number>.jsonl` by `TimeProvider` at the moment the journal is created; the line `{time, sessionHash, agentId, tool, arguments, outcome}`; `outcome` — `{"result":"success"}`, `{"result":"rejected","code":…}` (a core code or `LEAD_REQUIRED`) or `{"result":"error","message":…}`. Writing under `lock`, `File.AppendAllText`, one line per call; `IOException` and `UnauthorizedAccessException` are caught, the message goes to standard error, the call's response does not change. There is no rotation. The `agentId` field is not included in `arguments` (it is a separate field). There is no raw session identifier in the journal: the server does not store it.
  - `ProbeTool`/`ProbeResult`: a third field `AgentId`; `probe` gets the request context from the MCP package (a `RequestContext<CallToolRequestParams>` parameter, it does not get into the input schema).
  - `ServerOptions.Create(..., CallJournal journal)`: connects the filter; the descriptions of the five modifying tools now say "Only the main chat of the lead can change tasks and tickets, and the project must have the Gray Factory hook connected" and list `LEAD_REQUIRED`; the description of `probe` names `agentId`. `Program.cs` creates the journal next to the database.
- Solution `GrayFactory.Mcp.slnx`: the hook project and its tests are added.
- `README.md`: sections "Agent hook" (format, rule, an example `.claude/settings.json` with the matcher `mcp__gray-factory__.*`, publishing) and "Call journal"; `probe`, the refusal codes, "Storage" and "Publish" are extended; the phrase "there is no role check yet" is removed.
- Tests:
  - Hook `tests/GrayFactory.Mcp.Hook.Tests/`: `AgentIdHookTests` (main chat → `main`; a subagent's `agent_id`; empty, `null`, no field → `main`; the model's value is overwritten; other arguments unchanged via `JsonNode.DeepEquals`; empty arguments; nine unparsable inputs) and `HookProcessTests` (a real process: response and code 0; three bad inputs give code 1, empty standard output and a message in stderr).
  - Server: `RoleCheckTests` (each of the five modifying tools × subagent and without the marker → `LEAD_REQUIRED`, explanation, a null `record`, the task and the ticket stayed `NEW`, the number of change journal lines did not grow; reads and `probe` work in both cases; an empty string, a number and `true` instead of the marker — the marker is unknown); `CallJournalTests` (five calls: success, `INVALID_TRANSITION`, `LEAD_REQUIRED`, `probe` without a marker, a database error; time from `ManualTimeProvider`; fields, file name, one file per process, no directory before the first call, no raw session identifier, `null` instead of the hash without a session, 40 simultaneous calls give 40 whole lines, being unable to write the journal does not change the response); `ServerStartupTests`: a real server process writes a file in `<runtime-root>/calls`; `ToolCatalogTests`: a test that `agentId` is not in the input schema of any tool, and new description texts; `ProbeToolTests`: three fields, `agentId` as received or `null`; `ServerHarness` adds `agentId` to each call the way the hook does (`main` by default, it can be set or removed), and deletes the temporary journal directory itself.
  - The full main chat scenario (task → `IN_PROGRESS` → ticket → publication → closing → closing again `INVALID_TRANSITION` → task `DONE`) — the existing `TrackingToolsTests.Scenario_...`, goes through the common entry with `agentId` = `main`.

## FACTS

### Delivered

- Working copy `../gray-factory-mcp/` with changes, without commits; the Git index is empty.
- Build and test journal: `RUNLOGS/T0059_20261214-0751_CODER_hook-roles-calls_log.txt` (build, checks, the full `dotnet test` as the last entry).

### Files

Paths are relative to `../gray-factory-mcp/`.

- New: `src/GrayFactory.Mcp.Hook/{GrayFactory.Mcp.Hook.csproj,AgentIdHook.cs,Program.cs}`; `src/GrayFactory.Mcp.Server/{AgentIdArgument.cs,CallJournal.cs,CallOutcome.cs,ServerRejectionCodes.cs,ToolCallFilter.cs}`; `tests/GrayFactory.Mcp.Hook.Tests/{GrayFactory.Mcp.Hook.Tests.csproj,AgentIdHookTests.cs,HookProcessTests.cs}`; `tests/GrayFactory.Mcp.Server.Tests/{CallJournalTests.cs,RoleCheckTests.cs}`.
- Changed: `GrayFactory.Mcp.slnx`, `README.md`, `src/GrayFactory.Mcp.Server/{ProbeResult.cs,ProbeTool.cs,Program.cs,ServerOptions.cs}`, `tests/GrayFactory.Mcp.Server.Tests/{ProbeToolTests.cs,ServerHarness.cs,ServerStartupTests.cs,ToolCatalogTests.cs}`.
- Not changed: the core (`GrayFactory.Tracking*`, `tests/GrayFactory.Tracking.Tests`), `ServerArguments.cs`, existing `*.csproj`.

### ChecksRun

Environment: .NET SDK 10.0.405, Release, `NUGET_PACKAGES=BUILD/nuget`; the full output is in `RUNLOGS/T0059_20261214-0751_CODER_hook-roles-calls_log.txt`.

- `dotnet build GrayFactory.Mcp.slnx -c Release` → 0 errors, 0 warnings, exit code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` (last journal entry, final code) → hook 21/21, server 64/64, core 106/106, exit code 0. Was: server 36, core 106, there was no hook project.
- `git diff --stat -- src/GrayFactory.Tracking src/GrayFactory.Tracking.Sqlite tests/GrayFactory.Tracking.Tests` → empty.
- Search for `Task.Delay`, `Thread.Sleep` in `tests/` → not found. Search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in `src/` and `tests/` (`.cs`, `.csproj`) → not found. `git diff -- '*.csproj'` → empty; `PackageReference` in the hook project: 0. In the hook test project the same four test packages as in the other test projects, the same versions.
- `git status --short -uall` → only paths from `WriteAllowlist` (list in the journal); `git diff --cached` → empty.
- "The test catches the return of a defect" experiments (mutation, `dotnet test` run, restore from a copy, `diff` with the copy empty; the full run on the final code was done after them):
  - the role is not checked (refusal condition and `false`) → the `RoleCheckTests` tests (refusal of modifying tools and "the marker is not a string") and the journal test fail (the output shows the first 8 lines, the full number was not taken);
  - the hook does not overwrite the model's value (`TryAdd` instead of assignment) → `BuildReply_ModelPassedItsOwnAgentId_ItIsOverwritten` fails;
  - a journal write failure is not caught → `Call_JournalFileCannotBeWritten_AnswersAsUsual` fails.
- Temporary copies of the sources for the experiments lay outside the product and are deleted; `diff` with the copies before returning confirmed the restoration.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: operation with a real client (CLI) was not run: it is outside `Scope`. The basis is the hook input and response and the raw arguments from the T0058 report (CLI 2.1.346, one run per scenario, a `general-purpose` subagent, `-p` mode).
- Tool output schema: the refusal is assembled from the properties of the tool's output schema so that its shape matches an ordinary response; if the package changes the way it describes the output schema, the `RoleCheckTests` test (which reads the `record` field) will show it.
- The session hash in the journal line and the agent marker are not protected from forgery at the call level if the hook is not connected: then the model can pass `agentId` itself, and the server will accept `main`. This is covered only by connecting the hook (the hook overwrites the field, T0058, scenario 2). The situation "no hook, the model passes `agentId` itself" is not verified by a client test (`UNCHECKED`); the server tests only pin down that the server trusts the field as it came.
- The journal has no locking between processes, since each process writes to its own file; with a coincidence of start time and process number (an OS failure) the lines would merge into one file — unlikely, not handled.
- A journal write failure is reported to stderr on every call; with a permanently unavailable directory the client will get a line per call (the client reads the server's stderr).

### FollowUp

- `LEAD`: step 4 of plan P3 (a run in the CLI): connect the hook in a project, check two leads, an assignee calling a lead's tool, and the journal file; separately check the "no hook" and "the model passed `agentId`" scenarios.
- `LEAD`: decide whether `agentId` is needed in the change journal lines in the database (see `OUT_OF_SCOPE`).
