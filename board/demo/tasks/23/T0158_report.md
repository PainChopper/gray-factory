# `T0158` — Task description and links: database, server, migration

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0158_20261222-2245_ANALYST_task-description-links-server.md`

## Summary

All questions of part "A" have an answer. The conclusions are based on code `255a9ee` and a trial on temporary databases with the installed `server-0004` and `board-0004`. Code, live databases and installed builds are not changed.

- **Description:** a column `Tasks.Description`, up to 2000 characters, a new tool `set_task_description` replaces the whole text. Old tasks stay empty.
- **Links:** a table `TaskLinks`, one link per pair of tasks, tools `link_tasks` and `unlink_tasks`. The server rejects a link to itself and a cycle, including under simultaneous calls.
- **"Blocks":** the server refuses only the start of work (`NEW` → `IN_PROGRESS`) until the blocking task is closed. It does not change the state itself. Accept the owner's first proposal.
- **A cancelled blocking task** does not hold back the start, the board sees its state `CANCELLED`. Accept the second proposal.
- **Consequence for the owner:** a task in `IN_REVIEW` is not closed yet, so the next one waits for the owner's acceptance.
- **Migration `0005`** only adds a column and a table. In the trial the previous rows did not change.
- **Old processes:** already running `server-0004` and `board-0004` work after the migration, but the old server does not observe the link: it started a blocked task. Started anew, they exit with code 2.
- **Risk:** the server returns Cyrillic in the response text as `\u0416`, which makes a description about 6 times longer. What the model sees of the response is not checked.
- **The owner's decisions** (five) are listed in `FollowUp`.

## FAILED

- The first build of the trial did not pass: the common analyzer rules from the parent folder affected it. I turned them off inside `BUILD/T0158/probe/`, the second build and the trial passed.

## BLOCKED

none

## OUT_OF_SCOPE

- Tool responses and the call journal write Cyrillic as `\uXXXX` (`CallJournal.cs:41`, trial). This already affects the current titles. I propose returning normal letters: responses will get shorter and the journal will be readable.
- `TrackingCommand.cs:21-22` says that every change writes exactly one row to `Journal`. `rename_task` does not write it (`RenameTask.cs:7-9`). Fix the comment together with this work.

## CONCLUSIVE

### 1. Description

**Store it in a column `Tasks.Description`.** The board and the server already read the whole task row (`TaskRow.cs:16-19`), and the lead writes only through tools. A file in `RUNTIME_ROOT` is rejected: it would need a path, a file check and a second data source for the board, and the requirements do not ask for that.

| Question | Recommendation | Reason |
|---|---|---|
| Limit | 2000 characters, checked by the core, not the schema | "A few lines". A limit in the schema can only be changed by rebuilding the table |
| Append or replace | Replace as a whole | Appending does not let you fix a mistake. The lead reads the text through `show_task` and sends a new one |
| Empty text | `INVALID_ARGUMENT`, as for the title | There is no requirement to erase a description |
| Closed task | Refusal `INVALID_ARGUMENT` | "Invent nothing after the fact": the readiness condition does not change after acceptance |
| `UpdatedAt` | Do not change | The board computes the age from it (`RenameTask.cs:6-7`) |
| History | Only the call journal `calls/`: full text, time, client | See below |

A row in `Journal` is rejected for two reasons. The events are limited by the schema (`0001_CreateSchema.sql:57`), a table rebuild is needed. Besides, the board takes the last journal row as "who moved the task" (`SqliteTrackingStore.cs:176-184`, `BoardTask.cs:32-33`), and a description edit would replace that icon.

### 2. Links

```sql
ALTER TABLE Tasks ADD COLUMN Description TEXT NULL CHECK (Description IS NULL OR Description <> '');
CREATE TABLE TaskLinks (
    Kind TEXT NOT NULL CHECK (Kind IN ('BLOCKS', 'RELATED')),
    FromTaskId INTEGER NOT NULL REFERENCES Tasks (Id),
    ToTaskId INTEGER NOT NULL REFERENCES Tasks (Id),
    CHECK (FromTaskId <> ToTaskId),
    CHECK (Kind <> 'RELATED' OR FromTaskId < ToTaskId)
);
CREATE UNIQUE INDEX TaskLinks_Pair ON TaskLinks (min(FromTaskId, ToTaskId), max(FromTaskId, ToTaskId));
```

| Case | Behavior |
|---|---|
| Direction | `BLOCKS`: `From` blocks `To`. `RELATED` has no direction, the smaller number is stored first |
| The same link once more | Success, nothing is written |
| The pair already has another link or a reverse block | `INVALID_ARGUMENT` naming the existing link; `unlink_tasks` first. "Blocks" already says the tasks are related, a second link is not needed |
| With itself, a cycle | `INVALID_ARGUMENT`, for a cycle with the chain of numbers |
| A cycle under simultaneous calls | The check runs in the same write transaction (`SqliteTrackingStore.cs:222-230`), the second call sees the first one's link |
| One of the tasks is closed | Allowed, no separate rule is needed: a closed blocking task holds nothing |
| The second task is already started | Allowed, the state does not change |
| A wrong link | `unlink_tasks` deletes the row, a trace remains in `calls/` |

Do not store who created a link and when in the table: the requirements do not ask to show it, and the call journal knows it.

**`#16`, "continuation of task #…":** "related" covers it. What exactly is continued is written as a line in the description, the order is visible from the numbers. A third kind of link is not needed.

### 3. "Blocks" and states

"Cannot be started" and "a link does not change the state" do not contradict each other: refusing a transition does not change the state. Only storing the link is not enough, then the requirement "cannot be started" is not met. A warning is rejected: the task will still end up started.

| Transition of the second task | Blocking one is open (`NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `IN_REVIEW`) | Blocking one `DONE` | Blocking one `CANCELLED` |
|---|---|---|---|
| `NEW` → `IN_PROGRESS` | **Refusal `BLOCKED_BY_TASK`** with numbers, titles and states | Allowed | Allowed |
| `NEW` → `CANCELLED` | Allowed | Allowed | Allowed |
| `IN_PROGRESS` → `PAUSED`, `BLOCKED`, `IN_REVIEW`, `CANCELLED` | Allowed | Allowed | Allowed |
| `PAUSED`, `BLOCKED` → `IN_PROGRESS` | Allowed: it is a continuation, not a start | Allowed | Allowed |
| `IN_REVIEW` → `IN_PROGRESS` | Allowed, otherwise the owner cannot return the work for rework | Allowed | Allowed |
| `IN_REVIEW` → `DONE` | Allowed | Allowed | Allowed |

With several blocking tasks the refusal applies while at least one is open. The other transitions are forbidden already (`TransitionRules.cs:9-16`).

- **The proposal "a link does not change the state" — accept.** `NEW` → `BLOCKED` is already forbidden, so a waiting task stays `NEW`, and `BLOCKED` means an external obstacle for a started one. An example against automation: a task stands in `BLOCKED` because of an external service, the blocking task closed, and the automation would wrongly return it to work.
- **The proposal about cancellation — accept.** "Closed" in the product already means `DONE` or `CANCELLED` (`0001_CreateSchema.sql:20-21`). An example where care is needed: `#5` "New format" is cancelled, `#6` "Move to the new format" lost its meaning. The server will let `#6` start, so the "cancelled" marker matters.
- **Return and reopening.** From `IN_REVIEW` the blocking task goes back to work, it is open all this time and holds the second one. There is no way out of `DONE` and `CANCELLED`, so a gray link will not turn red again.
- **A new refusal code is needed.** If `INVALID_TRANSITION` is returned, the lead, following `lead.md:54`, will decide that the task is no longer `NEW` and another chat took it.

### 4. Tools

| Tool | Change |
|---|---|
| `get_or_create_task` | Optional `description`, stored only on creation, like `externalId`. An existing task is returned as is |
| `set_task_description` (`taskId`, `description`) | New. Refusals: `INVALID_ARGUMENT`, `NOT_FOUND`, `LEAD_REQUIRED` |
| `link_tasks` (`taskId`, `kind`, `otherTaskId`) | New, reads like a phrase: `5 BLOCKS 9`. The same refusals |
| `unlink_tasks` (`taskId`, `otherTaskId`) | New, the order of the numbers does not matter. `NOT_FOUND` if there is no link |
| `change_task_state` | New refusal `BLOCKED_BY_TASK` |
| `show_task` | `description` is added to `record`, next to it `links`: the view from this task's point (`BLOCKED_BY`, `BLOCKS`, `RELATED`), number, title, state. `link_tasks` and `unlink_tasks` answer the same way |
| `list_tasks` | Without descriptions and links, the response is as before. Now it shares `TaskView` with `show_task` (`TrackingReadTools.cs:84-98`), a separate type is needed |

Why not extend `list_tasks`: on 68 tasks the response took 90 KB, and with texts of 1000 letters — 975 KB.

In total 16 tools instead of 13. One common `update_task` is rejected: it changes the contract of `rename_task` with no benefit for the requirements.

**Hooks.** New modifying tools are protected by themselves: the server checks any tool without the "read only" mark (`ToolCallFilter.cs:32`). The Claude Code and Codex hook catches them by a name pattern (`README.md`, section "Agent hooks"), it does not need changing. In the Antigravity hook the list of names is hardcoded (`PreToolUseHook.cs:31-47`): it has to be extended and deployed, otherwise the lead in Antigravity will get `LEAD_REQUIRED` on the three new tools.

### 5. Migration, old builds, rollback

The order for each project: the lab, then LoadGen, then cryptan-one.

1. Once: deploy `server-0005/`, `board-0005/` and the new Antigravity hook.
2. Take a copy of the database with `VACUUM INTO`, check `integrity_check`.
3. Run `server-0005` on a second copy and cross-check: the previous columns and rows are the same, `Description` is empty everywhere, `TaskLinks` is empty.
4. Run `server-0005` on the live database once with closed input, repeat the cross-check.
5. Switch the connection settings to `server-0005`, restart the board from `board-0005`.
6. Reopen the project's chats: until then the old server without link checks works in them.

| Old build | After the migration |
|---|---|
| `server-0004`, already running | Reads and writes, does not damage the description. No new tools, does not observe "blocks" |
| `board-0004`, already running | Shows tasks without description and links |
| `server-0004` or `board-0004`, started anew | Code 2, a message about a newer schema, the database does not change |

**Rollback.** Stop the processes on the database, set aside the current `state.db`, `-wal`, `-shm`, restore the copy, the previous settings and board. Records made after the migration are lost. If the database is intact and the error is in the program, it is better to fix and replace the `server-0005` build.

Row `0005` must not be deleted from `SchemaVersions`: the old server will open, but a repeated migration will fail with `duplicate column name: Description`.

### 6. Contract for the board

- Add `description: string | null` to `tasks[]`.
- Add at the top level `taskLinks: [{ kind: "BLOCKS" | "RELATED", fromTaskId, toTaskId }]`. The name `links` is already taken by links between tickets (`BoardSnapshot.cs:9-16`).
- The page derives the color and the "cancelled" marker from the `state` of the tasks: the snapshot has tasks of all states. Separate fields are not needed.
- Read the links in the same transaction as the tasks (`SqliteTrackingStore.cs:174-215`).

Return the description in the common snapshot. A separate request is rejected: it adds a route and a loading state, and the trial showed no gain in time.

| 68 tasks, 826 tickets | Response | Median |
|---|---|---|
| Without descriptions | 689 KB | 22.9 ms |
| 500 letters in each task | 757 KB (+10 %) | 29.4 ms |
| 1000 letters each | 825 KB (+20 %) | 26.3 ms |
| 2000 letters each | 961 KB (+39 %) | 26.6 ms |

In practice the growth is smaller: old tasks stay without a description.

### 7. Volume of work

| Part | What changes | Depends on |
|---|---|---|
| 1. `CODER`: core, database, server, Antigravity hook | Script `0005`; `TaskRow`, `SqliteTrackingStore`, `SqliteTrackingTransaction`; `TaskRecord`, `ModelNames`, `TrackingSnapshot`, storage interfaces; `GetOrCreateTask`, `ChangeTaskState`, `RejectionCodes` and three new commands; `TrackingLeadTools`, `TrackingReadTools`, `ServerOptions`, `ModelArguments`, `TaskView`; `PreToolUseHook.cs`; `README.md` | The owner's decisions |
| 2. `CODER`: board | `BoardTask`, `BoardSnapshot`, `BoardSnapshotReader`; the page per `T0159` | Part 1 |
| 3. `CODER`: deployment | Three projects in the order above, `DOCS/connections.md` | Acceptance of 1 and 2 |

Tests of part 1: `SchemaDeploymentTests` (migration from `0004`, the full list of scripts), `TaskCommandTests` (transition table), `ConcurrencyTests` (cycle), `ReadTests`, `ToolCatalogTests` (13 → 16), `RoleCheckTests`, `TrackingToolsTests`, `AntiGravityHookTests`. Tests of part 2: `BoardSnapshotTests`, `BoardStartupTests`.

Do not split part 1 between two assignees: the description and the links change the same files and one migration script. A `REVIEWER` is needed between parts 1 and 2.

## INCONCLUSIVE

- **How much the description will take up for the model.** The server puts the response twice: as text with `\uXXXX` and as a structure. One Russian letter costs 13 bytes across both forms. Which of them the client shows to the model is not checked (`UNCHECKED`). A check in a live chat is needed, it will affect the 2000-character limit.

## FACTS

### Delivered

Recommendations for every question, a draft migration, a transition table, the migration and rollback order, the contract for the board, the split of the work.

### ChecksRun

Trial `python probe.py` (36 s) and `python probe2.py`. The databases were created by the installed `server-0004`. The migration was run by a separate small program with the same DbUp 6.0.4 and the same connection settings as in `SqliteTrackingStore.cs`.

- Migration `0004` → `0005` with the old server and board running: success, the previous `Tasks` columns, all `Tickets` and `Journal` are the same, `Description` is empty in 4 of 4, `integrity_check` = `ok`, `foreign_key_check` is empty. A repeated run applied nothing.
- The running old server: `show_task` and `rename_task` work, the description survived. Task 2, blocked by open task 1, it moved to `IN_PROGRESS`.
- The running old board responds, there is no `description` field.
- A new start of `server-0004` and `board-0004`: code 2, `has a newer schema than this server knows`.
- Rollback from the copy: the rows are equal to the state before the migration, the old server and board work.
- Deleting the row from `SchemaVersions`: the old server starts, a repeated migration fails with `duplicate column name: Description`.
- The schema rejected a link to itself, a repeat, a reverse block, a second kind on the same pair, a nonexistent task and an empty description.
- A cycle of 4 links added simultaneously, 50 times: each time exactly 3 were accepted and 1 rejected.
- `NEW` → `BLOCKED`, `DONE` → `IN_PROGRESS`, `CANCELLED` → `IN_PROGRESS`: refusal. A call without `agentId`: `LEAD_REQUIRED`.
- After the trials no processes of mine remained, `git status` of the product is empty.

### EvidenceAndArtifacts

- `BUILD/T0158/probe.log`, `BUILD/T0158/probe2.log` — trial output. The folder is temporary, so the main points are repeated above.
- `BUILD/T0158/probe/0005_AddTaskDescriptionAndLinks.sql` — the draft migration.
- `BUILD/T0158/probe.py`, `BUILD/T0158/probe/Program.cs` — to repeat the trial. The temporary databases and the build are deleted.

## JUDGMENT

### LimitsOfAnalysis

- The new server and board do not exist yet. The migration, the schema constraints, the cycle query and the old builds are checked; the new refusals and tools are described as a design.
- The response size was measured by substitution: the text was in `ExternalId`, which the board already returns. The time is one series of 30 requests per variant, the difference between variants is within the spread.
- The migration was not checked on copies of live databases (`UNCHECKED`), that is step 3 of the migration.
- The hook connections on the computer were not opened, the conclusion is made from `README.md` and `DOCS/connections.md`.

### IssuesAndRisks

- Until a chat is reopened, its old server starts blocked tasks. At the time of the trial two old servers were running on the cryptan-one database, one on the lab database.
- A chain of tasks may idle waiting for the owner's acceptance, because `IN_REVIEW` does not count as closing.
- Two leads editing one description can overwrite each other's text. Both texts will remain in `calls/`. I do not propose protection: one chat runs a task.

### FollowUp

The owner's decisions without which code cannot be written:

1. **"Cannot be started".** The server refuses only `NEW` → `IN_PROGRESS`, it does not hold back the continuation of a started task (I recommend). Other variants: also hold back continuation after a pause, or only warn.
2. **"Closed".** It is `DONE` or `CANCELLED`, that is, the second task waits for acceptance of the first, and cancellation releases it (I recommend). Another variant: release already from `IN_REVIEW`.
3. **Schema and tools.** Consent to migration `0005`, three new tools and migration of three projects.
4. **Description.** Up to 2000 characters, replaced as a whole, not changed for a closed task, previous texts only in the call journal (I recommend).
5. **Color when the second task itself is closed and the blocking one is still open.** By the letter of the requirement the link stays red. I recommend gray: there is nothing left to hold. This does not affect the server, only the page.

For LEAD: reconcile the field names of section 6 with the `T0159` report and assign the check from `INCONCLUSIVE` before the limit is chosen.
