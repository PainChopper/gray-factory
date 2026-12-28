# `T0008` — Claude Code CLI session identity for stdio MCP

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0008_20261212-1807_ANALYST_claude.md`

## Summary

- A documented session ID exists only in the environment of the stdio server: `CLAUDE_CODE_SESSION_ID`, fixed at process start. It is not in `_meta` or `clientInfo`.
- After `--continue`/`--resume` without an ID, `/clear` and `/resume` inside the process, the value may not match the conversation. Codex's `threadId`/`sessionId` do not arrive.
- P0 needs the owner's permission to change the `probe` contract: read one environment variable.

## FAILED

- Part of the MCP page came back raw through WebFetch. I downloaded the public `.md` documentation with curl into a temporary directory and searched with grep.

## BLOCKED

- Reading the environment is forbidden by the P0 note ("exclude the environment"). The owner's decision is needed before CODER's work.

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Environment (documented).** A stdio server gets `CLAUDE_CODE_SESSION_ID`, `CLAUDECODE=1` (since 2.1.154, 28.05.2026) and `CLAUDE_PROJECT_DIR` (2.1.139). The server "retains the ID it was spawned with"; `--resume <id>` gives the resumed ID (2.1.163); `--continue` and `--resume` without an ID may give the startup ID. Issue #115927 (2.1.341, Windows) confirms the discrepancy.
- **`_meta` (issues).** Only `io.modelcontextprotocol/clientCapabilities` on revision 2026-07-28 is documented. Observations on 2.1.280–2.1.325: `claudecode/toolUseId` (new on every call) and `progressToken`; on 2026-07-28 also `io.modelcontextprotocol/protocolVersion`, `clientInfo`. There is no session ID; requests #54629, #99135 are closed as not_planned, #41836 is open.
- **`initialize`.** `clientInfo` is only the name and version (issues). SDK 2.4.1 by default also supports 2026-07-28, where there is no `initialize` and `clientInfo` goes in the `_meta` of every request. The Claude Code v2 client itself offers this revision.
- **Lifecycle.** Subagents with inherited servers use the parent's connection, so they are indistinguishable from it. An agent's inline `mcpServers` is a separate connection. `HYPOTHESIS`: one server process per CLI process, parallel sessions have different processes; issue #85895 — double launch at startup (2.1.226–227).
- **Registration only in A.** `.mcp.json` in the root of A. The interactive approval dialog writes `enabledMcpjsonServers` to `A/.claude/settings.local.json`. Outside the project: trust `projects[...]` in `~/.claude.json`, transcripts `~/.claude/projects/`. Scope `local` (`claude mcp add`) writes to `~/.claude.json`, exclude it. `claude -p` loads project servers without asking.
- **Verdict.** A documented ID exists but is tied to the process. Conditionally suitable for P0: confirm empirically that parallel sessions differ and match after `--resume <id>`.

## INCONCLUSIVE

- `UNCHECKED` the value with `--fork-session`, `/branch`, parallel calls in one session.

## FACTS

### Delivered

- **CODER.** Add: status and SHA-256 of `CLAUDE_CODE_SESSION_ID`, read once at startup; hash of `CLAUDE_PROJECT_DIR`; presence of `CLAUDECODE`; sorted names of `_meta` keys without values; status and hash of `claudecode/toolUseId`; `NegotiatedProtocolVersion`; client name and version. Keep `threadId`/`sessionId`, missing is expected.
- **TESTER.** B without the tool before and after. In A: two parallel sessions with three calls each; parallel calls; a subagent; `/clear`; `/branch`; exit and `--resume <id>`; `--continue`; `--resume <id> --fork-session`. Compare the hash of the server environment with the SHA-256 of `CLAUDE_CODE_SESSION_ID` from Bash of the same session, record PID, instance ID, CLI version, protocol revision.
- **Revising P0:** target Codex Desktop → Claude Code CLI; criterion "`threadId` hash" → `CLAUDE_CODE_SESSION_ID` hash; `.codex/config.toml` → `.mcp.json`; restarting Desktop → exiting the CLI and `--resume <id>`; fork → `--fork-session` and `/branch`; the environment ban — an exception for one variable.

### ChecksRun

- The Claude Code documentation, changelog, issues through the GitHub API and csharp-sdk v2.4.1 sources were read.

### EvidenceAndArtifacts

- [Environment variables](https://code.claude.com/docs/en/env-vars), [MCP](https://code.claude.com/docs/en/mcp), [subagents](https://code.claude.com/docs/en/sub-agents), [sessions](https://code.claude.com/docs/en/sessions), [approval](https://code.claude.com/docs/en/settings-reference), [changelog](https://code.claude.com/docs/en/changelog).
- Issues: [#41836](https://github.com/anthropics/claude-code/issues/41836), [#99135](https://github.com/anthropics/claude-code/issues/99135), [#115927](https://github.com/anthropics/claude-code/issues/115927), [#85895](https://github.com/anthropics/claude-code/issues/85895), [#54629](https://github.com/anthropics/claude-code/issues/54629).
- SDK: [MetaKeys](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Protocol/MetaKeys.cs), [versions](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/Common/McpProtocolVersions.cs), [McpServerImpl](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/McpServerImpl.cs).

## JUDGMENT

### LimitsOfAnalysis

- Documentation as of 11.12.2026 (2.1.346). The observations from issues are from users.

### IssuesAndRisks

- Any launching process sets the environment. This is not authentication.

### FollowUp

- The owner allows reading `CLAUDE_CODE_SESSION_ID`, then CODER and TESTER. Allow auto-binding only on a match after `--resume <id>`.
