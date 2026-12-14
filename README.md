# Gray Factory MCP server

A stdio MCP server built on `ModelContextProtocol.Core` 2.4.1 and `Microsoft.Data.Sqlite` for .NET 10. Each client
session runs its own server process. The process opens the project database, runs the commands of the tracking core
(`GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`) and offers fourteen tools: two for diagnostics and binding,
six that read tasks and tickets for every role, and six that change them for leads. The target client is Claude Code CLI.

The session hash is SHA-256 (lowercase hex) of the UTF-8 bytes of the value and is returned only when the status is
`present`. Statuses: `missing` (not set), `invalid` (empty string), `present` (non-empty string). Raw identifier
values are never returned, logged or kept.

The server reads exactly one environment variable, `CLAUDE_CODE_SESSION_ID`, once at startup, in `Program.cs`. Its
hash identifies the chat (the session hash of the process).

## `probe`

Takes no model arguments. Returned fields:

- `processId` - the process ID of the server.
- `instanceId` - one per process.
- `claudeCodeSessionId` - the `CLAUDE_CODE_SESSION_ID` environment variable, read once at process start, as an
  object `{ "status": "missing" | "invalid" | "present", "sha256": "<hex>" | null }`.
- `boundLead` - the lead bound to the session hash of this process, or `null` (also `null` when the hash is not
  `present`).

## `bind_lead`

Takes one model argument, `name`: the lead name, 1 to 64 characters after trimming whitespace; the trimmed value is
stored. Binds the session hash of this process to that lead in one `BEGIN IMMEDIATE` transaction and never overwrites
an existing binding. Returns `{ "status", "leadName", "boundAt" }`, where `leadName` and `boundAt` (UTC, ISO 8601)
describe the binding stored for this hash after the call:

- `bound` - the hash was not bound; it is now bound to `name`.
- `unchanged` - the hash was already bound to the same name (compared ordinally); the record is left as is.
- `conflict` - the hash is bound to another lead; nothing is overwritten and `leadName` is the existing lead.

It fails with a tool error, storing nothing, when the session hash is not `present` or the name is empty, blank or
longer than 64 characters. Error messages contain no identifiers or hashes.

## Tracking tools

Roles and states are written as the model writes them: `CODER`, `IN_PROGRESS`. A ticket is written as `T0049`, as in
the `ticketId` field of the answers. An unknown role, an unknown state or a malformed ticket number is rejected with
`INVALID_ARGUMENT` and the list of allowed values.

The answer of a tool that works on one record is `{ "record", "rejectionCode", "rejection" }`. A rejection is an
ordinary answer, not a tool error: the code and the explanation are filled in, and the record is the current stored
one when the core returned it. The list tools answer `{ "items", "rejectionCode", "rejection" }`: an empty `items` with
a filled `rejectionCode` means the call was rejected, not that nothing was found. A failure of the database becomes a
tool error in every tool, `probe` and `bind_lead` included. The server never retries a command and never replaces the
expected version.

Rejection codes: `INVALID_ARGUMENT` (an unknown or missing role or state, a malformed ticket number, a blank title or
fragment, a path that is not the file of the ticket, a missing file), `NOT_FOUND` (the explanation names what is
missing, a task or a ticket, and its number), `ROLE_MISMATCH`, `VERSION_CONFLICT`, `CLAIM_REQUIRED`, `NOT_CLAIMABLE`,
`INVALID_TRANSITION` (the explanation lists the states the record can move to), `EXTERNAL_ID_MISMATCH` and
`TICKET_NUMBERS_EXHAUSTED`. `probe` and `bind_lead` have none: their failures are tool errors.

Reading tools, for all roles; they need no lead binding:

- `show_ticket` (`ticket`) - the ticket. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `list_tickets` (`role`, `state`) - the tickets of a role in a state. Rejections: `INVALID_ARGUMENT`.
- `search_tickets` (`fragment`) - the tickets whose title contains the fragment, ignoring case. Rejections:
  `INVALID_ARGUMENT`.
- `list_task_tickets` (`taskId`) - all tickets of a task; a task without tickets gives an empty list without a code.
  Rejections: `NOT_FOUND` if there is no such task.
- `show_task` (`taskId`) - the task. Rejections: `NOT_FOUND`.
- `list_tasks` (`state`) - the tasks in a state. Rejections: `INVALID_ARGUMENT`.

Changing tools, for leads. The caller is the lead bound to the session hash of this process by `bind_lead`, looked up at
every call. If the chat is not bound, or the session hash is missing, the call fails with a tool error that tells to
call `bind_lead` first, and nothing is stored. There is no check yet that the caller is a lead and not an assignee.

- `get_or_create_task` (`title`, optional `externalId`). Rejections: `INVALID_ARGUMENT`, `EXTERNAL_ID_MISMATCH`.
- `claim_task` (`taskId`, `expectedVersion`). Rejections: `NOT_FOUND`, `VERSION_CONFLICT`, `NOT_CLAIMABLE`.
- `change_task_state` (`taskId`, `expectedVersion`, `newState`). Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`,
  `VERSION_CONFLICT`, `CLAIM_REQUIRED`, `INVALID_TRANSITION`.
- `get_or_create_ticket` (`role`, `title`, optional `taskId`) - answers `{ "record", "fileNamePrefix", ... }`; the ticket
  keeps the session hash of this process in `createdInSessionId`. Write the statement under `fileNamePrefix` plus a slug
  and `.md`, then publish it. Rejections: `INVALID_ARGUMENT`, `ROLE_MISMATCH`, `NOT_FOUND` (no such task),
  `TICKET_NUMBERS_EXHAUSTED`.
- `commit_ticket` (`ticket`, `role`, `expectedVersion`, `ticketPath`) - `ticketPath` is relative to the runtime root:
  `fileNamePrefix`, a slug and `.md`. The slug is not empty and has no spaces, path separators or characters that are not
  allowed in a file name. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`, `ROLE_MISMATCH`, `VERSION_CONFLICT`,
  `INVALID_TRANSITION`.
- `change_ticket_state` (`ticket`, `role`, `expectedVersion`, `newState`, optional `outcome`). Rejections:
  `INVALID_ARGUMENT`, `NOT_FOUND`, `ROLE_MISMATCH`, `VERSION_CONFLICT`, `INVALID_TRANSITION`.

## Storage

One SQLite file shared by all server processes of a project: the tasks, tickets and journal of the tracking core and the
lead bindings. Both parts open the file in any order, on a new or an existing file, and switch it to WAL. The core applies
its schema scripts when the server starts; the bindings table is created if it does not exist:

```
LeadBindings(SessionHash TEXT NOT NULL PRIMARY KEY, LeadName TEXT NOT NULL, BoundAt TEXT NOT NULL)
```

Every call opens its own connection (pooling off) and waits up to 30 seconds for a lock held by another process. If the
database has a newer schema than this build knows, the server does not start. The server writes no files other than the
database and its `-wal` and `-shm` companions; ticket statement files are written by the lead.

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
