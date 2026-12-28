# `T0022` — Does a Claude Code hook tell the main session from a subagent

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0022_20261213-2026_TESTER_hook.md`
TestedVersion: `Claude Code CLI 2.1.346 (C:/Users/<user>/.local/bin/claude.exe), model haiku (claude-haiku-5-5). The test project sandbox/H was created in this ticket.`

## Summary

Checked in `claude -p` on three scenarios H1–H3. The `PreToolUse` hook on `Read` from `sandbox/H/.claude/settings.json` (project settings) fired both in the main session and in a general-type subagent.

- Distinguishing the main session from a subagent by hook input data: YES. The main session call has no `agent_id` and `agent_type` keys in its input. The subagent call has both keys: `agent_id` — a non-empty string, `agent_type` — `general-purpose`.
- A hook from project settings fires in `claude -p`: YES. The `--settings` parameter was not needed for this, so a separate run with `--settings` was not made.
- Refusal by the `agent_id` marker (H3): the main session's `Read` call was performed; the subagent call was rejected by the hook, and the subagent got the refusal reason in the tool text.
- The exact `agent_type` value of a general-type subagent: `general-purpose`.

Limitations: one run per scenario; the sample of subagents is one `Agent` call per run.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- In `-p` mode the `--effort` parameter was not passed, although the ticket states `haiku / medium`. In every run the `effort` field is present in the hook input, but its value was not recorded. If binding to the effort level matters, repeat with the parameter set explicitly (a question for LEAD).

## PASS

- H1 (main session, one `Read`, `log` hook): expected the hook to fire once and the call to go through. Actual: one `h1_project` entry in the journal, `tool_name` = `Read`, no `agent_id` and `agent_type` keys (`has_agent_id=false`, `has_agent_type=false`). `Read` performed, answer `DONE`. Log: `RUNLOGS/T0022_20261213-2026_TESTER_hook_h1_project_stream.txt`, entry 1 in `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`.
- H2 (the main session launches a `general-purpose` subagent via `Agent`, the subagent reads `target.txt` once, `log` hook): expected an entry with `agent_id` and the exact `agent_type`. Actual: the journal has an `h2_project` entry, `has_agent_id=true`, `agent_id` = a non-empty identifier, `has_agent_type=true`, `agent_type` = `general-purpose`. The main session itself did not call `Read` (in the stream there are only `Agent` and one `Read` of the subagent). The subagent returned the file contents `T0022 target line: hello from sandbox H`. Log: `RUNLOGS/T0022_20261213-2026_TESTER_hook_h2_project_stream.txt`, entry 2 in `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`.
- H3 (hook changed: with `agent_id` present — `permissionDecision: "deny"` with a reason; H1 and H2 repeated):
  - H3a, main session: expected the call to be performed. Actual: `Read` performed, `is_error=false`, answer `DONE`. The journal has an `h3_main_project` entry, `agent_id` absent. Log: `RUNLOGS/T0022_20261213-2026_TESTER_hook_h3_main_project_stream.txt`, entry 3 in `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`.
  - H3b, subagent: expected a refusal with a reason. Actual: the subagent's `Read` returned `is_error=true` with the text `T0022 H3: calls from a subagent (agent_id present) are denied`. The subagent reported that it could not read the file; the main session finished `DONE`. Log: `RUNLOGS/T0022_20261213-2026_TESTER_hook_h3_sub_project_stream.txt`, entry 4 in `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`.

## FAIL

none

## FACTS

### Delivered

- Test project `sandbox/H` (outside `RUNTIME_ROOT`, as stated in `ReadAllowlist`/`WriteAllowlist`): `.claude/settings.json` (a `PreToolUse` hook, matcher `Read`), `hook.py` (writes to the journal the event name, tool name, presence and values of `agent_id`/`agent_type`, input keys; in `deny_sub` mode and with `agent_id` present returns a refusal), `mode.txt` (currently `log`), `target.txt`, `hook_journal.jsonl` (the hook journal, original).
- Launch script `BUILD/tester/t0022_run.py` (a clean environment without `CLAUDE*`/`ANTHROPIC*`, prompt via stdin, `--model haiku --allowedTools Read Agent`, uuid masking in logs).
- A copy of the hook journal: `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`.

### ChecksRun

- H1: `claude -p --output-format stream-json --verbose --model haiku --allowedTools Read Agent`, cwd `sandbox/H`, `log` hook, prompt: one `Read` of `target.txt`, without a subagent. Finished with code 0.
- H2: the same, prompt: `Agent` (`general-purpose`), the subagent reads `target.txt` once, the main session does not read. Code 0.
- H3a and H3b: the same, `mode.txt` = `deny_sub`, first the H1 prompt, then the H2 prompt. Code 0 in both cases.
- After the runs `mode.txt` was returned to `log`.
- Performed through project settings (`settings` was not passed with the `--settings` flag); the condition "if H1 did not fire" did not arise.

### EvidenceAndArtifacts

- Hook journal (4 entries, one per `Read` call): `RUNLOGS/T0022_20261213-2026_TESTER_hook_journal.jsonl`. Confirms: main session — entries 1 and 3 without `agent_id`/`agent_type`; subagent — entries 2 and 4 with `agent_id` and `agent_type` = `general-purpose`.
- Run streams: `RUNLOGS/T0022_20261213-2026_TESTER_hook_h1_project_stream.txt`, `..._h2_project_stream.txt`, `..._h3_main_project_stream.txt`, `..._h3_sub_project_stream.txt`. Confirm the PASS results and the `is_error=true` refusal with the hook's reason in H3b.

## JUDGMENT

### ResultBasis

- The "main session or subagent" marker: in H1 and H3a (main session) the `agent_id` and `agent_type` keys are absent; in H2 and H3b (subagent) both are present, `agent_type` = `general-purpose`. Both the H2 and H3b runs agree with each other, and the main session in both cases is without these keys. Answer: yes, by the presence of `agent_id` (and `agent_type`).
- Refusal by the marker: in H3 the main session call went through, the subagent call was rejected with the reason from the hook. So `permissionDecision: "deny"` in `-p` is applied targeted at the subagent.
- Firing from project settings in `claude -p`: confirmed in H1, H2, H3a, H3b (the hook writes an entry on every call). Via `--settings` it was not checked, because it was not required.

### ScopeCompliance

- Writes only in `sandbox/H`, `BUILD/tester/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`. Global Claude Code settings, `sandbox/A`, `sandbox/B`, product code and `gray-factory-mcp` were not touched.
- The tools `Read` and `Agent` were used (as stated in the ticket: a built-in tool, without MCP).

### IssuesAndRisks

- The sample is small: one run per scenario, one trial of a `general-purpose` subagent. Stability on repeat was not checked; the `agent_type` value for other subagent types (`Explore`, custom) was not checked.
- The "main session" marker is the absence of `agent_id`. It is based on one observation in H1 and one in H3a; if in some mode (for example, `--agent`) `agent_type` appears in the main session, as stated in the documentation, the marker by `agent_type` will not work, but the one by `agent_id` will remain.
- `--effort` was not set (see OUT_OF_SCOPE): the hook's behavior at a different effort level was not checked.
- In H2 the main session reported that the subagent "is still working in the background", and then finished `DONE` after the subagent's result. This does not affect the hook observations, but affects timing; not investigated.

### FollowUp

- LEAD: decide whether a repeat of H2/H3b on another subagent type (for example, `Explore`) and a repeat with `--effort medium` are needed to close the `effort` question.
- To answer the ticket's question about the "lead or subagent" marker, the presence of `agent_id` is enough; forgery and model visibility (Q4 from T0021) need a separate scenario not included in this ticket.
