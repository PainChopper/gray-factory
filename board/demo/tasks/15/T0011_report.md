# `T0011` — Independent check of the published probe over stdio

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0011_20261212-1821_TESTER_stdio.md`
TestedVersion: `No Git. The published BUILD/probe/GrayFactory.Mcp.Probe.exe (and .dll) per T0010, file time 2026-12-12 18:20; the content of gray-factory-mcp/ at the time of T0010. Server version in the discover answer: 0.1.0`

## Summary

- I ran the published EXE as a child process (stdin/stdout/stderr through pipes) with my own client on Python 3.14 (stdlib): `BUILD/tester/t0011_client.py`. In total 5 runs with the client plus a run without `--lab`. All scenarios from `Steps` gave PASS, there is no FAIL.
- The reviewer's hypothesis about `required` for the hashes is half confirmed: the `*Sha256` fields are indeed in `required` in `outputSchema`, but their type is `["string","null"]`, and on `missing`/`invalid` the server returns the key with the value `null` rather than omitting it. The `missing` answer conforms to the schema. There is no violation, the `= null` fix in `ProbeResult` is not needed.
- The text block parsed as JSON equals `structuredContent` in all checked calls (with `_meta`, without `_meta`, 16 parallel, revision 2026-07-28).
- Parallel calls (16 without waiting for answers) are isolated: each answer contains the hashes of its own `threadId` and `sessionId`, 16 different `callId`, one `instanceId`.
- The original synthetic values (and the parent's real `CLAUDE_CODE_SESSION_ID`) were found neither in stdout nor in stderr of any run. stdout contains only JSON lines.
- Revision 2026-07-28 was checked without `initialize` (specification: `_meta` with `io.modelcontextprotocol/protocolVersion`, `clientCapabilities`, `clientInfo`, optional `server/discover`): the server supports both revisions, `discover` returned `supportedVersions: ["2026-07-28"]`, calls work.
- Notes without FAIL: (a) on `missing` the hash is returned as an explicit `null` rather than absent; (b) `discover` lists only `2026-07-28`, although `initialize` with `2025-11-25` also works; (c) `metaKeys` on revision 2026-07-28 contains `io.modelcontextprotocol/*` — my client added them, as the revision requires.
- Limitations: I did not compare the `server/discover` model with the specification schema line by line; only operability was checked. The connection to Claude Code was not checked (excluded).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `server/discover` on revision 2026-07-28 returns `supportedVersions: ["2026-07-28"]` without `2025-11-25`, although the server serves `initialize` 2025-11-25. For the "dual-era" specification this is probably an inaccuracy (I did not check the requirements on the field's content). It affects only clients that decide by `discover` which revision to work on. The decision on a fix is for LEAD/the owner.
- The hashes in `outputSchema` are in `required` and allow `null`: for clients that drop `null` fields during serialization or do not understand the type `["string","null"]` this may be inconvenient. This is a note about clients, not checked and not confirmed.

## PASS

Conditions in all scenarios: the EXE is started by full path, working directory `BUILD/tester`, protocol `2025-11-25` through `initialize` unless stated otherwise. All values are synthetic. Log: `RUNLOGS/T0011_20261212-1823_TESTER_stdio_log.txt` (below "log"). The hashes were compared with `hashlib.sha256(value.encode("utf-8")).hexdigest()` in the client.

- 01 Without `--lab`: expected code 2, empty stdout. Fact: code 2, stdout 0 bytes, stderr `Missing or empty --lab <label>. Usage: ...`. PASS (log, `RUN nolab`).
- 02 `tools/list`: expected one tool `probe`, no input schema properties, `readOnlyHint=true`, `openWorldHint=false`. Fact: 1 tool, `inputSchema = {"type":"object","properties":{}}`, `annotations = {openWorldHint:false, readOnlyHint:true}`. PASS (log, `SCENARIO 02`).
- 03 A call with `_meta`: `threadId`=`thread-\u043a\u0438\u0440\u0438\u043b\u043b\u0438\u0446\u0430-🙂-1`, `sessionId`=`session-\u0441\u0438\u043d\u0442\u0435\u0442\u0438\u043a\u0430-🚀-2`, `claudecode/toolUseId`=`toolu_synthetic_3`. Expected each hash equal to the SHA-256 of its value, `metaKeys` sorted. Fact: three different hashes matched the independently computed ones (`e49bb82a…`, `157fdea6…`, `0328c75c…`), no swap; statuses `present`; `metaKeys = ["claudecode/toolUseId","sessionId","threadId"]`. PASS (`SCENARIO 03`).
- 04 Text and structure: the JSON of the text block equals `structuredContent` (the call from 03; also for calls without `_meta`, 16 parallel and on revision 2026-07-28). One text block, `isError` not set. PASS (`SCENARIO 04`, `05b`, `08`, `10`).
- 05 A call without `_meta` after a call with `_meta` in the same process: all three statuses `missing`, hashes `null`, `metaKeys = []`; no leak of previous values. PASS (`SCENARIO 05`).
- 05c The hypothesis about `required`: see the section JUDGMENT/ResultBasis. Result: the hypothesis is refuted in substance (there is no schema violation). PASS (`SCENARIO 05c`).
- 06 `null`, empty string, number 12345 in `threadId`: `threadIdStatus = invalid`, hash `null`, `metaKeys = ["threadId"]`. PASS (`SCENARIO 06` x3).
- 07 `threadId`/`sessionId` in `arguments`: (a) without `_meta` — `missing`/`missing`, no hashes; (b) with `_meta.threadId` — the hash is taken from `_meta`, `sessionId` `missing`. The server returned no errors (the arguments are not rejected, the input schema is empty, but the result does not change). PASS (`SCENARIO 07a`, `07b`).
- 08 16 parallel calls without waiting for answers, different `threadId` (Cyrillic, emoji) and `sessionId`: each answer by `id` contains the hashes of its own values, 16 different `callId`, one `instanceId`. PASS (`SCENARIO 08`). Sequential calls: different `callId`, one `instanceId` (`08b`).
- 09 `CLAUDE_CODE_SESSION_ID`: the synthetic `synthetic-cc-session-ΩΩ-0001` → `present`, hash `aca1e27a…` matched the independent one; variable not set → `missing`, hash `null`; empty → `invalid`, hash `null`. Four processes (A, B, C, D) — 4 different `instanceId` and 4 different PID; D got the hash of its own value. PASS (`SCENARIO 09a-09d`).
- 10 Revision 2026-07-28 without `initialize`: `server/discover` → `supportedVersions ["2026-07-28"]`, `tools/list` and `tools/call` with `_meta` (`io.modelcontextprotocol/protocolVersion`, `clientCapabilities`, `clientInfo`) work; the `threadId` hash is correct, `protocolVersion = 2026-07-28`, `clientName/clientVersion` = `t0011-tester`/`0.1` (from `_meta`), text equals structure. PASS (`SCENARIO 10`).
- 11 The original values (all synthetic ones and the parent's real session ID, compared only in memory, never printed) do not occur in the raw stdout/stderr of any run. PASS (`SCENARIO 11`).
- 12 stdout in all runs contains only valid JSON-RPC lines (0 non-JSON lines). PASS (`SCENARIO 12`).
- Termination: closing stdin leads to code 0 (run A and the others). After the run there are no `GrayFactory.Mcp.Probe` processes in the system (`tasklist`).

## FAIL

none

## FACTS

### Delivered

- The client `BUILD/tester/t0011_client.py` — repeats the whole check with one command (`C:\Python314\python.exe -I runtime/BUILD/tester/t0011_client.py`), writes the log into `RUNLOGS/`.

### ChecksRun

- `C:\Python314\python.exe -I runtime/BUILD/tester/t0011_client.py`, code 0; 23 checks, all PASS. The `CLAUDE_CODE_SESSION_ID` variable of the child process is set explicitly (synthetic value, empty or removed); the value from the parent's environment was not passed (`env.pop` before building the environment). Timeouts: waiting for an answer 20-30 s, process termination 10 s; the client waited for every process to finish.
- `tasklist | grep GrayFactory` after the run — empty.

### EvidenceAndArtifacts

- `RUNLOGS/T0011_20261212-1823_TESTER_stdio_log.txt` — all requests, answers, stderr, exit codes, scenario results, the full `outputSchema` (lines 16-130), the `missing` answer (line 148 and further).
- `BUILD/tester/t0011_client.py` — the client source (BUILD may be cleaned; the log is in RUNLOGS).

## JUDGMENT

### ResultBasis

- The hypothesis about `required`. An excerpt from `outputSchema` (log): `required = [threadIdStatus, threadIdSha256, sessionIdStatus, sessionIdSha256, claudeCodeSessionIdStatus, claudeCodeSessionIdSha256, toolUseIdStatus, toolUseIdSha256, metaKeys, clientName, clientVersion, lab, processId, instanceId, callId, protocolVersion]`; `threadIdSha256: {"type": ["string","null"]}` (the other three likewise). An excerpt from the `missing` answer (log, `call2 structured`): `"threadIdStatus":"missing","threadIdSha256":null,"sessionIdStatus":"missing","sessionIdSha256":null,...,"toolUseIdSha256":null`. All four `*Sha256` are in `required`, but they are present in the answer as `null`, and the schema allows `null`. So the answer is valid by the schema. The T0007 rule "there is no hash" is implemented as `null`, not as omitting the key; the discrepancy with the word "no" is formal (if omitting the key is needed, the schema must remove `required` for the hashes). I did not run schema validation programmatically (stdlib without jsonschema): the match was verified by comparing keys and type by hand in the client. Partly `UNCHECKED`: the behaviour of clients that strictly validate a `type` given as an array.
- Structure and text: the conclusion rests on a byte-wise comparison of the parsed JSON in every call answer.
- Isolation: 16 parallel calls with unique hashes in each of the two fields rule out mixing and carry-over of data. A call without `_meta` after a call with an ID does not show the previous hash.

### ScopeCompliance

- Only the published EXE as a child process; tests, project code, build, network, configs and MCP clients were not used. Writing only into `BUILD/tester/`, `RUNLOGS/T0011_*` and the report file.
- The real session ID was not passed to the child process and not output. The check for its presence in the output was done in memory.
- The entries in `RUNLOGS` contain synthetic values (requests). This is acceptable: they are not secrets. The server does not return them in answers and stderr.

### IssuesAndRisks

- On revision 2026-07-28 only operability without `initialize` was checked; the conformance of `server/discover` to the specification schema was not compared line by line. For the `supportedVersions` list without `2025-11-25` see `OUT_OF_SCOPE`.
- The order of answers in parallel calls was not fixed as a requirement; matching went by `id`.
- Behaviour under real Claude Code CLI (which fields it sends, how it validates the schema) was not checked by this ticket.

### FollowUp

- LEAD: decide whether omitting the key instead of `null` is needed (then remove `Sha256` from `required`); with the current behaviour no fix is required.
- LEAD: decide on `supportedVersions` in `server/discover`.
- The next step of P0 is a check with real Claude Code CLI (a separate ticket).
