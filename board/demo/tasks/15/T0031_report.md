# `T0031` — Tracking mapping through Dapper

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0031_20261213-2245_CODER_dapper.md`

## Summary

The Tracking storage uses Dapper 2.1.100 for binding parameters and reading rows. The SQL texts, method signatures, SQLite configuration and DbUp migrations are kept.

Two new tests check the exact UTC text in SQLite and the storage refusal on stale task and ticket versions.

The build of the three Tracking projects finished with 0 warnings and 0 errors. 59 of 59 tests passed.

## FAILED

- The first attempt to add tests specified a wrong path. The editor stopped before writing. I fixed the path and applied the edit.
- An attempt to get the snapshot commit through `git rev-parse` ended with an error, because the copy `../gray-factory` comes without Git metadata. I read the rules directly from the copy specified in `AGENTS.md`.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Dapper replaced the row-by-row loops with `SqliteDataReader`, numeric column positions, manual `IsDBNull` checks and parameter conversion through `AddWithValue` and `DBNull.Value`. `QuerySingleOrDefault` and `Query` fill the private `TaskRow` and `TicketRow`, and parameter objects are bound by name. Lists are fully materialized before the connection is closed. [Storage](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs)
- At the boundary with the domain model what remained is the checked narrowing of `long` to `int`, the text names of roles and states through `ModelNames` and the former parsing and formatting of UTC. The connection settings with `ForeignKeys = true` and `Pooling = false`, turning on WAL, DbUp migrations and the case-insensitive search function work through the existing provider code. [Storage](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs)
- The ticket number is needed before the `INSERT` because it is part of the immutable `TicketPath`, and the number and the path are written together. `CreateTicket` reads the last number from `sqlite_sequence`, computes the next number and builds the path before writing. The single queue executor finishes the whole command before it starts the next one, so the commands of this queue do not get the same next number. [Ticket creation](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CreateTicket.cs), [queue](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CommandQueue.cs)

## FACTS

### Delivered

- The stable version Dapper 2.1.100 is set in the storage project. The restored package contains the file `lib/net10.0/Dapper.dll` chosen for `net10.0`. For choosing row mapping I checked `/dapperlib/dapper` in Context7 on typed queries, constructor matching and anonymous object parameters. [NuGet](https://www.nuget.org/packages/Dapper/2.1.100), [Dapper DefaultTypeMap](https://github.com/DapperLib/Dapper/blob/main/Dapper/DefaultTypeMap.cs)
- The [check log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt) with commands, checks and exit codes was saved.

### Files

- In [GrayFactory.Tracking.Sqlite.csproj](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/GrayFactory.Tracking.Sqlite.csproj) Dapper 2.1.100 was added.
- In [SqliteTrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs) the manual mapping was replaced, two private row types and a comment about issuing the ticket number were added.
- In [ReadTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs) tests for UTC and conditional updates were added. The former tests are kept.

### ChecksRun

- Before editing the storage the filter `FullyQualifiedName~ReadTests` passed 8 of 8 tests, including both new tests. [Log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt)
- `dotnet build tests/GrayFactory.Tracking.Tests/GrayFactory.Tracking.Tests.csproj --artifacts-path <RUNTIME_ROOT>/BUILD/T0031 -warnaserror` built the three projects on SDK 10.0.405 with 0 warnings and 0 errors. `dotnet test` of the same project and directory with `--no-build` passed 59 of 59 tests. [Log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt)
- The tests covered reading rows of the former format, `NULL` in optional fields, an empty outcome, Cyrillic, roles and states, UTC precision up to seven digits, version conflicts and issuing a number after deleting the last ticket. The deployment tests checked WAL and reopening the file. [Log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt)
- A comparison of the original and the resulting code confirmed that all 11 SQL statements, the opening of the connection with settings and migrations, the WAL setting and the public signatures match. [Log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt)

## JUDGMENT

### IssuesAndRisks

- The guarantee of sequential number issuing holds for the commands of a single writer. Parallel writing to the same file independently of the queue was not checked.

### FollowUp

- LEAD accepts the result after checking the report and the changes.
