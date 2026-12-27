# Storage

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
database and its `-wal` and `-shm` companions and the [call journal](mcp-server.md#call-journal); ticket statement files are written by the lead.

In the answer of `GET /api/board`, every element of `tasks` has `description` (`null` if there is none), and the top-level
`taskLinks` lists the links between tasks as `{ "kind": "BLOCKS" | "RELATED", "fromTaskId", "toTaskId" }`; `links` is
about mentions between tickets.

The schema holds `CHECK` constraints on the allowed values, unique indexes on the title of a task that is not closed and on the task and name of
a ticket that is not closed (closed tasks may share a title, closed tickets a name),
a foreign key from a ticket to its task, and in `TaskLinks` one link per pair of tasks, none from a task to itself. It has
no triggers: the rules of state transitions and the check for cycles of blocking links live in the core
alone, so a direct write to the database that bypasses the server is not blocked by them.

## Importing the old ticket index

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
