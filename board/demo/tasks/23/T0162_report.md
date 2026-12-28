# `T0162` — Server review: task description and links

Role: `REVIEWER`
Task: 
SourceTicket: `MAIL/REVIEWER/IN/T0162_20261222-2337_REVIEWER_task-content-server-review.md`

## Summary

The whole `T0160` diff on top of `255a9ee` and the related code were read. No defects requiring a fix were found.
Nothing found in the code hinders the commit and the migration of databases. This review does not replace the trial on a copy of the live database from the plan.
I did not run trials or a build: `rules/reviewer.md` forbids it, there is no exception from the owner in the materials. The conclusions are made from the code and the logs of `T0160` and `T0158`.
A decision for `LEAD`: a cycle is counted through closed tasks too, so the server will sometimes reject a useful link. Example in `Recommendations`, item 1.
A gap in the tests: a `RELATED` closing a `BLOCKS` chain is not checked. The code works correctly, but the tests will miss a breakage.
A gap in the tests: the `BLOCKS` direction in the text of `link_tasks` is correct but not pinned by a test.
Outside the ticket: the server still issues tickets in a blocked task `NEW`, a block holds only the state change.

## FAILED

none

## BLOCKED

- The trials were not performed: rollback on a failure inside `0005`, a cycle from two separate processes, reading `show_task` during a write. The ticket allows trials, but the role's prohibition stands above the ticket (`rules/common.md`, "Priority and scope"), and `HANDOFF.md:44` says the same. Work can continue with the owner's explicit permission or by a separate `TESTER` ticket.

## OUT_OF_SCOPE

- `src/GrayFactory.Tracking/Commands/GetOrCreateTicket.cs:43` checks only that the task exists. The lead can issue and publish a ticket in a blocked task `NEW`, there will be no refusal. This matches decision 3 of the plan (only `NEW` → `IN_PROGRESS` is held) and the previous behavior. I do not propose changing the code: the draft of the lead's rules already has "do not start it", "and do not issue tickets for it" can be added there.

## APPROVED

The `T0160` changes can be accepted and committed. According to the code, the behavior matches the requirements, the plan's decisions and the `T0158` transition table.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- `git diff` of the working copy on top of `255a9ee` and the new files in `src/GrayFactory.Tracking/`, `src/GrayFactory.Tracking.Sqlite/`, `src/GrayFactory.Mcp.Server/`, `hooks/anti-gravity-hook/`, `tests/`, as well as `README.md`. `board/`, `src/GrayFactory.Board/` and `tests/GrayFactory.Board.Tests/` were not examined.
- The requirements, the plan, the `T0160` ticket and report, the `T0158` report, the rules `review-csharp.md`.
- Others' results: `BUILD/T0160/test.log` (661 of 661), `BUILD/T0160/probe.log`, the `ChecksRun` section of the `T0158` report.
- `BUILD/T0160/mutate.py` temporarily broke the code in the working copy. There are no traces of these breakages in the diff.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Description: limit, trimming, empty text, closed task, `UpdatedAt` and `Journal` | `SetTaskDescription.cs`, `TaskDescription.cs`, `GetOrCreateTask.cs` | Both tools use one check. `UPDATE` changes only `Description`, there is no journal row | met |
| Description for an existing task | `TaskCreationResponse.cs` | `notice` is filled if the stored text differs from the sent one; on a repeat of the same call it is empty | met |
| `T0158` transition table | `ChangeTaskState.cs`, `TaskLinkTests.cs` | A refusal only on `NEW` → `IN_PROGRESS` and only with an unclosed blocking task. The test goes through 13 transitions over 7 states | met |
| Migration on existing data after `0001`–`0004` | `0005_AddTaskDescriptionAndLinks.sql`, `SchemaDeploymentTests.cs`, `probe.log` | The script only adds a column and a table. The test cross-checks all previous columns and rows, the trial on a database from `server-0004` matched | met |
| Rollback on a failure in the middle of the migration | `SqliteTrackingStore.cs:247-272` | All scripts and the version record run in one `BEGIN IMMEDIATE`; on an error the connection is closed without `COMMIT`. There is a failure test for `0004`, the code path is common. Nobody reproduced a failure inside `0005` | met by code, run `UNCHECKED` |
| Cycle and one link per pair under simultaneous writes | `SqliteTrackingStore.cs:232-240`, `LinkTasks.cs`, index `TaskLinks_Pair`, `ConcurrencyTests.cs` | The check and the insert run under one write lock, the second write sees the first. The uniqueness of the pair is held by the database too. The test uses separate stores in one process; the SQLite file lock works between processes too | met by code, two processes `UNCHECKED` |
| Consistency of `show_task` | `SqliteTrackingStore.cs:89-94`, `SqliteTrackingTransaction.cs` | The task, links and neighboring tasks are read by one connection in one transaction. The test will not notice if the transaction is removed | met by code |
| Choosing the `BLOCKS` direction from the text | `ServerOptions.cs`, `TrackingLeadTools.cs` | The example `5 BLOCKS 9` and the descriptions of both arguments say the same and match the code | met |
| Protection of the description from erasure | `ServerOptions.cs`, `ToolCatalogTests.cs` | The text orders to read `show_task` first and warns about losing lines. A test pins this | met |
| Rights, hook, number of tools | `ToolCallFilter.cs`, `PreToolUseHook.cs`, `ToolCatalogTests.cs`, `RoleCheckTests.cs` | 16 tools, a test cross-checks the lists of the hook and the server. The three new tools require `main` | met |
| `list_tasks` response as before | `TaskView.cs`, `TaskContentToolsTests.cs`, `probe.log` | The fields are as before, the response matched `server-0004` | met |
| Extra layers | New types of the diff | There are none. `TaskDetailView` repeats the fields of `TaskView`, but is needed so that the list stays without descriptions | met |
| Rules `review-csharp.md` | The whole diff | No violations found | met |

### Recommendations

1. `src/GrayFactory.Tracking/Commands/LinkTasks.cs:49,65-69` — the cycle is searched over all `BLOCKS`, including through closed tasks.
   - Example: `1` in `NEW`, `2` in `CANCELLED`, `3` in `NEW`; there are `1 BLOCKS 2` and `2 BLOCKS 3`. The call `3 BLOCKS 1` is rejected with the chain `3 BLOCKS 1 BLOCKS 2 BLOCKS 3`.
   - There is no mutual block here: `2` is cancelled and does not hold `3`. So the words of the `T0160` report "such a link would hold nothing" and the comment in line 7 "none of its tasks could ever be started" are wrong for this case.
   - The behavior matches the ticket and the literal ban on a cycle, data is not damaged, there is a workaround: `unlink_tasks`. It does not hinder the commit or the migration.
   - Variants: leave it and fix the comment, or do not run the chain through `DONE` and `CANCELLED`. The second variant changes an approved rule, the owner decides it.
2. `tests/GrayFactory.Tracking.Tests/TaskLinkTests.cs:216-228` — the comment promises "whichever link comes last", but only `BLOCKS` is added last. If `Kind == TaskLinkKind.Blocks &&` is removed in `LinkTasks.cs:49`, the server will start rejecting `3 RELATED 1` with `1 BLOCKS 2 BLOCKS 3`, and the tests, judging by their data, will pass. Add this order as a second case. It does not hinder the commit.
3. `tests/GrayFactory.Mcp.Server.Tests/ToolCatalogTests.cs` — pin the phrase `task 9 cannot be started until task 5` from `link_tasks`, as is already done for `set_task_description`. If the numbers in the text are mixed up, the tests will not notice it, and the lead will set links the other way round. It does not hinder the commit.
4. `src/GrayFactory.Mcp.Server/ServerOptions.cs`, `link_tasks` — `HYPOTHESIS`: the lead sees the kind `BLOCKED_BY` in `show_task` and may pass it to `link_tasks`. The refusal will name `BLOCKS, RELATED`, but will not say to swap the numbers. One phrase about this can be added to the description. It does not hinder the commit.

### FollowUp

- `LEAD`: choose a variant for item 1 and decide whether to do items 2 and 3 before the commit.
- `TESTER` or the assignee of the migration: check the migration on a copy of the lab database before the live database, as written in the plan. The unchecked things can be closed there too: a failure inside `0005` and a cycle from two processes.
