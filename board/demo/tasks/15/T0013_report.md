# `T0013` — Repeated stdio check of probe with the nested answer form

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0013_20261212-1840_TESTER_nested.md`
TestedVersion: `No Git. BUILD/probe/GrayFactory.Mcp.Probe.exe and .dll, republished per T0012, file time 2026-12-12 18:38 (per T0012: 27 of 27 unit tests green)`

## Summary

- The client was updated: `BUILD/tester/t0013_client.py` (a copy of the T0011 client with a new parsing layer). All 26 checks were run (scenarios 01-12 from T0011 plus the new 05c-05e and 13) on both protocol revisions. Result: 26 PASS, 0 FAIL.
- The nested form is confirmed: `threadId`, `sessionId`, `claudeCodeSessionId`, `toolUseId` in all 76 structured answers are objects with exactly the keys `status` and `sha256`. There are no flat keys `*Status`/`*Sha256` in any answer (check 13: 0 violations).
- `outputSchema` matched the T0012 description: the four identity fields are objects `{status: enum[missing|invalid|present], sha256: ["string","null"]}`, without `required` inside; the top `required` has these four fields and the other eight. The `missing` and `present` answers were checked against the schema with my own minimal validator (type, enum, required, properties): no discrepancies.
- The scenario criteria were not weakened: the T0011 checks stayed the same (the code runs on a "flat view" built from the nested answer; hashes are compared with `hashlib`), only form and schema checks were added. The text/structure comparison now compares the raw JSON of the text block with the raw `structuredContent`.
- There are no discrepancies from T0011 besides the change of form: the same results on all scenarios, the same differences in `OUT_OF_SCOPE` of the T0011 report remain in force (see below).
- Limitation: the schema was checked by my own minimal validator, not a full JSON Schema; the behaviour of real Claude Code was not checked (excluded).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- The log contains lines `call1 structured=` / `call2 structured=` in the "flat view" (that is how my parsing layer prints them), not in the server's form; the actual nested answers are the `<-` lines in the log. This is a peculiarity of my client, not of the product.
- The T0011 notes remain relevant: `server/discover` lists only `2026-07-28` in `supportedVersions`, although `initialize` with `2025-11-25` works. The decision is for LEAD.
- The reviewer's hypothesis about `required` for the hashes is removed by the form itself: the hashes are no longer in `required`, `sha256` allows `null` and comes as an explicit key `null`.

## PASS

Conditions: the EXE is started by full path, working directory `BUILD/tester`, protocol `2025-11-25` through `initialize` (unless stated otherwise), synthetic values, `CLAUDE_CODE_SESSION_ID` of the child process set explicitly (the parent's value was not passed or printed). Log: `RUNLOGS/T0013_20261212-1841_TESTER_nested_log.txt` (below "log"); the expectations and facts of the scenarios are in it in the `### SCENARIO` lines.

- 01 Without `--lab`: code 2, stdout 0 bytes, message in stderr. PASS.
- 02 `tools/list`: one tool `probe`, no input properties, `readOnlyHint=true`, `openWorldHint=false`. PASS.
- 03 A call with `_meta` (`threadId`, `sessionId`, `claudecode/toolUseId`, Unicode): `threadId.sha256`=`e49bb82a…`, `sessionId.sha256`=`157fdea6…`, `toolUseId.sha256`=`0328c75c…` — all matched the independent SHA-256, no swap; `metaKeys` sorted. PASS.
- 04 The text block as JSON equals `structuredContent` (both raw). PASS; the same for `missing` (05b), 16 parallel and revision 2026-07-28.
- 05 A call without `_meta` after a call with `_meta`: three fields `{status:"missing", sha256:null}`, `metaKeys=[]`; no data carry-over. PASS.
- 05c The `missing` answer against `outputSchema`: PASS, excerpt — `threadId={'status':'missing','sha256':None}`, `sessionId`, `toolUseId` likewise, `claudeCodeSessionId` = `present` with a hash (set in the process environment).
- 05d The `present` answer against `outputSchema`: PASS, `threadId={'status':'present','sha256':'e49bb82a…'}`, the hash is 64 characters of lowercase hex.
- 05e Schema: PASS. `outputSchema.required = [threadId, sessionId, claudeCodeSessionId, toolUseId, metaKeys, clientName, clientVersion, lab, processId, instanceId, callId, protocolVersion]`; the schema of each of the four fields is `{"type":"object","properties":{"status":{"type":"string","enum":["missing","invalid","present"]},"sha256":{"type":["string","null"]}}}`; there are no flat properties in `properties`.
- 06 `null`, empty string, number in `threadId`: `status=invalid`, `sha256=null`, `metaKeys=["threadId"]`. PASS (x3).
- 07 `threadId`/`sessionId` in `arguments`: without `_meta` — `missing`/`missing`, no hashes; with `_meta.threadId` — the hash from `_meta`, `sessionId` `missing`. The server does not reject the call. PASS (07a, 07b).
- 08 16 parallel calls without waiting: each answer with the hashes of its own values (`threadId`, `sessionId`), 16 different `callId`, one `instanceId`. PASS. 08b: `callId` differ, `instanceId` is one between sequential calls. PASS.
- 09 `CLAUDE_CODE_SESSION_ID`: synthetic → `present` with hash `aca1e27a…` (matched); not set → `missing`, `sha256=null`; empty → `invalid`, `sha256=null`; four processes — 4 different `instanceId` and PID. PASS (09a-09d). Exit code 0 after closing stdin.
- 10 Revision 2026-07-28 without `initialize` (`server/discover`, `tools/list`, `tools/call` with `_meta` `io.modelcontextprotocol/*` + `threadId`): the hash is correct, `protocolVersion=2026-07-28`, text equals structure, `clientName/clientVersion` from `_meta`. PASS.
- 11 The original values (synthetic ones and the parent's real ID, compared only in memory) were not found in the raw stdout/stderr of any run. PASS.
- 12 stdout in all runs is only valid JSON-RPC lines. PASS.
- 13 All 76 structured answers: nested form with exactly `status`+`sha256`, no flat keys, `sha256` is `null` on `missing`/`invalid` and lowercase hex64 on `present`, conformance to `outputSchema`. 0 violations. PASS.
- Process stop: after the run `tasklist` does not show `GrayFactory.Mcp.Probe`. PASS.

## FAIL

none

## FACTS

### Delivered

- `BUILD/tester/t0013_client.py` — the updated client; run `C:\Python314\python.exe -I runtime/BUILD/tester/t0013_client.py`, writes a log into `RUNLOGS/`. `t0011_client.py` was not changed.

### ChecksRun

- `timeout 300 C:\Python314\python.exe -I runtime/BUILD/tester/t0013_client.py`: code 0, 26 checks, all PASS. Timeouts: waiting for an answer 20-30 s (10 s on revision 2026-07-28), process termination 10 s.
- `tasklist | grep -i GrayFactory` after the run: empty.

### EvidenceAndArtifacts

- `RUNLOGS/T0013_20261212-1841_TESTER_nested_log.txt` — requests, answers (`<-` lines), stderr, exit codes, scenario results, identity schemas (`identity schemas=`) and `outputSchema.required`; scenario 13 shows `checked=76 responses, violations=[]`.
- `BUILD/tester/t0013_client.py` — the client source (BUILD may be cleaned; the log is in RUNLOGS).

## JUDGMENT

### ResultBasis

- The nested form and schema are confirmed on every answer, not selectively: the form check is built into the function that parses `structuredContent`, through which every call of all scenarios passes.
- The validator is not empty: it checks the type (including `["string","null"]`), `enum`, the presence of `required` and properties; the expected identity schema is compared by exact equality (05e).
- The T0011 criteria are kept: identity hashes are compared with `hashlib` by value, statuses and `metaKeys` by the same expectations; the new layer only moves `x.status`/`x.sha256` into the former names during the check.

### ScopeCompliance

- Only the published EXE as a child process; product code and tests, network and MCP clients were not used. Writing only into `BUILD/tester/`, `RUNLOGS/T0013_*` and the report file. The T0011 report was not changed.
- The parent's real session ID was not passed and not output; all started processes are stopped.

### IssuesAndRisks

- The schema validator is my own and minimal (without `jsonschema`): `UNCHECKED` the behaviour of a full validator, for example in clients with another reading of a `type` array.
- Behaviour under real Claude Code CLI was not checked.

### FollowUp

- LEAD: a decision on `supportedVersions` in `server/discover` (left from T0011).
- The next step of P0 is a check with real Claude Code CLI by a separate ticket.
