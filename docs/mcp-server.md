# MCP server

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
records `Journal.Client` and `Journal.SessionId`, `get_or_create_task` records `Tasks.CreatedByClient` and
`Tasks.CreatedInSessionId` when creating a new task, `change_task_state` records `Tasks.ClaimedByClient` and
`Tasks.ClaimedInSessionId` when taking a task into work (`NEW -> IN_PROGRESS`), and `get_or_create_ticket` records
`Tickets.CreatedByClient` and `Tickets.CreatedInSessionId` when creating a new ticket.

## `probe`

Takes no model arguments. Returned fields:

- `processId` - the process ID of the server.
- `client` - the effective client slug of this call (e.g. `claude-code` or `antigravity`), or `null` if unknown.
- `sessionHash` - the effective 64-hex SHA-256 session hash of this call, or `null` if unknown.
- `agentId` - the agent ID of this very call as the hook set it: `main` for the main chat, another string for a subagent,
  or `null` if the call carries none, that is, the hook did not run. It shows whether the hook works.

## Tracking tools

Roles and states are written as the model writes them: `CODER`, `IN_PROGRESS`. A ticket is written as `T0049`, as in
the `ticketId` field of the answers. An unknown role, an unknown state or a malformed ticket number is rejected with
`INVALID_ARGUMENT` and the list of allowed values.

The answer of a tool that works on one record is `{ "record", "rejectionCode", "rejection" }`. A rejection is an
ordinary answer, not a tool error: the code and the explanation are filled in, and the record is the current stored
one when the core returned it. `show_task`, `link_tasks` and
`unlink_tasks` add `links` and `returns`, `get_or_create_task` adds `notice`, `get_or_create_ticket` adds `ticketPath`. The list tools answer `{ "items", "rejectionCode", "rejection" }`: an empty `items` with
a filled `rejectionCode` means the call was rejected, not that nothing was found. A failure of the database becomes a
tool error in every tool. So does a changing call after a newer version has upgraded the database: restart the session,
until then the server only reads. The server never retries a command. No tool takes a version: a changing call carries only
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
  ordered by its number. `returns` lists the returns of the task by the owner, the newest first: `at` is the time and
  `note` the remark with the paths of the attached files below it, one per line, relative to the runtime root. It is `[]`
  for a task that was never returned and `null` without a record. No tool changes or removes a return. Rejections: `NOT_FOUND`.
- `list_tasks` (optional `state`) - the tasks in a state. Without `state`, all tasks that are not closed (any state except
  `DONE` and `CANCELLED`), so one call without arguments lists the open tasks. The answer has no descriptions and
  no links, which would make it many times larger. Rejections: `INVALID_ARGUMENT`.

Changing tools, for the main chat of the lead only: a subagent and a call without `agentId=main` get `LEAD_REQUIRED` with
an explanation (see [Agent hooks](setup.md#agent-hooks)). They work with or without a client or session hash. Each journal line
carries the effective client slug and session hash of the call, or nothing if unknown. A task is taken into work by
moving it from `NEW` to `IN_PROGRESS` with `change_task_state`: that move stores the client slug and session hash of the
call in `claimedByClient` and `claimedInSessionId` of `TaskView` (and `Tasks.ClaimedByClient` /
`Tasks.ClaimedInSessionId` in SQLite), and no later move changes them. A task that is already `IN_PROGRESS` cannot be
taken again, so the second of two leads gets `INVALID_TRANSITION` with the current task. The server does not check that
the session that changes a task is the one that took it.

`rename_task`, `set_task_description` and `unlink_tasks` carry the MCP annotation `destructiveHint: true`: they replace or
remove a title, a text or a link, and no tool brings the earlier one back, although `Journal.Detail` keeps it. The other
changing tools carry `false`: they add a record or a link, or move a state. The annotation is a hint: the server treats these
tools like the other changing tools, but a client may ask before a destructive one (see [Codex](setup.md#codex)).

- `get_or_create_task` (`title`, optional `externalId`, optional `description`) - the title is compared exactly, so call `list_tasks` without
  arguments first and use an open task that already covers the work instead of creating a new one. Only tasks that are not closed (any state except `DONE` and
  `CANCELLED`) are looked at: the same title returns the task as it is, whatever `externalId` and `description` the call carries; a closed
  task with that title does not count, and a new task with a new number is created. The external number is stored only
  when the task is created and is not unique. The description too is checked and stored only when the task is created, under the rules of
  `set_task_description`; if the task already exists with another description or none, `notice` says that the text was not
  stored. When a new task is created, `createdByClient` and `createdInSessionId` on
  `TaskDetailView` (and `Tasks.CreatedByClient` / `Tasks.CreatedInSessionId` in SQLite) record the effective client and
  session hash of the call; existing, closed, and pre-0003 tasks never have these fields altered. Rejections:
  `INVALID_ARGUMENT`.
- `change_task_state` (`taskId`, `newState`). A task cannot move from `NEW` to `IN_PROGRESS` while at least one task that
  blocks it is not closed (`DONE` or `CANCELLED`): `BLOCKED_BY_TASK`, and the explanation names the number, title and state
  of each of them. Links hold no other move, so a task that was already started can be resumed and finished. Rejections:
  `INVALID_ARGUMENT`, `NOT_FOUND`, `INVALID_TRANSITION`, `BLOCKED_BY_TASK`.
- `rename_task` (`taskId`, `title`) - gives an existing task, in any state, a new title; use it when the goal of the task
  changed along the way (a study became a fix) instead of creating a new task. Both arguments are required. The title is
  trimmed and compared exactly, as in `get_or_create_task`; the same title again returns the task and changes nothing.
  Only the title changes: the number, state, tickets, external number and `updatedAt` stay, because the board counts the
  time in the current state from `updatedAt`. The `Journal` row `RENAMED` keeps the previous title (see
  [Storage](storage.md)). A task that is not closed cannot take the title of another task that is
  not closed (index `Tasks_OpenTitle`): `INVALID_ARGUMENT`, and the explanation names the number of that task. A closed
  task has no such limit. Rejections: `INVALID_ARGUMENT` (blank title or a taken one), `NOT_FOUND`, `LEAD_REQUIRED`.
- `set_task_description` (`taskId`, `description`) - replaces the whole description, so read the current text with
  `show_task` first. The text is trimmed, may have several lines and holds at most 2000 characters. An empty text is
  rejected, and the description of a closed task no longer changes. As with `rename_task`, `updatedAt` stays, and the
  `Journal` row `DESCRIBED` keeps the previous text; the same text again changes nothing. The remarks of the owner are not
  in the description but in `returns`. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `link_tasks` (`taskId`, `kind`, `otherTaskId`) - reads as a phrase: `5 BLOCKS 9` means that task 9 cannot be started until
  task 5 is closed. `RELATED` holds nothing and has no direction. The tasks may be in any state; a link changes neither
  their state nor `updatedAt`. The `Journal` row `LINKED` belongs to `taskId`. A pair of tasks has one link: the same link again changes
  nothing, and another kind or the opposite direction is rejected until `unlink_tasks` removes the present link. A
  blocking link that would close a cycle of blocking links is rejected with the chain of numbers; `RELATED` links do not
  count in a cycle. The answer is that of `show_task` for `taskId`. Rejections: `INVALID_ARGUMENT`, `NOT_FOUND`.
- `unlink_tasks` (`taskId`, `otherTaskId`) - removes the link of the pair, whatever its kind; the order of the numbers does
  not matter. The `Journal` row `UNLINKED` belongs to `taskId`. The answer is that of `show_task` for `taskId`. Rejections:
  `NOT_FOUND` (no such task, or no link).
- `get_or_create_ticket` (`role`, `name`, `taskId`) - requires an existing task in any state and answers `{ "record", "ticketPath", ... }`. The name is
  the last part of the ticket file name, for example `server-rename`: not empty after trimming, with no spaces, path
  separators or characters that are not allowed in a file name. The server builds the path
  `MAIL/<ROLE>/IN/<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>.md` relative to the runtime root, with the creation time in
  local time, and returns it as `ticketPath`: for a new ticket the path to write the statement to, for a published one
  the registered path. When a new ticket is created, `createdByClient` and `createdInSessionId` on `TicketView` (and
  `Tickets.CreatedByClient` / `Tickets.CreatedInSessionId` in SQLite) record the effective client and session hash of
  the call; existing, published, closed, and pre-0002 tickets never have these fields altered. Only tickets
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

## Call journal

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
