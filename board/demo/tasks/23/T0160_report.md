# `T0160` — Task description and links: core, database, server, hook

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0160_20261222-2326_CODER_task-content-server.md`

## Summary

A description and `BLOCKS` and `RELATED` links are added to tasks: migration `0005`, three new tools, a new refusal `BLOCKED_BY_TASK`, the list of names in the Antigravity hook, `README.md`.
Build: 0 errors, 0 warnings. All 661 .NET tests pass.
The built server over MCP: the second task does not start until the first is `DONE`, including when the first is in `IN_REVIEW`; then it starts.
A database created by the installed `server-0004` kept all previous rows after the migration; there are no descriptions or links in it.
There are 16 tools. The `list_tasks` response on the same database matched the `server-0004` response.
There is no commit, live databases were not opened.
For LEAD: a `notice` field appeared in the `get_or_create_task` response, I chose its name.
Not checked: operation in a live chat of Claude Code, Codex and Antigravity; migration on copies of live databases.

## FAILED

- The first attempt to make the edits with a script stopped on a file with CRLF line endings, and the build failed on missing methods. The script was fixed, the remaining edits made, the next build passed.
- The tests were written before the code but did not compile before it appeared, so there was no "red" run on the previous behavior. Instead I temporarily broke the code (see `ChecksRun`).

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Migration `0005`** adds `Tasks.Description` and the table `TaskLinks` per the `T0158` draft. Checked by a test and on a database from `server-0004`.
- **Description.** An optional `description` in `get_or_create_task` and a new `set_task_description`. Up to 2000 characters after trimming spaces at the edges; empty and too long are rejected by both tools. For a closed task the text does not change, `UpdatedAt` and `Journal` are not touched.
- **Description for an already existing task.** The response contains `notice`: the text is not written, `set_task_description` is needed. If the task already has exactly this text (a repeated call), `notice` is empty.
- **Links.** `link_tasks` and `unlink_tasks` per the `T0158` table of cases. A refusal on a cycle shows the chain: `3 BLOCKS 1 BLOCKS 2 BLOCKS 3`. The check runs in the write transaction.
- **A counter block** (`2 BLOCKS 1` when `1 BLOCKS 2` already exists) is rejected as a second link on the pair. The response names the existing link, not a cycle: so it is in the `T0158` table.
- **Task start.** `change_task_state` answers `BLOCKED_BY_TASK` only on `NEW` → `IN_PROGRESS` and names the number, title and state of every unclosed blocking task.
- **`show_task`** returns `record.description` and next to it `links` (`kind`: `BLOCKED_BY`, `BLOCKS`, `RELATED`; `taskId`, `title`, `state`). `link_tasks` and `unlink_tasks` answer the same way.
- **`list_tasks`, `change_task_state`, `rename_task`** return a task with the previous fields, without a description.
- **For the board:** the core snapshot `TrackingSnapshot` contains `TaskRecord.Description` and `TaskLinks`, read in one transaction with the tasks. The `GrayFactory.Board` project was not changed.
- **The Antigravity hook** knows the three new names; an existing test checks the match with the server's list.
- **Documentation.** `README.md` and the comment in `TrackingCommand.cs`: the commands that do not write a journal row are now named.

## FACTS

### Delivered

- The `gray-factory-mcp` working copy with changes on top of `255a9ee`, without a commit.

### Files

Paths from `gray-factory-mcp/`.

- `src/GrayFactory.Tracking.Sqlite/` — created `Scripts/0005_AddTaskDescriptionAndLinks.sql`, `TaskLinkRow.cs`; changed `SqliteTrackingStore.cs`, `SqliteTrackingTransaction.cs`, `TaskRow.cs`.
- `src/GrayFactory.Tracking/Commands/` — created `SetTaskDescription.cs`, `LinkTasks.cs`, `UnlinkTasks.cs`; changed `ChangeTaskState.cs`, `GetOrCreateTask.cs`, `RejectionCodes.cs`, `TrackingCommand.cs`.
- `src/GrayFactory.Tracking/Model/` — created `TaskLink.cs`, `TaskLinkKind.cs`, `LinkedTask.cs`, `TaskWithLinks.cs`, `TaskDescription.cs`; changed `ModelNames.cs`, `TaskRecord.cs`, `TrackingSnapshot.cs`.
- `src/GrayFactory.Tracking/Storage/` — changed `ITrackingReader.cs`, `ITrackingTransaction.cs`.
- `src/GrayFactory.Mcp.Server/` — created `TaskDetailView.cs`, `TaskLinkView.cs`, `TaskWithLinksResponse.cs`, `TaskCreationResponse.cs`; changed `ServerOptions.cs`, `TrackingLeadTools.cs`, `TrackingReadTools.cs`, `ModelArguments.cs`.
- `hooks/anti-gravity-hook/PreToolUseHook.cs`, `README.md` — changed.
- `tests/GrayFactory.Tracking.Tests/` — created `TaskLinkTests.cs`, `TaskDescriptionTests.cs`; changed `SchemaDeploymentTests.cs`, `ConcurrencyTests.cs`, `DatabaseConstraintTests.cs`.
- `tests/GrayFactory.Mcp.Server.Tests/` — created `TaskContentToolsTests.cs`; changed `ToolCatalogTests.cs`, `RoleCheckTests.cs`, `TrackingToolsTests.cs`.
- `board/src/` — the working copy has someone else's changes that appeared during my work (by time and content this is `T0161`). I did not touch them.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release --no-incremental` → 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` → core 321, server 116, board 126, Antigravity hook 61, Claude/Codex hook 37; no failures or skips.
- Covered by tests:
  - migration from `0004` with a cross-check of all previous columns and rows;
  - 13 allowed transitions of the second task under each of the 7 states of the blocking one;
  - a link to itself, a counter link, a cycle of 3 and 5 tasks, a cycle through `RELATED`;
  - simultaneous writing of 2 and 4 links of one cycle from separate stores, 10 times each: exactly one rejected every time;
  - a repeated link, another link on the pair, removal, description of a closed task;
  - `LEAD_REQUIRED` for a subagent and for a call without the hook mark on the three new tools.
- Deliberate breakages of the code, the original bytes restored after each. The number of failed tests is in brackets:
  - set A (5): `IN_REVIEW` counts as closing, `RELATED` takes part in the cycle, a closed task accepts a description, `notice` is not issued;
  - set B (6): the block also holds continuation, there is no cycle check.
- `python BUILD/T0160/probe.py`, the server from `bin/Release`, temporary databases:
  - 16 tools; links 1 → 2 → 3; a cycle and a link to itself rejected;
  - the start of task 2 rejected with task 1 in `NEW` and in `IN_REVIEW`, allowed after `DONE`;
  - a subagent got `LEAD_REQUIRED` on the three new tools;
  - a database from `server-0004` (2 tasks, 2 tickets, 5 journal rows): the rows are the same, 0 descriptions, 0 links, `integrity_check` = `ok`, `foreign_key_check` empty;
  - `list_tasks` of the new server on this database, already with a description and a link, equals the `server-0004` response; the response schema is the same;
  - no processes of mine remained. The temporary databases are deleted.

## JUDGMENT

### IssuesAndRisks

- The 2000 limit is counted in UTF-16 units: an emoji takes two characters.
- A cycle is checked over all `BLOCKS` links, including through closed tasks. Such a link would hold nothing, but the server will reject it; an extra link can be removed with `unlink_tasks`.
- A board build from this working copy will not open a database without `0005` and will exit with code 2. That is how the schema check works, so the server has to be migrated before the board.

### FollowUp

- `REVIEWER`: check the `T0160` changes, separating them from `board/src/` (`T0161`).
- `CODER` of the board host: take `Description` and `TaskLinks` from `TrackingSnapshot`.
- `LEAD`: confirm the field name `notice`; when migrating projects also deploy the new Antigravity hook, otherwise the three new tools there will get `LEAD_REQUIRED`.
