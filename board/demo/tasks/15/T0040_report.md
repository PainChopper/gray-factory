# `T0040` — Implementation options for the Outbox and the service journal

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0040_20261214-0036_ANALYST_outbox.md`

## Summary

- A comparison of options and one recommendation are given for all eight questions from `Steps`. The product code, plans and model were not changed; `git status` of the product matches the state before the work (the changed `README.md`, `GrayFactory.Mcp.slnx`, two `Probe` files and the new `Daemon`, `Ipc`, `Proxy`, `Daemon.Tests` belong to other assignees).
- Conclusion on LEAD's clarification (over-engineering): the minimal variant — the event is written to a table of the same database in one transaction with the change, and this table itself serves as the journal, without delivery, a handler, retries or cleanup — meets all requirements of `PLANS/P2.md` and decisions 14–21. Not a single requirement is left unmet without a delivery stage; the delivery stage follows only from the wording of decision 15 itself and is justified only by the wish to read the journal as a file through `rg`. The minimal variant is recommended; the full variant with delivery to a file is described as an option for the owner.
- The recommended schema (minimal): a journal table `Journal` (`Outbox` in the sections below) in the project database, a row is written in one transaction with the change and is not deleted. Events are ordered by `Id` (`AUTOINCREMENT`). Sections 3–5 (delivery, cleanup, daemon shutdown) describe the full variant and are needed only if the owner chooses delivery to a file.
- It is proposed to remove `JournalFailure`, `ICommandJournal` and the journal writing in `CommandQueue`. This is a change of the public contract, the owner's decision is needed; decision 11 and part of decision 12 lose force.
- Journaling every action (step 3 of P2) with the Outbox alone is impossible: decision 20 excludes refusals, reads and repeated calls from it. A second, separate stream is recommended: a call journal at the entrance to the daemon, outside the Outbox, on the model of decision 21.
- An explicit discrepancy: the code `af32f1f` writes rejected commands to the journal too (`CommandQueue.cs:105`); with decision 20 they will not get into the Outbox.
- No new dependencies are needed. Ready-made Outbox libraries are redundant or do not fit: CAP pulls in EF Core and a message bus, MassTransit is commercial, Wolverine is a framework.
- A finding outside the task: the daemon's stderr is probably closed after start, and its diagnostic log is lost (`OUT_OF_SCOPE`).
- 11 questions with answer options are formulated for the owner (section `FollowUp`).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `DaemonLauncher.cs:42` closes `daemon.StandardError` after the start, and the daemon writes diagnostics only through `AddConsole` to stderr (`Daemon/Program.cs:23`). `HYPOTHESIS`: after the start the daemon's diagnostic log goes nowhere (not checked, running is forbidden). If so, the daemon has no permanent event log, which decision 21 and the proposed call journal rely on. A separate TESTER check and a decision on the sink of the ordinary log are needed.
- `CreateTicket.cs:39-49` and the `TaskChange`/`TicketChange` commands do the read and the write as separate storage calls, each on its own connection (`SqliteTrackingStore.cs:245`). For the Outbox the transaction boundary will have to be moved inside the storage (see `CONCLUSIVE`, item 2). This is a change of `ITrackingStore`, it should be given to CODER as a separate ticket.

## CONCLUSIVE

### 1. The journal sink and whether it is needed separately from the Outbox table

Comparison:

| Variant | Pros | Cons |
|---|---|---|
| A. A table in the same database itself serves as the journal, rows are not deleted (**recommendation**) | No delivery, no duplicates, no second storage, no retries or cleanup | Departs from the letter of decision 15: "delivery separately", "the event remains for reprocessing". The database grows; the journal is read by SQL or an MCP read tool, not by file tools and `rg` (decision 17 does not relate to the journal); the journal is lost together with the database |
| B. Outbox → a JSON Lines file in `RUNTIME_ROOT` (the owner's option) | Read by file tools and `rg`; does not bloat `state.db`; uses only the platform's `System.IO` and `System.Text.Json`; idempotency is achieved by a mark at the tail of the file | Repair of a torn last line is needed at start (see item 5); two copies of an event for a short time |
| C. Outbox → a table in a second SQLite file (`journal.db`) | Idempotency through `PRIMARY KEY` and `INSERT OR IGNORE`; no torn lines | A second file with DbUp migrations; readable only by an SQL client; the same gap between two files as with a file |
| D. Outbox → an `ILogger`/Serilog file | Ready-made rotation and retention | Appending to a file is not idempotent: a retry gives a duplicate, the delivery mark cannot be taken from the tail (`UNCHECKED`: Serilog does not give the tail position). A journal of state changes is not a diagnostic log |

Which requirement would be left unmet without a delivery stage (on LEAD's clarification). Checked against `PLANS/P2.md` (step 3, step 4) and decisions 14–21:

- "Every action gets into the journal" (step 3 of P2): writing to a table in one transaction gives this for changes no worse than a file; for refusals, reads and repeats a call journal is needed regardless of the variant (item 7).
- Decision 14 (the server holds the invariants, the agent keeps nothing): does not depend on delivery.
- Decisions 16–20: do not mention the journal sink; decision 20 ("an event only on a change") is met the same way.
- Decision 21: a refusal by role is written to the log at the entrance, outside the Outbox; does not depend on the variant.
- Decision 17: concerns the Markdown files of task statements and reports, not the journal.
- Decision 15 itself: "delivery to the journal goes separately, the event remains for reprocessing". This is a description of the decision, not a requirement from the plan; the only argument for delivery is to read the journal as a file (`rg`, file tools), so that it does not lie in `state.db`.

Bottom line: **there is no requirement that would be left unmet without a delivery stage.** What is lost in variant A: the journal lies in `state.db` (is lost together with the database; is read by SQL or an MCP read tool, not by `rg`), the database grows (the volume is small; the retention period is the owner's decision), and writing to the journal is inseparable from the database, that is, a "delivery failure" does not exist. What is gained: no deliverer, retries, idempotency, mark at the file tail, cleanup, second writer, waiting for delivery on idle, torn lines; `JournalFailure` disappears by itself. The delivery stage can be added later without redoing the schema: the rows already lie in `Id` order.

Recommendation: **A** (the minimal variant, without delivery by default). Choose **B** only if the owner needs the journal specifically as a file; then decision 15 is implemented in full per items 3–5. Variant A departs from the letter of decision 15 ("delivery separately"), and this has to be confirmed explicitly (question 1).

Statements: WAL lets readers not block the writer, there is one writer ([sqlite.org/wal.html](https://www.sqlite.org/wal.html)); .NET contains no file logging provider, built in are Console, Debug, EventSource, EventLog ([Logging providers, learn.microsoft.com, updated 2 December 2026](https://learn.microsoft.com/en-us/dotnet/core/extensions/logging-providers)).

### 2. Outbox table schema, format and identifiers of events, ordering

How to create the event, three variants:

| Variant | Assessment |
|---|---|
| SQLite triggers on `Tasks`/`Tickets` | Catch writes bypassing the queue too, but do not know `Caller` and the session; the events come out poor. Rejected |
| The application inserts the event in the same transaction as the change (**recommendation**) | The event knows the caller and the context; is created only on an actual change (decision 20); simple |
| The event after commit, as a separate write | Violates decision 15 |

The schema, the table name (`Outbox` below; with variant A it is more natural to call it `Journal`) and the script relate to both variants. An illustration, the script is CODER's task; a new numbered file in `Scripts/`:

```sql
CREATE TABLE Outbox (
    Id        INTEGER PRIMARY KEY AUTOINCREMENT,
    At        TEXT NOT NULL,      -- UTC, ISO 8601, as in the other tables
    Caller    TEXT NOT NULL,
    Type      TEXT NOT NULL,      -- TaskCreated, TaskClaimed, TaskStateChanged, TicketCreated, TicketPublished, TicketStateChanged
    Payload   TEXT NOT NULL       -- JSON: entity, key, version before/after, state before/after, Outcome, path, session hash
);
```

- The event identifier is `Id` with `AUTOINCREMENT`. That is enough: there is one database file, one writer. A GUID is not needed, and this agrees with decision 14 (nobody invents UUIDs). `AUTOINCREMENT` for ordering and non-repetition of `Id` is desirable in both variants; as a mandatory requirement it is needed only with B (rows are deleted there): without it, after the last row is deleted `Id` can repeat, and the delivery mark at the file tail will break. With A rows are not deleted and there is no delivery mark ([sqlite.org/autoinc.html](https://www.sqlite.org/autoinc.html): with `AUTOINCREMENT` the number is strictly greater than any that has been in the table; a transaction rollback does not spend a number). The same technique is already applied to `Tickets.Number` (`Scripts/0001_CreateTasksAndTickets.sql:36`, `SqliteTrackingStore.cs:139-141`).
- The format is JSON in the `Payload` column (`System.Text.Json`, part of the platform). Columns only for what the service needs to select by: `Id`, `At`, `Caller`, `Type`. The rest is parsed by the readers of the file.
- Ordering: `Id` grows in insertion order; the insert comes from a single writer in one transaction with the change, so the order of `Id` matches the order of commits (`HYPOTHESIS` as regards commits: the autoincrement documentation does not discuss the order of assignment and commit; with a single writer it follows from the "one write transaction" model ([sqlite.org/lang_transaction.html](https://www.sqlite.org/lang_transaction.html), [Microsoft.Data.Sqlite · Transactions](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/transactions)). Delivery goes `ORDER BY Id` by a single deliverer; on a failure delivery stops at the first event, the others do not overtake it.
- Consequence for the code: now every storage operation opens its own connection (`SqliteTrackingStore.cs:245-258`), and a command calls the storage several times (`CreateTicket.cs:39,49`; `TaskChange.cs:15-20`; `InsertTask` returns `Id` through `RETURNING`, `SqliteTrackingStore.cs:144-163`). For the change and the event to get into one transaction, a command needs one storage call for the changing part, in which the write and the event insert go through `BEGIN IMMEDIATE` on one connection. The `TaskCreated` event needs an `Id` known only after the insert, so the event is assembled inside the transaction. The conditional write by version (`WHERE Version = $expected`) remains and gives `VERSION_CONFLICT` without inserting an event.

### 3. Who delivers and when, retries and handler idempotency

| Variant | Assessment |
|---|---|
| Delivery in the queue loop right after commit (as now) | The response to the caller waits for the file; a delivery failure again turns into the question "what to tell the caller". Contradicts the meaning of decision 15 |
| Timer polling only | The journal lags by the polling period; a needless idle loop |
| **A background service of the daemon: a signal after commit + processing the backlog at start + retry with delay (recommendation)** | The response does not wait; the journal is almost instant; the backlog after a failure or stop is picked up |

Recommendation: a `BackgroundService` (Generic Host is already in the daemon: `Microsoft.Extensions.Hosting` 10.0.16, `Daemon.csproj:11`). After commit the queue writes a signal to a `Channel` (or a `SemaphoreSlim`). The service wakes on the signal, at start processes all accumulated events and on failure retries with a growing delay (for example, from 1 to 60 s), without a limit on the number of attempts: the environment is local, the causes of failure are disk, permissions, antivirus, they pass by themselves or require a human. Delivery errors go to the daemon's ordinary log (see `OUT_OF_SCOPE` about its sink).

Handler idempotency (a requirement of decision 15):

1. At start the service reads the tail of the journal file and takes the `Id` of the last whole line — the `LastDelivered` mark.
2. An event with `Id ≤ LastDelivered` is not written again, it goes straight to cleanup.
3. The event is written as one JSON line ending with `\n`, then `Flush(true)` to disk, then the mark in memory is updated.
4. A failure between writing the line and cleanup gives step 2 on retry, not a duplicate. "At least once" delivery in practice gives "exactly one record in the file".
5. If the process broke off in the middle of a line, at start the torn tail (without `\n`) is discarded by truncating the file to the last `\n`. `HYPOTHESIS`: such a tear is possible on forced termination or power loss; in practice writing a line in one call is small, but that is no guarantee.

### 4. When and how delivered events are cleaned up

| Variant | Assessment |
|---|---|
| Keep delivered ones for N days, then clean | A `DeliveredAt` column and a cleanup schedule are needed; no point: the file serves as the journal |
| **Delete delivered ones at once, in a batch `DELETE … WHERE Id <= $last` (recommendation)** | No state column needed; "in the table means not delivered"; the table is almost always empty |
| Do not delete | Variant A from item 1 |

Recommendation: delete after the line is written to the file and flushed to disk (`Flush(true)`), in a batch by `Id`. SQLite reuses free pages; `VACUUM` is not needed. The safety basis: with `AUTOINCREMENT` deletion does not free numbers (item 2).

Who writes the `DELETE`: this is a second write to the database file, and the core rule is one writer. Variants: (a) through the command queue as a service item without a journal record (**recommendation**: "one writer" is kept, there are no deadlocks between our own writes); (b) a second connection with `BEGIN IMMEDIATE`; on a busy database Microsoft.Data.Sqlite repeats the query until `CommandTimeout`, by default 30 s ([Database errors](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/database-errors)) — works under a small load but introduces a second queue for the lock. For variant (a) the queue gets a second kind of work; this is an edit of `CommandQueue`.

### 5. Undelivered events on idle, an ordinary exit and forced termination

What there is now: idle time is counted from the end of the last call (`CallTracker.cs:29,50`); when it expires the daemon calls `StopApplication` (`CallTracker.cs:76-80`, `Daemon/Program.cs:28-31`). The core queue is not yet connected to the daemon (`Daemon` has no references to `GrayFactory.Tracking`).

| Situation | What happens to `Outbox` rows | Recommendation |
|---|---|---|
| Idle | Delivery goes right after commit, so by the end of idle the table is usually empty | The idle countdown **does not wait** for delivery |
| Ordinary exit (including on idle and on connection of a newer proxy) | A backlog is possible only if delivery was failing before that | Shutdown order: stop accepting calls → wait for the running ones (`CallTracker.WhenNoCallsAsync`) → stop the queue → one final delivery pass with a time limit → exit. `UNCHECKED`: the `HostOptions.ShutdownTimeout` limit; check against the Generic Host documentation during implementation |
| Forced termination (`taskkill /F`) | The change and the event are either both in the WAL or neither is (one transaction). Undelivered ones stay in the table | The next start processes the backlog (item 3, steps 1–2); a torn file line is discarded by item 3, step 5 |

Why idle does not wait for delivery: with a permanent delivery failure (disk, permissions) the daemon would then never exit. It is enough that on exit the backlog is not lost and is picked up at the next start. The price: while the daemon is not running, the journal in the file lags behind the database by the accumulated events; they can be read from `Outbox` directly, but this is not required. If such a lag is unacceptable to the owner, the alternative is to wait for delivery with a time limit (for example, 30 s) and only then exit; question 5 below.

What the documentation says about durability: with `synchronous=NORMAL` in WAL a commit is not synced to disk and can roll back after a power failure or a hard reboot; with `FULL` the WAL is synced on every commit ([sqlite.org/wal.html](https://www.sqlite.org/wal.html)). The page does not say directly anything about process termination without a power failure (`UNCHECKED`: survival of committed transactions on `taskkill /F` follows from how WAL is built, but it has to be checked by a TESTER trial). The `synchronous` mode is not set in `SqliteTrackingStore` (`SqliteTrackingStore.cs:39-45,233-243`): the SQLite default remains (`UNCHECKED` the default value in the native build 3.53.4 used). For the journal this means: the change and the event share each other's fate under any mode.

### 6. What to do with `JournalFailure`

| Variant | Assessment |
|---|---|
| Leave the field as is | The field is always `null`: there is no delivery at the moment of the response. A false contract |
| Leave it, mark as obsolete | The same false contract plus noise |
| **Remove `JournalFailure`, `ICommandJournal`, `JournalEntry` and the journal writing from `CommandQueue` (recommendation)** | The contract becomes honest: delivery is the service's internal matter, not visible to the caller |

What disappears: `CommandResult.JournalFailure` (`CommandResult.cs:32-36`), the catching of the journal exception and `result with { JournalFailure = … }` (`CommandQueue.cs:106-114`), the `ICommandJournal` interface (`ICommandJournal.cs:7`), the `JournalEntry` record (`JournalEntry.cs:8`). The `CommandQueue` constructor loses the journal parameter.

A failure to write the event itself: the transaction is rolled back, there is no change. A storage failure behaves the same way now: the exception goes to the caller through the task, the queue keeps working (`CommandQueue.cs:90-95`). Recommendation: leave it as an exception, do not introduce a new refusal code (a refusal code is a substantive refusal, not an infrastructure failure; the transport turns the exception into a call error). Question 10 below.

This is a change of the public contract (`common.md`: requires the owner's approval). Decision 11 ("a journal failure is returned in `JournalFailure`") and the phrase of decision 12 "a journal failure is reflected separately and does not change the command result" lose their subject; the owner has to cancel them explicitly. The rest of decision 12 (nine codes) is not affected. Of these nine codes `QUEUE_STOPPING` remains, but such a refusal is no longer written to the journal (see item 7).

### 7. Where core refusals, reads and repeated calls are accounted for

Facts about the current code: every executed and every rejected command is written to the journal (`CommandQueue.cs:105`), including the refusal on shutdown (`CommandQueue.cs:59,101`). Reads go past the queue (`CommandQueue.cs:8`, `ITrackingStore.cs:3-4`) and do not get into the journal. Step 3 of P2 requires "every action that went through the daemon". Decision 20: an Outbox event only on an actual change; `GetOrCreateTicket` with an existing record returns it as is and changes nothing (decision 18) — there is no event. Decision 21: a refusal by role is written to the ordinary log at the entrance to the daemon, without the Outbox.

| Variant | Assessment |
|---|---|
| Write refusals and reads to the Outbox | Violates decision 20 and the meaning of decision 15 (a transaction without a domain change); reads would go through the writer |
| A separate audit table in the database | Reads are forced to write to the database, that is, through the writer; load on the single writer |
| **A call journal at the entrance to the daemon, outside the Outbox and outside the core (recommendation)** | The only point of coverage: core refusals, reads, repeated calls and refusals by role (decision 21). The domain does not know about it. Writing is best-effort: a failure does not affect the call |

Recommendation: the transport (daemon) after every tool call writes a JSON Lines line to `RUNTIME_ROOT/…/calls-YYYYMMDD.jsonl`: time, session hash, tool name, arguments, outcome (`executed`, refusal code, `unchanged` for a repeated `GetOrCreateTicket`, `role_denied`). This is one mechanism for decision 21 and for the requirement of step 3. Bottom line for the recommended variant A: "every action" = the change journal (a table in the same database, the write is atomic with the data, exactly one row per change) + the call journal (all calls, at most once, best-effort). With B the change journal is a file to which events are delivered from the Outbox (exactly one line per event thanks to the mark at the tail); the composition of the two streams and the call journal do not change. Successful changes get into both streams; the link between them is time, caller and entity key (there is no common identifier: the transport does not know the event `Id`; `HYPOTHESIS`: if a hard link is needed, `CommandResult` will have to be extended — not recommended without a need).

A limitation: the call journal is not transactional; on a process break the last line can be lost. For the environment (one machine, one user) this is acceptable.

### 8. Ready-made Outbox and logging libraries

| Package | Version, licence | What it gives | Conclusion |
|---|---|---|---|
| `DotNetCore.CAP` + `DotNetCore.CAP.Sqlite` | 10.1.0 and 10.0.2, MIT ([nuget](https://www.nuget.org/packages/DotNetCore.CAP), [nuget](https://www.nuget.org/packages/DotNetCore.CAP.Sqlite)) | A local message table and publishing to a bus. There is a SQLite storage; depends on `Microsoft.EntityFrameworkCore.Relational` | Does not fit: EF Core was rejected by decision 7; CAP is aimed at delivery to a broker, not to a file. `UNCHECKED`: whether CAP has a transport without a broker |
| `MassTransit` | 9.3.0, commercial licence (old versions are open; `UNCHECKED` which ones and on what terms) ([nuget](https://www.nuget.org/packages/MassTransit)) | A message bus | Does not fit: licence, redundancy. Outbox and SQLite are not mentioned on the package page |
| `WolverineFx` + `WolverineFx.Sqlite` | 7.1.1, MIT; version of `WolverineFx.Sqlite` `UNCHECKED` ([nuget](https://www.nuget.org/packages/WolverineFx), [docs](https://wolverinefx.net/guide/durability/sqlite.html)) | A messaging framework with a persistent Outbox and SQLite support; 15 dependencies for the core | Redundant: imposes its own model of handlers and routing; the owner's decision is "nothing beyond what was asked" |
| `NServiceBus`, `Rebus` and similar | `UNCHECKED` | | Not checked: the same reasons (bus, licence) |
| `Serilog` + `Serilog.Sinks.File` | Sinks.File 8.0.0, Apache-2.0, requires Serilog ≥ 4.4.2 ([nuget](https://www.nuget.org/packages/Serilog.Sinks.File)); the bridge to `ILogger` is a separate package, version `UNCHECKED` | A file with rotation and retention period | Fits only the call journal, not the change journal (no idempotency). An optional variant |

Conclusion: for a single process with SQLite ready-made Outbox libraries are redundant; the missing part is small: an insert into `Outbox` in the transaction, a delivery loop and appending a line to a file. It is implemented with the platform's `System.IO`, `System.Text.Json`, `Channels`, Generic Host and the already approved `Microsoft.Data.Sqlite` 11.0.1 and Dapper 2.1.100 (`Tracking.Sqlite.csproj:10-12`). **No new dependencies are needed.** If the owner wants rotation and a retention period of the call journal without our own code, the only candidate is `Serilog.Sinks.File` 8.0.0 (Apache-2.0; replaces our own line writing and removal of old files for the call journal).

### Consistency with decisions 14–21

| Decision | Consistent | Note |
|---|---|---|
| 14 (no `RequestId`, a repeated call) | yes | A repeated call with the same arguments after success gives `VERSION_CONFLICT`: no change, no event. The agent generates nothing |
| 15 (Outbox) | partially (variant A); yes (variant B) | The recommended variant A meets the part of the decision "the change and the event in one transaction, if the event was not written the change is not committed", but **departs from the letter of the decision**: there is no separate delivery, retries or idempotent handler, the table itself serves as the journal. Variant B implements the decision in full. A condition for both: the storage changes for a shared transaction (item 2) |
| 16 (two-phase ticket creation) | yes | `CommitTicket` produces a `TicketPublished` event with the path; creation with an empty path is `TicketCreated`. The choice of event names is CODER's |
| 17 (Markdown files, without indexing) | yes | The decision concerns task statements and reports, not the journal. With the recommended A the journal is a database table, read by SQL or an MCP tool; only with B is the journal a file and searched by the same means |
| 18 (`GetOrCreateTicket`) | yes | Returning an existing record is not a change, there is no event; such a call is visible only in the call journal |
| 19 (`CreatedInSessionId`) | yes | The session hash is written into the event `Payload` and into the call journal; raw identifiers are not disclosed |
| 20 (strict concurrency) | yes | `VERSION_CONFLICT` is a refusal without an event. Divergence from the code: `af32f1f` journals refusals too (`CommandQueue.cs:105`); after the switch refusals disappear from the change journal, their accounting moves to the call journal |
| 21 (refusal by role to the ordinary log at the entrance) | yes | The proposed call journal is the same mechanism, extended to all calls |

Discrepancies, named explicitly:

1. Decision 11 and the phrase of decision 12 about `JournalFailure` lose force (item 6) — an explicit cancellation by the owner is needed.
2. The model section "Queue and writing" ("write to the database → write to the journal → response") is replaced by decision 15; requires an edit of the model (outside the assignment).
3. Step 3 of P2 "every action gets into the journal" is met by the sum of two streams (item 7), not by one journal.
4. The rule "one writer per file" is kept only under condition (a) from item 4 (cleanup through the queue).

## INCONCLUSIVE

- `UNCHECKED` Survival of committed transactions and WAL integrity on forced termination of the daemon (`taskkill /F`) on Windows. The documentation describes power loss, not process termination; a TESTER run is needed. What is established: in one transaction the change and the event are either both committed or neither is (per the SQLite transaction model).
- `UNCHECKED` The number of simultaneous readers able to delay WAL checkpoints: the documentation describes unlimited WAL growth with a constantly active reader ([sqlite.org/wal.html](https://www.sqlite.org/wal.html)). The volume of Outbox records is small, there are no measurements.
- `UNCHECKED` Default values: `HostOptions.ShutdownTimeout`, `synchronous` in native SQLite 3.53.4, the version of the Serilog bridge to `ILogger`, the existence of a brokerless transport in CAP.

## FACTS

### Delivered

A comparison of options and recommendations for eight questions, a check of consistency with decisions 14–21 and a list of questions for the owner — in the sections `CONCLUSIVE` and `FollowUp`. The product files, plans and model were not changed.

### ChecksRun

- Read `rules/analyst.md`, `principles.md`, `common.md`, the `analyst-report.md` template, the ticket, `PLANS/P2-model.md`, `PLANS/P2.md`, the reports T0003, T0024, T0030.
- Read `CommandQueue.cs`, `CommandResult.cs`, `ICommandJournal.cs`, `JournalEntry.cs`, `ITrackingStore.cs`, `TrackingCommand.cs`, `CreateTicket.cs`, `TaskChange.cs`, `SqliteTrackingStore.cs`, `Scripts/0001_CreateTasksAndTickets.sql`, `Scripts/0002_ProtectTaskId.sql`, `Daemon/CallTracker.cs`, `Daemon/ConnectionHandler.cs`, `Daemon/Program.cs`, `Proxy/DaemonLauncher.cs` (a fragment).
- `Grep` over `src` for references to `Tracking` from the daemon: there are no references to the core, the queue is not connected to the daemon.
- `WebFetch` of documentation: sqlite.org (`wal.html`, `autoinc.html`, `lang_transaction.html`), microservices.io (Transactional Outbox), learn.microsoft.com (Logging providers, Microsoft.Data.Sqlite: Transactions, Database errors), nuget.org (`DotNetCore.CAP`, `DotNetCore.CAP.Sqlite`, `MassTransit`, `WolverineFx`, `Serilog.Sinks.File`), wolverinefx.net (SQLite). The information about the pages is taken from the page loader's retelling; no quotes were copied.
- `git -C …/gray-factory-mcp status --short` at the start and at the end: the set of changes is as before, there are no product edits. No builds or runs were performed.

### EvidenceAndArtifacts

- The principle and drawbacks of the Outbox (in one transaction with the entities, a relay, duplicates, an idempotent consumer): [microservices.io — Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html).
- Transactions, `BEGIN IMMEDIATE`, `SQLITE_BUSY`: [sqlite.org/lang_transaction.html](https://www.sqlite.org/lang_transaction.html). WAL, one writer, checkpoints, durability: [sqlite.org/wal.html](https://www.sqlite.org/wal.html). Autoincrement: [sqlite.org/autoinc.html](https://www.sqlite.org/autoinc.html).
- Provider behaviour: [Transactions](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/transactions) (in particular, retrying the whole transaction on an upgrade failure), [Database errors](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/database-errors) (`CommandTimeout` 30 s).
- Code: `CommandQueue.cs:46-66,90-117`, `CommandResult.cs:32-36`, `ICommandJournal.cs:7`, `JournalEntry.cs:8`, `SqliteTrackingStore.cs:39-45,139-141,144-163,189-258`, `CreateTicket.cs:39-49`, `TaskChange.cs:15-20`, `Scripts/0001_CreateTasksAndTickets.sql:36`, `CallTracker.cs:29,50,76-80`, `Daemon/Program.cs:23,28-31`, `DaemonLauncher.cs:42`.
- Model and plan: `PLANS/P2-model.md` — decisions 11, 12, 14–21, "Queue and writing", question 4; `PLANS/P2.md` — step 3.

## JUDGMENT

### LimitsOfAnalysis

- The conclusions rest on documentation and reading the code; nothing was run (`Scope` excludes building and running). Behaviour on forced termination, the torn file line and the order of `Id` relative to the order of commits are reasoning from documentation, not measurements.
- The NuGet package pages and documentation were read through the page loader's retelling; check exact versions and licences against the official pages when approving a dependency.
- The recommendations are designed for one daemon per machine, one writer process, a local disk and one user. They do not apply to a network drive or several daemons on one database file.
- The comparison of libraries does not cover all existing ones; CAP, MassTransit, Wolverine, Serilog.Sinks.File are analysed in full.

### IssuesAndRisks

- Moving the transaction boundary into the storage changes `ITrackingStore` and all commands; this is the largest part of CODER's work. While it is absent, decision 15 cannot be implemented.
- Removing `JournalFailure` breaks the public result of the core and 4 tests (T0030 mentions checks that the result is preserved on a journal failure); do not do it before the owner's approval.
- A journal in a file depends on the integrity of the file system: if the file tail is lost after a power failure and cleanup has already been done, events are lost. Mitigation: `Flush(true)` before `DELETE`.
- While the daemon is not running, undelivered events lie in `Outbox`, not in the file. A reader of the file only will see a lag.
- If the sink of the daemon's ordinary log is not defined (see `OUT_OF_SCOPE`), there is nowhere to write delivery errors. Risk: the journal silently lags.
- The call journal contains call arguments; title texts may end up in it. There are no secrets in the model, but retention is worth limiting (question 8).

### FollowUp

The owner's decisions (question — options; the recommendation is marked with "*"):

1. Over-engineering (LEAD's question): is a delivery stage needed? (a)* no: a journal table in the same database, written in one transaction with the change, without delivery, retries or cleanup (departs from the letter of decision 15; does not violate the requirements of the plan and decisions 14–21); (b) yes: Outbox → a JSON Lines file in `RUNTIME_ROOT` (items 3–5, the full decision 15); (c) yes: Outbox → a separate SQLite file `journal.db`.
   - If (a) is chosen: retention period of journal rows — do not delete* / N days; questions 2–5 are dropped; question 6 remains.
2. Event identifier: (a)* a numeric `Id` with `AUTOINCREMENT`; (b) add a GUID issued by the server.
3. Delivery: (a)* a background service: a signal after commit, processing the backlog at start, retry with delay; (b) timer polling only; (c) in the queue loop before the response.
4. Cleanup: (a)* delete delivered ones at once; (b) keep delivered ones for N days, state N; (c) do not delete.
   - Who deletes: (a)* through the command queue (one writer); (b) by a second connection.
5. Daemon shutdown: (a)* idle does not wait for delivery, on stop one final pass with a time limit; (b) the idle countdown waits for delivery (state the limit, for example 30 s); (c) do not deliver on stop, only at start.
6. `JournalFailure`: (a)* remove together with `ICommandJournal` and `JournalEntry`, formally cancel decision 11 and the phrase of decision 12; (b) keep the field, always `null`.
7. Core refusals in the change journal: (a)* do not write (decision 20); (b) write as events without a change (contradicts 20, its edit is needed).
8. Call journal at the entrance to the daemon: (a)* keep it for all calls (reads, refusals, repeats, refusal by role); (b) only changing calls and refusals; (c) do not keep it, consider the change journal and the log per decision 21 sufficient. Retention period of call files: without deletion* / N days (state N).
9. Dependencies: (a)* no new ones; (b) add `Serilog.Sinks.File` 8.0.0 (Apache-2.0) with a bridge to `ILogger` for the call journal — replaces our own line writing and removal of old files.
10. Failure to write the event or the change (disk, lock): (a)* an exception to the caller, like a storage failure now; (b) a new refusal code `STORAGE_FAILURE` in the list of decision 12.
11. Task breakdown: give CODER (a)* a ticket for moving the transaction into the storage and the Outbox, then a ticket for delivery and the call journal; (b) one common ticket. A run of forced termination and WAL survival is a TESTER ticket after implementation.

## Rework 14 December 2026 (LEAD return)

Only the text is changed, the conclusions are the same: in `CONCLUSIVE`, item 1, a single recommendation (A) is left, B is marked "the owner's option", the statement about `rg` and decision 17 at A is removed; in item 2 it is stated that the schema and table name relate to both variants, and `AUTOINCREMENT` as a mandatory requirement only to B; in item 7 the bottom line is formulated for A, with what changes under B stated separately; in the consistency table the row of decision 15 is labelled "partially (A) / yes (B)" with a direct indication of the departure from the letter, the row of decision 17 is brought into line.
