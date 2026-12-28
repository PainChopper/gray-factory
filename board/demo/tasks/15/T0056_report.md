# `T0056` — Review of the removal of lead names and the simplifications (T0053, T0055)

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0056_20261214-0719_REVIEWER_simplified-core.md`

## Summary

- Looked through the diff `aced70d..b2b3b2a` in `../gray-factory-mcp/` (commits `43eac90`, `b2b3b2a`) and the final files of the core, storage, schema, server and tests in full. The build and tests were not run (role rule); data from the journal `RUNLOGS/T0055_20261214-0657_CODER_simplify_log.txt` was used (server 36/36, core 104/104, 0 warnings).
- Verdict `APPROVED`. There are no required fixes: the "two leads do not take the same task" protection is in place, the integrity of records after the removal of versions and triggers is held by core code, `CHECK` and indexes; all losses from the owner's list are named in the table for question 2 and are not raised as notes.
- Protection against two leads: the command reads the record and writes the change in one transaction that takes the write lock from the first statement (`SqliteTrackingStore.cs:143`); neither any command nor any tool can read outside this transaction. The loser gets `INVALID_TRANSITION` with the current record.
- Recommendation 1 (important): no test pins down the lock being held from the start of the transaction. The test of a simultaneous move by two stores aligns the thread start with a barrier but does not bring the two calls together at one moment, and will pass under sequential execution too; if `deferred: false` is replaced with `true`, it will fail only if the calls actually overlapped. After the removal of the version this is the only protection against wiping others' fields (`ClaimedInSessionId`, `Outcome`, `TicketPath`), so it is worth pinning down with a deterministic test.
- Other recommendations: the ticket's `NEW → IN_PROGRESS` refusal does not name the allowed state `CANCELLED`; the foreign key from ticket to task is not checked by any test; the parameter name `claudeCodeSessionId` in `ServerOptions.Create` holds a hash; the `Number`/`Id` argument of `InsertTicket`/`InsertTask` is ignored.
- Not verified (`UNCHECKED`): the exact text of `BEGIN IMMEDIATE` that the `Microsoft.Data.Sqlite` 11.0.1 provider executes on `BeginTransaction(deferred: false)` (the documentation only confirms that without `deferred` the transaction starts immediately); running the tests and the server (forbidden by the role); the behavior of two real processes with a real client.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Tracking/ChangeTicketState.cs:26-31` (the lines were changed by neither T0053 nor T0055): the refusal on an attempted `NEW → IN_PROGRESS` through `change_ticket_state` names the reason and the record but does not list the allowed states (`CANCELLED` is allowed from `NEW`), unlike all other `INVALID_TRANSITION` refusals. The requirement "reason, current record, allowed states" is from T0055. Fix: add `AllowedMoves(ticket.State)` to the text; update the test `ChangeTicketState_NewToInProgress_RejectedBecauseOnlyPublishingStartsWork`. Fix it in a separate ticket.
- `README.md:61-62` and the descriptions of the modifying tools say that there is no "the lead is calling" check yet; this is step 3 of plan P3, left as is correctly.

## APPROVED

The T0053 and T0055 changes can be accepted. None of the notes below (`Recommendations`) stands in the way of acceptance: they concern pinning down the protection with a test, the text of one refusal and naming.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- Change register: `git -C ../gray-factory-mcp diff aced70d b2b3b2a` (59 files, 809 insertions, 1963 deletions), final files at `b2b3b2a`. Before and after the review: `git status --short -uall` is empty, `git diff --cached` is empty.
- CODER tickets and reports T0053, T0055; journal `RUNLOGS/T0055_20261214-0657_CODER_simplify_log.txt` (tail: `Passed! 104` core, `Passed! 36` server, 0 warnings, exit code 0).
- `PLANS/P2-model.md`: decisions 14, 18, 28, 44, 50, 52, 54–60.
- `MAIL/ANALYST/OUT/T0054_20261214-0643_ANALYST_excess_report.md`, section `CONCLUSIVE`, question 3: arguments for removing the version, the role, the separate claim, the double transition check, the external number.
- Documentation: `https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/transactions` (deferred transactions: "deferred" postpones the creation of the transaction and upgrades it to a write one along the way, so the variant without `deferred` starts the transaction immediately).
- Rules: `rules/reviewer.md`, `rules/review-csharp.md`, `rules/common.md`, `principles.md`.

Answers to the nine questions (evidence — a place in the code, a test or a document).

**1. Two leads on one task: exactly one success.**
- `CommandRunner.Execute` (`CommandRunner.cs:40-50`) checks the hash format before opening a transaction and then calls `_store.Write(transaction => command.Execute(...))`. `SqliteTrackingStore.Write` (`SqliteTrackingStore.cs:139-147`) opens a connection and calls `BeginTransaction(deferred: false)`; the comment at `:135-138` describes it as "immediate": the write lock is taken at the beginning, so reads inside see what the change is checked against, and another writer cannot get between reading and writing. Waiting for the lock is up to 30 s (`DefaultTimeout`, `:20`, `:52`), then a `SqliteException`, which the server turns into a tool error (`DatabaseCalls.cs`).
- `ChangeTaskState.Execute` (`ChangeTaskState.cs:16-38`) reads `transaction.FindTask`, checks `TransitionRules.IsAllowed` and writes `UpdateTask` and a journal line through the same `transaction`. `FindTask` inside the transaction (`SqliteTrackingTransaction.cs:14-15`) passes `transaction` into the query. The second writer waits at `BEGIN`, after the first one commits it reads `IN_PROGRESS`, and `IsAllowed(InProgress, InProgress)` is false (`TransitionRules.cs:12`), an `INVALID_TRANSITION` refusal with the record (`ChangeTaskState.cs:22-28`).
- No paths where reading and writing come apart were found: the modifying tools (`TrackingLeadTools.cs`) do not read state before calling the core; the reading tools do not pass what they read into a change; `CommitTicket` reads the file (`File.Exists`) inside the transaction, which only holds the lock a bit longer.
- Caveat: what exactly `BeginTransaction(deferred: false)` executes, the documentation does not say literally (`UNCHECKED`; `HYPOTHESIS`: `BEGIN IMMEDIATE`, as in the code comment and in the manual `BEGIN IMMEDIATE` in `Deploy`, `:161`). Indirect confirmation — `ConcurrencyTests.ChangeTaskState_TwoSessions...` (`ConcurrencyTests.cs:44-59`) and CODER's mutation "the `IN_PROGRESS → IN_PROGRESS` transition is allowed" (two win). See recommendation 1.

**2. What relied on the version or the triggers: table.**

| Removed mechanism | Scenario it covered | What covers it now |
|---|---|---|
| `expectedVersion` / `VERSION_CONFLICT` in `change_task_state`, `change_ticket_state`, `commit_ticket` | A write based on a stale read: between `show_*` and the change, the record had been changed | Reading and checking in one writing transaction (question 1) plus the transition graph: final states and the absence of loops give `INVALID_TRANSITION` to a repeated and stale change. The "went away and came back" case (`PAUSED ↔ IN_PROGRESS`) is not covered: allowed by the owner (decision 55) |
| The `WHERE Version = $expected` condition in `UpdateTask`/`UpdateTicket` and the exception about a storage contract violation | Protection against a writer that bypassed the transaction | Nothing; according to T0054 it never fired (there are no other writers inside the transaction). Now `UpdateTask`/`UpdateTicket` write by key (`SqliteTrackingTransaction.cs:68-97`). Acceptable |
| `Version` in `Journal` (`VersionBefore`/`VersionAfter`) | Order and "before/after" for a record | Order is set by `Journal.Id`, "before" and "after" by `StateBefore`/`StateAfter`, `Outcome`, `TicketPath` (schema `:46-59`). Covered by code and schema |
| `ClaimTask`, `CLAIM_REQUIRED`, `NOT_CLAIMABLE` | Two leads take one `NEW` task; a `NEW → IN_PROGRESS` move bypassing the claim | The same transition in `ChangeTaskState`; the second one gets `INVALID_TRANSITION` (question 1). There are no more "bypassing the claim" branches, the transition is the only one. Covered by core code |
| Journal event `CLAIMED` | Telling a claim apart in the journal | `STATE_CHANGED` with `StateBefore = NEW`, `StateAfter = IN_PROGRESS` and the session hash; distinguishable by the pair of states. Covered by the journal schema |
| `CHECK`: "a claimed task has the name/hash filled in" | A task taken without a lead | Deliberately removed in T0053: there may be no hash (decision 52). Nothing; acceptable |
| `Tasks_IdImmutable` | Direct change of a task's `Id` | Commands do not write `Id` (`UpdateTask ... WHERE Id`, `:68-81`). A direct write is not blocked: allowed (decisions 13, 59) |
| `Tasks_KeyFieldsImmutable` | Changing `Title`/`ExternalId` of an existing task | `UpdateTask` writes only `ClaimedInSessionId`, `State`, `UpdatedAt`. A direct write is allowed (59) |
| `Tasks_StateTransition` | An invalid task transition bypassing the core | Core: `TransitionRules.IsAllowed` in `ChangeTaskState.cs:22`; `CHECK` on the values (`Tasks.State`, `:13`). Rules test: `TransitionTests.TaskTransitions_CoreAllowsExactlyTheModelOnes`. A direct write is allowed (59) |
| `Tasks_ClaimedInSessionIdWrittenOnce` | Overwriting the hash of the session that took the task | Core: `ChangeTaskState.cs:31-35`, the field changes only on `NEW → IN_PROGRESS`; `CHECK` `State <> 'NEW' OR ClaimedInSessionId IS NULL` (`:17`) covers "in `NEW` with a hash". A direct change after the claim is not blocked: allowed (59) |
| `Tickets_StateTransition` | An invalid ticket transition | `ChangeTicketState.cs:26-39`, `CommitTicket.cs:25-31`, `CHECK` on the values (`Tickets.State`, `:25`). Test: `TransitionTests.TicketTransitions_...` |
| `Tickets_PathSetOnPublication` | Changing the path after publication; a path on a `NEW` one | Only `CommitTicket` sets the path (`CommitTicket.cs:51-57`) and only from `NEW`; `ChangeTicketState` carries the path over from the record it read. `CHECK` (`:32-33`) keeps state and path consistent: the path cannot be cleared under `IN_PROGRESS`/closing or set under `NEW`. Replacing one path with another by a direct write is not blocked: allowed (59) |
| `Tickets_FixedFields` | Changing `Number`, `TaskId`, `Role`, `Title`, `CreatedAt` | `UpdateTicket` writes only `State`, `Outcome`, `TicketPath`, `UpdatedAt` (`:83-97`). A direct write is allowed (59) |
| `Tickets.CreatedInSessionId` and the trigger keeping it unchanged | Origin of a ticket | The hash of the creating session is written by the `CREATED` journal line (`GetOrCreateTicket.cs:47`). Covered by the journal (decision 54) |
| `UNIQUE` on `Tasks.ExternalId`, `EXTERNAL_ID_MISMATCH`, `FindTaskByExternalId` | One number on two tasks; one title with two numbers | Nothing; allowed (decision 60) |
| `ReadLastTicketNumber`, `TICKET_NUMBERS_EXHAUSTED` | A number going past 9999, with an explanatory refusal | The number is issued by `AUTOINCREMENT` in the same transaction; the limit `CHECK (Number BETWEEN 1 AND 9999)` (`:21`) at the 10000th gives a `SqliteException` and a rollback (test `GetOrCreateTicket_AfterT9999_...`). Allowed; there is no server test for this path (`UNCHECKED` at the tool level, named in T0055) |
| Role next to the number (`ChangeTicketState`/`CommitTicket`) | A typo in the number lands on a ticket of another role | Nothing, apart from the response containing the role; decision 56. `ROLE_MISMATCH` stays in `GetOrCreateTicket` (`:31-37`), where it protects the key (decision 18) |
| Cross-check of the core against the triggers in `TransitionTests` | Divergence of the copies of the rules | There is no copy anymore; the test compares the core with an independent list of the model inside the test itself (`TransitionTests.cs:11-35`) |

There are no unnamed losses outside the owner's list.

**3. Overwriting without a version.**
- An update writes only its own fields: `UpdateTask` — `ClaimedInSessionId`, `State`, `UpdatedAt`; `UpdateTicket` — `State`, `Outcome`, `TicketPath`, `UpdatedAt`. These values are taken from a record read in the same transaction under the write lock, so "others'" fields (outcome, path, hash, the external number, which is not written at all) are rewritten with the same values. A command cannot wipe someone else's change as long as question 1 holds.
- A ticket outcome is written no more than once: transitions from `IN_PROGRESS` and `NEW` lead only to final states, `Outcome ?? ticket.Outcome` (`ChangeTicketState.cs:44`); closing again is refused (test `ChangeTicketState_ClosedTicketClosedAgain_...`, `TicketCommandTests.cs:285-298`).
- Link: the safety of "fields the command does not change" rests entirely on the lock from the start of the transaction (`HYPOTHESIS`: with a deferred transaction, a command that had read a stale snapshot would rewrite others' values with it without a refusal, which the version used to catch). See recommendation 1.

**4. Session hash.**
- `ClaimedInSessionId` is written exactly on `NEW → IN_PROGRESS`: `takenIntoWork = task.State == New && TargetState == InProgress` and `ClaimedInSessionId = takenIntoWork ? SessionId : task.ClaimedInSessionId` (`ChangeTaskState.cs:31-35`). There are no other places that write it: `InsertTask` gets `null` from `GetOrCreateTask.cs:32`; `UpdateTask` writes the record's value.
- Return to `IN_PROGRESS` from `PAUSED`, `BLOCKED`, `IN_REVIEW`: the field does not change (`takenIntoWork` is false). Verified for `PAUSED` in `TaskCommandTests.ChangeTaskState_FromAnotherSession_KeepsTheSessionThatTookTheTask` (`:153-164`, `SessionB` pauses, `SessionC` resumes) and for `IN_REVIEW` in `SharedDatabaseTests` (`:142-156`). There is no separate test for `BLOCKED` and `IN_REVIEW → IN_PROGRESS`, the code path is the same.
- If there was no hash at the claim, the field stays `NULL` and is not filled in later; this follows from "does not change after the claim" (`ChangeTaskState_NewToInProgressWithoutSession_StoresNoSession`, `:142-150`).
- Journal line: all four write sites pass the command's hash or `null`: `GetOrCreateTask.cs:33`, `GetOrCreateTicket.cs:47`, `TaskChange.cs:14`, `TicketChange.cs:14`. A repeated `GetOrCreate*` of an existing record and a refusal write no lines (`JournalTests.RejectedCommandsRepeatsAndReads_WriteNoLines`). The scenario through the tools checks all seven lines with a hash and without it (`TrackingToolsTests.cs:73`).

**5. Schema `CHECK` and core rules.**
- A task in `NEW` with a hash: the core creates a task with `null` (`GetOrCreateTask.cs:32`), there is no way back to `NEW` (no transition to `NEW`, `TransitionRules.cs:9-16`), `NEW → CANCELLED` leaves `null`; the core cannot insert or write `NEW` with a hash.
- A ticket without a path that is neither in `NEW` nor in `CANCELLED`: a ticket gets into `IN_PROGRESS` only through `CommitTicket`, which sets a non-empty path that has passed `TicketFileName.Matches` (the path cannot be empty: it begins with a prefix); from `IN_PROGRESS` and the closed states the path is carried over unchanged. The core does not create a ticket with a path in `NEW`.
- Other `CHECK`s: the hash format is duplicated in `CommandRunner.cs:45` and in the schema (identically: 64 characters, `[0-9a-f]`); `ExternalId <> ''` — the core writes `null` for an empty and a whitespace one (`GetOrCreateTask.cs:30`); the values of `State`/`Role`/`Event` match `ModelNames`; title uniqueness does not race under the write lock, because `FindByTitle` and the insert go in one transaction.
- The only known "command → exception" path is the 10000th ticket (allowed).

**6. Refusals.**
- Task: "Task N is already IN_PROGRESS. From IN_PROGRESS the task can move to PAUSED, BLOCKED, IN_REVIEW, CANCELLED." + the current record (`ChangeTaskState.cs:22-28`, test `TaskCommandTests.cs:167-179`). The other refusals name the states and the record; `NOT_FOUND` names the task or ticket and the number.
- Ticket: the general refusal names the allowed states (`ChangeTicketState.cs:33-39`, `CommitTicket.cs:25-31`); the exception is `NEW → IN_PROGRESS` in `change_ticket_state` (see `OUT_OF_SCOPE`).
- There are no texts referring to version, claim, role or binding in the code, tests or `README.md` (search for `version|claim|bind|instance|stale|caller|lead name|exhaust|createdinsession|expected` across `src`, `tests`, `README.md`: the only hits are the field name `ClaimedInSessionId`, the ordinary word "caller", the DbUp table name `SchemaVersions` and the object `ServerInfo.Version`).

**7. Leftovers.**
- No dead branches, unused types or parameters related to what was removed were found: `ExpectedVersion`, `Stale`, `OtherRole`, `ClaimTask`, `SessionHash*`, `LeadBinding*`, `TICKET_NUMBERS_EXHAUSTED`, `MaxNumber`, `ReadLastTicketNumber` are absent.
- Minor leftovers are named in the recommendations: the parameter `claudeCodeSessionId` in `ServerOptions.Create` (`ServerOptions.cs:214`) holds a hash; `ITrackingTransaction.InsertTask`/`InsertTicket` accept a record with `Id`/`Number`, which are ignored (`ITrackingTransaction.cs:23-27`).
- There are no tests that check nothing. `DirectInsert_TicketPath_CheckedByDatabase` (`DatabaseConstraintTests.cs:53-60`) partly duplicates `DirectUpdate_TicketStateWithPath_...` for insertion, it is not an empty test.
- Among the schema conditions not confirmed by tests: the foreign key `Tickets.TaskId → Tasks.Id` (`ForeignKeys = true` is enabled both in the store, `SqliteTrackingStore.cs:50`, and in the test connection, but there is no refusal of an insert with a nonexistent task; before T0055 there was no such test either).

**8. Tests.**
- Evidence for the acceptance conditions. T0055: twelve tools and the absence of `version`/`role` (`ToolCatalogTests.cs:17-71`); the scenario task → `IN_PROGRESS` → ticket → publication → closing → closing again → `DONE` with a hash and without (`TrackingToolsTests.cs:22-78`); two servers (`SharedDatabaseTests.cs:119-139`); two stores (`ConcurrencyTests.cs:43-59`); closing again and closing without a role; absence of triggers (`SchemaDeploymentTests.cs:24`); two tasks with one external number and a repeated title with another number (`TaskCommandTests.cs:75-110`, `TrackingToolsTests.cs:127-148`); `probe` with two fields (`ProbeToolTests.cs:53-76`); `list_tickets` without arguments and with filters (`ReadTests.cs:180-197`, `TrackingToolsTests.cs:80-98`).
- May pass falsely: (a) `ConcurrencyTests.cs:43-59` — `Concurrently.RunAsync` (`Concurrently.cs:7-20`) aligns only the thread start with a barrier; after the barrier one call may complete entirely before the other, and the test will pass both with a deferred transaction and with sequential work. It proves the rule "the second one sees `IN_PROGRESS`" (CODER's mutation showed that), but not the lock from the start of the transaction. The mutation `deferred: false → true` is absent from CODER's experiments. (b) `SharedDatabaseTests` — two servers, but the calls are sequential; it proves the second one's response and the journal contents, not simultaneity. (c) The other tests gave no false passes: the core rules comparison goes against an independent list of the model inside the test itself, and the different sessions `SessionOf(0/1)` in the winner test are distinguishable (`ConcurrencyTests.cs:57`).
- It is impossible to bring two calls together at one moment with a barrier; the deterministic variant is recommendation 1.

**9. `list_tickets` with optional filters.**
- The query (`SqliteTrackingStore.cs:84-100`): `WHERE ($role IS NULL OR Role = $role) AND ($state IS NULL AND State IN ($new, $inProgress) OR State = $state)`. Precedence: `AND` binds tighter than `OR`, so the inner parentheses read as `(($state IS NULL AND State IN (...)) OR State = $state)`. With `$state = NULL` the second branch gives `NULL` (not true), the first — `NEW`/`IN_PROGRESS`; with a given state the first branch is false, the second — an exact match. The role is independent. The rule is implemented correctly.
- Values are passed as parameters (`role`, `state`, `new`, `inProgress`); only the constant `TicketRow.Columns` is interpolated into the SQL text (`:88`). There is no substitution of values.
- Tests: without arguments, role only, state only, both — `ReadTests.cs:191-196` and `TrackingToolsTests.cs:88-97`; closed ones (`DONE`, `CANCELLED`) do not get into the output without a state. CODER's mutation "without a state it is not limited to `NEW` and `IN_PROGRESS`" brings down both tests.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| T0056: verdict and main question (the "two leads" protection) | `SqliteTrackingStore.cs:139-147`, `ChangeTaskState.cs:16-38`, `CommandRunner.cs:40-50` | Reading and writing in one transaction with the write lock from the start; there are no divergence paths | met |
| T0056: table for question 2 | section `FACTS`, question 2 | Each removed mechanism is matched with a scenario and a replacement; "nothing" only in allowed losses | met |
| T0056: required fixes have a place, a scenario, a fix | `CHANGES_REQUIRED` | There are no required fixes | met |
| T0056: unverified marked `UNCHECKED`, assumptions `HYPOTHESIS` | `FACTS`, `Summary` | The exact text of `BEGIN IMMEDIATE`, the tests were not run — marked | met |
| T0056: product code, tickets, others' reports unchanged; working copy clean | `git status --short -uall`, `git diff --cached` | Empty before and after the review | met |
| T0055: twelve tools, no `claim_task`, none accepts a version, `commit_ticket`/`change_ticket_state` without a role | `ToolCatalogTests.cs:17-71`, `ServerOptions.cs:214-296` | Pinned by tests | met |
| T0055: full scenario, the hash stays with the session that took it | `TrackingToolsTests.cs:22-78`, `SharedDatabaseTests.cs:142-156`, `TaskCommandTests.cs:153-164` | Verified with a hash and without | met |
| T0055: two servers — `INVALID_TRANSITION` with the first session's record and the allowed states; two stores — one success | `SharedDatabaseTests.cs:119-139`, `ConcurrencyTests.cs:43-59` | The first is proven, the second is proven as a state rule; the lock is not pinned down deterministically | met (with recommendation 1) |
| T0055: closing again `INVALID_TRANSITION`; closing without a role | `TrackingToolsTests.cs:54-57`, `TicketCommandTests.cs:285-298` | Present | met |
| T0055: no triggers in the schema; `CHECK`, unique indexes and foreign key in place; the core rejects an invalid transition | `0001_CreateSchema.sql`, `SchemaDeploymentTests.cs:24`, `TransitionTests.cs` | No triggers, `CHECK` and indexes in place, the foreign key is in the schema (`Tickets.TaskId`), not checked by a test | met (foreign key without a test, recommendation 3) |
| T0055: two tasks with one external number; an existing title with another number | `TaskCommandTests.cs:75-110`, `TrackingToolsTests.cs:127-148` | Present | met |
| T0055: `probe` — two fields; ticket responses have no `createdInSessionId` and `version`, task ones no `version` | `ProbeToolTests.cs:53-76`, `TicketView.cs`, `TaskView.cs` | The fields are absent from the response types | met |
| T0055: `list_tickets` without arguments and with filters | `SqliteTrackingStore.cs:84-100`, `ReadTests.cs:180-197` | Correct, parameters, pinned | met |
| T0055: the words from `Checks` are absent from the product | search across `src`, `tests`, `README.md` | Not found | met |
| T0055: `README.md` and tool descriptions | `README.md`, `ServerOptions.cs` | They match, no references to what was removed | met |
| T0055: build without warnings, tests green, number of tests, mutations | T0055 journal | 0 warnings, 36/36 and 104/104; not run again | met (per the journal) |
| T0053: hash instead of name in the task and the journal; task response `claimedInSessionId`; no `bind_lead` and no binding | schema, `TaskView.cs`, `ToolCatalogTests.cs` | Present | met |
| T0053: a hash of the wrong format — `INVALID_ARGUMENT` and a database refusal | `CommandRunner.cs:45`, `TaskCommandTests.cs:37-53`, `DatabaseConstraintTests.cs:62-79,121-140` | Pinned for the core, `Tasks` and `Journal` | met |
| T0053: "after the claim the field changes neither by a command nor by a direct `UPDATE`" | `ChangeTaskState.cs:35`, decision 59 | By a command — yes; a direct `UPDATE` is no longer blocked by the owner's decision | met (as regards commands) |
| T0053: explanation of the `commit_ticket` refusal | `CommitTicket.cs:25-31`, `TicketCommandTests.cs:224-` | Names the allowed states | met |
| T0053: "there are no words `LeadName`, `Caller`..." | search | Not found (the ordinary word "caller" remains in comments) | met |
| T0053/T0055: `Task.Delay`, `Thread.Sleep`, suppressions, new packages | search across `tests`, `src`, `*.csproj` | Not found; `PackageReference` were not changed | met |
| C# review rules: files, types, `Program.cs`, interfaces, `async`, empty `catch` | `git diff`, `Program.cs`, `DatabaseCalls.cs` | No violations in the diff; `Program.cs` is only composition and startup | met |
| Direct writing to the database bypassing the server, the 10000th ticket, "went away and came back", session check, "lead or assignee" | the owner's list | Not counted as notes | not checked (by condition) |

### Recommendations

1. `tests/GrayFactory.Tracking.Tests/ConcurrencyTests.cs:43-59` and `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:143`. Add a deterministic test that `Write` holds the write lock from the start: inside the callback `store.Write(_ => ...)` open a second connection with zero wait time and execute `BEGIN IMMEDIATE`; we expect a `SqliteException` with the busy code (5). No waiting and no sleeping, independent of threads. Benefit: after the removal of versions this is the only protection against two writers and against wiping fields a command does not change; a single change `deferred: false → true` can pass the tests today if the calls did not overlap. Additionally perform one `deferred: true` mutation and show that the test catches it.
2. `src/GrayFactory.Tracking/ChangeTicketState.cs:26-31`. Add the list of allowed states to the `NEW → IN_PROGRESS` refusal (`AllowedMoves(ticket.State)` can already do this for `NEW`, `:50-63`) and update `TicketCommandTests.cs:240-251`. Benefit: all `INVALID_TRANSITION` refusals will be built the same way (reason, record, allowed states), as T0055 requires.
3. `tests/GrayFactory.Tracking.Tests/DatabaseConstraintTests.cs`. Add a test: inserting a ticket with a nonexistent `TaskId` is rejected by the database. Benefit: the foreign key is declared in the README and in the acceptance of T0055, but no test will catch `ForeignKeys` being turned off or `REFERENCES` being lost.
4. `src/GrayFactory.Mcp.Server/ServerOptions.cs:214`. Rename the parameter `claudeCodeSessionId` to `sessionHash`: in `Program.cs:30-31` and in the test `ServerHarness.cs:46` a hash is passed there, not the raw value. Benefit: removes the risk of someone passing a raw session identifier, which the core would reject as a wrong format or `ProbeTool` would return to an agent.
5. `src/GrayFactory.Tracking/ITrackingTransaction.cs:23-27`. A record insert can be accepted without the ignored field (`InsertTask`/`InsertTicket` with separate arguments or with a "new" record without a number). Benefit: the signature does not promise a number that is then overwritten; the core does not pass `0` as a placeholder. Low priority.

### FollowUp

- `LEAD`: a ticket for recommendations 1 and 2 (small, no model changes); recommendations 3–5 can be taken together with step 3 of plan P3.
- Step 3 of plan P3 ("lead or assignee", `LEAD_REQUIRED`, call journal, `agentId`): after it, return to the question of checking "the task is moved by the same session that took it"; if the owner decides to introduce it, the place is `ChangeTaskState.cs:31-35` (the hash is already stored).
- If after recommendation 1 the lock test turns out to be unstable, name the question that remained open: the behavior of the `Microsoft.Data.Sqlite` provider on `BeginTransaction(deferred: false)` in version 11.0.1 (the provider's source code was not read in the review).
