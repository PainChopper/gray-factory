# Report on ticket T0100: Live check of the Claude Code `PreToolUse` hook after `/compact` and `/clear`

- **Ticket:** T0100
- **Task:** #6 ("Ticket creator session tracking")
- **Role:** TESTER
- **Status:** `PASS`
- **Date:** 2026-12-15

## 1. Environment and conditions of the check

- **Claude Code CLI:** `2.1.346 (Claude Code)`
- **Node.js:** `v24.21.0`
- **Model:** `haiku` (`--model haiku`)
- **Isolated working directory:** `runtime\BUILD\T0100\sandbox` (file `ping.txt` with the line `hello`)
- **Hook settings:** `runtime\BUILD\T0100\settings.json` (wired up only by the `--settings` flag)
- **Hook script:** `runtime\BUILD\T0100\probe-hook.mjs`
- **Hook journal:** `runtime\BUILD\T0100\claude-hook-probe.jsonl`
- **Runner script:** `runtime\BUILD\T0100\run-stream-probe.mjs`
- **Launch method:**
  `claude -p --input-format stream-json --output-format stream-json --verbose --model haiku --settings runtime/BUILD/T0100/settings.json --strict-mcp-config --tools Read --permission-mode bypassPermissions`
  from `cwd = runtime/BUILD/T0100/sandbox`, with the parent `CLAUDE_CODE_SESSION_ID` removed from the child process environment.

## 2. Privacy and integrity of the environment

- Neither the journal `claude-hook-probe.jsonl`, nor the runner's console output, nor this report saved raw `session_id`, `CLAUDE_CODE_SESSION_ID`, `transcript_path` or the contents of unrelated files — only SHA-256 (UTF-8, lowercase 64-hex) was recorded.
- `C:\Users\<user>\.claude\settings.json` was not changed:
  - before the test: `LastWriteTime = 14.12.2026 16:11:44`, `Length = 1433`, `SHA-256 = E684405377C60004718C2AB9DC81C6563C95FA4359AD3B68C203A95A9FEB1DF9`;
  - after the test: `LastWriteTime = 14.12.2026 16:11:44`, `Length = 1433`, `SHA-256 = E684405377C60004718C2AB9DC81C6563C95FA4359AD3B68C203A95A9FEB1DF9`.
- `D:\.DEV\gray-factory`, `gray-factory-mcp`, `D:\.DEV\gray-factory-2`, `state.db`, the running boards and other processes were not touched.
- The temporary `claude` process (version `2.1.346`) finished with code `0`, there are no hung processes from `T0100`.

## 3. Results by step

| Step | Action | Events in `stream-json` | `PreToolUse` record (`claude-hook-probe.jsonl`) | `sessionIdHash` (SHA-256) | `envSessionIdHash` (SHA-256) | Length / type of `session_id` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `Read ping.txt` (original session) | `system:init`, `tool_use:Read`, `result:success` (`hello`) | `2026-12-15T19:26:19.563Z`, `PreToolUse`, `Read` | `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` | `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` | `string` / `36` |
| 2 | `/compact` | `hook_started` / `hook_response` (`SessionStart:compact`), `system:init`, `system:compact_boundary` (`trigger: manual`, `pre_tokens: 5432`, `post_tokens: 1127`), `result:success` | — (no tool was called) | `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` | — | — |
| 3 | `Read ping.txt` (after `/compact`) | `system:init`, `tool_use:Read`, `result:success` (`hello`) | `2026-12-15T19:26:26.381Z`, `PreToolUse`, `Read` | `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` | `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` | `string` / `36` |
| 4 | `/clear` | `conversation_reset` (old `sessionIdHash`), `background_tasks_changed` (old `sessionIdHash`), then a new `system:init` and `result:success` (new `sessionIdHash`) | — (no tool was called) | transition: `c4a4fd7a...` → `488532a12f8317df42f6d6942b4f784d3dee66df270441fc9cf3b2c2039e2973` | — | — |
| 5 | `Read ping.txt` (after `/clear`) | `system:init`, `tool_use:Read`, `result:success` (`hello`) | `2026-12-15T19:26:28.678Z`, `PreToolUse`, `Read` | `488532a12f8317df42f6d6942b4f784d3dee66df270441fc9cf3b2c2039e2973` | `488532a12f8317df42f6d6942b4f784d3dee66df270441fc9cf3b2c2039e2973` | `string` / `36` |

## 4. Conclusions

1. **After `/compact`:** `session_id` in the `PreToolUse` hook **is kept** (the SHA-256 before and after context compaction is identical: `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833`), and a matching `CLAUDE_CODE_SESSION_ID` is also passed to the hook's child process.
2. **After `/clear`:** `session_id` in the `PreToolUse` hook **changes** to a new 36-character identifier (the SHA-256 changed from `c4a4fd7a60eac2a7c33440d423e30e686763a4321f83a174626e5e645891e833` to `488532a12f8317df42f6d6942b4f784d3dee66df270441fc9cf3b2c2039e2973`), and `CLAUDE_CODE_SESSION_ID` in the new hook launch is also updated to this new value (`sessionIdHash === envSessionIdHash`).
3. **What it means for task #6:** the `PreToolUse` hook in Claude Code `2.1.346` reliably gets the current `session_id` of the current conversation in all the checked scenarios (new session, `--resume`, `--continue`, after `/compact`, after `/clear`). At the same time the long-lived MCP server, started once when the Claude Code process starts, keeps the startup environment variable `CLAUDE_CODE_SESSION_ID` (which goes stale on `--continue` and on `/clear`), so for reliable tracking of the ticket creator's session one should rely on the `session_id` delivered through the `PreToolUse` hook.
