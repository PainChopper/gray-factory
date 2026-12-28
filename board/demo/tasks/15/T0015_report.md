# `T0015` — Probe trial in Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0015_20261212-1903_TESTER_cli.md`
TestedVersion: `No Git. Claude Code CLI 2.1.346 (C:/Users/<user>/.local/bin/claude.exe, client in probe responses: claude-code/2.1.346), model claude-haiku-5-5; probe — the EXE from T0012 (BUILD/probe, 2026-12-12 18:38); projects sandbox/A (.mcp.json per T0014) and sandbox/B`

## Summary

- All non-interactive scenarios from `Steps` were carried out (10 `claude -p` runs, plus one additional subagent run). `--model haiku` was enough everywhere, no repeat on `sonnet` was needed. The `claude -p` sessions were run with an environment without any `CLAUDE*`/`ANTHROPIC*` variables; the CLI was authorized, nothing is BLOCKED.
- The `claudeCodeSessionId.sha256` hash distinguishes parallel sessions: two simultaneous sessions gave different hashes, PIDs and `instanceId`s; the hash of each equals the SHA-256 of its `session_id` (verified independently).
- The hash is preserved after `--resume <id>`: the same `session_id`, the same hash (`63bd98d90c0d`), while the probe process is new (different PID and `instanceId`).
- `--fork-session`: a new `session_id`, the hash equals the SHA-256 of the new `session_id` (not the previous one).
- Deviation: after `--continue` the `session_id` in the stream matched a previously created session (`S2`), but the hash from probe is NOT equal to its SHA-256 (`afc800a4e864`…) and did not match any of the 10 sessions of this run. The hash corresponds to some other ID (probably the startup ID of the process). This agrees with the risk from T0008 ("`--continue` may give the startup ID"), but it is a single run; the cause is `UNCHECKED`.
- Parallel calls in one model response were issued simultaneously (three `tool_use` in one message); all three went to one probe process (one PID/`instanceId`/hash, different `callId`s). The subagent uses the same connection and the same process as the parent (verified on the additional run: parent and subagent have the same hash, PID, `instanceId`, different `callId`s).
- From `_meta` Claude Code passes: `claudecode/toolUseId`, `progressToken`, `io.modelcontextprotocol/clientCapabilities`, `.../clientInfo`, `.../protocolVersion`. `threadId`/`sessionId` do not arrive (`missing`). Protocol revision 2026-07-28, client `claude-code`/`2.1.346`, `lab = "A"`.
- B: before and after, no `probe` server and no `mcp__probe__probe` tool.
- Interactive scenarios (approval dialog, `/clear`, `/branch`) were not carried out: `UNCHECKED — an interactive run by the owner is needed`.
- Conclusion on the P0 auto-binding criterion: "the hash differs between parallel sessions and matches after `--resume <id>`" — YES. But automatic binding by the hash alone must not be allowed without rules for `--continue` (the hash is not equal to the session's `session_id`) and `--fork-session` (the hash is of the new ID).

## FAILED

- Part of the stream-json output in the log turned out longer than expected and contains the signature of thinking blocks and temporary file paths; session IDs in the log are replaced with labels (`<S2>` etc.), other uuids with `<uuid>`. There were no run failures.
- Label numbering in the log: `S1` is the B "before" session, `S2` is the basic A session (in the ticket it is "S1"), then in the order of runs. The report uses the log labels.

## BLOCKED

none

## OUT_OF_SCOPE

- The `init` of the runs also lists MCP servers that come from the client and are unrelated to `probe`; in the last B run (`b_after`) `mcp_servers` is empty. The reason for the difference was not investigated. My runs allowed only `mcp__probe__probe` (and `Agent`/`Task` for the subagent).
- The subagent in the first run called `probe` through `ToolSearch` (the tool is loaded lazily); an internal `ToolSearch` call is visible in stream-json.
- After the run, numerous `claude.exe` processes remain in the system; they are not mine (all my runs finished with code 0 per `wait`), I did not touch them. No `GrayFactory.Mcp.Probe` processes remain.

## PASS

Conditions of all A runs: `claude -p --output-format stream-json --verbose --model haiku --allowedTools mcp__probe__probe [+ Agent Task for the subagent]`, working directory `sandbox/A`, prompt fed via stdin, environment without `CLAUDE*`/`ANTHROPIC*`. Log: `RUNLOGS/T0015_20261212-1910_TESTER_cli_log.txt` (hereafter "the log"; sections `=== RUN <name>`).

- B before (`b_before`): expected: no `probe` server and no `mcp__probe__probe` tool in `init`. Actual: so it is, answer `ok`, `probe_tool_in_tools=False`. PASS.
- A basic (`a_base`, session S2): in `init`, `probe` has status `connected`, source `project`. One call; hash `63bd98d90c0d` equals the SHA-256 of `session_id`. PASS.
- A three sequential (`a_three`, S3): three calls, `callId`s different, `instanceId`/PID/hash the same, hash `86dacdb907b4` equals the SHA-256 of `session_id`. PASS.
- A parallel (`a_par`, S4): three `tool_use` in one assistant message (timestamps 22:05:41.597, .654, .697 — the requests were issued in a row within fractions of a second, simultaneously in the response), responses: one PID, one `instanceId`, one hash (`7a2f59181b87`, equal to the SHA-256 of `session_id`), different `callId`s. PASS. From this data I do not claim strict simultaneity of execution on the server side.
- A two parallel sessions (`a_two_1` = S5, `a_two_2` = S6, started simultaneously, three calls each): the hashes are different (`87806ce67842`, `771cf0733017`), each equals the SHA-256 of its own `session_id`; PIDs are different (36636, 30192); `instanceId`s are different (`0033650e`, `d3177ae4`). PASS.
- A `--resume <id S2>` (`a_resume`): the `session_id` is the same (S2), the hash is the same (`63bd98d90c0d`) and equals the SHA-256 of the resumed `session_id`; the probe process is new (PID 42824 versus 30988, `instanceId` `960693b2` versus `97f6f3b1`). PASS.
- A `--resume <id S2> --fork-session` (`a_fork`): new `session_id` (S7), hash `0b2c65554e44` equals the SHA-256 of the new `session_id`, not equal to the S2 hash. PASS (behavior recorded).
- A subagent (`a_sub`, S8): the subagent called `probe` through the server shared with the parent; hash `084c5026e48a` equals the SHA-256 of the parent's `session_id` (S8). The parent did not call `probe` itself in this run, so there was nothing to compare PID/`instanceId` with. Additional run `a_sub2` (S10): the parent called `probe` and then the subagent did: hash `b44357e0e482` (equal to the SHA-256 of `session_id`), PID 42880 and `instanceId` `e9bcdb7a` are the same for parent and subagent, `callId`s are different. PASS.
- B after (`b_after`): `mcp_servers = []`, no `probe` and no tool. PASS.
- Environment: all `claude.exe` runs with a cleaned environment (`CLAUDE*`/`ANTHROPIC*` removed; values were not read or printed). No secrets got into the report and the log; session IDs in the log are replaced with labels.

## FAIL

- A `--continue` (`a_continue`): expected the hash to correspond to the `session_id` of the continued session (as with `--resume <id>`). Actual: the `session_id` in the stream = S2, but `claudeCodeSessionId.sha256` = `afc800a4e864…` does not equal the SHA-256 of `session_id` and does not match any of the 10 sessions of the run (S1–S10). The probe process is new (PID 20180, `instanceId` `76b6e4c3`). I did not repeat it (owner's limits, one run); the stability of the deviation was not checked. Assessment: a discrepancy with "hash = the session's `session_id`", but expected per T0008 (the process ID at startup is the startup one).

## FACTS

### Delivered

- Scripts `BUILD/tester/t0015_lib.py` and `BUILD/tester/t0015_run.py` (run as `C:\Python314\python.exe -I ...\t0015_run.py <step>`; steps `b_before`, `a_base`, `a_three`, `a_par`, `a_two`, `a_resume`, `a_continue`, `a_fork`, `a_sub`, `a_sub2`, `b_after`). The state file `BUILD/tester/t0015_state.json` contains the original session IDs (only in BUILD, not in the report or the log).

### ChecksRun

Anonymized table of observations (all probe calls; log labels; session IDs are not given; client `claude-code/2.1.346`, revision `2026-07-28`, `lab = A`, statuses of `threadId`/`sessionId` = `missing`, `toolUseId` = `present` in all rows; "=sha(sid)" means the hash equals the SHA-256 of `session_id`):

| Run | Session | PID | instanceId | callId | Hash (12 chars) | =sha(sid) |
|---|---|---|---|---|---|---|
| a_base | S2 | 30988 | 97f6f3b1 | 667e9485 | 63bd98d90c0d | yes |
| a_three #1 | S3 | 21188 | 3f6437a9 | 2dc1e9e2 | 86dacdb907b4 | yes |
| a_three #2 | S3 | 21188 | 3f6437a9 | fc912f90 | 86dacdb907b4 | yes |
| a_three #3 | S3 | 21188 | 3f6437a9 | 706825f9 | 86dacdb907b4 | yes |
| a_par #1 | S4 | 39704 | 69569805 | 8efbedd8 | 7a2f59181b87 | yes |
| a_par #2 | S4 | 39704 | 69569805 | 8044b29c | 7a2f59181b87 | yes |
| a_par #3 | S4 | 39704 | 69569805 | 2413ffd7 | 7a2f59181b87 | yes |
| a_two_1 #1-#3 | S5 | 36636 | 0033650e | 6a075be1, 442eb886, 2a5bf293 | 87806ce67842 | yes |
| a_two_2 #1-#3 | S6 | 30192 | d3177ae4 | d512a3ab, cae42f1b, 52b6712b | 771cf0733017 | yes |
| a_resume (--resume S2) | S2 | 42824 | 960693b2 | e5eb708a | 63bd98d90c0d | yes |
| a_continue (--continue) | S2 | 20180 | 76b6e4c3 | a96d6539 | afc800a4e864 | NO |
| a_fork (--resume S2 --fork-session) | S7 | 50464 | deb7fe9b | 73e74d7c | 0b2c65554e44 | yes (of the new one) |
| a_sub (subagent) | S8 | 27796 | 1763224f | 11039290 | 084c5026e48a | yes (of the parent) |
| a_sub2 parent | S10 | 42880 | e9bcdb7a | 6587bd0f | b44357e0e482 | yes |
| a_sub2 subagent | S10 | 42880 | e9bcdb7a | 0da122a8 | b44357e0e482 | yes |

- `_meta` keys (`metaKeys`) in all calls: `claudecode/toolUseId`, `io.modelcontextprotocol/clientCapabilities`, `io.modelcontextprotocol/clientInfo`, `io.modelcontextprotocol/protocolVersion`, `progressToken`. All came from Claude Code (my client took no part here). From `clientInfo` the server takes `claude-code`/`2.1.346`.
- Comparison with T0008: confirmed that the session ID is passed only by the process environment (there is no `threadId`/`sessionId` in `_meta`), the project server loads in `-p` without asking, the subagent uses the same connection, `--resume <id>` gives the same ID. Discrepancy/clarification: `--continue` gave a hash not equal to `session_id` (in T0008 this was allowed for as a risk).
- Side writes of Claude Code noticeable without reading the profile: in `sandbox/A` and `sandbox/B`, after all the runs there are still only `.mcp.json` and `README.md` (`.claude/` did not appear); transcripts and trust marks in the profile were not looked at.

### EvidenceAndArtifacts

- `RUNLOGS/T0015_20261212-1910_TESTER_cli_log.txt` — commands, `init.mcp_servers`, masked stream-json, `OBS` lines for each probe call (confirms all rows of the table).

## JUDGMENT

### ResultBasis

- P0 auto-binding criterion: the hash differs between parallel sessions (S5 and S6: different hashes, equal to the SHA-256 of their own `session_id`; they also differ between all sessions of the run) and matches after `--resume <id>` (S2: the same hash before and after): YES.
- Limitations for auto-binding: (1) `--continue` — the hash is not equal to the `session_id` of the continued session, the ID gets the startup value; (2) `--fork-session` — the hash of the new ID, that is, a fork looks like a new session; (3) the hash is tied to the probe process (a new process for every run, `instanceId` changes), not to the conversation. Binding by the hash is reliable only with an explicit `--resume <id>` and for sessions started without `--continue`.

### ScopeCompliance

- Only `mcp__probe__probe` was allowed (in the subagent run also `Agent`/`Task`). `claude mcp ...`, `--strict-mcp-config`, `--dangerously-skip-permissions`, signing in to the account, reading the profile and credentials were not used; `.mcp.json` and the product were not changed.
- The `claude.exe` runs went without inherited `CLAUDE*`/`ANTHROPIC*`; the values were not read. Each run had a 240 s timeout; all finished with code 0. No `GrayFactory.Mcp.Probe` processes remain.

### IssuesAndRisks

- The behavior of `--continue` was checked by one run; reproducibility and the source of the hash (the "startup ID") are not confirmed (`UNCHECKED`).
- Strict parallelism of execution of the three calls on the server side was not measured; per the stream, the client issued them in one message.
- Interactive scenarios (approval dialog, `/clear`, `/branch`) and the mode without `-p` were not checked: an interactive run by the owner is needed.

### FollowUp

- Owner: an interactive run (`/clear`, `/branch`, approval dialog), and along with it a repeat of `--continue` to check reproducibility.
- LEAD: decide whether auto-binding needs an additional reliable (explicit) binding, since `--continue` and fork break the "hash = session ID" correspondence.
