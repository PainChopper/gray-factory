# Gray Factory MCP server

A stdio MCP server built on `ModelContextProtocol.Core` 2.4.1 and `Microsoft.Data.Sqlite` for .NET 10. Each client
session runs its own server process. The process opens the project database, runs the commands of the tracking core
(`GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`) and offers twelve tools: one for diagnostics,
six that read tasks and tickets for every role, and five that change them, which only the main chat of the lead may
call. The target client is Claude Code CLI. The solution has two programs: the server (`GrayFactory.Mcp.Server`) and the
hook of the client (`GrayFactory.Mcp.Hook`, see [Agent hook](#agent-hook)).

The session hash is SHA-256 (lowercase hex) of the UTF-8 bytes of the value. There is either a hash or nothing: an
unset or empty variable gives no hash. Raw identifier values are never returned, logged or kept.

The server reads exactly one environment variable, `CLAUDE_CODE_SESSION_ID`, once at startup, in `Program.cs`. Its
hash identifies the chat (the session hash of the process). The changing tools pass it to the core, which stores it
as the session of the command; if the process has no hash, they store nothing in its place and still work.

## `probe`

Takes no model arguments. Returned fields:

- `processId` - the process ID of the server.
- `claudeCodeSessionId` - the hash of the `CLAUDE_CODE_SESSION_ID` environment variable, read once at process start, as
  a string, or `null` if there is none.
- `agentId` - the agent ID of this very call as the hook set it: `main` for the main chat, another string for a subagent,
  or `null` if the call carries none, that is, the hook did not run. It shows whether the hook works.

## Agent hook

A subagent works in the process of the main chat and has its hash of the session, so the hash cannot tell them apart.
The hook `GrayFactory.Mcp.Hook` is a `PreToolUse` command hook of Claude Code. It reads the hook input from standard
input and writes the reply to standard output: `permissionDecision` `allow` and `updatedInput`, the arguments of the
call as the model sent them plus the field `agentId`. The value is the `agent_id` of the input, which only a subagent has,
or `main` if there is none or it is empty; the field is overwritten whatever the model sent. An input that is not a
`PreToolUse` event with `tool_input` (or has an `agent_id` that is not a string) gets a message on standard error, exit
code 1 and nothing on standard output. The hook writes no files, reads no environment and has no packages.

No tool declares `agentId`, so the model does not see it; the server reads it from the raw arguments of the call, in one
place. `main` is the main chat, the lead. Any other non-empty string is a subagent. No field, an empty one or a field that
is not a string means the hook did not run. The five changing tools run only for the main chat; a subagent and a call
without the field get `LEAD_REQUIRED` in the ordinary answer of the tool, the core is not called and nothing is written.
`LEAD_REQUIRED` is a code of the server, not of the core. The reading tools and `probe` work for everyone. The server does
not check which agent holds which task or ticket.

Publish the hook with `dotnet publish src/GrayFactory.Mcp.Hook -c Release --self-contained false -o <output-dir>` and
connect it in the `.claude/settings.json` of the project. The matcher selects the tools of the server (`gray-factory`
is the name the server has in `.mcp.json`):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__gray-factory__.*",
        "hooks": [
          { "type": "command", "command": "dotnet D:/path/to/hook/GrayFactory.Mcp.Hook.dll" }
        ]
      }
    ]
  }
}
```

Without the hook every changing call is refused with `LEAD_REQUIRED` and the explanation to check that the hook is connected.

## Call journal

Every server process writes its own file in the directory `calls` next to the database file (`<runtime-root>/calls` by
default); the directory is created on the first call. The file is named `<start time in UTC, yyyyMMddTHHmmssZ>_<process
ID>.jsonl`. After every call of any of the twelve tools, successful or not, the process appends one JSON line:

- `time` - the time of the line, UTC.
- `sessionHash` - the session hash of the process, or `null`. The raw session ID is never written.
- `agentId` - the agent ID of the call, or `null` if the hook did not run.
- `tool` - the name of the tool.
- `arguments` - the arguments of the call as the model sent them, without `agentId`.
- `outcome` - `{"result":"success"}`, `{"result":"rejected","code":"..."}` for a code of the core or `LEAD_REQUIRED`, or
  `{"result":"error","message":"..."}` for a failed call.

A failure to write the file is reported on standard error and does not change the answer of the call. There is no rotation
and the server deletes no old files.

## Tracking tools

Roles and states are written as the model writes them: `CODER`, `IN_PROGRESS`. A ticket is written as `T0049`, as in
the `ticketId` field of the answers. An unknown role, an unknown state or a malformed ticket number is rejected with
`INVALID_ARGUMENT` and the list of allowed values.

The answer of a tool that works on one record is `{ "record", "rejectionCode", "rejection" }`. A rejection is an
ordinary answer, not a tool error: the code and the explanation are filled in, and the record is the current stored
one when the core returned it. The list tools answer `{ "items", "rejectionCode", "rejection" }`: an empty `items` with
a filled `rejectionCode` means the call was rejected, not that nothing was found. A failure of the database becomes a
tool error in every tool. The server never retries a command. No tool takes a version: a changing call carries only
what the caller knows, the number and the new state, and the core checks the current state of the record in the same
write transaction in which it changes it, so of two leads changing one record, the second one is rejected.

Rejection codes: `INVALID_ARGUMENT` (an unknown or missing role or state, a malformed ticket number, a blank task title,
a blank search fragment, an empty ticket name or one that is not allowed in a file name, a missing statement file), `NOT_FOUND` (the explanation names what is
missing, a task or a ticket, and its number), `ROLE_MISMATCH` and `INVALID_TRANSITION` (the explanation lists the states
the record can move to, also when `commit_ticket` finds a ticket that is not `NEW` or `change_task_state` finds a task
that is already in the requested state), `LEAD_REQUIRED` (only for the changing tools: the caller is a subagent or the hook did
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
- `show_task` (`taskId`) - the task. Rejections: `NOT_FOUND`.
- `list_tasks` (`state`) - the tasks in a state. Rejections: `INVALID_ARGUMENT`.

Changing tools, for the main chat of the lead only: a subagent and a call without the agent ID get `LEAD_REQUIRED` with
an explanation (see [Agent hook](#agent-hook)). They work with or without a session hash. Each journal line carries the session hash of this
process as a lowercase hexadecimal string, or nothing if the process has none. A task is taken into work by moving it
from `NEW` to `IN_PROGRESS` with `change_task_state`: that move stores the hash of the session that made it in
`claimedInSessionId` of the task, and no later move changes it. A task that is already `IN_PROGRESS` cannot be taken
again, so the second of two leads gets `INVALID_TRANSITION` with the current task. The server does not check that the
session that changes a task is the one that took it.

- `get_or_create_task` (`title`, optional `externalId`) - only tasks that are not closed (any state except `DONE` and
  `CANCELLED`) are looked at: the same title returns the task as it is, whatever `externalId` the call carries; a closed
  task with that title does not count, and a new task with a new number is created. The external number is stored only
  when the task is created and is not unique. Rejections: `INVALID_ARGUMENT`.
- `change_task_state` (`taskId`, `newState`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`, `INVALID_TRANSITION`.
- `get_or_create_ticket` (`role`, `name`, optional `taskId`) - answers `{ "record", "ticketPath", ... }`. The name is
  the last part of the ticket file name, for example `server-rename`: not empty after trimming, with no spaces, path
  separators or characters that are not allowed in a file name. The server builds the path
  `MAIL/<ROLE>/IN/<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>.md` relative to the runtime root, with the creation time in
  local time, and returns it as `ticketPath`: for a new ticket the path to write the statement to, for a published one
  the registered path. Only tickets that are not closed (`NEW`, `IN_PROGRESS`) are looked at: the same role, task and
  name return the same ticket and path; a closed ticket (`DONE`, `REJECTED`, `CANCELLED`) with that name does not count,
  and a new ticket with a new number is created. Rejections: `INVALID_ARGUMENT` (the explanation says what is wrong
  with the name), `ROLE_MISMATCH`, `NOT_FOUND` (no such task). The database issues the ticket number; the 10000th ticket
  does not fit the limit of 9999 in the schema, and the call fails with a database error.
- `commit_ticket` (`ticket`) - publishes the statement: the server checks that the file exists at the `ticketPath` of
  the ticket, registers the path and moves the ticket from `NEW` to `IN_PROGRESS`. There is no path argument.
  Rejections: `INVALID_ARGUMENT` (no file; the explanation names the expected path), `NOT_FOUND`, `INVALID_TRANSITION`.
- `change_ticket_state` (`ticket`, `newState`, optional `outcome`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`,
  `INVALID_TRANSITION`.

## Storage

One SQLite file shared by all server processes of a project: the tasks, tickets and journal of the tracking core. The core
opens the file on a new or an existing file, switches it to WAL and applies its schema scripts when the server starts.

Every call opens its own connection (pooling off) and waits up to 30 seconds for a lock held by another process. If the
database has a newer schema than this build knows, the server does not start. The server writes no files other than the
database and its `-wal` and `-shm` companions and the [call journal](#call-journal); ticket statement files are written by the lead.

The schema holds `CHECK` constraints on the allowed values, unique indexes on the title of a task that is not closed and on the task and name of
a ticket that is not closed (closed tasks may share a title, closed tickets a name),
and a foreign key from a ticket to its task. It has no triggers: the rules of state transitions live in the core
alone, so a direct write to the database that bypasses the server is not blocked by them.

### Importing the old ticket index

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
  Each ticket and each task gets one `CREATED` line in the change journal, without a session hash. All tasks and records
  are stored in one transaction or none is. The next ticket gets the number after the highest loaded one.
- Tasks. Each different non-empty `<Task>`, compared exactly, case included and without the backticks, becomes one task
  titled with it, and the tickets of its records belong to it; a record with an empty `<Task>`, with `-` or in the older
  form has no task, and its ticket is loaded alone. The task has no external ID and no session hash. It is `IN_PROGRESS`
  while any of its tickets is `NEW` or `IN_PROGRESS` and `DONE` otherwise, so a closed history arrives as closed tasks.
  It is created at the earliest creation time of its tickets and updated at the time of the import. Tasks are numbered by
  that creation time, and by the lowest ticket number when the times are equal.
- Problems. A line that cannot be read, an unknown role or state, a number that is not `T` and four digits from `T0001`
  to `T9999` or that repeats, a missing or ambiguous ticket file, a file name that does not match the format or has a name
  that is not allowed, two tickets that are not closed with one name in one task or with one name and no task, a database that is not empty, an index with no
  records. All problems are listed at once as `line N: ticket TNNNN: what is wrong`, and nothing is stored.
- Exit codes. 0: loaded, the output gives the number of tickets, the highest number, the next number and the number of tasks created. 1: rejected,
  the reasons are on stderr and the database is unchanged. 2: start-up errors as for an ordinary start, and also
  `--import-index` without a value or with a file that does not exist or cannot be read.

## Build and test

```
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet test GrayFactory.Mcp.slnx -c Release --no-build
```

## Publish (framework-dependent)

```
dotnet publish src/GrayFactory.Mcp.Server -c Release --self-contained false -o <output-dir>
dotnet publish src/GrayFactory.Mcp.Hook -c Release --self-contained false -o <hook-output-dir>
```

## Run

stdout is reserved for the protocol. `--runtime-root` is required and must be an existing directory: the core checks the
paths of published tickets against it. `--db` is optional and defaults to `<runtime-root>/state.db`; the server creates
the file but never its directory. A missing or empty `--runtime-root`, a directory that does not exist, a database
with a newer schema than the server, and a database file that cannot be opened (for example a file that is not a SQLite
database), each print a message to stderr and exit with code 2 before the protocol starts.

```
GrayFactory.Mcp.Server.exe --runtime-root D:/path/to/runtime [--db D:/path/to/state/A.db]
```
