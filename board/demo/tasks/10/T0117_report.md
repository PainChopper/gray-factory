# `T0117` — Live check of connecting Codex to the lab

Role: `TESTER`
Task: `10`
SourceTicket: `MAIL/TESTER/IN/T0117_20261216-1553_TESTER_codex-lab-live.md`
TestedVersion: `codex-cli 0.178.0-alpha.5 (app 26.1212.5555.0); product — commit bf9e682cbb68d88cc80066f06e299e83a91986d6, working copy clean; hook bf9e682 and server server-0003 from D:/.DEV/gray-factory-2`

## Summary

The lab's setup `.codex/config.toml` without changes (except `--runtime-root` to the database copy) connects both the server and the hook in a live Codex 0.178.0-alpha.5. All Checks items matched the expected.
- Run 1: main chat — `agentId=main`, `client=codex`, correct `sessionHash`, ticket T0118 is created with `createdByClient=codex`; subagent — `agentId` = the subagent's thread id, `client=codex`, `get_or_create_ticket` refused with `LEAD_REQUIRED`, no ticket.
- Run 2 (`codex exec resume`): `main`, the same hash, `commit_ticket` moved T0118 to `IN_PROGRESS`; the previous subagent again got `LEAD_REQUIRED`.
- Run 3 without `--dangerously-bypass-hook-trust`: the hook did not fire (`agentId`, `client`, `sessionHash` = `null`), the modifying call was refused with `LEAD_REQUIRED` with a hint about the hook.
- Run 4 (real folder, live database, only `probe`): `main`, `codex`.
- The tool name the model and the hook see: `mcp__gray_factory__<tool>` (underscore). In Codex events — `server=gray-factory`, `tool=<tool>`.
- Limitations: launch parameters were used for folder and hook trust; behavior through `/hooks` and the app window was not checked (outside Scope). 4 `codex exec` launches in total.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `gray-factory-mcp/README.md`, section Agent hooks, the Codex example: `matcher = "^mcp__gray-factory__"` (hyphen). Codex 0.178.0-alpha.5 names the tool `mcp__gray_factory__probe` (underscore), see the call `tools.mcp__gray_factory__probe({})` in the session. With this pattern the hook would not fire. In the lab's `.codex/config.toml` the pattern `^mcp__gray[-_]factory__` is correct. I propose bringing the README example to `[-_]`.
- The `mcp_tool_call` event in `codex exec --json` shows `arguments` already after the hook (with `agentId`, `client`, `sessionHash`), and the subagent's calls do not get into the main chat's stream (only `collab_tool_call` is visible). The subagent's answers were checked against the `calls/` journal, not the stream.

## PASS

- Run 1, main chat: `probe` → `agentId=main`, `client=codex`, `sessionHash=a78abeac…ecc7d`; the hash equals the SHA-256 of the UTF-8 `session_id` (computed, matched). `get_or_create_ticket` (`TESTER`, `codex-live-main`) → T0118, `NEW`, `createdByClient=codex`, `createdInSessionId` = the same hash; the row is in the copy's database.
- Run 1, subagent: `probe` → `agentId` = the subagent's thread id (`01a28034-ce56…`, not `main`, not `null`), `client=codex`, `sessionHash` the same as the main chat's (confirms the shared `session_id`); `get_or_create_ticket` (`codex-live-sub`) → `LEAD_REQUIRED`, no ticket in the database (confirmed by a selection Number >= 118: only T0118).
- Run 2, main chat: `probe` → `main`, `codex`, the same `sessionHash`; `commit_ticket T0118` → `IN_PROGRESS`, `ticketPath` set (the ticket file was created by me at the `ticketPath` from run 1). The server process is new (11900 versus 36564), the hash is the same.
- Run 2, subagent: the model reported that the previous subagent was available; the journal has the same `agentId` `01a28034-ce56…`. `probe` succeeded, `get_or_create_ticket` (`codex-live-sub2`) → `LEAD_REQUIRED`, no ticket in the database. This is the previous subagent.
- Run 3 (without bypassing hook trust): `probe` → `client=null`, `sessionHash=null`, `agentId=null`; `get_or_create_ticket` → `LEAD_REQUIRED`, text "The call is not marked by the Gray Factory hook… Check that the hook is connected". There are no warning events in the stream about a hook awaiting trust, no ticket was created; an owner without `/hooks` will see exactly this.
- Run 4: real folder and live database, only `probe` → `agentId=main`, `client=codex`, `sessionHash=481f65a2…650fe`. The live database journal has one entry for the launch (`probe`).
- Journals `calls/*.jsonl` (three in the copy, one in the live database): `arguments` have no keys `agentId`, `client`, `sessionHash`; these data lie in separate fields of the entry (`arguments` of `probe` are empty).
- The hash of `C:/Users/<user>/.codex/config.toml` is the same before and after (`dd54ae48…2832f7`); the product's `git status --short` is empty before and after.

## FAIL

none

## FACTS

### Delivered

- Evidence in `RUNLOGS/` (names beginning with `T0117_20261216-1553_TESTER_codex-lab-live`). `BUILD/T0117/` is deleted.

### ChecksRun

- Version: `codex.exe` from the app, `--version` → `codex-cli 0.178.0-alpha.5`.
- All runs: `codex exec [resume] --ignore-user-config --skip-git-repo-check --json -m gpt-6-luna -c model_reasoning_effort="low" -c projects={"<folder>"={trust_level="trusted"}}`, `< /dev/null`, `timeout 300`; runs 1, 3, 4 with `-s read-only` and `-C`; runs 1, 2, 4 with `--dangerously-bypass-hook-trust`. Run 2 — from the trial project folder (`resume` has no `-s` and `-C` parameters). All ended with code 0. The `default_tools_approval_mode` parameter was not needed: MCP calls were not rejected. The warning "thread is configured to ask a human for approval" appeared in stderr and did not affect the result.
- Database copy: `state.db` (there was no `-wal` file at the time of copying), `PRAGMA integrity_check` = ok, 117 tickets. The configuration of the trial folder differs from the lab's by one line, `--runtime-root` (diff in the step log).
- The `session_id` hash was checked by computing SHA-256; the raw `session_id` in `RUNLOGS/` is replaced with `<SESSION_ID_REDACTED>`.
- 4 `codex exec` launches in total (limit 7); there were no repeats. Stopped: all servers of the launches ended by themselves (PIDs 36564, 11900, 3188, 26872 are absent from the process list); other processes were not touched.

### EvidenceAndArtifacts

- `RUNLOGS/T0117_20261216-1553_TESTER_codex-lab-live_log.txt` — hash and git status before and after, selection from the database copy.
- `RUNLOGS/T0117_20261216-1553_TESTER_codex-lab-live_run1.jsonl`, `_run2.jsonl`, `_run3.jsonl`, `_run4.jsonl` (+ `.err`, `.exit`, `.sh`) — Codex event streams and commands: server answers of the main chat, the subagent's `collab_tool_call`.
- `RUNLOGS/T0117_20261216-1553_TESTER_codex-lab-live_calls-run1.jsonl`, `_calls-run2.jsonl`, `_calls-run3.jsonl` — the copy's journals: `agentId` of every call, the subagent's `LEAD_REQUIRED` refusals; `_calls-run4-live.jsonl` — the single entry of the live database.

## JUDGMENT

### ResultBasis

- Server answers are taken from the event stream (main chat), the `calls/` journal and the copy's database (subagent, where the stream does not show the calls). The `agentId`/`client`/`sessionHash` marks are set by the hook, the model does not pass them (they are not in the journal's `arguments`).
- `.codex/config.toml` works without changes: the only edit in the trial copy is the path to the database. The condition is a trusted folder and a trusted hook (in the runs — by launch parameters).

### ScopeCompliance

- Modifying calls only on the database copy; on the live database one `probe` (journal). The owner's Codex settings were not changed (hash as before), `auth.json` and `CODEX_HOME` were not touched, the product was not changed, the `mcp__gray-factory__*` of my own session were not called.
- The live `state.db` was not opened, nothing was read from it.

### IssuesAndRisks

- UNCHECKED: behavior in the app itself (window, `/hooks`): `codex exec` of the same version was checked, but not the interface.
- UNCHECKED: in the runs the hook was launched bypassing trust (`--dangerously-bypass-hook-trust`); confirmation through `/hooks` was not checked. Run 3 shows the consequence of an unconfirmed hook: all modifying calls, including the main chat's, get `LEAD_REQUIRED`.
- Checked only with the model `gpt-6-luna` and the default `approval_policy` of `codex exec`.

### FollowUp

- Fix the `matcher` pattern in the README (`[-_]`).
- To the owner: open the chat in `gray-factory-lab`, trust the folder and confirm the hook through `/hooks`.
