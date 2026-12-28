# `T0145` — One database read per board poll

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0145_20261216-1913_CODER_board-db-reads.md`

## Summary

- The board poll now reads the database with one method `ReadSnapshot()`: one connection, one reading transaction, three queries (tasks, tickets, last activities). The number of connections does not depend on the number of tasks: it was 1+7+5+N (81 on LoadGen), now 1.
- The `/api/board` response did not change: on copies of the synthetic databases 5182 and 5180 the responses before and after match byte for byte (with a fixed `generatedAt` and `databasePath` brought to a common form).
- `BoardSnapshotReader.Read` on a LoadGen-size database (68 tasks, 826 tickets): median 98.6–102.8 ms before, 13.1–15.4 ms after (about 7 times faster). On a 5180-size database (17 tasks, 143 tickets): 38–39 ms before, 4.2–4.9 ms after.
- All tests pass (547), no build warnings, `git diff --check` without errors.
- Not done: nothing from the assignment remains. The whole HTTP response time was not measured (only `Read()` was measured).

## FAILED

- The first `cmp` comparison of responses showed a difference at character 76. Cause: the response has `databasePath`, and the databases before and after lie in files with different names. After replacing the file name with a common one the responses matched. The code has nothing to do with it.
- Edits from Python and `sed -i` at first changed line endings in `SqliteTrackingStore.cs` and `TrackingSnapshot.cs` (they became LF with a CRLF working copy). Fixed, `git diff --check` is clean. The content did not change.

## BLOCKED

none

## OUT_OF_SCOPE

- The method `ListTicketsByTask` remained in `ITrackingReader`: an MCP server tool (`TrackingReadTools`) and tests use it. I did not remove it.
- In my measurement `links=0` on the 5180 database, because the common file root (`BUILD/T0143/fake-root`) contains copies only for 5182 paths. For 5180 the "links" part is not measured (`UNCHECKED`), on 5182 the links are warm and counted.
- I did not touch the T0146 files in the working copy.

## IMPLEMENTED

- New method `ITrackingReader.ReadSnapshot()` and type `TrackingSnapshot(Tasks, Tickets, Activities)`: all tasks by `Id`, all tickets by `Number`, last activities. It replaced `ReadLastActivities()`: after the edit only tests needed it, so it was removed, the tests were moved to the new method (per the spec).
- `SqliteTrackingStore.ReadSnapshot()`: one connection and a deferred transaction (`BeginTransaction(deferred: true)`): in WAL mode it takes the state on the first query, takes no write lock and does not disturb writers. As a bonus all three parts are consistent with each other. The board still only reads, the schema did not change, `Pooling` was not touched.
- `BoardSnapshotReader.Read`: instead of 13 + N calls one `ReadSnapshot()`. `ticketsByTask` is assembled from the read tickets (`ToLookup` by `TaskId`): every task has an entry, a task without tickets has an empty list, numbers ascending, as before. Chosen instead of one combined SQL query, it is simpler and gives the same result.
- Tests: `Snapshot_lists_the_tickets_of_every_task` is extended with a task without tickets and a check of the number of keys (passed on the old code, that is, pins the previous response); new `ReadSnapshot_ReturnsTasksOfAllStatesAndTicketsOfAllStatesInNumberOrder`; two activity tests and checks in `SchemaDeploymentTests` are moved to `ReadSnapshot().Activities`. Sensitivity check: a temporary replacement of `ORDER BY Number` with `DESC` in the tickets query fails the new test, the edit was returned.
- README: one sentence saying that the board poll is one call and one connection.

## FACTS

### Delivered

- Measurements before and after and the response comparison: `RUNLOGS/T0145-bench.txt`.
- Test log: `RUNLOGS/T0145-tests.log`.

Time of `BoardSnapshotReader.Read()`, warm link cache, 3 runs of 200 calls, median, ms (the analyst's T0143 synthetic databases, file root `BUILD/T0143/fake-root`, release):

| Database | Before (`e87e107`) | After |
|---|---|---|
| 5182 (68 tasks, 826 tickets) | 98.6 / 102.5 / 102.8 | 14.3 / 13.1 / 15.4 |
| 5180 (17 tasks, 143 tickets) | 38.0 / 38.7 / 38.5 | 4.9 / 4.6 / 4.2 |

CPU time per call on 5182: about 104 ms before, 13–19 ms after. The spread after is larger (p90 up to 24 ms), the machine was not alone.

### Files

- `../gray-factory-mcp/src/GrayFactory.Tracking/Model/TrackingSnapshot.cs` — created.
- `../gray-factory-mcp/src/GrayFactory.Tracking/Storage/ITrackingReader.cs` — `ReadLastActivities` replaced with `ReadSnapshot`.
- `../gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — `ReadSnapshot` instead of `ReadLastActivities`.
- `../gray-factory-mcp/src/GrayFactory.Board/BoardSnapshotReader.cs` — one read, `ticketsByTask` from tickets.
- `../gray-factory-mcp/README.md` — one sentence (the place was reread before the edit).
- `../gray-factory-mcp/tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs`, `tests/GrayFactory.Tracking.Tests/ReadTests.cs`, `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs` — tests.
- `BUILD/T0145/` — the test instance (`harness/`, database copies `db/`, builds `out-before/`, `out-after/`, responses `snapshot-before-*.json`, `snapshot-after-*.json`, `src-before/` from `git archive e87e107`).

### ChecksRun

- `dotnet test -c Release` on the whole solution, `NUGET_PACKAGES=runtime/BUILD/nuget`, `--artifacts-path BUILD/T0145/artifacts` (after LEAD's request because of the parallel T0146 work): 60 + 37 + 99 + 106 + 245 tests, 0 failed, 0 warnings. Expected failure before the edit: the Tracking tests did not compile without `ReadSnapshot`, the Board tests on the old code already passed (106).
- Response comparison: the test instance `BUILD/T0145/harness` (`dump`, fixed `generatedAt`) on copies of `synth-5182.db` and `synth-5180.db`, before — code `e87e107`, after — working copy; `cmp` after replacing the database name: both match.
- `git -C ../gray-factory-mcp diff --check` — no errors (only a Git warning about line endings in README).
- Number of connections: visible from the code, `ReadSnapshot` opens one connection through `OpenConnection()`; I did not attach a separate access counter.

## JUDGMENT

### IssuesAndRisks

- Measurements on synthetic databases and a shared machine, so the numbers are indicative. Not measured on real `state.db` (opening is forbidden).
- The transaction is a reading one: on a very large database a long read holds the WAL snapshot and does not let the checkpoint advance, but the poll is short (milliseconds).
- The HTTP response is checked through `BoardSnapshotReader`, not through a live host; the behavior of `/api/board` is covered by Board tests (106 passed).

### FollowUp

- `TESTER` or `LEAD`: if desired, compare the response time of the live board on LoadGen before and after the rollout.
