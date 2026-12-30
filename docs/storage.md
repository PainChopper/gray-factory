# Storage

One SQLite file shared by all server processes of a project: the tasks, their links, tickets, and journal of the tracking core.
DbUp migration `0002_AddTicketCreatorSession.sql` adds `Tickets.CreatedByClient` and `Tickets.CreatedInSessionId`, and
`0003_AddTaskAndJournalClient.sql` adds `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`,
`Journal.Client`, and the covering index `Journal_Entity_Id (Entity, EntityKey, Id)`.
`0004_RequireTicketTask.sql` requires a non-null task reference. It groups previously unassigned tickets under a new task
`Тикеты до миграции`, adding ` (2)`, ` (3)` and so on if a task in any state already has the title, so an existing task is
never reused. The new task is `IN_PROGRESS` if any of these tickets is `NEW` or `IN_PROGRESS` and `DONE` otherwise. It is
created at the earliest creation time of the tickets and updated at the time of the migration, has no external ID, client
or session, and gets one `CREATED` line in the change journal. A database without unassigned tickets gets no such task and
no journal line. Ticket numbers are kept, and the next ticket continues the previous numbering.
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
