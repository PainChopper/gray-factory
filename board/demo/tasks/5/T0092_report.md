# `T0092` — Importing the old index creates tasks

Role: `CODER`
Task: `5`
SourceTicket: `MAIL/CODER/IN/T0092_20261215-0256_CODER_import-tasks.md`

## Summary

- The `--import-index` mode now creates one task for each distinct non-empty value of `<Task>` and links tickets to it. Tasks and tickets are written in one transaction.
- Trial import of the LoadGen index: code 0, 826 tickets, next T8421, 188 tasks created. A separate count of distinct titles in the index gives the same 188.
- Release build: 0 warnings, 0 errors. Tracking.Tests 171/171, Mcp.Server.Tests 80/80.
- Discrepancy with the ticket: "The value `-` ... as the parsing already understands them" is wrong, the parsing did not handle `-` (it is an ordinary title). Rule 1 is implemented in the importer: `-` and an empty field mean "no task". The LoadGen index has no `-` value, this does not affect the trial import.
- Nothing was committed or published, the schema, MCP tools, packages and board files were not touched.

## FAILED

- The first run of `GrayFactory.Mcp.Server.Tests` after the changes failed on `ServerStartupTests.Start_ImportIndex_...`: the test expected the old output without the line about tasks. The test is outside the list in the ticket but in the allowed directory. Updated it: now the record has a task, the line `Created 1 tasks.` and the task title of the ticket are checked. After this all tests pass.
- At first the test `Import_TwoTicketsNotClosedWithOneName...` did not compile (`Assert.Equal(bool, bool, string)` does not exist); replaced it with `Assert.True(accepted == result.IsImported, message)`.

## BLOCKED

none

## OUT_OF_SCOPE

- The parser does not understand `-` as "no task", although the ticket and possibly the format documentation count on it. For now this is closed in the importer (`HasTask`); if `-` should be part of the parsing, it is logical to move it there.

## IMPLEMENTED

- `TicketIndexImporter`: grouping of records by the exact value of `<Task>` (ordinal comparison, the framing backticks are removed by the parsing); `-` and empty — no task (rule 1). Task: title is the field value, `ExternalId` and `ClaimedInSessionId` are empty (2); `IN_PROGRESS` if there is a `NEW`/`IN_PROGRESS` ticket, otherwise `DONE` (3); `CreatedAt` is the minimum over the tickets, `UpdatedAt` is the import time (4); number order by `CreatedAt`, then by the lowest ticket number (5); one journal line `CREATED` without a session per task, a ticket stores the task number (6); everything in one transaction, tasks are inserted before tickets (7).
- The uniqueness check of open names is now by the pair (task, name); the message for a task is supplemented with ` in the task '<title>'` (8). For tickets without a task, the message is as before.
- `IndexImportResult`: `TicketsWithTask` removed, `TasksCreated` added.
- `IndexImportRun`: the line "the tickets were stored without it" removed; `Created N tasks.` is always printed.
- Type comments and the README section "Importing the old ticket index" are updated; mentions that tasks are not loaded are removed.
- Tests (they check the written data: tasks, `TaskId` of tickets, journal lines):
  - rule 1: `Import_TaskFields_CreateOneTaskPerDifferentNonEmptyValue...` (case, spaces, backticks, `-`, empty, old form);
  - rules 2, 4: `Import_Task_HasTheTitleNoExternalId...`;
  - rule 3: `Import_Task_IsInProgressWhileAnyTicketIsNotClosed...` (5 cases);
  - rule 5: `Import_Tasks_AreNumberedByCreationTimeThenByTheLowestTicketNumber`;
  - rule 6: `Import_TasksAndTickets_WriteOneCreationLineEachTasksFirst`;
  - rule 7: `Import_WriteFailsHalfWay_StoresNothing` now with a task, `AssertDatabaseEmpty` checks tasks too, it is also used in all rejection tests;
  - rule 8: `Import_TwoTicketsNotClosedWithOneName_AreRejectedOnlyInOneTaskOrWithoutATask` (4 cases);
  - existing tests updated for `TasksCreated` and ticket linking; output tests updated.
- Test sensitivity check: temporarily broke the order (removed `ThenBy`), inverted the task state and the task `CreatedAt` — 8 tests of rules 3, 4, 5, 6 failed; the change was reverted, all tests green.

## FACTS

### Delivered

- Import of tasks from `<Task>` in `TicketIndexImporter`, the command result and output, tests, README.
- Trial database: `BUILD/T0092/loadgen.db`.

### Files

All paths are relative to `gray-factory-mcp/`.

- `src/GrayFactory.Tracking/TicketIndexImporter.cs` — changed (tasks, linking, uniqueness by task).
- `src/GrayFactory.Tracking/IndexImportResult.cs` — changed (`TasksCreated` instead of `TicketsWithTask`).
- `src/GrayFactory.Mcp.Server/IndexImportRun.cs` — changed (output).
- `tests/GrayFactory.Tracking.Tests/TicketIndexImporterTests.cs` — changed.
- `tests/GrayFactory.Mcp.Server.Tests/IndexImportRunTests.cs`, `tests/GrayFactory.Mcp.Server.Tests/ServerStartupTests.cs` — changed.
- `README.md` — the section "Importing the old ticket index" changed.
- The working copy was unclean before the start: the changes in `board/` and `src/GrayFactory.Board/`, `tests/GrayFactory.Board.Tests/` are not mine, not touched.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (`NUGET_PACKAGES=runtime/BUILD/nuget/`): code 0, 0 warnings, 0 errors.
- `dotnet test` Release: `GrayFactory.Tracking.Tests` 171 of 171, `GrayFactory.Mcp.Server.Tests` 80 of 80.
- Before the implementation the new tests failed on assertions (13 tests), not on a compile error.
- Trial import:
  ```
  GrayFactory.Mcp.Server.exe --runtime-root D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime --db runtime/BUILD/T0092/loadgen.db --import-index D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/BUILD/00_STATE.import.md
  Imported 826 tickets. The highest number is T8420; the next ticket will be T8421.
  Created 188 tasks.
  ```
  Code 0.
- Cross-check of the number of tasks: a separate Python script over the same index (the `<Task>` field, without backticks, non-empty and not `-`, exact comparison) gives 826 records and 188 distinct titles. The database has 188 tasks, all `DONE` (the index has no open tickets), 825 tickets out of 826 with a task (one record of the old form without a task, T8420), 188 journal lines `TASK` and 826 `TICKET`, task numbers go in non-decreasing `CreatedAt`, there are no open tickets with a task. The database was opened read-only.
- `state.db*` in `ingestion-lab-agents-runtime`: before and after the command one file `state.db`, 536576 bytes, modified 2026-12-15 02:53:46, that is earlier than the run of the command (the command ran about 03:01); there are no `-wal` and `-shm`. The command did not change the file, `--db` was specified.
- `git -C ../gray-factory-mcp status --short`: of the new changes, only the seven files from the `WriteAllowlist` (above); the rest are earlier board changes.

## JUDGMENT

### IssuesAndRisks

- The output line `Created N tasks.` is always printed, including `Created 0 tasks.`; the ticket did not fix the wording, I chose the simplest option.
- If the working index turns out to have open tickets with the same name in different tasks, this is now allowed (the schema requires it); before, such an index was rejected.
- The name `Import_Task...` and the message texts are in English, like the rest of the product code.

### FollowUp

- `LEAD`: decide whether to move the handling of `-` into the parsing (see `OUT_OF_SCOPE`), and whether to run an independent check (`TESTER`/`REVIEWER`) on `BUILD/T0092/loadgen.db`, including how the board shows the loaded tasks.
