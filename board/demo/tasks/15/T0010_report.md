# `T0010` — Reworking probe for Claude Code CLI

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0010_20261212-1815_CODER_claude.md`

## Summary

- `probe` was reworked for Claude Code CLI: added the status and SHA-256 of `CLAUDE_CODE_SESSION_ID` (read once at startup in `Program.cs`), the sorted names of `_meta` keys, the status and hash of `claudecode/toolUseId`, the client name and version, `OpenWorld = false`. The previous fields are kept.
- Release build: 0 errors, 0 warnings. Tests: 26 of 26 green (T0007 had 16).
- The red phase is confirmed: on stubs 5 of the 25 new tests failed (environment status/hash, `toolUseId`, `_meta` keys, client) for the expected reason (`Missing`/`null`/empty list).
- A deliberate swap of the `threadId`/`sessionId` hashes in `ProbeTool` brings down 2 tests: `Probe_DifferentThreadIdAndSessionId_EachHashMatchesItsOwnValue` and `Probe_ConcurrentCallsWithDifferentThreadIds_...`. The code was returned, 26 of 26 green.
- The EXE was republished into `runtime/BUILD/probe`. Running without `--lab`: code 2, message in stderr, stdout empty.
- The reviewer's deferred recommendations are not implemented. There are no new packages, `AGENTS.md` is not changed.
- Client name and version: in tests over in-memory streams the values arrive on both protocol revisions. Verified only against the SDK 2.4.1 client, not against Claude Code (`UNCHECKED`).
- Not checked: the real behaviour of Claude Code (connection excluded by the ticket); comparison of the text and structured answers over stdio (TESTER's task).

## FAILED

- One of my Bash calls (a bulk file edit through a heredoc with `python -`) hung and was stopped; part of the edits from it were not applied (only `ProbeResult.cs` changed). I wrote the rest with separate commands and checked with `grep`. No damage.
- In the same command I used `cd`, which contradicts the environment requirements. Files outside the `cd` were not affected; it was not used again.
- The first versions of two tests turned out wrong. The tests "without `_meta` — an empty list" and "key names" failed on a green implementation: the SDK 2.4.1 client by default (revision 2026-07-28) itself adds the keys `io.modelcontextprotocol/clientCapabilities`, `.../clientInfo`, `.../protocolVersion` to `_meta`. The cause is in the test, not the product. Fixed: these two tests are pinned to revision `2025-11-25` (the `protocolVersion` parameter of the helper), where the client adds nothing. I did not weaken the checks.
- The log name `T0010_20261212-1822_...` was chosen in advance by an estimate of time; the actual time of report creation is 18:20. I did not rename the log.
- No edits outside the assignment's scope were made.

## BLOCKED

none

## OUT_OF_SCOPE

- On revision 2026-07-28 the SDK client puts `io.modelcontextprotocol/*` keys into the `_meta` of every request, so `metaKeys` on such a revision is never empty. This agrees with T0008; TESTER should tell apart the client's keys and Claude Code's keys.
- The rest of T0007's `OUT_OF_SCOPE` (the shared `D:/.DEV/Directory.Build.props`) remains in force.

## IMPLEMENTED

- `MetaFieldReader.Classify(string?)` — the only pure function of hashing and classifying a string: `null` is `missing`, empty is `invalid`, otherwise `present` and SHA-256 UTF-8. `Read(JsonObject?, key)` uses it for string values of `_meta` (no hashing duplication; `null`, a non-string and an empty string in `_meta` are still `invalid`).
- `Program.cs` reads `CLAUDE_CODE_SESSION_ID` exactly once, immediately turns it into a `MetaField` and passes it to `ProbeServerOptions.Create(lab, MetaField)` → `ProbeTool`. The original value is not stored anywhere. Tests pass the value through the same input (`MetaFieldReader.Classify(value)` in `ProbeServerHarness`), they do not change the process environment.
- `ProbeTool` returns `ToolUseIdStatus/Sha256` (`claudecode/toolUseId` by the same rules as `threadId`), `MetaKeys` (top-level names, `StringComparer.Ordinal`, without values, empty without `_meta`), `ClientName`/`ClientVersion` from `context.Server.ClientInfo` (without own parsing of `_meta`), `ClaudeCodeSessionIdStatus/Sha256`.
- `ProbeResult` was extended with the new fields; `OpenWorld = false` and an updated tool description in `ProbeServerOptions`.
- Tests (26 in total): added environment (`null`/`""`/value), `_meta` keys sorted and without values, empty list without `_meta`, status and hash of `toolUseId`, different `threadId` and `sessionId` with a check of each hash, 20 parallel calls through `Task.WhenAll` with different `threadId` (each answer with the hash of its own value, call IDs distinct), `openWorldHint = false` in the catalog, client name and version on two revisions (default 2026-07-28 and `2025-11-25`).
- `README.md` updated: the new fields and that exactly one environment variable is read.

## FACTS

### Delivered

- The published EXE: `runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe`.
- Check log: [RUNLOGS/T0010_20261212-1822_CODER_claude_log.txt](../../../RUNLOGS/T0010_20261212-1822_CODER_claude_log.txt).

### Files

Changed in `gray-factory-mcp/` (paths relative to it):

- `src/GrayFactory.Mcp.Probe/MetaFieldReader.cs` — `Classify` added, `Read` uses it.
- `src/GrayFactory.Mcp.Probe/ProbeResult.cs` — new fields.
- `src/GrayFactory.Mcp.Probe/ProbeTool.cs` — a constructor parameter and new response fields.
- `src/GrayFactory.Mcp.Probe/ProbeServerOptions.cs` — the `MetaField` parameter, `OpenWorld = false`, description.
- `src/GrayFactory.Mcp.Probe/Program.cs` — reading `CLAUDE_CODE_SESSION_ID`.
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeServerHarness.cs` — parameters of the environment value and protocol revision, `ClientInfo` of the test client.
- `tests/GrayFactory.Mcp.Probe.Tests/ProbeToolTests.cs` — new and changed tests.
- `README.md`.

Not changed: `AGENTS.md`, `MetaFieldReaderTests.cs`, `MetaField.cs`, `MetaFieldStatus.cs`, project files. There are no new files in the product. Outside the product: `runtime/BUILD/probe/` republished, the log `RUNLOGS/T0010_20261212-1822_CODER_claude_log.txt` created.

### ChecksRun

Environment: `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` under `runtime/BUILD/nuget`; SDK 10.0.405.

- `dotnet build GrayFactory.Mcp.slnx -c Release` — 0 errors, 0 warnings. (On stubs there was 1 warning CS9113 about an unused parameter — it disappeared after implementation.)
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` — Passed 26, Failed 0.
- Red phase (stubs) — Failed 5, Passed 20 of 25; reasons: `Expected: Present/Invalid, Actual: Missing`, `Expected: "test-client", Actual: null`, an empty list instead of keys.
- A swap of the `threadId`/`sessionId` hashes in `ProbeTool` — Failed 2; after returning the code 26 of 26.
- `dotnet publish src/GrayFactory.Mcp.Probe -c Release --self-contained false -o runtime/BUILD/probe` — code 0, `GrayFactory.Mcp.Probe.dll` updated (18:20).
- Running the EXE without `--lab` — code 2, stderr `Missing or empty --lab <label>. Usage: GrayFactory.Mcp.Probe --lab <label>`, stdout 0 bytes.
- Search of `src/`: `GetEnvironmentVariable` occurs once, with `CLAUDE_CODE_SESSION_ID` (`Program.cs:19`); `Console.Out`/`Console.Write`, files, network, logger were not found.
- Client: the name and version set for the test client are returned both on the default revision (2026-07-28, the client passes `clientInfo` in `_meta`) and on `2025-11-25` (through `initialize`). The `null` value was not observed in these scenarios; when a client does not report `clientInfo`, the field will be `null` (not checked separately).

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED` The behaviour with real Claude Code (what values will come in `ClientInfo`, `_meta`, the environment) was not checked; the client was SDK 2.4.1.
- `UNCHECKED` The T0009 reviewer's hypothesis about `required` in `outputSchema` for hashes without a default value was not checked (outside the assignment; the new hashes are arranged the same way).
- The environment hash and `toolUseId` do not prove authority: the values are set by the launching process and the client.
- The test catalog now contains two tests pinned to `2025-11-25`; if the SDK changes the client behaviour, they will point to it.

### FollowUp

- `LEAD`: accept the report; hand the code to the owner for review (the deferred T0009 recommendations remain with the owner).
- `TESTER`: check over stdio the `tools/list` schema, the match of the text and structured answers, and behaviour with Claude Code after the owner's decision on connecting.
