# `T0007` — Implementing the read-only probe tool for P0

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0007_20261212-1802_CODER_probe.md`

## Summary

- An MCP server in C# net10.0 was created with the only direct dependency `ModelContextProtocol.Core` 2.4.1 and one read-only tool `probe` (stdio), and also an xUnit test project. Everything is in `gray-factory-mcp/`.
- Release build: 0 errors, 0 warnings. Tests: 16 of 16 green.
- The red phase is confirmed: with a transformation stub 10 of 16 tests failed for the expected reason (`Missing` instead of `Present`/`Invalid`). A deliberate break (an empty string gives `present`) brings down exactly one test `Read_NullEmptyOrNonString_ReturnsInvalidWithoutHash(metaJson: {"threadId":""})`. The code was returned, 16 of 16 green.
- The framework-dependent publication is done: `runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe`.
- The EXE without `--lab` and with an empty `--lab`: exit code 2, a message in stderr, stdout empty (0 bytes).
- Source search: `Console.Out`/`Console.Write`, files, network, logging, environment reading were not found; `Arguments` occurs only in a comment.
- Not checked (per the ticket this is `TESTER`'s work): exchange with the published process over stdio, the match of the structured and text answer through real stdio.

## FAILED

- The first build failed: CA1849 (`Console.Error.WriteLine` in the asynchronous `Program.cs`). Fixed by replacing it with `await Console.Error.WriteLineAsync`. Cause: `D:/.DEV/Directory.Build.props` enables `EnforceCodeStyleInBuild` and analyzers; this file was not created in the project code.
- The second build failed: CS0266 in a test helper (`IReadOnlyDictionary` instead of `IDictionary` for `CallToolRequestParams.Arguments`). The parameter type was fixed.
- After returning the real `MetaFieldReader.cs` from a copy, the first build did not rebuild the project: the copy kept the old timestamp, and the tests failed on the stub once more. I updated the timestamp and rebuilt, the tests became green. This is a process misunderstanding, the product has nothing to do with it. There are such entries in the log.
- The first attempt to run the EXE for the check without `--lab` went into the void: in the redirection command stdin referred to a not yet created file. The check was repeated after creating the file, the result is above.
- No edits outside the assignment's scope were made.

## BLOCKED

none

## OUT_OF_SCOPE

- The directory `D:/.DEV/` contains a shared `Directory.Build.props` (enables `EnforceCodeStyleInBuild`, nullable warnings as errors). It affects the build of the lab project, although it is outside `gray-factory-lab`. If the lab must be isolated, its own `Directory.Build.props` is needed in `gray-factory-mcp/` (by a separate ticket).
- `git init` was not run per the ticket, so `git status` is unavailable; the full list of files was checked against the directory.

## IMPLEMENTED

- The solution `GrayFactory.Mcp.slnx` (the default format of SDK 10.0.405), the server project `src/GrayFactory.Mcp.Probe` (net10.0, Exe), the test project `tests/GrayFactory.Mcp.Probe.Tests` (the packages of the standard `dotnet new xunit` template plus a reference to the server project).
- The pure transformation of a `_meta` field — `MetaFieldReader.Read(JsonObject?, string)` returns `MetaField(Status, Sha256)`. Statuses `missing`/`invalid`/`present` (enum `MetaFieldStatus` with lowercase value names), the hash is SHA-256 of the UTF-8 bytes, lowercase hex, only for `present`.
- `ProbeTool` (one instance per process, so the instance ID is constant) reads only `context.Params.Meta`. The response includes statuses and hashes of `threadId` and `sessionId`, the lab label, the PID, the instance ID, a new call ID on every call and `context.Server.NegotiatedProtocolVersion`.
- `ProbeServerOptions.Create(lab)` registers exactly one tool through `McpServerTool.Create` in `ToolCollection` with `Name = "probe"`, `ReadOnly = true`, `UseStructuredContent = true`; there are no model parameters. Moved out of `Program.cs` so that tests bring up the same server without duplication.
- `Program.cs` is only the assembly point: parsing `--lab`, `StdioServerTransport`, `McpServer.Create`, `await using`, `RunAsync`. `loggerFactory` is not set. Without `--lab` or with an empty value: a message in stderr and code 2 before the protocol starts.
- The choice of the handler-level test method: a client-server from Core over in-memory streams (`System.IO.Pipelines.Pipe` from the shared framework, `StreamServerTransport` + `StreamClientTransport` + `McpClient`). Reason: `RequestContext` cannot be created by hand without a server, and a direct delegate call would not verify the real passing of `_meta` and the exclusion of arguments from the ID source. No new packages or mocks were needed; the test helper `ProbeServerHarness` starts a real server.
- Tests (16 cases): `MetaFieldReaderTests` — absent `_meta`, empty `_meta`, absent key; `null`, empty string, number, boolean, object, array; the hash for ASCII, Cyrillic and emoji is compared with an independently computed SHA-256 UTF-8. `ProbeToolTests` — the catalog contains one tool `probe` with `readOnlyHint` without input properties; a call with an ID, then without `_meta`, gives `missing` without a hash; `threadId`/`sessionId` in model arguments have no effect; call IDs differ, the instance ID is the same, the label and PID are correct, the protocol version is non-empty.
- `README.md` (purpose, build, publication, `--lab` example) and `.gitignore` (`bin/`, `obj/`, IDE directories and files).

## FACTS

### Delivered

- The published EXE: `runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe` (framework-dependent, next to it `GrayFactory.Mcp.Probe.dll`, `ModelContextProtocol.Core.dll` and dependencies).
- Check log: [RUNLOGS/T0007_20261212-1804_CODER_probe_log.txt](../../../RUNLOGS/T0007_20261212-1804_CODER_probe_log.txt).

### Files

Created in `gray-factory-mcp/` (paths relative to it; `AGENTS.md` is not changed, its timestamp 16:51 is the same):

- `GrayFactory.Mcp.slnx`
- `.gitignore`
- `README.md`
- `src/GrayFactory.Mcp.Probe/GrayFactory.Mcp.Probe.csproj`
- `src/GrayFactory.Mcp.Probe/Program.cs`
- `src/GrayFactory.Mcp.Probe/MetaFieldStatus.cs`
- `src/GrayFactory.Mcp.Probe/MetaField.cs`
- `src/GrayFactory.Mcp.Probe/MetaFieldReader.cs`
- `src/GrayFactory.Mcp.Probe/ProbeResult.cs`
- `src/GrayFactory.Mcp.Probe/ProbeTool.cs`
- `src/GrayFactory.Mcp.Probe/ProbeServerOptions.cs`
- `tests/GrayFactory.Mcp.Probe.Tests/GrayFactory.Mcp.Probe.Tests.csproj`
- `tests/GrayFactory.Mcp.Probe.Tests/MetaFieldReaderTests.cs`
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeServerHarness.cs`
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeToolTests.cs`

Created by the build or checks (in `.gitignore` or outside the repository):

- `gray-factory-mcp/src/*/bin/`, `gray-factory-mcp/src/*/obj/`, `gray-factory-mcp/tests/*/bin/`, `gray-factory-mcp/tests/*/obj/`.
- `runtime/BUILD/probe/` (the publication result).
- `runtime/BUILD/nuget/packages` and `runtime/BUILD/nuget/http-cache` (local NuGet caches).
- `runtime/RUNLOGS/T0007_20261212-1804_CODER_probe_log.txt`.
- The template `UnitTest1.cs` was deleted.

### ChecksRun

Process environment: `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` were set per the ticket; SDK 10.0.405; global settings were not changed. Restore from nuget.org was done for `ModelContextProtocol.Core` 2.4.1, its dependencies (`Microsoft.Extensions.AI.Abstractions` 10.11.0, `Microsoft.Extensions.Logging.Abstractions` 10.0.14, `Microsoft.Extensions.DependencyInjection.Abstractions` 10.0.14) and the xunit template packages.

- `dotnet build GrayFactory.Mcp.slnx -c Release` — 0 errors, 0 warnings. Matches the expected.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` — Passed 16, Failed 0. Matches the expected.
- Red phase with the `MetaFieldReader` stub (always `Missing`) — Failed 10, Passed 6, reason `Expected: Present/Invalid, Actual: Missing`. The expected reason.
- Deliberate break (the condition `!string.IsNullOrEmpty(text)` removed) — Failed 1: the empty string test; `Invalid` expected, `Present` received. After returning the code — 16 of 16 green.
- `dotnet publish src/GrayFactory.Mcp.Probe -c Release --self-contained false -o runtime/BUILD/probe` — code 0, the EXE is in place.
- Running the EXE without arguments and with `--lab ""` — code 2, stderr: `Missing or empty --lab <label>. Usage: GrayFactory.Mcp.Probe --lab <label>`, stdout 0 bytes.
- Search of `src/` (`Console.Out|Console.Write|File.|StreamWriter|HttpClient|Socket|Arguments|GetEnvironment|ILogger`) — the only match is a comment in `ProbeTool.cs`. `Console.Error.WriteLineAsync` in `Program.cs` writes to stderr.
- `ModelContextProtocol.Core` 2.4.1 is the only `PackageReference` in the server project.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED` Serialization of `ProbeResult` through real stdio and the match of the text and structured representations were verified only on the structured content in tests over in-memory streams; the text block was not checked by tests. The `TESTER` ticket is intended for this.
- `UNCHECKED` The behaviour of the installed Desktop (delivery of `threadId`/`sessionId`, parallel calls, fork, resume) was not checked, as the P0 boundary provides.
- The catalog test checks the absence of input properties by `inputSchema`; the exact schema form is formed by the SDK.
- The hash does not prove authority: the client sets the metadata.
- The external `D:/.DEV/Directory.Build.props` takes part in the build (see `OUT_OF_SCOPE`); when building in another environment the analyzer result may differ.

### FollowUp

- `LEAD`: accept the report and hand it to the owner for a personal code review before connecting to any client.
- `TESTER`: independently check the published EXE over stdio — the tool catalog, the match of the structured and text answers, no leak of the previous ID, impossibility of passing identity by an argument.
- `LEAD`: decide whether an own `Directory.Build.props` is needed to isolate the lab.
