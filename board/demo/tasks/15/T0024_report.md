# `T0024` — Core: task and ticket model, SQLite, command queue

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0024_20261213-2052_CODER_core.md`

## Summary

A core without transport was made: projects `GrayFactory.Tracking` (without packages), `GrayFactory.Tracking.Sqlite` (`Microsoft.Data.Sqlite` 11.0.1, `dbup-sqlite` 6.0.4), `tests/GrayFactory.Tracking.Tests`; all three added to `GrayFactory.Mcp.slnx`.
Checks: build of the three projects — 0 errors, 0 warnings; 44 tests green three runs in a row; no suppressions; the core does not reference SQLite.
Transitions are checked twice: by the core logic and by database triggers; a test cross-checks all 49 task pairs and 25 ticket pairs against the model on both paths.
A failure along the way: with the ordinary SQLite journal, readers in a loop delayed writing up to 41 s; the database was switched to WAL, as in `LeadBindingStore`. After that the test holds at 2 s.
A journal write failure does not roll back the database: the command result is returned with a `JournalFailure` property. LEAD's assessment is needed (see JUDGMENT).
Two decisions beyond the letter of the model, for confirmation: on claiming, the lead recorded is `Caller`; `ChangeTaskState` does not move `NEW → IN_PROGRESS`, only `ClaimTask` does.

## FAILED

- The first version of the storage passed SQL text into a helper method; the `CA2100` analyzer (an error per `D:/.DEV/.editorconfig`) did not let the build through. The SQL text was moved into constants at the call sites; in tests — fixed queries with parameters. Fixed.
- `Assert.Throws` for `SubmitAsync` after stopping — errors `CS0619`/`xUnit2014`; replaced with `Assert.ThrowsAsync`. Fixed.
- Mutation check: a substitution of the version check in `ClaimTask` was at first not caught (the concurrent test rejected the second by state, not by version). A test `ClaimTask_WrongVersion_RejectedAndTaskStaysFree` was added; the mutation is caught.
- Two mutations (`_stopping` and `JournalFailure`) in their first form did not compile because of analyzers; they were rewritten and performed, both are caught by tests.
- With the ordinary journal (rollback, as T0003 advised), the "many threads + reader" test took 3–41 s: readers in a loop did not let the writer commit. Switched to WAL, after that three runs at 2 s each. The native SQLite in the package is 3.53.4, the WAL-reset fix from T0003 (≥ 3.51.3) is in it.
- An auxiliary `python` call in bash hung (the Windows Store stub), the call was stopped; it did not affect the code. A loop of repeated test runs exceeded the timeout and was stopped; its `vstest`/`testhost` processes had already finished by the time of the check.

## BLOCKED

none

## OUT_OF_SCOPE

- `D:/.DEV/.editorconfig` and `D:/.DEV/Directory.Build.props` lie outside the product repository and act on its build (for example, `CA2100`, `CA1849`, nullable as errors). On another machine a clone from GitHub will build by different rules. If the product needs them, they should be moved into the repository with a separate ticket.

## IMPLEMENTED

- Model: `TaskState`, `TicketState`, `TicketRole`, model texts `ModelNames` (`IN_PROGRESS`, `CODER`), records `TaskRecord` and `TicketRecord` (`TicketId` = `T` + 4 digits, `MaxNumber` = 9999), rules `TransitionRules` (internal).
- Commands (`TrackingCommand<TRecord>`, each carries `Caller`): `CreateTask`, `ClaimTask`, `ChangeTaskState`, `CreateTicket`, `ChangeTicketState`. Changing commands over an existing record take `ExpectedVersion`; on mismatch — a refusal with the current record in `Record`. Order of checks: record exists → role (for a ticket) → version → transition.
- `CreateTicket`: number = the last issued (`sqlite_sequence`, survives row deletion) + 1; beyond `T9999` — the refusal "Ticket numbers are exhausted: T9999 is the last one."; path `MAIL/<ROLE>/IN/<TicketId>_<yyyyMMdd-HHmm>_<ROLE>_<slug>.md` by `TimeProvider.LocalTimeZone`; slug without spaces and characters invalid in a file name; a non-existent task — refusal. A ticket without a task is allowed.
- `ChangeTicketState` takes a number and a role: an unknown number or a different role — refusal without a write. `Outcome` is written if passed; `null` leaves the previous one.
- Queue `CommandQueue`: `System.Threading.Channels`, a single reader-writer. Cycle: command → database → journal → response. Reading goes directly through `ITrackingStore`. `DisposeAsync`: a started command completes; waiting ones get the refusal "The command queue is stopping…" (with a journal entry); new ones get `ObjectDisposedException`.
- Journal: interface `ICommandJournal.WriteAsync(JournalEntry)`; record `JournalEntry(At, Caller, Command, Rejection)`, where `Command` is `ToString()` of the command record with arguments. Written for every performed and every rejected command.
- Journal failure: the database is not rolled back, the caller gets an ordinary result with `JournalFailure` filled (the journal exception). The transport must tell the model that the change is saved but not written to the journal. A storage exception goes to the caller through the task, the queue keeps working; such failures are not written to the journal.
- Storage `SqliteTrackingStore.Open(path)`: with a missing directory — `DirectoryNotFoundException`; otherwise creates the file, DbUp rolls on the missing embedded scripts `Scripts/0001_CreateTasksAndTickets.sql` (a transaction per script), then turns on WAL. A connection per call, `Pooling=false`, `ForeignKeys=true`, time in UTC (ISO 8601).
- Schema: `CHECK` on state and role values, on `Number BETWEEN 1 AND 9999`, on `Version >= 1`; the lead is empty in `NEW` and mandatory outside `NEW`/`CANCELLED`. Triggers: task transitions, ticket transitions, writing the lead only on `NEW → IN_PROGRESS`, immutability of `Number`, `TaskId`, `Role`, `Title`, `TicketPath`, `CreatedAt` of a ticket. `AUTOINCREMENT` for `Tasks.Id` and `Tickets.Number`; FK `Tickets.TaskId → Tasks.Id`.
- Title search: a function `contains_ignore_case`, registered on the connection (`string.Contains(…, OrdinalIgnoreCase)`); SQLite itself folds case only for ASCII.

## FACTS

### Delivered

- Three projects added to the solution; 44 tests.
- Check log: [RUNLOGS/T0024_20261213-2144_CODER_core_log.txt](../../../RUNLOGS/T0024_20261213-2144_CODER_core_log.txt).

### Files

All paths are relative to `../gray-factory-mcp/`.

- `src/GrayFactory.Tracking/GrayFactory.Tracking.csproj` — from the previous assignee, unchanged.
- `src/GrayFactory.Tracking/*.cs` — created: `TaskState`, `TicketState`, `TicketRole`, `ModelNames`, `TransitionRules`, `TaskRecord`, `TicketRecord`, `ITrackingStore`, `ICommandJournal`, `JournalEntry`, `CommandResult`, `TrackingCommand`, `CreateTask`, `ClaimTask`, `ChangeTaskState`, `CreateTicket`, `ChangeTicketState`, `TaskChange`, `TicketChange`, `CommandQueue`.
- `src/GrayFactory.Tracking.Sqlite/GrayFactory.Tracking.Sqlite.csproj` — from the previous assignee, unchanged.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs`, `Scripts/0001_CreateTasksAndTickets.sql` — created.
- `tests/GrayFactory.Tracking.Tests/GrayFactory.Tracking.Tests.csproj` — from the previous assignee, unchanged (packages and versions as in `GrayFactory.Mcp.Probe.Tests`).
- `tests/GrayFactory.Tracking.Tests/*.cs` — created: helpers `ManualTimeProvider`, `RecordingJournal` (stand-in journal), `TemporaryDatabase`, `TrackingHarness`; tests `SchemaDeploymentTests`, `TransitionTests`, `DatabaseConstraintTests`, `TaskCommandTests`, `TicketCommandTests`, `ReadTests`, `CommandQueueTests`.
- `GrayFactory.Mcp.slnx` — reread immediately before editing; only three `Project` lines added for the three projects. The Daemon/Ipc/Proxy lines are the other assignee's edit, not touched.

### ChecksRun

- Environment: .NET SDK 10.0.405; `NUGET_PACKAGES` = `BUILD/nuget/packages`, `NUGET_HTTP_CACHE_PATH` = `BUILD/nuget/http-cache`; building by project paths, not the solution.
- `dotnet build` of each of the three projects → 0 Warning(s), 0 Error(s) (Debug; earlier also Release). Matched the expected.
- `dotnet test tests/GrayFactory.Tracking.Tests` ×3 after switching to WAL → 44/44 Passed, 2 s each. Matched the expected.
- `dotnet list package` → `GrayFactory.Tracking`: no packages; `GrayFactory.Tracking.Sqlite`: only `dbup-sqlite` 6.0.4 and `Microsoft.Data.Sqlite` 11.0.1; tests: `coverlet.collector` 6.0.4, `Microsoft.NET.Test.Sdk` 17.14.1, `xunit` 2.9.3, `xunit.runner.visualstudio` 3.1.4. Matched the expected.
- `grep "#pragma warning disable|NoWarn|SuppressMessage"` over the three projects (without bin/obj) → not found. `grep -i sqlite src/GrayFactory.Tracking` → not found.
- `git status --short` → in my zone only three new directories and `GrayFactory.Mcp.slnx`; `README.md`, `src/GrayFactory.Mcp.Probe/*` and the new Daemon/Ipc/Proxy directories are the other assignee's edits, not touched by me.
- Mutations (each reverted after the run), all caught by tests: the core allows a ticket `NEW → DONE`; the trigger forbids a task `IN_REVIEW → DONE`; the trigger allows changing a ticket's `Title`; case-sensitive search; the queue executes commands in parallel; stopping does not reject the waiting ones; `ClaimTask` without the version check; `ChangeTicketState` without the role check; the core without the `T9999` limit; loss of `JournalFailure`.
- Acceptance coverage by tests: deployment on an empty directory, reopening without changes, missing directory; all commands; path and consecutive numbers without reuse; all transition pairs (core and direct `UPDATE`); direct `UPDATE` of immutable fields (with a positive control), unknown states and the lead of a claimed task; unknown number and foreign role; stale version (task and ticket); two competitors for one task; 40 commands from different threads with parallel reading; all reads, including Cyrillic case-insensitive; journal with the caller's name; journal failure; queue stop.

## JUDGMENT

### IssuesAndRisks

- `HYPOTHESIS` The lead on claiming is `Caller`. The model says "the lead claims the task", there is no separate lead name parameter in it. If the transport passes not the lead name in `Caller`, a separate field will be needed.
- CODER's decision: `ChangeTaskState` rejects `NEW → IN_PROGRESS` and directs to claiming, because only `ClaimTask` records the lead. In the transition test this pair goes through `ClaimTask`.
- A journal failure is reported via `CommandResult.JournalFailure`, not by an exception. This way the caller does not lose the issued number and does not create a duplicate on retry. The flip side: the transport may miss this field. Step 3 of P2 determines the final form.
- Storage exceptions (input-output) go to the caller but do not get into the journal: the journal model has only "performed" and "rejected".
- Refusals are returned as `Rejection` text without reason codes: I did not introduce new codes (CODER rule). If the transport needs to distinguish reasons by machine, codes need approval.
- WAL was chosen contrary to T0003's advice to "start with the standard journal": with it, readers delayed writing up to tens of seconds (check log). The accepted `LeadBindingStore` also works in WAL.
- The version check in code is repeated by a conditional `UPDATE … WHERE Version = $expected`: if someone other than the queue writes to the file, the command is rejected with the fresh state.

### FollowUp

- LEAD/the owner: confirm "lead = `Caller`", the rule `NEW → IN_PROGRESS` only via claiming, and the way of reporting a journal failure.
- REVIEWER: review of the three projects per `rules/review-csharp.md`.
- Step 3 of P2: implementation of the journal by the `ICommandJournal` interface. Step 4: connecting the core to the daemon and MCP tools.
