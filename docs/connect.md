# Project rules

How to give a project the rules of Gray Factory. The MCP server and its hook are connected separately: see
[Setup](setup.md).

## Connect a project

1. Clone Gray Factory with `git clone https://github.com/PainChopper/gray-factory.git`. You can use the same checkout for multiple projects.
2. Copy [setup/AGENTS.md](../setup/AGENTS.md) from that checkout to your project root as `AGENTS.md` and customize it for your project. To keep your settings local, add `/AGENTS.md` to your repository’s `.git/info/exclude`.
3. For Claude Code, check that it will read `AGENTS.md`. It [reads the file by itself](https://code.claude.com/docs/en/memory#agents-md) only in version 2.1.277 or later, and only if there is no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in the working directory or above it. Otherwise add the line `@AGENTS.md` to the `CLAUDE.md` in your project root, and create that file if there is none. Without the line the agent does not get your rules: `@LEAD` does nothing, and no error is shown.
4. In your copy, fill in the path to [router.md](../router.md) in your Gray Factory checkout. Use an absolute path or a path relative to your project’s `AGENTS.md`.
5. Set `RUNTIME_ROOT` to a directory outside the product checkout and create that directory. Use an absolute path or a path relative to the directory containing the project’s `AGENTS.md`. Each project has its own runtime directory. `RUNTIME_ROOT`, the `--runtime-root` of the [MCP server](setup.md) and the `--runtime-root` of the board must all point to it. For your first project you can use `gray-factory-runtime`, which [Quick start](../README.md#quick-start) creates next to the clone. For another project, start one more board with its own directory and another `--port`.
6. Optionally set `BOARD_URL` to the address of this project’s board, for example `http://127.0.0.1:5180`. With it, the lead notices that you accepted or returned a task on the board. Without it, the lead learns that only with your next message.
7. Set `DOCUMENT_LANGUAGE` to the language agents should use for tickets, reports, plans, and notes. Optionally set `COMMIT_LANGUAGE` for commit summaries; English is used when it is not set.
8. List each role’s profiles using paths relative to the directory containing `router.md`. For Go, CODER reads `rules/go-coding.md` for Go changes. REVIEWER and WATCHDOG read `rules/review-go.md` when reviewing Go code. For C#, CODER reads `rules/csharp-coding.md` for C# changes. REVIEWER and WATCHDOG read `rules/review-csharp.md` when reviewing C# code. The project owner may also add project-specific instructions to the local `AGENTS.md` below the line that tells agents to read `router.md`. Examples include test commands, cache locations, publication rules, and mentorship settings.

Invoke a role by adding its marker to a request, for example `@LEAD`. [Ticket inputs](../templates/task.md) and reports live under `RUNTIME_ROOT`. The `gray-factory` MCP server keeps the ticket states in its database there.

## Rereading rules after context compaction

In practice, agents sometimes forget their rules after context compaction and resume work without rereading them. A hook that runs immediately after compaction has been useful as a reminder.

```sh
echo Reread all your rule files using tools.
```
