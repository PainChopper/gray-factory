# Gray Factory: MCP server and board

An MCP server that records the work of AI agents on a software project, and a local web board that shows it to the
developer.

[Gray Factory rules](https://github.com/PainChopper/gray-factory) · [What it does](#what-it-does) · [Quick start](#quick-start) · [Reference](#reference)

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

You need the .NET 10 SDK and Node.js 24.

```
git clone https://github.com/PainChopper/gray-factory-mcp.git
cd gray-factory-mcp
npm --prefix board ci
npm --prefix board run build
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet publish hooks/claude-codex-hook -c Release --self-contained false -o <hook-dir>
```

To connect Claude Code, create a runtime directory outside your project: it holds the database, the tickets and the
reports. Add this `.mcp.json` to the project and set up the hook as described in [Agent hooks](#agent-hooks); without the
hook the server rejects every change.

```json
{ "mcpServers": { "gray-factory": { "command": "dotnet", "args": [
  "D:/path/to/gray-factory-mcp/src/GrayFactory.Mcp.Server/bin/Release/net10.0/GrayFactory.Mcp.Server.dll",
  "--runtime-root", "D:/path/to/runtime" ] } } }
```

The server creates the database on its first start. Then start the board and open <http://127.0.0.1:5180>:

```
dotnet run --project src/GrayFactory.Board -c Release -- --runtime-root D:/path/to/runtime
```

Tests: `dotnet test GrayFactory.Mcp.slnx -c Release` and `npm --prefix board test`.

## Reference

A stdio MCP server built on `ModelContextProtocol.Core` 2.4.1 and `Microsoft.Data.Sqlite` for .NET 10.
The server opens the project database, runs the commands of the tracking core (`GrayFactory.Tracking`,
`GrayFactory.Tracking.Sqlite`) and offers sixteen tools: one for diagnostics, six that read tasks and tickets for every
role, and nine that change them, which only the main chat of the lead may call. Supported clients are Claude Code
(CLI / Desktop), Codex and Antigravity. The solution includes the MCP server (`GrayFactory.Mcp.Server`), the board
host (`GrayFactory.Board`), and two separate `PreToolUse` C# hooks under `hooks/` (`GrayFactory.ClaudeCodexHook` in
`hooks/claude-codex-hook/` and `GrayFactory.AntiGravityHook` in `hooks/anti-gravity-hook/`), plus example Antigravity
plugin configuration in `plugins/antigravity/`.

The session hash is SHA-256 (lowercase hex, 64 characters) of the UTF-8 bytes of the value. There is either a hash or
nothing: an unset or empty variable gives no hash. Raw identifier values are never returned, logged or kept.

At startup (`Program.cs`), the server reads `CLAUDE_CODE_SESSION_ID` once as a fallback hash. On every tool call, the
server resolves `(agentId, client, sessionHash)` from hidden hook arguments (`agentId`, `client`, `sessionHash`):
- If the hook sent a valid `client` (`1..64` chars from `[a-z0-9-]`), `CLAUDE_CODE_SESSION_ID` is **not** used, even
  if `sessionHash` is `null` or invalid.
- If the hook did not send a valid `client` (for example an older hook or unhooked call), non-empty
  `CLAUDE_CODE_SESSION_ID` yields the pair `("claude-code", sha256(env))`; otherwise `(null, null)`.
- Invalid `client` or `sessionHash` values are converted to `null` and never written to the database or call journal.
- MCP `ClientInfo` is never used as a fallback.

The nine changing tools pass both the effective `client` and `sessionHash` to the tracking core: every executed change
records `Journal.Client` and `Journal.SessionId` (except `rename_task`, `set_task_description`, `link_tasks` and `unlink_tasks`, which write no journal row), `get_or_create_task` records `Tasks.CreatedByClient` and
`Tasks.CreatedInSessionId` when creating a new task, `change_task_state` records `Tasks.ClaimedByClient` and
`Tasks.ClaimedInSessionId` when taking a task into work (`NEW -> IN_PROGRESS`), and `get_or_create_ticket` records
`Tickets.CreatedByClient` and `Tickets.CreatedInSessionId` when creating a new ticket.

### `probe`

Takes no model arguments. Returned fields:

- `processId` - the process ID of the server.
- `client` - the effective client slug of this call (e.g. `claude-code` or `antigravity`), or `null` if unknown.
- `sessionHash` - the effective 64-hex SHA-256 session hash of this call, or `null` if unknown.
- `agentId` - the agent ID of this very call as the hook set it: `main` for the main chat, another string for a subagent,
  or `null` if the call carries none, that is, the hook did not run. It shows whether the hook works.

### Agent hooks

A hook is connected once per computer, in the user-level settings of each client. The server is connected separately
in every project, because each project has its own database. One hook must not stand in two places at once.

A subagent works in the process of the main chat and has its hash of the session, so the hash cannot tell them apart.
And in Antigravity, one long-lived MCP server process may serve multiple chats, so per-call `(client, sessionHash)`
must come from the `PreToolUse` hook.

No tool declares `agentId`, `client`, or `sessionHash` in its `inputSchema`, so the model does not see them; the server
reads them from the raw arguments of the call in one shared place (`HookArguments`). `main` is the main chat, the lead.
Any other non-empty string is a subagent. No `agentId`, an empty one, or a non-string means the hook did not run. The
nine changing tools run only for the main chat; a subagent and a call without `agentId=main` get `LEAD_REQUIRED` in the
ordinary answer of the tool, the core is not called and nothing is written. `LEAD_REQUIRED` is a code of the server,
not of the core. The reading tools and `probe` work for everyone. The server does not check which agent holds which
task or ticket.

#### Claude Code and Codex (`hooks/claude-codex-hook`)

`GrayFactory.ClaudeCodexHook` (`hooks/claude-codex-hook/`) is a `PreToolUse` command hook of Claude Code; the same file also
works in Codex. It reads the hook input from standard input and writes the reply to standard output:
`permissionDecision` `allow` and `updatedInput`, the arguments of the call as the model sent them plus three fields
(forcefully overwritten whatever the model sent):

- `agentId` — the `agent_id` of the input, or `main` if absent or empty.
- `client` — `"claude-code"` by default, or the name given by the launch parameter `--client <name>`.
- `sessionHash` — lowercase hex SHA-256 of UTF-8 `session_id`, or `null` if `session_id` is absent or empty.

An input that is not a `PreToolUse` event with `tool_input`, or has a non-string `agent_id` or `session_id`, writes an
error to standard error, exits with code 1 and writes nothing to standard output. The hook writes no files, reads no
environment and has no NuGet dependencies.

Launch parameters: none (client `claude-code`) or exactly `--client <non-empty name>`. Any other arguments write a usage
message to standard error, exit with code 1 and write nothing to standard output. The hook does not check the name; the
server validates it (`1..64` characters from `[a-z0-9-]`).

Publish the hook with `dotnet publish hooks/claude-codex-hook -c Release --self-contained false -o <output-dir>` and
connect it in `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__gray-factory__.*",
        "hooks": [
          { "type": "command", "command": "dotnet D:/path/to/hook/GrayFactory.ClaudeCodexHook.dll" }
        ]
      }
    ]
  }
}
```

##### Codex

Codex sends the same input (`session_id`, `tool_input` and, for subagents, `agent_id`) and accepts the same reply, so
the same published hook runs with `--client codex`. Connect it once per computer in `~/.codex/hooks.json`, which has
the format of `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "^mcp__gray[-_]factory__",
        "hooks": [
          { "type": "command", "command": "dotnet D:/path/to/hook/GrayFactory.ClaudeCodexHook.dll --client codex" }
        ]
      }
    ]
  }
}
```

Connect the server in `.codex/config.toml` of each project; Codex reads this file only if the folder is trusted:

```toml
[mcp_servers.gray-factory]
command = "D:/path/to/server/GrayFactory.Mcp.Server.exe"
args = ["--runtime-root", "D:/path/to/runtime"]
```

Codex 0.178.0-alpha.5 names the tools `mcp__gray_factory__<tool>`, with an underscore, although the server is named
`gray-factory` in the settings. The pattern `[-_]` accepts both spellings; a pattern with only a hyphen does not match.

Codex runs a new or changed hook only after you review and trust it: confirm it with the `/hooks` command. Verified
live with `codex exec` in that version: the main chat gets `agentId` `main`, a subagent gets the id of its thread and
`LEAD_REQUIRED` on changing calls, and the same holds after the session is resumed. While the hook is not trusted,
Codex skips it without a warning: `probe` shows `agentId` `null` and every changing call gets `LEAD_REQUIRED`.

#### Antigravity (`hooks/anti-gravity-hook` and `plugins/antigravity`)

The shared place for the hook is `~/.gemini/config/hooks.json`, according to the documentation; this has not been
verified live yet.

`GrayFactory.AntiGravityHook` (`hooks/anti-gravity-hook/`) is a `PreToolUse` command hook for Antigravity, built solely
on .NET BCL (`System.Text.Json`, `System.Security.Cryptography.SHA256`). It holds the list of 16 server tools in one
place (`PreToolUseHook.cs`) and injects `agentId`, `client: "antigravity"`, and `sessionHash` (lowercase hex SHA-256 of
UTF-8 `conversationId`, or `null` if `conversationId` is absent, empty, or non-string) **only** for Gray Factory MCP
calls, always overwriting any model-supplied hidden fields:

- `agentId` is resolved fail-closed from `conversationId` and `rootConversationId`:
  - `"main"` when both `conversationId` and `rootConversationId` are non-empty strings and equal (`Ordinal`);
  - `"subagent:" + sessionHash[..12]` when both are non-empty strings and differ (subagent; raw UUID is never used);
  - `null` in all other cases (either field is absent, `null`, empty, or not a string — never falls back to `"main"`).
- `call_mcp_tool` when `ServerName` matches `/(?:^|[_-])gray-factory$/` and `ToolName` is one of the 16 server tools
  (injected into `overwrite.Arguments`, preserving other arguments and overwriting any spoofed hidden fields).
- Direct eager calls when `toolCall.name` contains a `gray-factory` server segment before one of the 16 server tool
  names (`/(?:^|[_-])gray-factory[_-]+([a-z_]+)$/`). Bare names like `probe` or foreign servers are never modified.

Foreign tools return `{"decision":"allow"}` without `overwrite`. Invalid JSON on standard input writes a sterile
diagnostic with JSON path, line number, and byte position (never echoing `JsonException.Message` or raw input values)
to standard error while still returning `{"decision":"allow"}` with exit code 0.

`plugins/antigravity/` provides template plugin files (`plugin.json`, `hooks.example.json` using matcher
`"^call_mcp_tool$|gray-factory"` without duplicating tool names, and `mcp_config.example.json`). Publish the hook with
`dotnet publish hooks/anti-gravity-hook -c Release --self-contained false -o <output-dir>`.

Without a connected hook, every changing call is refused with `LEAD_REQUIRED` and the explanation to check that the
hook is connected.

### Call journal

Every server process writes its own file in the directory `calls` next to the database file (`<runtime-root>/calls` by
default); the directory is created on the first call. The file is named `<start time in UTC, yyyyMMddTHHmmssZ>_<process
ID>.jsonl`. After every call of any of the sixteen tools, successful or not, the process appends one JSON line:

- `time` - the time of the line, UTC.
- `client` - the effective client slug of the call, or `null`.
- `sessionHash` - the effective session hash of the call, or `null`. The raw session ID is never written.
- `agentId` - the agent ID of the call, or `null` if the hook did not run.
- `tool` - the name of the tool.
- `arguments` - the arguments of the call as the model sent them, with `agentId`, `client`, and `sessionHash` stripped
  (including on `LEAD_REQUIRED` refusals and even when their values were invalid).
- `outcome` - `{"result":"success"}`, `{"result":"rejected","code":"..."}` for a code of the core or `LEAD_REQUIRED`, or
  `{"result":"error","message":"..."}` for a failed call.

A failure to write the file is reported on standard error and does not change the answer of the call. There is no rotation
and the server deletes no old files.

### Tracking tools

Roles and states are written as the model writes them: `CODER`, `IN_PROGRESS`. A ticket is written as `T0049`, as in
the `ticketId` field of the answers. An unknown role, an unknown state or a malformed ticket number is rejected with
`INVALID_ARGUMENT` and the list of allowed values.

The answer of a tool that works on one record is `{ "record", "rejectionCode", "rejection" }`. A rejection is an
ordinary answer, not a tool error: the code and the explanation are filled in, and the record is the current stored
one when the core returned it. `show_task`, `link_tasks` and
`unlink_tasks` add `links`, `get_or_create_task` adds `notice`, `get_or_create_ticket` adds `ticketPath`. The list tools answer `{ "items", "rejectionCode", "rejection" }`: an empty `items` with
a filled `rejectionCode` means the call was rejected, not that nothing was found. A failure of the database becomes a
tool error in every tool. The server never retries a command. No tool takes a version: a changing call carries only
what the caller knows, the number and the new state, and the core checks the current state of the record in the same
write transaction in which it changes it, so of two leads changing one record, the second one is rejected.

Rejection codes: `INVALID_ARGUMENT` (an unknown or missing role, state or link kind, a malformed ticket number, a blank task title,
an empty or too long task description, a description for a closed task, a link that is not allowed,
a blank search fragment, a required argument that is missing, or `null` where it is not a string: the explanation names it and quotes its description from the schema, and the check comes after `LEAD_REQUIRED`, an empty ticket name or one that is not allowed in a file name, a missing statement file), `NOT_FOUND` (the explanation names what is
missing, a task or a ticket, and its number), `ROLE_MISMATCH` and `INVALID_TRANSITION` (the explanation lists the states
the record can move to, also when `commit_ticket` finds a ticket that is not `NEW` or `change_task_state` finds a task
that is already in the requested state), `BLOCKED_BY_TASK` (only for `change_task_state`: a task that blocks this one is not
closed), `LEAD_REQUIRED` (only for the changing tools: the caller is a subagent or the hook did
not mark the call). `probe` has none.

Reading tools, for all roles:

- `show_ticket` (`ticket`) - the ticket. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `list_tickets` (optional `role`, optional `state`) - the tickets of a role in a state. Without `role`, the tickets of
  all roles; without `state`, the tickets in `NEW` and `IN_PROGRESS`, that is, all that are not closed, so one call
  without arguments lists the open tickets. Rejections: `INVALID_ARGUMENT`.
- `search_tickets` (`fragment`) - the tickets whose name contains the fragment, ignoring case. Rejections:
  `INVALID_ARGUMENT`.
- `list_task_tickets` (`taskId`) - all tickets of a task; a task without tickets gives an empty list without a code.
  Rejections: `NOT_FOUND` if there is no such task.
- `show_task` (`taskId`) - the task with its `description` and, beside `record`, its `links`: for each link the `kind` as
  seen from this task (`BLOCKED_BY`, `BLOCKS` or `RELATED`) and the `taskId`, `title` and `state` of the other task,
  ordered by its number. Rejections: `NOT_FOUND`.
- `list_tasks` (optional `state`) - the tasks in a state. Without `state`, all tasks that are not closed (any state except
  `DONE` and `CANCELLED`), so one call without arguments lists the open tasks. The answer has no descriptions and
  no links, which would make it many times larger. Rejections: `INVALID_ARGUMENT`.

Changing tools, for the main chat of the lead only: a subagent and a call without `agentId=main` get `LEAD_REQUIRED` with
an explanation (see [Agent hooks](#agent-hooks)). They work with or without a client or session hash. Each journal line
carries the effective client slug and session hash of the call, or nothing if unknown. A task is taken into work by
moving it from `NEW` to `IN_PROGRESS` with `change_task_state`: that move stores the client slug and session hash of the
call in `claimedByClient` and `claimedInSessionId` of `TaskView` (and `Tasks.ClaimedByClient` /
`Tasks.ClaimedInSessionId` in SQLite), and no later move changes them. A task that is already `IN_PROGRESS` cannot be
taken again, so the second of two leads gets `INVALID_TRANSITION` with the current task. The server does not check that
the session that changes a task is the one that took it.

- `get_or_create_task` (`title`, optional `externalId`, optional `description`) - the title is compared exactly, so call `list_tasks` without
  arguments first and use an open task that already covers the work instead of creating a new one. Only tasks that are not closed (any state except `DONE` and
  `CANCELLED`) are looked at: the same title returns the task as it is, whatever `externalId` and `description` the call carries; a closed
  task with that title does not count, and a new task with a new number is created. The external number is stored only
  when the task is created and is not unique. The description too is stored only when the task is created, under the rules of
  `set_task_description`; if the task already exists with another description or none, `notice` says that the text was not
  stored. When a new task is created, `createdByClient` and `createdInSessionId` on
  `TaskDetailView` (and `Tasks.CreatedByClient` / `Tasks.CreatedInSessionId` in SQLite) record the effective client and
  session hash of the call; existing, closed, pre-0003, and imported tasks never have these fields altered. Rejections:
  `INVALID_ARGUMENT`.
- `change_task_state` (`taskId`, `newState`). A task cannot move from `NEW` to `IN_PROGRESS` while at least one task that
  blocks it is not closed (`DONE` or `CANCELLED`): `BLOCKED_BY_TASK`, and the explanation names the number, title and state
  of each of them. Links hold no other move, so a task that was already started can be resumed and finished. Rejections:
  `INVALID_ARGUMENT`, `NOT_FOUND`, `INVALID_TRANSITION`, `BLOCKED_BY_TASK`.
- `rename_task` (`taskId`, `title`) - gives an existing task, in any state, a new title; use it when the goal of the task
  changed along the way (a study became a fix) instead of creating a new task. Both arguments are required. The title is
  trimmed and compared exactly, as in `get_or_create_task`; the same title again returns the task and changes nothing.
  Only the title changes: the number, state, tickets, external number and `updatedAt` stay, because the board counts the
  time in the current state from `updatedAt`. No `Journal` row is written, because the events of that table are limited
  by the schema to `CREATED`, `STATE_CHANGED` and `PUBLISHED`; who renamed the task and when is kept only by the
  [call journal](#call-journal) of the server. A task that is not closed cannot take the title of another task that is
  not closed (index `Tasks_OpenTitle`): `INVALID_ARGUMENT`, and the explanation names the number of that task. A closed
  task has no such limit. Rejections: `INVALID_ARGUMENT` (blank title or a taken one), `NOT_FOUND`, `LEAD_REQUIRED`.
- `set_task_description` (`taskId`, `description`) - replaces the whole description, so read the current text with
  `show_task` first. The text is trimmed, may have several lines and holds at most 2000 characters. An empty text is
  rejected, and the description of a closed task no longer changes. As with `rename_task`, `updatedAt` stays and no
  `Journal` row is written: earlier texts are kept only by the call journal. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `link_tasks` (`taskId`, `kind`, `otherTaskId`) - reads as a phrase: `5 BLOCKS 9` means that task 9 cannot be started until
  task 5 is closed. `RELATED` holds nothing and has no direction. The tasks may be in any state; a link changes neither
  their state nor `updatedAt` and writes no `Journal` row. A pair of tasks has one link: the same link again changes
  nothing, and another kind or the opposite direction is rejected until `unlink_tasks` removes the present link. A
  blocking link that would close a cycle of blocking links is rejected with the chain of numbers; `RELATED` links do not
  count in a cycle. The answer is that of `show_task` for `taskId`. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `unlink_tasks` (`taskId`, `otherTaskId`) - removes the link of the pair, whatever its kind; the order of the numbers does
  not matter. The answer is that of `show_task` for `taskId`. Rejections: `NOT_FOUND` (no such task, or no link).
- `get_or_create_ticket` (`role`, `name`, `taskId`) - requires an existing task in any state and answers `{ "record", "ticketPath", ... }`. The name is
  the last part of the ticket file name, for example `server-rename`: not empty after trimming, with no spaces, path
  separators or characters that are not allowed in a file name. The server builds the path
  `MAIL/<ROLE>/IN/<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>.md` relative to the runtime root, with the creation time in
  local time, and returns it as `ticketPath`: for a new ticket the path to write the statement to, for a published one
  the registered path. When a new ticket is created, `createdByClient` and `createdInSessionId` on `TicketView` (and
  `Tickets.CreatedByClient` / `Tickets.CreatedInSessionId` in SQLite) record the effective client and session hash of
  the call; existing, published, closed, pre-0002, and imported tickets never have these fields altered. Only tickets
  that are not closed (`NEW`, `IN_PROGRESS`) are looked at: the same role, task and
  name return the same ticket and path; a closed ticket (`DONE`, `REJECTED`, `CANCELLED`) with that name does not count,
  and a new ticket with a new number is created. Rejections: `INVALID_ARGUMENT` (the explanation says what is wrong
  with the name), `ROLE_MISMATCH`, `NOT_FOUND` (no such task). The database issues the ticket number; the 10000th ticket
  does not fit the limit of 9999 in the schema, and the call fails with a database error.
- `commit_ticket` (`ticket`) - publishes the statement: the server checks that the file exists at the `ticketPath` of
  the ticket, registers the path and moves the ticket from `NEW` to `IN_PROGRESS`. There is no path argument.
  Rejections: `INVALID_ARGUMENT` (no file; the explanation names the expected path), `NOT_FOUND`, `INVALID_TRANSITION`.
- `change_ticket_state` (`ticket`, `newState`, optional `outcome`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`,
  `INVALID_TRANSITION`.

### Storage

One SQLite file shared by all server processes of a project: the tasks, their links, tickets, and journal of the tracking core.
DbUp migration `0002_AddTicketCreatorSession.sql` adds `Tickets.CreatedByClient` and `Tickets.CreatedInSessionId`, and
`0003_AddTaskAndJournalClient.sql` adds `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`,
`Journal.Client`, and the covering index `Journal_Entity_Id (Entity, EntityKey, Id)`.
`0004_RequireTicketTask.sql` requires a non-null task reference. It groups previously unassigned tickets under a new task
`Тикеты до миграции`, adding ` (2)`, ` (3)` and so on if the title is taken. The task follows the import rules below.
`0005_AddTaskDescriptionAndLinks.sql` adds `Tasks.Description`, empty for the tasks that are already there, and the table
`TaskLinks`; it changes no existing value.
**Only `GrayFactory.Mcp.Server` (`SqliteTrackingStore.Open`) applies schema migrations** and switches the database to
WAL on startup. `GrayFactory.Board` opens an existing database without running migrations
(`SqliteTrackingStore.OpenExisting`): if the database is missing or its `SchemaVersions` is older or newer than this
build expects, the board prints an error (telling the operator to upgrade via the MCP server when the schema is older)
and exits with code 2 without modifying the database or `SchemaVersions`.

Every call opens its own connection (pooling off) and waits up to 30 seconds for a lock held by another process. One board poll (`GET /api/board`) is one call: it reads all tasks, their links, tickets and last activities over a single connection in one transaction. If the
database has a newer schema than this build knows, the server does not start. The server writes no files other than the
database and its `-wal` and `-shm` companions and the [call journal](#call-journal); ticket statement files are written by the lead.

In the answer of `GET /api/board`, every element of `tasks` has `description` (`null` if there is none), and the top-level
`taskLinks` lists the links between tasks as `{ "kind": "BLOCKS" | "RELATED", "fromTaskId", "toTaskId" }`; `links` is
about mentions between tickets.

The schema holds `CHECK` constraints on the allowed values, unique indexes on the title of a task that is not closed and on the task and name of
a ticket that is not closed (closed tasks may share a title, closed tickets a name),
a foreign key from a ticket to its task, and in `TaskLinks` one link per pair of tasks, none from a task to itself. It has
no triggers: the rules of state transitions and the check for cycles of blocking links live in the core
alone, so a direct write to the database that bypasses the server is not blocked by them.

#### Importing the old ticket index

A project that moves from the Markdown index `00_STATE.md` to the server loads its ticket history, with the tasks the
index names, once, so that the numbering goes on. The same executable runs in a one-time mode instead of the protocol:

```
GrayFactory.Mcp.Server.exe --runtime-root D:/path/to/runtime [--db D:/path/to/state.db] --import-index D:/path/to/runtime/00_STATE.md
```

The mode prints the outcome to stdout and ends; the MCP protocol is not started and no call journal is written.
It is a command, not a tool: the list of tools does not change.

- Index. UTF-8; only the lines that start with `- ` in the sections `## Active` and `## History` are records, other lines
  are skipped. A record is `<Task> · <TicketId> · <ROLE> · <TicketState> — <text>` (separators ` · ` and ` — `) or, in
  the older form without a task, `<TicketId> · <ROLE> · <TicketState> — <text>`; the first form may have an empty
  `<Task>`, as in `- · T0001 · …`. Each field and the text may be wrapped in backticks or not. The forms may be mixed.
- What is loaded. Only into a database that holds no task and no ticket. Every record becomes a ticket with the number,
  role and state of the record; the ticket file is the only file `MAIL/<ROLE>/IN/<TicketId>_*` of the runtime root, and
  from its name `<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>.md`, or in the older form `<TicketId>_<YYYYMMDD>_<ROLE>_<name>.md`
  without a time, come the ticket name and the creation time (local time; midnight for the older form) and from its
  position the ticket path, which keeps the file name as it is. A `NEW` ticket gets no path, as the schema requires; the path the server computes
  for it is the path of its file. The text of a `History` record is the outcome; for an `Active` record there is none.
  Each ticket and each task gets one `CREATED` line in the change journal, without a client or session hash. All tasks and records
  are stored in one transaction or none is. The next ticket gets the number after the highest loaded one.
- Tasks. Each different non-empty `<Task>`, compared exactly, case included and without the backticks, becomes one task
  titled with it, and the tickets of its records belong to it; a record with an empty `<Task>`, with `-` or in the older
  form belongs to a separate `Тикеты до миграции` task, with the same collision handling as migration 0004. The task has no external ID, no creator client/session, and no claiming client/session. It is `IN_PROGRESS`
  while any of its tickets is `NEW` or `IN_PROGRESS` and `DONE` otherwise, so a closed history arrives as closed tasks.
  It is created at the earliest creation time of its tickets and updated at the time of the import. Tasks are numbered by
  that creation time, and by the lowest ticket number when the times are equal.
- Problems. A line that cannot be read, an unknown role or state, a number that is not `T` and four digits from `T0001`
  to `T9999` or that repeats, a missing or ambiguous ticket file, a file name that does not match the format or has a name
  that is not allowed, two tickets that are not closed with one name in one task, a database that is not empty, an index with no
  records. All problems are listed at once as `line N: ticket TNNNN: what is wrong`, and nothing is stored.
- Exit codes. 0: loaded, the output gives the number of tickets, the highest number, the next number and the number of tasks created. 1: rejected,
  the reasons are on stderr and the database is unchanged. 2: start-up errors as for an ordinary start, and also
  `--import-index` without a value or with a file that does not exist or cannot be read.

### Board

`GrayFactory.Board` listens on `127.0.0.1`, serves the page of `board/`, reads the database and records one kind of
change: the review of a task by the owner. It answers only requests whose `Host` is `127.0.0.1` or `localhost` (any
port), so a page on a foreign name that resolves to this machine can neither read nor write. CORS is not enabled.

`POST /api/tasks/{taskId}/review` takes an `application/json` body:

```
{ "decision": "accept" }
{ "decision": "return", "note": "text", "files": [{ "name": "screenshot-1.png", "content": "<base64>" }] }
```

- `accept` moves a task from `IN_REVIEW` to `DONE`; open tickets do not prevent it.
- `return` moves a task from `IN_REVIEW` to `IN_PROGRESS`. `note` is required. `files` is optional: at most 4 files of
  at most 5 MiB each. They are saved as `MAIL/LEAD/IN/task<number>_<YYYYMMDD-HHMM>_<name>` without overwriting; a taken
  name gets `-2`, `-3` and so on. If the return is refused or fails, the files of the request are deleted; files left by
  a process that died in between stay.
- A return puts this entry at the top of the description, in local time, above an empty line and the previous text
  (` · N files` and the paths only with files). The description limit of 2000 characters covers the whole result.

  ```
  Returned by the owner 2026-12-23 10:52 · 3 files
  <note>
  MAIL/LEAD/IN/task24_20261223-1052_screenshot-1.png
  ```

- Success: 200 with `{ "taskId": 24, "state": "DONE" }` or `"IN_PROGRESS"`. Refusal: `{ "code", "error" }` with
  `INVALID_ARGUMENT` (400), `NOT_FOUND` (404) or `INVALID_TRANSITION` (409). A body that is not JSON gets 415, one
  above the request limit of Kestrel (30,000,000 bytes) 413; these may have no `code`.
- The journal records the change with the client `owner` and no session hash.

### Build and test

```
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet test GrayFactory.Mcp.slnx -c Release --no-build
```

### Publish (framework-dependent)

```
dotnet publish src/GrayFactory.Mcp.Server -c Release --self-contained false -o <output-dir>
dotnet publish hooks/claude-codex-hook -c Release --self-contained false -o <hook-output-dir>
dotnet publish hooks/anti-gravity-hook -c Release --self-contained false -o <antigravity-hook-output-dir>
dotnet publish src/GrayFactory.Board -c Release --self-contained false -o <board-output-dir>
```

### Run

stdout is reserved for the protocol. `--runtime-root` is required and must be an existing directory: the core checks the
paths of published tickets against it. `--db` is optional and defaults to `<runtime-root>/state.db`; the server creates
the file but never its directory. A missing or empty `--runtime-root`, a directory that does not exist, a database
with a newer schema than the server, and a database file that cannot be opened (for example a file that is not a SQLite
database), each print a message to stderr and exit with code 2 before the protocol starts.

```
GrayFactory.Mcp.Server.exe --runtime-root D:/path/to/runtime [--db D:/path/to/state/A.db]
```
