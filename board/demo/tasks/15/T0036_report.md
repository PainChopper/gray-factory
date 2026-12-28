# `T0036` — Cleanup of the FTS5 edits

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0036_20261213-2318_CODER_undo-fts.md`

## Summary

The unfinished T0035 edits are removed. Four previously existing Tracking files are restored, nine added sources and migration `0003` are deleted.

In the three Tracking projects a search for T0035 leftovers gave no matches. The build passed with 0 warnings and 0 errors. All 60 tests passed.

## FAILED

- The first `rg` call for the tables of contents of the rules got two paths as one argument. In the repeated call I passed the paths separately and got both tables of contents.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- In the four existing files only the changes made in T0035 are removed. I brought back the former checks of database deployment and upgrade. Search by title, the selection by task number, the Dapper mapping and migration `0002` are kept.
- I deleted the nine sources added in T0035 for documents, search and indexing commands, as well as the migration `0003_CreateTicketDocumentIndex.sql`.

## FACTS

### Delivered

- The Tracking core accepted in T0033, after cleanup of the cancelled edits. [Review T0033](../../REVIEWER/OUT/T0033_20261213-2301_REVIEWER_tracking-review_report.md)
- The results of the source search, the migration cross-check, the build and the tests. [T0036 log](../../../RUNLOGS/T0036_20261213-2318_CODER_undo-fts_log.txt)

### Files

- I removed the declarations of the FTS5 operations from [ITrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ITrackingStore.cs) and the stubs from [TrackingStoreFailureTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TrackingStoreFailureTests.cs).
- I removed the T0035 methods and SQL from [SqliteTrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs).
- In [SchemaDeploymentTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs) I restored the checks of clean deployment, reopening and upgrade from `0001` to `0002`.
- From `src/GrayFactory.Tracking/` `IndexTicketDocument.cs`, `RemoveTicketDocument.cs`, `RebuildTicketDocumentIndex.cs`, `TicketDocument.cs`, `TicketDocumentKey.cs`, `TicketDocumentKind.cs`, `TicketDocumentMatch.cs`, `TicketDocumentRebuildResult.cs` and `TicketDocumentSearch.cs` are deleted. From `src/GrayFactory.Tracking.Sqlite/Scripts/` `0003_CreateTicketDocumentIndex.sql` is deleted.

### ChecksRun

- `rg` over the three Tracking projects found none of the identifiers and signs of the cancelled implementation. Exactly `0001_CreateTasksAndTickets.sql` and `0002_ProtectTaskId.sql` remained in the migrations directory. [Log](../../../RUNLOGS/T0036_20261213-2318_CODER_undo-fts_log.txt)
- From the sources I cross-checked the presence of `ListTicketsByTask`, `ORDER BY Number ASC`, the ordinary search by title, Dapper 2.1.100 and the `Tasks_IdImmutable` trigger. The Git status matched the original list of changes at the moment T0035 started. [Log](../../../RUNLOGS/T0036_20261213-2318_CODER_undo-fts_log.txt)
- On SDK 10.0.405 the `dotnet build` command for the Tracking test project with `-warnaserror` and artifacts in `BUILD/T0036` built three projects with 0 warnings and 0 errors. `dotnet test --no-build` passed 60 of 60 tests, without skips. Both commands returned 0. [Log](../../../RUNLOGS/T0036_20261213-2318_CODER_undo-fts_log.txt)

## JUDGMENT

### IssuesAndRisks

- The check is limited to the Tracking projects. The SQLite scenarios were run on temporary databases from the tests.

### FollowUp

none
