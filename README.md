# Gray Factory: MCP server and board

An MCP server that records the work of AI agents on a software project, and a local web board that shows it to the
developer.

[Gray Factory rules](https://github.com/PainChopper/gray-factory) · [What it does](#what-it-does) · [Quick start](#quick-start) · [Documentation](#documentation)

![The board with the ticket tree of one task: analyst, coder and reviewer tickets joined by arrows, tickets of other tasks in dashed folders, and a balloon quoting the line behind one link](docs/board.png)

*The tasks of this project itself. Texts are translated from Russian and shortened.*

## Why Gray Factory?

See which AI agent is working on what.
See what is waiting for your decision.
Open the ticket and the report behind a result.

## The work it tracks

The agents follow the rules of [Gray Factory](https://github.com/PainChopper/gray-factory). The words used below:

- The **owner** is the developer who runs the project.
- A **task** is a piece of work the owner wants done.
- A **ticket** is one assignment within a task, given to one agent.
- The **lead** is the agent that splits a task into tickets and accepts the results.

The other agents are analysts, coders, testers and reviewers. Each one carries out its ticket and writes a report in
Markdown.

## What it does

- **MCP server.** Agents record tasks and tickets through it, and move them between states. It rejects a move that the
  state rules do not allow. A hook tells the server which agent is calling. Only the lead's main chat may change data.
  Subagents can only read. Every tool call is written to a log file.
- **Board.** It shows tasks in columns by state and open tickets by role. For a selected task it shows the tickets as a
  tree or a kanban. The tree links tickets whose files mention each other. The owner can open each ticket and its report.
  The owner can accept a task in review, or return it with a note and screenshots.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/GrayFactory.Tracking`, `src/GrayFactory.Tracking.Sqlite` | Tasks, tickets and state rules; SQLite storage |
| `src/GrayFactory.Mcp.Server` | MCP server over stdio |
| `src/GrayFactory.Board`, `board/` | Web host of the board and its page |
| `hooks/`, `plugins/` | Agent hooks for Claude Code, Codex and Antigravity; Antigravity plugin template |
| `tests/` | .NET tests; the page tests are next to the code in `board/src` |

Written in C# on .NET 10 (ASP.NET Core, Dapper, DbUp, xUnit) and TypeScript (React, Vite, Storybook).

## Quick start

You need the .NET 10 SDK and Node.js 24. These commands build the project and open the board:

```
git clone https://github.com/PainChopper/gray-factory-mcp.git
cd gray-factory-mcp
npm --prefix board ci
npm --prefix board run build
dotnet build GrayFactory.Mcp.slnx -c Release
mkdir ../gray-factory-runtime
echo "" | dotnet src/GrayFactory.Mcp.Server/bin/Release/net10.0/GrayFactory.Mcp.Server.dll --runtime-root ../gray-factory-runtime
dotnet src/GrayFactory.Board/bin/Release/net10.0/GrayFactory.Board.dll --runtime-root ../gray-factory-runtime
```

The commands are for bash or PowerShell. The `echo` line only creates an empty database. Then open
<http://127.0.0.1:5180>; `--port <number>` chooses another port. The board stays empty until an agent is connected: see
[Setup](docs/setup.md).

## Documentation

- [Setup](docs/setup.md): connecting Claude Code, Codex and Antigravity, build, tests, publishing. For whoever installs it.
- [MCP server](docs/mcp-server.md): the tools, their rules and rejection codes, the call journal. For whoever writes agent rules.
- [Board](docs/board.md): what the board host accepts and how the owner's review is recorded. For whoever changes the board.
- [Storage](docs/storage.md): the database, its migrations and the import of an old ticket index. For whoever keeps the data.
