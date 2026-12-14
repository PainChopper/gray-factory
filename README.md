# Gray Factory

Gray Factory is a role-based workflow for AI-assisted project work. It keeps task coordination, implementation, testing, and review in separate roles and records each handoff in Markdown.

The [principles](principles.md) explain how agents share responsibility and how their work is accepted.

| Role | Responsibility |
| --- | --- |
| [LEAD](rules/lead.md) | Define tasks, route work, and accept role reports. |
| [ANALYST](rules/analyst.md) | Investigate unknowns and compare options. |
| [CODER](rules/coder.md) | Implement an agreed change and run its checks. |
| [TESTER](rules/tester.md) | Verify a specific behavior and report evidence. |
| [REVIEWER](rules/reviewer.md) | Review changes independently. |
| [WATCHDOG](rules/watchdog.md) | Audit the overall result and workflow for the owner. |
| [TEACHER](rules/teacher.md) | Help the owner learn and work through the next step. |

## Connect a project

1. Clone Gray Factory with `git clone https://github.com/PainChopper/gray-factory.git`. You can use the same checkout for multiple projects.
2. Copy [setup/AGENTS.md](setup/AGENTS.md) from that checkout to your project root as `AGENTS.md` and customize it for your project. To keep your settings local, add `/AGENTS.md` to your repository’s `.git/info/exclude`.
3. In your copy, fill in the path to [router.md](router.md) in your Gray Factory checkout. Use an absolute path or a path relative to your project’s `AGENTS.md`.
4. Set `RUNTIME_ROOT` to a directory outside the product checkout. Use an absolute path or a path relative to the directory containing the project’s `AGENTS.md`.
5. Set `DOCUMENT_LANGUAGE` to the language agents should use for tickets, reports, plans, and notes. Optionally set `COMMIT_LANGUAGE` for commit summaries; English is used when it is not set.
6. List each role’s profiles using paths relative to the directory containing `router.md`. For Go, CODER reads `rules/go-coding.md` for Go changes. REVIEWER and WATCHDOG read `rules/review-go.md` when reviewing Go code. For C#, CODER reads `rules/csharp-coding.md` for C# changes. REVIEWER and WATCHDOG read `rules/review-csharp.md` when reviewing C# code. The project owner may also add project-specific instructions to the local `AGENTS.md` below the line that tells agents to read `router.md`. Examples include test commands, cache locations, publication rules, and mentorship settings.

Invoke a role by adding its marker to a request, for example `@LEAD`. [Ticket inputs](templates/task.md) and reports live under `RUNTIME_ROOT`. The `gray-factory` MCP server keeps the ticket states in its database there.

### Rereading rules after context compaction

In practice, agents sometimes forget their rules after context compaction and resume work without rereading them. A hook that runs immediately after compaction has been useful as a reminder.

```sh
echo Reread all your rule files using tools.
```
