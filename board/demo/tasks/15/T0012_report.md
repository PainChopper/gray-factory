# `T0012` — Nested form of the probe answer

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0012_20261212-1837_CODER_nested.md`

## Summary

- `ProbeResult` was moved to the nested form: `threadId`, `sessionId`, `claudeCodeSessionId`, `toolUseId` — each a `MetaField` object of the form `{ status, sha256 }`. There are no flat `*Status`/`*Sha256` pairs. The `ProbeResult` constructor shrank from 16 to 12 parameters.
- `ProbeTool` passes the results of `MetaFieldReader.Read` and the ready environment value straight into the answer constructor; the manual moving of status and hash was removed.
- Release build: 0 errors, 0 warnings. Tests: 27 of 27 green (there were 26, one JSON-level test added).
- A deliberate swap of `threadId`/`sessionId` in `ProbeTool` brings down 3 tests (swap, parallel calls and JSON form). The code was returned, 27 of 27 green.
- The EXE was republished. Running without `--lab`: code 2, message in stderr, stdout empty.
- The actual `outputSchema` and the `missing` answer were taken from the published EXE over stdio (see `ChecksRun`). The previous behaviour is kept: a `null` hash comes as an explicit key, `required` contains the top-level fields.
- `Program.cs` was not changed (timestamp 18:18, as after T0010). `AGENTS.md` was not changed. There are no new packages.

## FAILED

- The red phase turned out to be a compile one: the tests referring to `result.ThreadId.Status` did not build against the previous flat form (20 CS1061 errors). The expected reason (no members of the nested form), but no behavioural failures were observed before the code was replaced.
- No edits outside the assignment's scope were made.

## BLOCKED

none

## OUT_OF_SCOPE

- In the log and output of the stdio check, the `claudeCodeSessionId` field of the launched EXE turned out to be `present`: the process inherited `CLAUDE_CODE_SESSION_ID` from the environment of the agent that launched the check. This is expected behaviour, but TESTER checks must take into account that the value depends on the environment of the launching process.

## IMPLEMENTED

- `ProbeResult.cs`: eight flat parameters were replaced by four `MetaField` named `ThreadId`, `SessionId`, `ClaudeCodeSessionId`, `ToolUseId`. The other parameters (`MetaKeys`, `ClientName`, `ClientVersion`, `Lab`, `ProcessId`, `InstanceId`, `CallId`, `ProtocolVersion`) are unchanged.
- `ProbeTool.cs`: `new ProbeResult(MetaFieldReader.Read(meta, "threadId"), MetaFieldReader.Read(meta, "sessionId"), claudeCodeSessionId, MetaFieldReader.Read(meta, "claudecode/toolUseId"), metaKeys, ...)`. `MetaField.cs` was not changed: a `record struct` with `Status` and `Sha256` is serialized by the SDK as `status`/`sha256`, the status as a string through the already existing converter.
- Tests: all previous checks are kept and moved to `result.X.Status` / `result.X.Sha256`. Added `Probe_StructuredJson_HasNestedIdentityObjectsAndNoFlatKeys` — by the structured JSON the four fields have objects with `status` and `sha256`, the values `present`/`missing` are correct, there are no keys with the suffix `Status`/`Sha256` at the top level. A method `ProbeJsonAsync` was added to `ProbeServerHarness`, and `ProbeAsync` now deserializes its result.
- `README.md`: the nested form `{ status, sha256 }` for the four fields is described.

## FACTS

### Delivered

- The published EXE: `runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe`.
- Check log: [RUNLOGS/T0012_20261212-1838_CODER_nested_log.txt](../../../RUNLOGS/T0012_20261212-1838_CODER_nested_log.txt).

### Files

Changed in `gray-factory-mcp/` (paths relative to it):

- `src/GrayFactory.Mcp.Probe/ProbeResult.cs`
- `src/GrayFactory.Mcp.Probe/ProbeTool.cs`
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeToolTests.cs`
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeServerHarness.cs`
- `README.md`

Not changed: `Program.cs`, `MetaField.cs`, `MetaFieldReader.cs`, `ProbeServerOptions.cs`, `AGENTS.md`, `runtime/BUILD/tester/`. Outside the product: `runtime/BUILD/probe/` republished, the log `RUNLOGS/T0012_20261212-1838_CODER_nested_log.txt` created.

### ChecksRun

Environment: `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` under `runtime/BUILD/nuget`; SDK 10.0.405.

- Red phase: `dotnet build ... -c Release` with updated tests and the previous product — 20 CS1061 errors (no `ThreadId`, `SessionId`, `ClaudeCodeSessionId`, `ToolUseId`).
- `dotnet build GrayFactory.Mcp.slnx -c Release` after the change — 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` — Passed 27, Failed 0.
- A swap of the keys `threadId`/`sessionId` in `ProbeTool` — Failed 3 of 27: `Probe_DifferentThreadIdAndSessionId_EachHashMatchesItsOwnValue`, `Probe_ConcurrentCallsWithDifferentThreadIds_EachResponseHasItsOwnHash`, `Probe_StructuredJson_HasNestedIdentityObjectsAndNoFlatKeys`. After the return — 27 of 27.
- `dotnet publish src/GrayFactory.Mcp.Probe -c Release --self-contained false -o runtime/BUILD/probe` — code 0.
- Running the EXE without `--lab` — code 2, stderr `Missing or empty --lab <label>. Usage: GrayFactory.Mcp.Probe --lab <label>`, stdout 0 bytes.
- A stdio session with the published EXE (`--lab t12`, `initialize` on revision 2025-11-25, `tools/list`, `tools/call` without `_meta`; full output in the log). The first attempt to feed all input from a file closed stdin at once and gave no answers (the server ended on EOF before processing); the second, reading the answer after each line, worked. Exit code 0, stderr empty.
  - `outputSchema` of each of the four identity fields: `{"type":"object","properties":{"status":{"type":"string","enum":["missing","invalid","present"]},"sha256":{"type":["string","null"]}}}` — without `required` inside the object; the top-level `required` lists `threadId`, `sessionId`, `claudeCodeSessionId`, `toolUseId`, `metaKeys`, `clientName`, `clientVersion`, `lab`, `processId`, `instanceId`, `callId`, `protocolVersion`. The `string|null` types of `clientName`, `clientVersion`, `protocolVersion` are the same. Annotations: `readOnlyHint: true`, `openWorldHint: false`.
  - The `missing` answer: `"threadId":{"status":"missing","sha256":null}`; likewise `sessionId` and `toolUseId`; `"metaKeys":[]`. A `null` hash is an explicit key, as before the change; the `content` text block contains the same JSON as `structuredContent` (they match visually on this call; a formal comparison is TESTER's task).
  - A change relative to T0011: the hashes are no longer in the top-level `required` but moved into a nested object without `required`; a client that validates the schema accepts both an explicit `null` and the absence of `sha256`.
- Search: `Program.cs` was not changed (timestamp 18:18:21 is the same).

## JUDGMENT

### IssuesAndRisks

- The answer contract was changed without backward compatibility (by the owner's decision): the TESTER script (`runtime/BUILD/tester/`) reads the previous flat keys and will not work without edits. I did not change it, per the ticket.
- A formal comparison of `content` and `structuredContent` and behaviour with real Claude Code were not checked (`UNCHECKED`).

### FollowUp

- `TESTER`: update the script for the nested form and repeat the comparison of the schema and answer representations.
- `LEAD`: accept the report; hand the code to the owner for review.
