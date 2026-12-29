# Project rules

How to give a project the rules of Gray Factory. The MCP server and its hook are connected separately: see
[Setup](setup.md).

## Connect a project

1. Clone Gray Factory with `git clone https://github.com/PainChopper/gray-factory.git`. You can use the same checkout for multiple projects.
2. Copy [setup/AGENTS.md](../setup/AGENTS.md) from that checkout to your project root as `AGENTS.md` and customize it for your project. To keep your settings local, add `/AGENTS.md` to your repository’s `.git/info/exclude`.
3. For Claude Code, check that it will read `AGENTS.md`. It [reads the file by itself](https://code.claude.com/docs/en/memory#agents-md) only in version 2.1.277 or later, and only if there is no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in the working directory or above it. Otherwise add the line `@AGENTS.md` to the `CLAUDE.md` in your project root, and create that file if there is none. Without the line the agent does not get your rules: `@LEAD` does nothing, and no error is shown.
4. In your copy, fill in the path to [router.md](../router.md) in your Gray Factory checkout. Use an absolute path or a path relative to your project’s `AGENTS.md`.
5. Set `RUNTIME_ROOT` to a directory outside the product checkout and create that directory. Each project has its own runtime directory: `RUNTIME_ROOT` and the `--runtime-root` of both the [MCP server](setup.md) and the board must point to it. Give all three the same absolute path: a relative `RUNTIME_ROOT` is resolved from the directory of the project’s `AGENTS.md`, a relative `--runtime-root` of the board from the directory you start it in. For your first project you can use `gray-factory-runtime`, which [Quick start](../README.md#quick-start) creates next to the clone. For another project, run the last two commands of Quick start again from the clone root, with its directory in `--runtime-root` and another `--port` for the board. The first of the two creates the database; without it the board does not start.
6. Optionally set `BOARD_URL` to the address of this project’s board, for example `http://127.0.0.1:5180`. With it, after moving a task to review the lead runs this command in the background, and its end wakes the chat when you accept or return the task:

   ```
   node C:/path/to/gray-factory/scripts/wait-for-review.mjs <BOARD_URL> <task number>
   ```

   For Claude Code, allow it in the project settings, `.claude/settings.json`. Replace `C:/path/to/gray-factory` with the absolute path of your checkout, with forward slashes and without spaces. Keep both rules: on Windows Claude Code may run the command with either tool. If the file already has `permissions.allow`, add the two entries to it.

   ```json
   {
     "permissions": {
       "allow": [
         "Bash(node C:/path/to/gray-factory/scripts/wait-for-review.mjs *)",
         "PowerShell(node C:/path/to/gray-factory/scripts/wait-for-review.mjs *)"
       ]
     }
   }
   ```

   Without these rules Claude Code asks you for permission or refuses the command. Without `BOARD_URL`, or if the command does not run, the lead learns of your decision only with your next message: write anything in the chat after you press the button.
7. Set `DOCUMENT_LANGUAGE` to the language agents should use for tickets, reports, plans, and notes. Optionally set `COMMIT_LANGUAGE` for commit summaries; English is used when it is not set.
8. List each role’s profiles using paths relative to the directory containing `router.md`. For Go, CODER reads `rules/go-coding.md` for Go changes. REVIEWER and WATCHDOG read `rules/review-go.md` when reviewing Go code. For C#, CODER reads `rules/csharp-coding.md` for C# changes. REVIEWER and WATCHDOG read `rules/review-csharp.md` when reviewing C# code. For React and TypeScript, CODER reads `rules/react-coding.md` for changes in that code. REVIEWER and WATCHDOG read `rules/review-react.md` when reviewing it. The project owner may also add project-specific instructions to the local `AGENTS.md` below the line that tells agents to read `router.md`. Examples include test commands, cache locations, publication rules, and mentorship settings.

Invoke a role by adding its marker to a request, for example `@LEAD`. [Ticket inputs](../templates/task.md) and reports live under `RUNTIME_ROOT`. The `gray-factory` MCP server keeps the ticket states in its database there.

## Rereading rules after context compaction

In practice, agents sometimes forget their rules after context compaction and resume work without rereading them. A hook that runs immediately after compaction has been useful as a reminder.

For Claude Code, add a `SessionStart` hook with the matcher `compact` to the [user settings file](setup.md#agent-hooks), `~/.claude/settings.json`: what its command prints is [added to the context](https://code.claude.com/docs/en/hooks#sessionstart). If the file already has `hooks`, add this entry to them and keep the rest.

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "compact",
        "hooks": [
          { "type": "command", "command": "echo Reread all your rule files using tools." }
        ]
      }
    ]
  }
}
```
