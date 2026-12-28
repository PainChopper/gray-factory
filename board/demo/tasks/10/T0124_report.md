# `T0124` — Rename of the common Claude Code and Codex hook

Role: `CODER`
Task: `10`
SourceTicket: `MAIL/CODER/IN/T0124_20261216-1656_CODER_hook-rename-claude-codex.md`

## Summary

The hook is renamed to `GrayFactory.ClaudeCodexHook` (folder `hooks/claude-codex-hook/`), the tests to `GrayFactory.ClaudeCodexHook.Tests`. The build has no warnings or errors, all 530 tests pass, the old name is not in the repository. No commit was made.

## FAILED

- No.

## BLOCKED

- No.

## OUT_OF_SCOPE

- The build in `D:/.DEV/gray-factory-core/hook/` stayed under the old name (`GrayFactory.Mcp.Hook.dll`), per the ticket it was not touched. The client settings will need updating when the publication is replaced (the owner decides).

## IMPLEMENTED

- `git mv` of the folders `hooks/anthropic-hook` → `hooks/claude-codex-hook` and `tests/GrayFactory.Mcp.Hook.Tests` → `tests/GrayFactory.ClaudeCodexHook.Tests`, as well as both project files; history is preserved (git shows renames).
- Replaced the name in namespaces (`AgentIdHook.cs`, `Program.cs`, tests), the `Usage` line, `ProjectReference`, the `.dll` name in `HookProcessTests.cs`, `GrayFactory.Mcp.slnx`, `README.md`.
- In `slnx` the projects are arranged alphabetically next to their neighbors (the hook after `anti-gravity-hook`, the tests after `Board.Tests`).
- Line endings preserved (LF in the working copy, as it was).

## FACTS

### Delivered

- Build and test log: `RUNLOGS/T0124_20261216-1656_CODER_hook-rename-claude-codex_log.txt`.

### Files

- `gray-factory-mcp/GrayFactory.Mcp.slnx`, `README.md` — changed (references).
- `hooks/claude-codex-hook/{AgentIdHook.cs,Program.cs,GrayFactory.ClaudeCodexHook.csproj}` — renamed, the name changed in the code.
- `tests/GrayFactory.ClaudeCodexHook.Tests/{AgentIdHookTests.cs,HookProcessTests.cs,GrayFactory.ClaudeCodexHook.Tests.csproj}` — the same.
- The old folders `hooks/anthropic-hook` and `tests/GrayFactory.Mcp.Hook.Tests` are absent from the working copy, there are no `bin/obj` leftovers.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx` (`NUGET_PACKAGES` from the ticket) → 0 warnings, 0 errors.
- `dotnet test GrayFactory.Mcp.slnx` → 60 + 37 + 106 + 91 + 236 = 530, no failures (Claude/Codex hook — 37, including process tests of a run without parameters and with `--client codex`).
- `git grep -n -E "anthropic-hook|Mcp\.Hook"` → empty.
- `git diff HEAD -M --stat` → 8 files, 18 insertions/18 deletions; the files are shown as renames, no extra changes.

## JUDGMENT

### IssuesAndRisks

- Live clients refer to the old published `GrayFactory.Mcp.Hook.dll`; after a new publication the paths in their settings need to be changed.

### FollowUp

- Owner/`LEAD`: decide on replacing the publication in `gray-factory-core/hook/` and update the client settings; commit the changes.
