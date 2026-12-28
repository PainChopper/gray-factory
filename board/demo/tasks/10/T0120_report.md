# `T0120` — The program's README and AGENTS: Codex and new paths

Role: `CODER`
Task: `10`
SourceTicket: `MAIL/CODER/IN/T0120_20261216-1618_CODER_product-docs-core.md`

## Summary

The `Agent hooks` section in the README is rewritten: a common hook per computer and a separate server in each project; for Codex an example of `~/.codex/hooks.json` (matcher `^mcp__gray[-_]factory__`, `--client codex`) and an example of the server in `.codex/config.toml` are given. The path in `AGENTS.md` is moved to `gray-factory-core`. The class comment in `AgentIdHook.cs` is wrapped. The build is clean, no commit.

## Changes

- `README.md`: section introduction (hook once per computer, server in each project, hook not in two places); Codex subsection: hook JSON, server TOML, explanation of the `[-_]` pattern and the name `mcp__gray_factory__<tool>` (Codex 0.178.0-alpha.5), checked behavior per T0117 (main, subagent with `LEAD_REQUIRED`, session resume, unconfirmed hook: `agentId` `null`); the phrase "not checked live" is removed; in Antigravity `~/.gemini/config/hooks.json` is named with a note that it is from the documentation and not checked live.
- `AGENTS.md`: `gray-factory-2` → `gray-factory-core` in the link to the router.
- `hooks/anthropic-hook/AgentIdHook.cs`: the first line of the class comment is split into two.

## Checks

- `dotnet build GrayFactory.Mcp.slnx -c Release` → 0 warnings, 0 errors.
- `git grep -n gray-factory-2` → empty.
- `git diff --stat` → three files: `AGENTS.md`, `README.md`, `AgentIdHook.cs`.

## Issues

- The product's `.mcp.json` still leads to `gray-factory-2\server`; it is outside the Scope of this ticket (edited by a separate step of the task). It did not show up in `git grep`, since it is not tracked by Git.
- Long lines (>120) that existed before the edit remain in README and AGENTS; the new lines fit within 120.
- The paths in the JSON/TOML examples are placeholders; checking through `/hooks` is up to the owner.
