# `T0029` — Protecting the task identifier

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0029_20261213-2243_CODER_immutable-id.md`

## Summary

Migration `0002` blocks changing `Tasks.Id` by a direct `UPDATE`, including a write through `rowid` for a task without tickets. Assigning the same ID and changing other fields go through.

DbUp applies both migrations on a new database and adds `0002` to a database with `0001`, keeping the task and the ticket. A repeated opening keeps the data, the schema and the migration journal. The content of `0001` was the same before and after the work.

The build finished with 0 warnings and 0 errors. The full Tracking set passed, 51 of 51 tests.

## FAILED

- The first run of the new test was stopped by the `CA2100` analyzer on substituting a column name into SQL. I rewrote the queries as fixed SQL strings with value parameters.
- Before the migration was added, the two new test cases finished as expected with the failure `No exception was thrown`. SQLite allowed the ID to be changed through both column names being checked. Both cases passed after the trigger was added.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `Tasks_IdImmutable` checks `NEW.Id IS NOT OLD.Id` on any `UPDATE` of a task. Such a trigger covers writes through the SQLite aliases for `INTEGER PRIMARY KEY`. [SQLite CREATE TABLE](https://www.sqlite.org/lang_createtable.html#rowid) · [SQLite CREATE TRIGGER](https://www.sqlite.org/lang_createtrigger.html)
- The direct update tests cross-check the trigger message, that the original record is preserved and that there is no record under the new ID. A separate test checks an allowed title update with `Id = Id`.
- The upgrade test applies only the embedded script `0001` through DbUp, adds a task and a ticket, then opens the file through `SqliteTrackingStore.Open`. The test cross-checks both records in full and confirms that each script is applied once. I cross-checked the embedded script filter with Context7 `/dbup/dbup` and the XML of the installed `dbup-core` 6.0.15. [DbUp Script Providers](https://github.com/DbUp/DbUp/blob/6.0.15/docs/more-info/script-providers.md)

## FACTS

### Delivered

- A separate DbUp script and regression checks of the identifier, creation and upgrade of the schema.
- [Build and test log](../../../RUNLOGS/T0029_20261213-2243_CODER_immutable-id_log.txt).

### Files

- Added [0002_ProtectTaskId.sql](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0002_ProtectTaskId.sql).
- In [DatabaseConstraintTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/DatabaseConstraintTests.cs) direct update checks were added.
- In [SchemaDeploymentTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs) the clean deployment check was updated and a check of upgrading a filled database was added.

### ChecksRun

- SDK 10.0.405. `dotnet build` of the `GrayFactory.Tracking.Tests` project with `-warnaserror` and artifacts in `BUILD/T0029` built the core, SQLite and the tests. 0 warnings, 0 errors, exit code 0.
- `dotnet test --no-build` for the same project and artifact directory. 51 passed, 0 skipped, 0 failed, exit code 0.
- A run of the identifier tests and `SchemaDeploymentTests` with names printed. 7 of 7, exit code 0.
- `git hash-object` before and after the work confirmed that `0001_CreateTasksAndTickets.sql` is the same.

## JUDGMENT

### IssuesAndRisks

- The upgrade was checked on a temporary SQLite database with data and a DbUp journal. Working database files were not opened.

### FollowUp

none
