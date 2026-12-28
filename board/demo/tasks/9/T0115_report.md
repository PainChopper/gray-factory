# `T0115_20261216-1538` — Client name as a hook launch parameter

Role: `CODER`
Task: `9`
SourceTicket: `MAIL/CODER/IN/T0115_20261216-1538_CODER_codex-hook-client.md`

## Summary

The `hooks/anthropic-hook` hook accepts an optional parameter `--client <name>`. With `--client codex` the answer contains `client` = `codex`; without parameters the answer is as before (`claude-code`). After rework on `LEAD`'s notes, `TryBuildReply` has one method with a `client` parameter. Build: 0 warnings, 0 errors. Tests: 530/530 pass (there were 522, 8 added). No commit. The Codex input format is not checked live (`UNCHECKED`).

## FAILED

- No.

## BLOCKED

- No.

## OUT_OF_SCOPE

- Nothing found.

## IMPLEMENTED

- `AgentIdHook.TryBuildReply`: one method `TryBuildReply(input, client, out reply, out error)` is left; the overload without `client` is removed. The default value lives in one place: `Program.cs` takes `AgentIdHook.Client`. The old `AgentIdHookTests` tests pass `AgentIdHook.Client`, their expectations did not change. The documenting comment is brought into line. The `agentId` and `sessionHash` logic did not change.
- `Program.cs`: allows an empty argument list or exactly `--client <non-empty name>`. Otherwise a usage message in stderr, empty stdout, exit code 1. There are no argument parsing libraries.
- Tests (`HookProcessTests`, real process): `--client codex` for the main chat and a subagent; a run without parameters gives `claude-code`; invalid arguments (`--client` without a name, an empty name, an unknown argument, an extra argument, a name without `--client`) give code 1, empty stdout, non-empty stderr.
- README: section "Claude Code and Codex", description of the `client` field, a paragraph about launch parameters, a Codex subsection with a `config.toml` example and confirmation of the hook with the `/hooks` command. New text is in English.
- Rework: overly long lines in the comments of `AgentIdHook.cs` and in the first paragraph of the README section were wrapped to the width of the surrounding text (120 characters). I did not touch previously existing long lines.

## FACTS

### Delivered

- The `--client` hook parameter, 8 new tests, updated README, a report in Russian.

### Files

- `gray-factory-mcp/hooks/anthropic-hook/AgentIdHook.cs` — changed.
- `gray-factory-mcp/hooks/anthropic-hook/Program.cs` — changed.
- `gray-factory-mcp/tests/GrayFactory.Mcp.Hook.Tests/AgentIdHookTests.cs` — changed: only the argument `AgentIdHook.Client` in the calls.
- `gray-factory-mcp/tests/GrayFactory.Mcp.Hook.Tests/HookProcessTests.cs` — changed: new tests.
- `gray-factory-mcp/README.md` — changed.

### ChecksRun

- `NUGET_PACKAGES=runtime/BUILD/nuget/`; `dotnet build GrayFactory.Mcp.slnx -c Release` -> 0 warnings, 0 errors (after rework).
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` -> AntiGravityHook 60, Mcp.Hook 37, Board 106, Mcp.Server 91, Tracking 236 = 530 passed, 0 failed. The last run was before wrapping the lines in the README (changes only the README text).
- `git status --short` -> only the five files above are changed, all from the `WriteAllowlist`.

## JUDGMENT

### IssuesAndRisks

- The `config.toml` example for Codex and the keys/`matcher` were not cross-checked against the page `https://learn.chatgpt.com/docs/hooks`: there was no web access in this run. The Codex input fields are not checked live.

### FollowUp

- `TESTER`: check the hook live in Codex and cross-check the `config.toml` syntax against the documentation.
- `LEAD`: commit when ready.
