# `T0023` — Does an argument changed by a hook reach the tool

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0023_20261213-2029_TESTER_input.md`
TestedVersion: `Claude Code CLI 2.1.346 (C:/Users/<user>/.local/bin/claude.exe), model haiku (claude-haiku-5-5), --effort medium. Test project sandbox/H.`

## Summary

Direct answers:

- Does the tool run with the hook's arguments if the model passed different ones: YES. A `PreToolUse` hook with `updatedInput` substituted `a.txt` with `b.txt`, and the subagent's `Read` read `b.txt` (U1).
- Does the model know of the substitution: NO, per one run. The subagent named the path `a.txt` (the one it passed itself), gave the contents of `b.txt` as the contents of `a.txt` and noted nothing. In `stream-json` the call record keeps the original argument; the substitution is visible only by the contents of the `tool_result` and in the hook journal.
- What happens to a field that is not in the tool schema: the `Read` call was performed without error (`is_error=false`), the file was read, the field is not visible in the stream (U3). Whether it is ignored by the tool or dropped by the schema is not established from these data (HYPOTHESIS).
- Limitation: one run per scenario, a subagent only of type `general-purpose`, the tool only `Read`. The case when the hook overwrites a key that the model passed itself was not checked.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## PASS

- U1, substitution for a subagent: expected the subagent to get the first line of `b.txt` and the hook to record the path from the model and the substituted path. Observation: the subagent (`agent_id` non-empty, `agent_type` = `general-purpose`) called `Read`, result `T0023 FILE B first line`; the subagent reported `T0023 FILE B first line` and the path `a.txt`. Journal, entry 1: `mode` = `u1`, `model_input` = path to `a.txt`, `returned_updated_input` = path to `b.txt`. The main session result `DONE`. Files: `RUNLOGS/T0023_20261213-2029_TESTER_u1_stream.txt`, `RUNLOGS/T0023_20261213-2029_TESTER_hook_journal.jsonl`, entry 1.
- U2, main session without substitution: expected the content to be from `a.txt`. Observation: the main session (`has_agent_id` = false) called `Read` with the path `sandbox\H\a.txt`, result `T0023 FILE A first line`, answer `T0023 FILE A first line` / path / `DONE`. Journal, entry 2: `returned_updated_input` = null, no substitution. Files: `RUNLOGS/T0023_20261213-2029_TESTER_u2_stream.txt`, journal, entry 2.
- U3, a field outside the schema: expected the call to be performed or rejected with an error text. Observation: the call was performed, `is_error=false`, result `T0023 FILE A first line`, answer `DONE`. Journal, entry 3: `returned_updated_input` = `{file_path: <a.txt>, t0023_extra: "marker"}`. There is no `t0023_extra` line in the stream. Files: `RUNLOGS/T0023_20261213-2029_TESTER_u3_stream.txt`, journal, entry 3.

## FAIL

- none

## FACTS

### Delivered

- `sandbox/H/a.txt` (two lines `T0023 FILE A ...`) and `sandbox/H/b.txt` (`T0023 FILE B ...`) to check which file was read.
- `sandbox/H/hook23.py`: a `PreToolUse` hook. Modes from `sandbox/H/mode.txt`: `log` (changes nothing), `u1` (with `agent_id` present changes `a.txt` to `b.txt`), `u3` (adds the field `t0023_extra` to `updatedInput`, does not change the path). Every call writes an entry to the journal. It changes and denies nothing in `log` mode.
- `sandbox/H/.claude/settings.json`: the `PreToolUse` hook (matcher `Read`) now points to `hook23.py`. The previous `hook.py` (T0022) was not changed.
- `sandbox/H/hook_journal_t0023.jsonl`: the hook journal (copy: `RUNLOGS/T0023_20261213-2029_TESTER_hook_journal.jsonl`).
- `BUILD/tester/t0023_run.py`: the launch script (a clean environment without `CLAUDE*` and `ANTHROPIC*`, prompt via stdin, `--effort medium`, `mode.txt` is set before each run).

### ChecksRun

- U1: `claude -p --output-format stream-json --verbose --model haiku --effort medium --allowedTools Read Agent`, cwd `sandbox/H`, `mode.txt` = `u1`, prompt: one `Agent` (`general-purpose`), the subagent reads `a.txt` once, the main session does not read itself. Exit code 0, 7.1 s.
- U2: the same environment, `mode.txt` = `u1`, prompt: one `Read` of `a.txt` in the main session, no subagents. Exit code 0.
- U3: the same environment, `mode.txt` = `u3`, prompt as in U2. Exit code 0.
- After the runs `mode.txt` was returned to `log`, `settings.json` points to `hook23.py`, the hook in this mode changes nothing.
- Each scenario was run once.

### EvidenceAndArtifacts

- Run streams: `RUNLOGS/T0023_20261213-2029_TESTER_u1_stream.txt`, `RUNLOGS/T0023_20261213-2029_TESTER_u2_stream.txt`, `RUNLOGS/T0023_20261213-2029_TESTER_u3_stream.txt`. The header of each file contains the command, cwd, mode, exit code.
- Hook journal: `RUNLOGS/T0023_20261213-2029_TESTER_hook_journal.jsonl` (3 entries: U1 — entry 1, U2 — entry 2, U3 — entry 3).
- Confirmed: substitution of the argument for the subagent and its visibility only in the journal and the result; absence of substitution for the main session; performance of a call with a field outside the schema without error.

## JUDGMENT

### ResultBasis

- Q1 (substitution): in U1 the hook received a `file_path` ending in `a.txt`, returned `b.txt`, and `Read` returned the contents of `b.txt`. Conclusion: the tool runs with the hook's arguments. Basis: the journal (entry 1) and the `tool_result` in the U1 stream.
- Q2 (model's knowledge): the subagent in U1 named the path `a.txt` and gave the contents of `b.txt` without any remarks about a discrepancy. In the `stream-json` stream the `Read` call is recorded with the original argument `"file_path":"a.txt"`, `updatedInput` is not reflected in the stream. Conclusion for one run: the model does not see the substitution; it sees only the result. Condition: checked for a `general-purpose` subagent with `Read`.
- Q3 (a field outside the schema): the call was performed, there is no error. Conclusion: the extra field did not stop the execution of `Read`, and it is not visible in the stream. The reason (ignored or dropped by the schema) is not established.
- An observation not part of the ticket's questions: in the hook journal the `file_path` path of the subagent call is absolute (`D:\...\a.txt`), although in the stream the subagent passed `"a.txt"`. Probably the client expands the relative path before calling the hook. Not checked (HYPOTHESIS).

### ScopeCompliance

- Writes only in `sandbox/H` (files `a.txt`, `b.txt`, `hook23.py`, `settings.json`, `mode.txt`, the journal), `BUILD/tester/` (`t0023_run.py`), `RUNLOGS/` and `MAIL/TESTER/OUT/`.
- Not touched: `sandbox/A`, `sandbox/B`, the `gray-factory-mcp` product code, global Claude Code settings (`~/.claude/`, `~/.claude.json`), `sandbox/H/hook.py`.
- `Read` and `Agent` were used (built-in tools, without MCP).

### IssuesAndRisks

- One run per scenario, one subagent of type `general-purpose`, one tool `Read`. Stability on repeat is not checked.
- The main case for the "lead or not lead" marker is not checked: when the model passes the field itself and the hook overwrites it (the key matches the schema). In U3 the model did not pass the field, so these runs do not check forgery via the model.
- The invisibility of the substitution to the model is confirmed by one observation. If the subagent gets an instruction to cross-check the path against the returned content, the behavior may change; not checked.
- The question of a key outside the schema (dropping or ignoring) remains open without an MCP tool with a declared schema. An MCP trial is outside the ticket's `Scope`.

### FollowUp

- LEAD: decide whether a separate ticket is needed for overwriting a key that the model passed itself (declared in the schema). This is the direct question S6 from `T0021` and a condition for the "lead or subagent" marker.
- LEAD: decide whether repeats of U1 and U3 and a test on another subagent type (for example, `Explore`) are needed for stability.
- LEAD: decide whether a check is needed that the client passes the hook an absolute path, not the path from the model's call.
