# Gray Factory

[![Build and test .NET](https://github.com/PainChopper/gray-factory/actions/workflows/dotnet.yml/badge.svg?branch=main)](https://github.com/PainChopper/gray-factory/actions/workflows/dotnet.yml)

A role-based workflow for AI agents on a software project: the rules they follow, an MCP server that records their
work, and a local web board that shows it to the developer.

A [live demo](https://painchopper.github.io/gray-factory/) taken from real work: Gray Factory building Gray Factory.

[What it does](#what-it-does) · [Quick start](#quick-start) · [Connect a project](#connect-a-project) · [Documentation](#documentation)

![The board with the ticket tree of one task: analyst, coder and reviewer tickets joined by arrows, tickets of other tasks in dashed folders, and a balloon quoting the line behind one link](docs/board.png)

*The tasks of this project itself. Texts are translated from Russian and shortened.*

## Why Gray Factory?

See which AI agent is working on what.
See what is waiting for your decision.
Open the ticket and the report behind a result.

## The work it tracks

The words used below:

- The **owner** is the developer who runs the project.
- A **task** is a piece of work the owner wants done.
- A **ticket** is one assignment within a task, given to one agent.

Task coordination, implementation, testing and review stay in separate roles. Each handoff is recorded in Markdown.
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

## What it does

- **Rules.** Markdown files that say what each role does, plus templates for tickets and reports.
- **MCP server.** Agents record tasks and tickets through it, and move them between states. It rejects a move that the
  state rules do not allow. A hook tells the server which agent is calling. Only the lead's main chat may change data.
  Subagents can only read. Every tool call is written to a log file.
- **Board.** It shows tasks in columns by state and open tickets by role. For a selected task it shows the tickets as a
  tree or a kanban. The tree links tickets whose files mention each other. The owner can open each ticket and its report.
  The owner can accept a task in review, or return it with a note and screenshots.

## The board in motion

The tasks of this project itself; texts are translated from Russian and shortened.

### Several AI clients, one project

Claude Code, Codex and Antigravity share one board, and each task tells who created it and who moved it last.

![The pointer rests on the client marks of three done tasks: created by Antigravity; created by Codex and moved by Claude Code; created by Claude Code and moved by the owner](docs/clients.gif)

### The ticket tree

Cards can be dragged, and holding Shift takes a card together with its branch.

![A click on a task opens its ticket tree; one card is dragged and its arrows follow, then a card is dragged with Shift and its whole highlighted branch moves](docs/ticket-tree.gif)

### Why two tickets are linked

Rest the pointer on an arrow or a chip to read the line that makes the link.

![A balloon on an arrow quotes the line of one ticket that names the other; a balloon on a chip shows a ticket of another task and its quote](docs/why-linked.gif)

### A walk through other tasks

A chip brings in a ticket of another task, and a double click on its folder opens that task.

![A chip puts a ticket and the folder of its task next to the tree; a double click on the folder opens that task, and the folder of the first task leads back](docs/other-tasks.gif)

### Ticket and report

Double-click a card to read its ticket and report, and follow the ticket numbers in the text.

![A ticket window opens, switches to the report, and a click on a ticket number in the text opens that ticket](docs/ticket-report.gif)

### The owner's review

The owner returns a task with a note and a screenshot, or accepts it.

![A task in review is returned with a note and an attached screenshot, later comes back to review, is accepted and turns DONE](docs/acceptance.gif)

## Quick start

You need Git, the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 24](https://nodejs.org/en/download);
to connect a project, also Claude Code, Codex or Antigravity. These commands build the project and start the board:

```
git clone https://github.com/PainChopper/gray-factory.git
cd gray-factory
npm --prefix board ci
npm --prefix board run build
dotnet build GrayFactory.Mcp.slnx -c Release
mkdir ../gray-factory-runtime
echo "" | dotnet src/GrayFactory.Mcp.Server/bin/Release/net10.0/GrayFactory.Mcp.Server.dll --runtime-root ../gray-factory-runtime
dotnet src/GrayFactory.Board/bin/Release/net10.0/GrayFactory.Board.dll --runtime-root ../gray-factory-runtime
```

The commands are for bash or PowerShell. The `echo` line only creates an empty database. The last command keeps running;
`Ctrl+C` stops the board. While it runs, open <http://127.0.0.1:5180>; `--port <number>` chooses another port. The board
stays empty until an agent is connected.

## Connect a project

1. Give the project its rules: copy [setup/AGENTS.md](setup/AGENTS.md) to the project root and fill it in. If the project
   has a `CLAUDE.md`, Claude Code also needs the line `@AGENTS.md` in it. See [Project rules](docs/connect.md).
2. Connect the MCP server and its hook. See [Setup](docs/setup.md).
3. [Check the connection](docs/setup.md#check-the-connection): the `probe` tool must return `agentId` `main`.
4. Call a role by adding its marker to a request, for example `@LEAD`.

## Repository layout

| Path | Contents |
| --- | --- |
| `router.md`, `principles.md`, `roadmap.md` | Entry point of the rules, shared principles, plans for the rules |
| `rules/`, `templates/` | Rules of each role and language; ticket and report templates |
| `setup/` | `AGENTS.md` template for a project; move from the old ticket index |
| `src/GrayFactory.Tracking`, `src/GrayFactory.Tracking.Sqlite` | Tasks, tickets and state rules; SQLite storage |
| `src/GrayFactory.Mcp.Server` | MCP server over stdio |
| `src/GrayFactory.Board`, `board/` | Web host of the board and its page |
| `hooks/`, `plugins/` | Agent hooks for Claude Code, Codex and Antigravity; Antigravity plugin template |
| `scripts/` | Command that waits for the owner's decision on the board |
| `tests/` | .NET tests; the page tests are next to the code in `board/src` |

Written in C# on .NET 10 (ASP.NET Core, Dapper, DbUp, xUnit) and TypeScript (React, Vite, Storybook).

## Documentation

- [Principles](principles.md): how agents share responsibility and how work is accepted. For whoever uses the workflow.
- [Project rules](docs/connect.md): the settings in a project's `AGENTS.md`. For whoever connects a project.
- [Setup](docs/setup.md): connecting Claude Code, Codex and Antigravity, build, tests, publishing. For whoever installs it.
- [MCP server](docs/mcp-server.md): the tools, their rules and rejection codes, the call journal. For whoever writes agent rules.
- [Board](docs/board.md): what the board host accepts and how the owner's review is recorded. For whoever changes the board.
- [Board page](board/README.md): a map of the code of the page, how to run and check it. For whoever changes the page.
- [Storage](docs/storage.md): the database, its migrations and the import of an old ticket index. For whoever keeps the data.

## License

The [MIT license](LICENSE) covers the whole repository, the code and the rules.
