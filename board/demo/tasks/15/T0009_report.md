# `T0009` — Review of the probe server (P0)

Role: `REVIEWER`
Task: ``
SourceTicket: `MAIL/REVIEWER/IN/T0009_20261212-1808_REVIEWER_probe.md`

## Summary

- All the product code and tests in `gray-factory-mcp/` (except `AGENTS.md`, `bin/`, `obj/`) were checked: 7 server files, 3 test files, both `.csproj`, `.slnx`, `README.md`, `.gitignore`. Cross-checked with the `Acceptance` of T0007, the section "First small diff" in `PLANS/P0.md`, `review-csharp.md` and the SDK v2.4.1 sources.
- Verdict: the code can be handed to the owner for personal review without required fixes. `CHANGES_REQUIRED` is empty.
- Isolation of parallel calls: there is no shared mutable state. The SDK processes requests concurrently, but `ProbeTool` stores only the immutable `lab` and `_instanceId`. `Meta` is taken from the parameters of the specific request. There is no leak of the previous ID.
- Leak of original IDs: no paths into the response, stderr, an exception or a file were found. Only the status and SHA-256 go into the response. No logger is set.
- Recommendations (non-blocking): the test does not distinguish a swap of the `threadId` and `sessionId` hashes; there is no test of parallel calls; the text and structured answers are not compared; a possible discrepancy between `outputSchema` (the `*Sha256` fields as `required`) and the actual answer without `null` — `HYPOTHESIS`, check in T0008/TESTER; `ProbeServerOptions` returns `McpServerOptions`, the name is misleading.
- Limitations: I did not run the build, tests and EXE (forbidden). Part of the conclusions about the SDK relies on a retelling of the sources rather than a line-by-line reading; marked `UNCHECKED`.

## FAILED

- WebFetch returned a retelling of the SDK sources without line numbers, and the file `McpServerImpl.cs` was cut off after 100000 characters. The conclusions about the SDK below are given by member names, not lines; the unread part is marked `UNCHECKED`.

## BLOCKED

none

## OUT_OF_SCOPE

- `D:/.DEV/Directory.Build.props` (outside `gray-factory-lab`) takes part in the build and enables `EnforceCodeStyleInBuild` and nullable as errors. Expected per the ticket (Inputs), the decision on isolating the lab is for LEAD/the owner.
- The `_meta` fields for Claude Code (T0008): the names `threadId`/`sessionId` were not assessed as a choice, only as a T0007 requirement.
- `README.md`: code blocks without a language (`text`/`powershell`) — cosmetic.

## APPROVED

The current change can be accepted and handed to the owner for personal review. No finding prevents acceptance: there are no required fixes, the `Acceptance` criteria of T0007 are met by the code and by CODER's log (I did not run the build and tests).

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- Code: `gray-factory-mcp/src/GrayFactory.Mcp.Probe/{Program,ProbeTool,ProbeServerOptions,MetaFieldReader,MetaField,MetaFieldStatus,ProbeResult}.cs`, `GrayFactory.Mcp.Probe.csproj`; `tests/GrayFactory.Mcp.Probe.Tests/{ProbeToolTests,MetaFieldReaderTests,ProbeServerHarness}.cs`, `.csproj`; `GrayFactory.Mcp.slnx`, `README.md`, `.gitignore`. There is no Git, the diff is all the code.
- Ticket T0007, `PLANS/P0.md`, the CODER report and the log `RUNLOGS/T0007_20261212-1804_CODER_probe_log.txt` (16/16 green, red phase 10/16, the mutation brings down one test, EXE without `--lab` — code 2, stdout empty), the ANALYST report T0005, `D:/.DEV/Directory.Build.props`, the rules `review-csharp.md`.
- SDK v2.4.1 (GitHub, through WebFetch): `AIFunctionMcpServerTool.cs`, `StdioServerTransport.cs`, `RequestParams.cs`, `McpServerImpl.cs` (the first 100000 characters), `McpSessionHandler.cs`.

### Observations

- The rules `review-csharp.md`: one top-level type per file, all types in a namespace, no interfaces or delegates, no `HttpClient`/`async void`/`.Result`/empty `catch`/`#pragma`/`NoWarn`/`DateTime.*`/`Thread.Sleep`, no secrets. `Program.cs` contains only parsing of `--lab` and startup — acceptable.
- SDK: `RequestContext` is bound on every call (`InvokeAsync` creates `RequestServiceProvider<CallToolRequestParams>(request)`), the parameter is excluded from the schema (`ConfigureParameterBinding`). `Meta` is a `JsonObject?` property of the request parameters (`RequestParams.cs`, lines 25-27), no `AsyncLocal` or shared request context was found in the part read.
- SDK: requests are processed concurrently, each message is started as a separate task (`McpSessionHandler.ProcessMessagesCoreAsync`). The session fields (`_negotiatedProtocolVersion`, `_clientInfo`, `_clientCapabilities`) do not contain the call ID; `NegotiatedProtocolVersion` is fixed on the first value.
- SDK: a tool exception turns into `IsError` with a text without `exception.Message`, except `McpException` (`CreateToolCallErrorResult`). The payload is logged only at Trace; `loggerFactory` is not set, that is, `NullLogger`.
- SDK: the structured and text answers are built from one value but serialized separately (`CreateStructuredResponse` and the `_` branch for text). For clients of old protocol versions the structured answer may be wrapped into `{"result": ...}`, the text not.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Solution, net10.0 project, the only direct dependency `ModelContextProtocol.Core` 2.4.1, xUnit test project, README and `.gitignore`; `AGENTS.md` not changed; no extra files | `GrayFactory.Mcp.slnx`; `GrayFactory.Mcp.Probe.csproj:4-12`; `GrayFactory.Mcp.Probe.Tests.csproj:10-23`; the directory file list | One `PackageReference` in the server; in the tests the packages of the `dotnet new xunit` template and a reference to the project. There are no extra product files. The immutability of `AGENTS.md` is confirmed by the CODER report (timestamp), not verified by comparison `UNCHECKED` | met |
| Exactly one tool `probe`, without model parameters, `ReadOnly`, `UseStructuredContent`, through `McpServerTool.Create`/`ToolCollection`/`StdioServerTransport`/`McpServer.Create`; no own JSON-RPC, dispatcher, DI, extra interfaces | `ProbeServerOptions.cs:10-25`; `ProbeTool.cs:11`; `Program.cs:19-21` | The only delegate parameter is `RequestContext`, excluded from the schema. The flags are set (`:17-18`). No interfaces or DI | met |
| Three statuses `missing`/`invalid`/`present` | `MetaFieldReader.cs:12-23`; `MetaFieldStatus.cs:9-19`; `MetaFieldReaderTests.cs:10-35` | No `_meta` or key — `missing`; `null`, empty string, number, boolean, object, array — `invalid` (`TryGetValue<string>` returns false for `null` and non-strings); non-empty string — `present` | met |
| Hash = SHA-256 UTF-8, lowercase hex, only for `present`; Unicode | `MetaFieldReader.cs:19-20`; `MetaFieldReaderTests.cs:37-50` | `Encoding.UTF8.GetBytes`, `Convert.ToHexStringLower`; Cyrillic and emoji are compared with an independent computation. For `missing`/`invalid` the hash is `null` | met |
| The source of the ID is only `context.Params.Meta`; model arguments have no effect | `ProbeTool.cs:13-16`; `ProbeToolTests.cs:41-57` | `Arguments` is not read in the code; a test with fake IDs in the arguments gives `missing` without a hash | met |
| After a call with an ID, a call without `_meta` gives `missing` without a hash | `ProbeToolTests.cs:23-39` | A sequential scenario on a real in-memory server | met |
| Call ID new, instance ID constant | `ProbeTool.cs:9,25-26`; `ProbeToolTests.cs:59-72` | `_instanceId` is a field of the only instance per process; `Guid.NewGuid()` on every call | met |
| Without `--lab` or with an empty one — an error before the protocol starts, non-zero code, stdout empty | `Program.cs:4-17`; the log, last section | Code 2, message in stderr, stdout 0 bytes. The parsing inside `Program.cs` is not covered by a unit test (not required), confirmed by the log | met |
| No writing to stdout, files, network; no logging of IDs, environment, full request | the whole `src/`; `Program.cs:15`; `ProbeResult.cs:4-13` | `Console.Error.WriteLineAsync` is the only output and without request data; `loggerFactory` is not set; `ProbeResult` has no raw IDs | met |
| Release build without errors, tests green, the test catches a break, log | CODER's log | 0/0, 16/16, the mutation brings down the empty string test. Not run by me | met (by the log; not rechecked) |
| EXE in `runtime/BUILD/probe`, path in the report | the CODER report, section Delivered; the log | Publication code 0; I did not check the presence of the file in the directory | met (by the log) |
| The CODER report follows the template, full file list, all failures | the T0007 report | The file list matches the directory; the failures are described | met |
| Isolation of parallel calls | `ProbeTool.cs:7-28`; `McpSessionHandler.ProcessMessagesCoreAsync` | The state of `ProbeTool` is two immutable fields; the rest is in local variables. It runs concurrently, but there is nothing to share. Not confirmed by a parallel call test | met by the code; no test |
| No leak of original IDs | `MetaFieldReader.cs`; `ProbeTool.cs`; `ProbeResult.cs`; SDK `CreateToolCallErrorResult`, logging | The ID value lives in the local variables of `Read`; only the hash goes into the response. There are no exceptions with IDs in the code; SDK messages do not include values; the logger is empty. An unhandled exception in `Program.cs` prints a trace without ID values | met |
| The text and structured answers are consistent | `ProbeServerOptions.cs:18`; SDK `CreateStructuredResponse` | Both from one value. The tests read only `StructuredContent`; the text block is not compared | not checked (`UNCHECKED`: the check over stdio is TESTER's task) |
| Correct disposal of `StdioServerTransport` and `McpServer` | `Program.cs:20-21` | `await using` disposes the server; `RunAsync` in the SDK calls `DisposeAsync` in `finally`. `McpSessionHandler.DisposeAsync` does not dispose the transport; whether `McpServerImpl` disposes it is `UNCHECKED` (the file was not read completely). The process ends right after, so in practice it is harmless | not checked (`UNCHECKED`) |

### Recommendations

- `ProbeToolTests.cs:23-39` — the `sessionId` hash is not compared with the expected one; a swap of `threadId`/`sessionId` in `ProbeTool.cs:19-22` will not be caught by the test. Set different values and compare both hashes with the SHA-256 of each — cheap and closes the gap.
- `ProbeToolTests.cs` — add a test of parallel calls (for example, `Task.WhenAll` with different `threadId`) and a check that each answer contains the hash of its own value. This is a direct answer to the P0 review question "can a parallel call see someone else's data"; now it is confirmed by reasoning over the code.
- `ProbeToolTests.cs` — in one test compare the JSON of the text block (`Content`) with `StructuredContent`: so far the consistency of representations is checked only by TESTER.
- `ProbeResult.cs:4-13` — `HYPOTHESIS`: the fields `ThreadIdSha256` and `SessionIdSha256` without a default value may get into `required` of `outputSchema`, while with `null` the SDK omits the property in the response (`WhenWritingNull` in `McpJsonUtilities`). Clients that check `structuredContent` against the schema would then reject a `missing`/`invalid` answer. Unit tests do not see this, `McpClient` does not validate the schema. Check `tools/list` over stdio (TESTER) and, if confirmed, set `= null` for both hashes. It could not be confirmed in the SDK sources.
- `ProbeServerOptions.cs:6-8` — the name returns `McpServerOptions` but is named like a settings type; rename, for example, to `ProbeServer` with a method `CreateOptions`. The type itself is needed: a common entry for `Program.cs` and tests, there is no extra layer.
- `Program.cs:13` — `IsNullOrWhiteSpace` rejects a string of spaces too, the ticket speaks only of an empty value. Acceptable, note it for the owner; unfamiliar arguments and `--lab=value` are silently ignored (the usage message is shown only when the label is missing).
- `ProbeServerHarness.cs:25-39` — if `McpClient.CreateAsync` throws, the started server is not disposed; acceptable for P0.
- `ProbeServerOptions.cs:12-19` — consider `OpenWorld = false`: the tool interacts with nothing external, and by default the hint `openWorldHint` is true. The decision depends on the client, T0008.

Answers to the review questions of `PLANS/P0.md`:

- The ID transformation is verified without a server: `MetaFieldReader.Read` is a pure static function, 11 tests (`MetaFieldReaderTests.cs`) call it directly.
- A parallel call cannot see someone else's data: by the code there is no shared mutable state (see the matrix). Not confirmed by a test.
- There are no interfaces. The need for the types: `MetaFieldReader` — needed for verification without a server; `MetaField` and `MetaFieldStatus` — the result of this transformation; `ProbeResult` — the typed answer for the SDK schema; `ProbeTool` — carries `lab` and the instance ID; `ProbeServerOptions` — a common entry for `Program.cs` and tests; `ProbeServerHarness` — the only way to call the handler with a real `RequestContext` without mocks. No extra layers or forwarding wrappers were found.
- Tests through a client-server over in-memory streams are a justified choice: `RequestContext` cannot be created by hand; there are no new packages.

### FollowUp

- TESTER: over stdio check `tools/list` (the schema, `required` for the hashes), the match of the text and structured answers, repeats with different `_meta`, parallel calls.
- LEAD: decide whether to give CODER a small ticket on the tests from Recommendations (the first two items) before connecting to the client.
- T0008 (ANALYST): take into account `OpenWorld` and the actual `_meta` fields of Claude Code.
- Read the rest of `McpServerImpl.cs` (after 100000 characters) if it matters to the owner to confirm the disposal of the transport.
