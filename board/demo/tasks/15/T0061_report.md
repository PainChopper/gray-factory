# `T0061` — One ticket name instead of a title and a file name tail

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0061_20261214-1515_CODER_ticket-name.md`

## Summary

The ticket title is replaced by a name (`Name`) in the core, storage, schema `0001`, server, tests and `README.md`. The ticket file path is assembled by the core, `commit_ticket` accepts only the number.
- `get_or_create_ticket(role, name, taskId?)` searches only among `NEW` and `IN_PROGRESS`; for a closed ticket it creates a new one with a new number. The response carries `ticketPath` (for a new ticket the path for writing, for a published one the registered path).
- `commit_ticket(ticket)` checks that the file is at the computed path; otherwise `INVALID_ARGUMENT` with the expected path. Success registers the path and moves `NEW` to `IN_PROGRESS`.
- The unique indexes of the schema apply only to `NEW`/`IN_PROGRESS`; closed tickets with one name are allowed.
- The two tails are made: a line in `README.md` about the move to `IN_PROGRESS`, the `ProbeTool` parameter is named `sessionHash`.
- Build: 0 errors, 0 warnings. Tests are green. Number of tests before/after: hook 21 / 21, server 64 / 70, core 106 / 105. The last journal entry is a full green run on the final code.

## FAILED

- The first test build after the fixes gave 6 compilation errors: tuple deconstruction in `RoleCheckTests` (the third element, the path, was removed from `PrepareAsync`) and a nullable `TicketPath` in `TrackingToolsTests`. Fixed in the tests, the build is clean.
- The first full run: `ConcurrencyTests.Execute_ManyThreadsThroughSeveralStores...` failed — the names `Ticket {index}` contain a space and are now rejected as `INVALID_ARGUMENT`. Fixed in the test (`ticket-{index}`); the old name in `GetOrCreateTicket(... "Ticket")` of the same file is also brought to `ticket`.
- No errors in product code were found during verification.

## BLOCKED

none

## OUT_OF_SCOPE

- `Tasks.Title` and `get_or_create_task` were not changed (per the spec). The description of `get_or_create_task` and the comparison of task titles stay the same.
- The ticket name is not limited in length: there is no such rule in the spec, it was not introduced.
- The check for "characters not allowed in a file name" depends on the platform (`Path.GetInvalidFileNameChars`), as before with the name tail. The test example `a*b` is meant for Windows; on Linux it would be allowed. No decision on portability was made.

## IMPLEMENTED

- Requirement "`Title` → `Name` for a ticket everywhere": `TicketRecord.Name`, `GetOrCreateTicket.Name`, `TicketRow`/`Columns`, the column `Tickets.Name` in `0001_CreateSchema.sql`, `TicketView.Name` (response field `name`), the tool parameter `name`, the `search_tickets` search by `Name`. The change journal did not store the title, it was not changed.
- The name rule is moved from the file tail check into `TicketFileName.Validate` (the name after trimming spaces: not empty, without whitespace characters, path separators and characters not allowed in a file name); the `INVALID_ARGUMENT` refusal names what is wrong ("The ticket name is required." or "The ticket name '…' is not allowed: …").
- The path is assembled by `TicketFileName.PathOf`: `MAIL/<ROLE>/IN/<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>.md`, creation time in local time. `Prefix` and `Matches` are deleted together with their check in `CommitTicket` and the tests.
- Search and uniqueness: `ITrackingTransaction.FindTicketByTitle` → `FindOpenTicketByName` (`State IN ('NEW','IN_PROGRESS')`); the indexes `Tickets_TaskIdName` and `Tickets_NameWithoutTask` with a condition on the state. Script `0001` is edited in place. `ROLE_MISMATCH` is kept, the text "with this task and name".
- `IssuedTicket(Ticket, TicketPath)` and `IssuedTicketResponse(Record, TicketPath, ...)` replaced `FileNamePrefix`.
- `CommitTicket(SessionId, Number)`; in `TrackingLeadTools`, `ServerOptions` (descriptions), `TrackingReadTools` the path and title of a ticket are removed.
- `README.md`: section `Tracking tools` (`get_or_create_ticket`, `commit_ticket`, `search_tickets`, refusal codes), section `Storage`; the `commit_ticket` item speaks of the move `NEW` → `IN_PROGRESS` at publication.
- `ProbeTool`: constructor parameter `sessionHash`; the response field `claudeCodeSessionId` and the probe tests were not changed.
- Core tests: creation with a task and without, name trimming, a Cyrillic name; a repeat for `NEW`/`IN_PROGRESS` (with a task and without) returns the same ticket and path; a new ticket after `DONE`/`REJECTED`/`CANCELLED` (each case); `ROLE_MISMATCH`; the names `""`, `"   "`, with a space, a tab, `/`, `\`, `*` are rejected without writing to the database and journal; publication with a file and without (someone else's file lies nearby — it does not count; the explanation has the expected path). Storage tests: two unclosed ones with one name in one task and without a task are rejected by the schema, closed ones with one name are allowed and free the name. Server tests: `ticketPath` in the response and a repeat, the right name in the input schema (`role`, `name`, `taskId`; `commit_ticket` — only `ticket`), refusals by names without a record, a new ticket after closing, `null` in `name`.
- Check that the tests catch the return of a defect: (1) the state filtering in `FindOpenTicketByName` removed — 3 tests failed (`...AfterTheTicketWasClosed...` for all three closed states); (2) the state condition removed from the schema indexes — the same 3 and `DirectInsert_ClosedTicketsWithTheSameName_...` failed. Both changes were rolled back, then a full run on the final code was done.

## FACTS

### Delivered

- The solution in the working copy `../gray-factory-mcp/` on branch `main` (commit `86525f8`), without commits, the index is empty.
- Build and test journal: `RUNLOGS/T0061_20261214-1515_CODER_ticket-name_log.txt`.

### Files

Paths are relative to `../gray-factory-mcp/`; all are changed, there are no new and deleted files.
- `src/GrayFactory.Tracking/`: `TicketRecord.cs`, `GetOrCreateTicket.cs`, `CommitTicket.cs`, `IssuedTicket.cs`, `TicketFileName.cs` (rewritten: `PathOf`, `Validate`), `ITrackingReader.cs`, `ITrackingTransaction.cs`.
- `src/GrayFactory.Tracking.Sqlite/`: `Scripts/0001_CreateSchema.sql`, `SqliteTrackingStore.cs`, `SqliteTrackingTransaction.cs`, `TicketRow.cs`.
- `src/GrayFactory.Mcp.Server/`: `IssuedTicketResponse.cs`, `TicketView.cs`, `TrackingLeadTools.cs`, `TrackingReadTools.cs`, `ServerOptions.cs`, `ProbeTool.cs`.
- `tests/GrayFactory.Tracking.Tests/`: `TrackingHarness.cs`, `TemporaryDatabase.cs`, `TicketCommandTests.cs`, `DatabaseConstraintTests.cs`, `JournalTests.cs`, `ReadTests.cs`, `TransitionTests.cs`, `ConcurrencyTests.cs`.
- `tests/GrayFactory.Mcp.Server.Tests/`: `TrackingToolsTests.cs`, `RoleCheckTests.cs`, `ToolCatalogTests.cs`.
- `README.md`.
- Line endings: the files in the working copy have LF, as they did; Git warns that it will replace them with CRLF at the next touch, this is the former behavior of the repository.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES` = `BUILD/nuget`) — 0 errors, 0 warnings, code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` — `GrayFactory.Mcp.Hook.Tests` 21/21, `GrayFactory.Tracking.Tests` 105/105, `GrayFactory.Mcp.Server.Tests` 70/70, code 0. This is the last journal entry.
- `git diff --stat -- src/GrayFactory.Mcp.Hook tests/GrayFactory.Mcp.Hook.Tests` — empty.
- Case-insensitive search for `fileNamePrefix`/`FileNamePrefix` in `src/`, `tests/`, `README.md` — not found.
- Search for `Task.Delay` and `Thread.Sleep` in `tests/` — not found.
- Search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in the added lines of the diff — not found; `.csproj` and `.props` were not changed, `PackageReference` are the same.
- The word `title` in `src/` outside tasks: only `Tasks.Title` and its use in `SqliteTrackingTransaction` were found (tasks, stays as is).
- `git status --short -uall` — only paths from `WriteAllowlist` (listed above), `git diff --cached` is empty.
- The server call journal and the role check were not changed; the tests `CallJournalTests` and `ProbeToolTests` were not edited.

## JUDGMENT

### IssuesAndRisks

none

### FollowUp

- Import of the old index and the starting ticket number stay for a separate ticket (out of scope). Verification with a real client (`../sandbox/`) and publishing to `BUILD/` were not done per the spec.
