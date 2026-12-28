# `T0037` — Check of the sorting of a task's tickets

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0037_20261213-2322_CODER_ordering-test.md`

## Summary

The test adds an index `(TaskId, Number DESC)` to a temporary SQLite database. With the original query it gets the tickets in the order `[2, 5]`. Without `ORDER BY` in an isolated copy the same records come back in the order `[5, 2]`, and the comparison fails at the first position.

The full Tracking set with the original query passed, 60 of 60 tests. The builds of the original and control variants finished with 0 warnings and 0 errors.

## FAILED

- The negative control gave the expected failure. The only selected test finished with code 1, because the sequence `[5, 2]` differed from the expected `[2, 5]`.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- In the existing T0032 test I added an index with a descending number for a fixed `TaskId`. The test calls `ITrackingStore` and compares full records. The checks of different roles and states, of foreign and unlinked tickets and of an empty task are kept. I cross-checked the index syntax and the work with a multi-column index in Context7 `/websites/sqlite_docs`. [CREATE INDEX](https://www.sqlite.org/lang_createindex.html#descending_indexes) · [SQLite query planning](https://www.sqlite.org/queryplanner.html#searching_and_sorting_with_a_multi_column_index)
- For the negative control I copied 39 source files of the three Tracking projects into `BUILD/T0037/without-order`. The comparison recorded removal of only `ORDER BY Number ASC` in the copy. Both builds inherit the shared settings of `D:/.DEV` and use one SDK and package cache.

## FACTS

### Delivered

- A regression test of the order and a reproduced failure after removing the sorting.
- [Log of builds, runs and the comparison of the changed query](../../../RUNLOGS/T0037_20261213-2322_CODER_ordering-test_log.txt).

### Files

- In [ReadTests.cs](../../../../gray-factory-mcp/tests/GrayFactory.Tracking.Tests/ReadTests.cs) I added creation of the index in the temporary database of one test.
- The control query is in the copy under `BUILD/T0037/without-order`. The difference between it and the original query is saved in the log.

### ChecksRun

- SDK 10.0.405. `dotnet build` with `-warnaserror` for the original and control projects passed with 0 warnings, 0 errors and code 0 in both builds.
- `dotnet test --no-build` of the original project. 60 passed, 0 skipped, 0 failed, exit code 0. A separate run of the changed test also passed.
- `dotnet test --no-build` with the same filter in the control copy. 1 test, 1 expected failure, exit code 1. The log contains both sequences of full records.

## JUDGMENT

### IssuesAndRisks

- The sensitivity of the negative control is confirmed on the SQLite version used, with the test index and the current query plan. Other SQLite versions may choose a different plan.

### FollowUp

none
