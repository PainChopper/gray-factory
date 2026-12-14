# Gray Factory MCP server

A stdio MCP server built on `ModelContextProtocol.Core` 2.4.1 and `Microsoft.Data.Sqlite` for .NET 10. Each client
session runs its own server process. The process opens the project database, runs the commands of the tracking core
(`GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`) and offers twelve tools: one for diagnostics,
six that read tasks and tickets for every role, and five that change them for leads. The target client is Claude Code CLI.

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

Rejection codes: `INVALID_ARGUMENT` (an unknown or missing role or state, a malformed ticket number, a blank title or
fragment, a path that is not the file of the ticket, a missing file), `NOT_FOUND` (the explanation names what is
missing, a task or a ticket, and its number), `ROLE_MISMATCH` and `INVALID_TRANSITION` (the explanation lists the states
the record can move to, also when `commit_ticket` finds a ticket that is not `NEW` or `change_task_state` finds a task
that is already in the requested state). `probe` has none.

Reading tools, for all roles:

- `show_ticket` (`ticket`) - the ticket. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `list_tickets` (optional `role`, optional `state`) - the tickets of a role in a state. Without `role`, the tickets of
  all roles; without `state`, the tickets in `NEW` and `IN_PROGRESS`, that is, all that are not closed, so one call
  without arguments lists the open tickets. Rejections: `INVALID_ARGUMENT`.
- `search_tickets` (`fragment`) - the tickets whose title contains the fragment, ignoring case. Rejections:
  `INVALID_ARGUMENT`.
- `list_task_tickets` (`taskId`) - all tickets of a task; a task without tickets gives an empty list without a code.
  Rejections: `NOT_FOUND` if there is no such task.
- `show_task` (`taskId`) - the task. Rejections: `NOT_FOUND`.
- `list_tasks` (`state`) - the tasks in a state. Rejections: `INVALID_ARGUMENT`.

Changing tools, for leads. They work with or without a session hash. Each journal line carries the session hash of this
process as a lowercase hexadecimal string, or nothing if the process has none. A task is taken into work by moving it
from `NEW` to `IN_PROGRESS` with `change_task_state`: that move stores the hash of the session that made it in
`claimedInSessionId` of the task, and no later move changes it. A task that is already `IN_PROGRESS` cannot be taken
again, so the second of two leads gets `INVALID_TRANSITION` with the current task. The server does not check that the
session that changes a task is the one that took it. There is no check yet that the caller is a lead and not an
assignee.

- `get_or_create_task` (`title`, optional `externalId`) - an existing title returns the task as it is, whatever
  `externalId` the call carries; the external number is stored only when the task is created and is not unique.
  Rejections: `INVALID_ARGUMENT`.
- `change_task_state` (`taskId`, `newState`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`, `INVALID_TRANSITION`.
- `get_or_create_ticket` (`role`, `title`, optional `taskId`) - answers `{ "record", "fileNamePrefix", ... }`. Write
  the statement under `fileNamePrefix` plus a slug and `.md`, then publish it. Rejections: `INVALID_ARGUMENT`,
  `ROLE_MISMATCH`, `NOT_FOUND` (no such task). The database issues the ticket number; the 10000th ticket does not fit
  the limit of 9999 in the schema, and the call fails with a database error.
- `commit_ticket` (`ticket`, `ticketPath`) - `ticketPath` is relative to the runtime root: `fileNamePrefix`, a slug and
  `.md`. The slug is not empty and has no spaces, path separators or characters that are not allowed in a file name.
  Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`, `INVALID_TRANSITION`.
- `change_ticket_state` (`ticket`, `newState`, optional `outcome`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`,
  `INVALID_TRANSITION`.

## Storage

One SQLite file shared by all server processes of a project: the tasks, tickets and journal of the tracking core. The core
opens the file on a new or an existing file, switches it to WAL and applies its schema scripts when the server starts.

Every call opens its own connection (pooling off) and waits up to 30 seconds for a lock held by another process. If the
database has a newer schema than this build knows, the server does not start. The server writes no files other than the
database and its `-wal` and `-shm` companions; ticket statement files are written by the lead.

The schema holds `CHECK` constraints on the allowed values, unique indexes on task titles and on the task and title of a
ticket, and a foreign key from a ticket to its task. It has no triggers: the rules of state transitions live in the core
alone, so a direct write to the database that bypasses the server is not blocked by them.

## Build and test

```
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet test GrayFactory.Mcp.slnx -c Release --no-build
```

## Publish (framework-dependent)

```
dotnet publish src/GrayFactory.Mcp.Server -c Release --self-contained false -o <output-dir>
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
