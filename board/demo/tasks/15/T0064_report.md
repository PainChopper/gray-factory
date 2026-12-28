# `T0064` — Import of the old ticket index into the database

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0064_20261214-1608_CODER_import-index.md`

## Summary

A one-off server mode `--import-index <file>` is added: it loads the entries of `00_STATE.md` into an empty database in one transaction, keeping the numbers, and numbering continues. Both additions from LEAD are taken into account: an entry without the `<Task>` field (three fields) and a ticket file name with a date without time (`<TicketId>_<YYYYMMDD>_<ROLE>_<name>.md`).
- The lab's real index is loaded: code 0, 64 tickets (the index now has 64 entries, including `T0064`, not 63), largest number `T0064`, next `T0065`. A repeated launch into the same database: code 1, "the database is not empty". The discrepancy with the expected 63 and `T0063` is explained by the entry for `T0064` itself having appeared in the index by the time of the check.
- Build: 0 errors, 0 warnings. Tests before/after: hook 21 / 21, server 71 / 80, core 114 / 158. The last journal entry is a full green run on the final code.
- Decisions not set by the ticket: a ticket in the `NEW` state is stored without a path (otherwise the schema rejects it, `State <> 'NEW' OR TicketPath IS NULL`); the path the core computes for it matches its file, so `commit_ticket` works (there is a test). An index without entries is rejected. An entry text wrapped entirely in backticks is unwrapped the same way as the fields.

## FAILED

- The first run of a new test failed: the outcome text in backticks (`` `Needs changes.` ``) was saved together with the backticks. Fixed: the backticks are removed from the text too.
- After the first addition the sample line "- · T0001 · CODER — goal" (3 fields) became a valid entry with an empty number; the test is replaced with a two-field line.

## BLOCKED

none

## OUT_OF_SCOPE

- If the number reaches 9999, the result prints "next T10000", which the schema does not allow; not handled (as in the README about the 10000th ticket).
- An old index with a `WATCHDOG` entry in the role will give a problem line "unknown role" (as specified); the decision on how to carry over such entries is for LEAD.

## IMPLEMENTED

- Core (`src/GrayFactory.Tracking/`): `TicketIndexParser` (sections `Active`/`History`, fields separated by ` · `, text after ` — `, backticks, four or three fields), `TicketIndexImporter` (check of number, role, state, search for the file `MAIL/<ROLE>/IN/<TicketId>_*`, duplicates of number and of name among unclosed tickets, database emptiness, everything in one `store.Write` transaction, one `CREATED` line each without a session hash), `IndexProblem`, `IndexImportResult`, internal `IndexEntry`, `IndexSection`. `TicketFileName.TryRead` reads a file name in both forms (without time — midnight local time; the path is taken from the actual name). `ModelNames.TryParseTicketRole/State`. `PathOf` was not changed.
- Storage: `ITrackingTransaction.IsEmpty` and `InsertNumberedTicket` (+ implementation in `SqliteTrackingTransaction`); the schema and constraints were not changed, writing only through the core and storage.
- Server: `ServerArguments.ImportIndexPath` (`--import-index` without a value, empty or with a nonexistent file — code 2), `IndexImportRun` (output and codes 0/1/2), in `Program.cs` only a mode selection branch after opening the database. The MCP protocol and call journal are not started in this mode; the list of tools did not change.
- `README.md`: section "Importing the old ticket index" — command, format (both forms of entry and file name), what is loaded and what is not, problems, exit codes.
- Check that the tests catch a defect: the database emptiness check removed — 4 tests failed; the check of two unclosed tickets with one name turned off — 2 tests failed. Both changes were rolled back, then a full run on the final code (the last journal entry).

## FACTS

### Delivered

- Build and test journal: `RUNLOGS/T0064_20261214-1608_CODER_import-index_log.txt`.
- Import of the real index and the repeat: `RUNLOGS/T0064_20261214-1608_CODER_import-index_real_log.txt`.
- Changes in the working copy `../gray-factory-mcp/`, branch `main`, without commits.

### Files

Paths are relative to `../gray-factory-mcp/`.
- New: `src/GrayFactory.Tracking/{TicketIndexParser,TicketIndexImporter,IndexProblem,IndexImportResult,IndexEntry,IndexSection}.cs`, `src/GrayFactory.Mcp.Server/IndexImportRun.cs`, `tests/GrayFactory.Tracking.Tests/TicketIndexImporterTests.cs`, `tests/GrayFactory.Mcp.Server.Tests/IndexImportRunTests.cs`.
- Changed: `src/GrayFactory.Tracking/{ITrackingTransaction,ModelNames,TicketFileName}.cs`, `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs`, `src/GrayFactory.Mcp.Server/{Program,ServerArguments}.cs`, `tests/GrayFactory.Mcp.Server.Tests/ServerStartupTests.cs`, `README.md`.
- `RUNTIME_ROOT`: created `BUILD/T0064/` (publish and `real.db`), both journals, this report. The ticket files and `00_STATE.md` were only read.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES` = `BUILD/nuget`) — 0 errors, 0 warnings, code 0.
- `dotnet test GrayFactory.Mcp.slnx -c Release` — hook 21, core 158, server 80, all green, code 0. Covered: both sections, with and without quotes, empty and non-empty `<Task>`, the three-field and mixed forms, both forms of the file name, numbers out of order (the next ticket gets 41 after 40), journal, `NEW` without a path with a subsequent `commit_ticket`, every kind of problem entry, the list of all problems, a non-empty database (task, ticket, repeat), rollback on a write failure, codes 0/1/2 and a launch of a real process without the protocol.
- The real index: code 0, 64 tickets, `T0064`, next `T0065`; repeat: code 1; there is no `state.db` and no `calls` in `RUNTIME_ROOT`.
- `git diff --stat` on the hook and its tests — empty; `Task.Delay`/`Thread.Sleep` in the tests — none; no suppressions in the added lines; `PackageReference` were not changed; `git diff --cached` is empty; `git status` — only paths from `WriteAllowlist`.

## JUDGMENT

### IssuesAndRisks

- A check on an index of 527 entries (old form) on real data was not performed: it is outside the data available to me; the form is covered by tests. `UNCHECKED`: the `WATCHDOG` role in it will give a problem line per the task.

### FollowUp

- LEAD: decide what to do with entries of unknown roles when moving a project with 527 entries.
