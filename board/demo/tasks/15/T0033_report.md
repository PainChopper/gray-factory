# `T0033` — Review of the Tracking core

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0033_20261213-2301_REVIEWER_tracking-review.md`

## Summary

`APPROVED`. T0028–T0032 in the three Tracking projects were checked statically, including files outside the Git index.

The required note of T0026 is closed. The substitute `ITrackingStore` checks a storage exception and two conditional write conflicts, and the test of 49 pairs of task transitions isolates the state trigger.

Migration `0002` protects the task ID on a direct `UPDATE`. All nine refusal codes are matched to core branches and tests. Dapper keeps the SQL and the data format. The selection by task filters by `TaskId` and explicitly sorts by `Number ASC`.

The reverse insertion order in the T0032 test may give the same result if `ORDER BY` is removed: `Number` coincides with `rowid`. This is a limitation of the test, the order itself is set explicitly in the query.

I checked the build and tests by the CODER logs. The final log records 60 of 60 passed tests, 0 build errors and 0 build warnings.

## FAILED

- The Git check command in the rules snapshot directory returned `not a git repository`. I read the rules from the files of the isolated snapshot, and checked the state of the sources in the `gray-factory-mcp` repository.

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The requirements of all five tickets are met. There are no required fixes for acceptance.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- The current files `src/GrayFactory.Tracking`, `src/GrayFactory.Tracking.Sqlite`, `tests/GrayFactory.Tracking.Tests` in the `gray-factory-mcp` working copy based on `d700e67`. A scoped `git status --short --untracked-files=all` showed these files outside the index, so I checked their content directly.
- [P2-model](../../../PLANS/P2-model.md), [T0026](../OUT/T0026_20261213-2201_REVIEWER_core_report.md), the tickets and reports T0028–T0032 from `MAIL/CODER/{IN,OUT}`, the [C# profile](../../../../gray-factory/rules/review-csharp.md) of the rules snapshot `9f8a709`.
- Context7 `/dbup/dbup` 6.0.15 for the embedded migrations filter. Context7 `/dapperlib/dapper` for `Query<T>`, parameters and buffering returned the nearest indexed version 2.1.66. I checked version 2.1.100 against the project, the package and the restore log. [DbUp Script Providers](https://github.com/DbUp/DbUp/blob/6.0.15/docs/more-info/script-providers.md) · [Dapper 2.1.100 on NuGet](https://www.nuget.org/packages/Dapper/2.1.100)

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| T0028 — three branches from T0026 | [TrackingStoreFailureTests.cs, line 6](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TrackingStoreFailureTests.cs#L6), [CommandQueue.cs, line 83](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CommandQueue.cs#L83) | The first insert throws the same exception object that the caller receives. The next command finishes successfully. In two tests the conditional write returns `false` and changes the record being read. The full fresh result with the exact `VERSION_CONFLICT` and explanation is checked for both entities. | met |
| T0028 — isolation of the transition trigger | [TransitionTests.cs, line 42](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TransitionTests.cs#L42), [TemporaryDatabase.cs, line 66](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TemporaryDatabase.cs#L66) | All 49 task pairs are compared with the explicit set of the model through the queue and a separate `UPDATE State`. `ignore_check_constraints` is on only on a test connection without a pool, `LeadName` and `Id` are not in `SET`, and on the negative path the message of `Tasks_StateTransition` specifically is checked. The matrix of 25 ticket pairs is kept. | met |
| T0029 — ID protection and allowed updates | [0002_ProtectTaskId.sql](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0002_ProtectTaskId.sql), [DatabaseConstraintTests.cs, line 101](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/DatabaseConstraintTests.cs#L101) | `BEFORE UPDATE` compares `NEW.Id IS NOT OLD.Id` and also fires on a write through `rowid`. The tests use a task without tickets and a free new ID. The SQLite code, the trigger text, preservation of the original record and absence of a record under the new ID are cross-checked. `Id = Id` with a title update goes through. | met |
| T0029 — new database, upgrade and reopening | [SchemaDeploymentTests.cs, line 17](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs#L17), [T0029 log](../../../RUNLOGS/T0029_20261213-2243_CODER_immutable-id_log.txt) | A clean database gets both scripts. In the upgrade scenario DbUp first applies only `0001`, then the test puts a task and a ticket into the database, and the regular `Open` installs `0002`. Full records, the former `0001` journal entry, the presence of the trigger and the invariability of schema, journal and data on reopening are checked. That the original `0001` is the same before and after is confirmed by the CODER log. | met |
| T0030 — correspondence of nine codes | [RejectionCodes.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking/RejectionCodes.cs), [TaskCommandTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TaskCommandTests.cs), [TicketCommandTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TicketCommandTests.cs), [CommandQueueTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/CommandQueueTests.cs) | All calls of `Rejected` pass the code in the branch itself. The literals `INVALID_ARGUMENT`, `NOT_FOUND`, `ROLE_MISMATCH`, `VERSION_CONFLICT`, `CLAIM_REQUIRED`, `NOT_CLAIMABLE`, `INVALID_TRANSITION`, `TICKET_NUMBERS_EXHAUSTED`, `QUEUE_STOPPING` and the corresponding explanations are checked. The conflict before writing and the refusal of the conditional `UPDATE` are covered for both entities. | met |
| T0030 — success, journal and exceptions | [CommandResult.cs, line 9](../../../../gray-factory-mcp/src/GrayFactory.Tracking/CommandResult.cs#L9), [CommandQueueTests.cs, line 38](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/CommandQueueTests.cs#L38) | `Executed` returns `null` in both refusal fields. On a journal failure the tests check preservation of the success or of the refusal code and text plus the original exception in `JournalFailure`. New commands after shutdown get `ObjectDisposedException`, already waiting ones get `QUEUE_STOPPING`. The journal still accepts text. | met |
| T0031 — Dapper and the former storage contract | [SqliteTrackingStore.cs](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs), [SQLite project](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/GrayFactory.Tracking.Sqlite.csproj), [T0031 log](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt) | Dapper 2.1.100 is recorded, Microsoft.Data.Sqlite and DbUp are kept. The FK, WAL and `Pooling=false` settings remained. Typed queries and named parameters replaced the manual column layout and parameter binding. The order, names and types of the fields of positional records agree with the SQLite projections. Explicit conversions of UTC, numbers, roles and states are left. Queries are materialized before the connection is released. Before inserting a ticket the number is needed for the immutable path, and a single writer serializes number allocation and the insert. The match of the 11 former SQL statements is recorded by the CODER comparison. | met |
| T0031 — reading and writing data of different types | [ReadTests.cs, line 63](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs#L63), [SchemaDeploymentTests.cs, line 45](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs#L45) | Rows of the former format, optional `TaskId`, `ExternalId`, `LeadName` and `Outcome`, an empty `Outcome`, roles, states, Cyrillic, UTC with tick precision and a version conflict on a real conditional `UPDATE` were checked. | met |
| T0032 — all tickets of one task | [ITrackingStore.cs, line 18](../../../../gray-factory-mcp/src/GrayFactory.Tracking/ITrackingStore.cs#L18), [SqliteTrackingStore.cs, line 104](../../../../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs#L104), [ReadTests.cs, line 36](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs#L36) | A single filter `TaskId = $taskId`, an explicit `ORDER BY Number ASC`, the shared mapping `TicketRow.ToRecord()`. Both interface implementations are updated. Three temporary tasks give the expected full records of different roles and states, exclude a foreign record and a record with `TaskId = NULL`, cover an empty task. | met |
| Build and the Tracking set | [T0028](../../../RUNLOGS/T0028_20261213-2243_CODER_failure-tests_log.txt) · [T0029](../../../RUNLOGS/T0029_20261213-2243_CODER_immutable-id_log.txt) · [T0030](../../../RUNLOGS/T0030_20261213-2244_CODER_rejection-codes_log.txt) · [T0031](../../../RUNLOGS/T0031_20261213-2245_CODER_dapper_log.txt) · [T0032](../../../RUNLOGS/T0032_20261213-2300_CODER_tickets-by-task_log.txt) | The final builds in all five logs have 0 warnings and 0 errors. The full runs have 47/47, 51/51, 57/57, 59/59 and 60/60 respectively. | met per CODER logs |

### Recommendations

- For the sorting test, check its sensitivity to removing `ORDER BY`. With the current schema `Number` is an `INTEGER PRIMARY KEY`, so a table scan in `rowid` order can give the correct result regardless of insertion order. [ReadTests.cs, line 50](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs#L50) · [SQLite — ROWIDs and the INTEGER PRIMARY KEY](https://sqlite.org/lang_createtable.html#rowid)

### FollowUp

- `UNCHECKED` within the static review — an independent test run, the reaction of the T0032 test to removing `ORDER BY` and writing to one file by several processes bypassing the queue. The conflicting write scenario was checked with a substitute, and the migration was checked on a temporary database per the CODER log.
