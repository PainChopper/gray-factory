# `T0054` — What is excessive in the task and ticket server

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0054_20261214-0643_ANALYST_excess.md`

## Summary

The committed product `aced70d` was read (all 82 files of the `git ls-tree` list, the code of the core, server and schema in full, tests selectively), the plans P3, P2-model (decisions 1–53), P2, `lead.md` (State lifecycle), `state.md`, `principles.md` sections 3–4. The code and the working copy were not changed; `git diff --cached` in the product is empty (checked before writing the report).

Main conclusions:

- There are ten requirements behind the server (table R1–R10 in `Delivered`). Of the 14 tools and 9 refusal codes, all except those listed below are linked to a requirement or to the owner's decision.
- Four small elements are removed without losing requirements: `instanceId`, the `missing/invalid` statuses of the session hash, the `TICKET_NUMBERS_EXHAUSTED` code (with `ReadLastTicketNumber`), the `createdInSessionId` field in ticket responses. Together with T0053, `CreatedInSessionId` in the database is added to them: after decision 52 it duplicates `Journal.Caller` of the `CREATED` line.
- The heaviest thing for the agent, at the named load, is `expectedVersion` in four mutating calls (decision 20). The only requirement it closes "on top" of the other checks is protection from a decision based on a stale read (the ABA case); the race of two leads for one task and a double closing of a ticket are already closed by the state check at the transition and the `BEGIN IMMEDIATE` transaction. Besides, it contradicts the principle of decision 14: the agent has to remember versions.
- The role next to the ticket number (`change_ticket_state`, `commit_ticket`) is redundant: the number is unique in the whole database, and the reason "error, not creation" disappeared when creation became a separate `get_or_create_ticket`.
- Five schema triggers out of eight (`Tasks_IdImmutable`, `Tasks_KeyFieldsImmutable`, `Tasks_LeadNameWrittenOnce`, `Tickets_PathSetOnPublication`, `Tickets_FixedFields`) protect columns that the product code does not update: `UpdateTask` and `UpdateTicket` in `SqliteTrackingTransaction.cs` write only the changeable columns. Only tests with direct SQL check them. This is the owner's choice (decisions 13, 16, 45), the precedent of giving up triggers is decision 44.
- Decision 53 (the calling agent) is fulfilled in the simplest way: the `PreToolUse` hook always overwrites one field `agentId` in the arguments of every server tool (the value of `agent_id`, empty for the main chat); the server derives the "lead" flag itself. Missing: a check on an MCP tool (T0021–T0023 checked the built-in `Read`), stability of `agent_id` between calls of one subagent, matching `agent_id` with a role and a ticket (decision 53 directly calls it unsolved).
- By LEAD's list: 9 items are confirmed, 4 are disproved or refined (see `CONCLUSIVE`, question 3).

The owner's decisions in the order "least loss → a choice is needed":

1. Remove without losses: `instanceId`; `missing/invalid`; `TICKET_NUMBERS_EXHAUSTED`; `createdInSessionId` in responses.
2. Remove together with T0053: `CreatedInSessionId` in the table (a duplicate of the journal), `boundLead` in `probe`.
3. Simplify, small losses: the role at the ticket number; the five immutability triggers (keeping `CHECK` and unique indexes).
4. The owner's choice, noticeable losses: `expectedVersion` and `VERSION_CONFLICT`; `commit_ticket` and the ticket path (drags in `--runtime-root`); `claim_task` separately from a state change; `ExternalId` with uniqueness and `EXTERNAL_ID_MISMATCH`; the states `PAUSED`/`BLOCKED`/`IN_REVIEW`; DbUp instead of `PRAGMA user_version`; `probe`.

## FAILED

- The first run of `git grep` with one pattern over all paths returned empty output for `SessionHashStatus` in the old commits `d700e67` and `b6a9d7c`. This is not a failure but a fact: the type appeared in `aced70d` (renaming of `MetaFieldStatus`). The origin of `SessionHashStatus` in history is traced only by these two checks (`UNCHECKED` deeper).

## BLOCKED

none

## OUT_OF_SCOPE

- A gap relative to the task "replace `00_STATE.md`": the `Active` section of the index requires a list of all tickets in `NEW` and `IN_PROGRESS` across all roles; `list_tickets` requires a role and a state, that is, eight calls (4 roles × 2 states). There is no separate "all active" call. No tool reads the `Journal`: only tests and direct SQL.
- `principles.md` (section 4) defines `NEW` as "the assignee has not yet taken it into work", and `IN_PROGRESS` as "the assignee is carrying it out"; in the product `NEW` is "the task statement is not published", `IN_PROGRESS` is "published" (decision 16). The assignee does not change the state (P2 step 4, the owner's decision), so the meanings diverge. An edit of the rules or the owner's decision is needed.
- The product `README.md` describes "six reading and six mutating tools" and the lead check via `bind_lead`; after T0053 it will become wrong.
- Decision 51 (lenient argument parsing) is outside the ticket's scope; in `aced70d` the parsing is still strict.
- In the lab all 54 issued tickets have an empty `Task:` field (`grep "^Task:" MAIL/*/IN`), that is, the external task number was never used in work.

## CONCLUSIVE

### Question 1. What the product can do

The full list with ties is in `Delivered`. Every element is tied to a requirement R1–R10 or to a decision; where there is neither, it is said explicitly.

### Question 2. Candidates

Gathered in the table in `Delivered`, section "Candidates". The usage search was done with `git grep` over `aced70d` (src, tests, README); users are named for each candidate.

### Question 3. LEAD's preliminary list

| LEAD's item | Conclusion | Grounds |
|---|---|---|
| The `probe` tool | confirmed as "no requirement"; held by decision 43 | There is not a single requirement R1–R10; decision 43 keeps it "as diagnostics". The only substantive use: to see whether `CLAUDE_CODE_SESSION_ID` reached the server (`CreatedInSessionId` and the future journal depend on it). HYPOTHESIS: for the owner's Windows app this is useful. |
| The `instanceId` field | confirmed | Only `ProbeToolTests` uses it (2 tests). `processId` is in the same response; the origin is experiment P0 (`d700e67`). |
| Three session hash statuses | confirmed | All users (`ProbeTool`, `BindLeadTool`, `RequireLead`, `GetOrCreateTicket` through `Sha256`) check only `Present` / `Sha256 != null`. `Missing` and `Invalid` are told apart only in `SessionHashReader` and the test `Probe_ClaudeCodeSessionIdFromStartup` (3 variants). |
| `TICKET_NUMBERS_EXHAUSTED` | confirmed as excessive; "a leftover of the experiment" disproved | Introduced in the core (`af32f1f`), not in the experiment. The origin is the rule "`T` and four digits" (`common.md`) and `CHECK (Number BETWEEN 1 AND 9999)`. The code is needed only for `ReadLastTicketNumber`: `InsertTicket` passes the number explicitly, although the column is already `AUTOINCREMENT`. |
| `expectedVersion` and `VERSION_CONFLICT` (20) | confirmed as the heaviest | See below. |
| Role and `ROLE_MISMATCH` | confirmed for `change_ticket_state` and `commit_ticket`; disproved for `get_or_create_ticket` | In `get_or_create_ticket` `ROLE_MISMATCH` protects the key "task + title" (decision 18) and stays. |
| A ticket in two steps (16) | confirmed, but the second step is not wholly unavoidable | Issuing the number before the file is unavoidable (the file name contains the number). What may be excessive is the third call `commit_ticket` together with the file check. See below. |
| External number and `EXTERNAL_ID_MISMATCH` (22, 35, 46, 45) | confirmed | See below. |
| Claiming separately, `CLAIM_REQUIRED`, `NOT_CLAIMABLE` | confirmed with a reservation | Requirement R4 is also met by the transition `NEW → IN_PROGRESS`. The separate call was justified by the lead name (decisions 9, 10), after decision 52 the ground is weaker. |
| The states `PAUSED`, `BLOCKED`, `IN_REVIEW` | "weigh down calls" disproved; "no requirement" confirmed | They do not weigh down a call: these are parameter values. They are mentioned only in P1 and P2-model, the role rules do not have them. The price is lines in `CHECK`, the trigger, `TransitionRules`, 10 mentions in `TransitionTests`. |
| Checking transitions twice | confirmed | See below. |
| The `LEAD_REQUIRED` hook (21, 23, 24) | kept by R6 and now R7; see question 4 | |
| The call journal as a file (41) | kept by R7, R8; see question 4 | |

Scenarios and simpler variants.

**`expectedVersion` (20).**
- Protects from: a write based on a stale read, when the record was changed between `show_*` and the change.
- Reality at the load: two leads at once, a few writes per minute; in normal operation they do not touch the same record (one lead claims a task). The scenario is possible when the owner mixes things up or after `--continue` (decision 52 directly admits that the same lead looks like another chat). Rare.
- What already protects without a version: (a) `ClaimTask` checks `State == NEW` inside `BEGIN IMMEDIATE`; the loser gets `NOT_CLAIMABLE`; (b) the transition graph has no loops and has final states: a second closing of a ticket, a transition from a stale state give `INVALID_TRANSITION`; (c) the condition `WHERE Version = $expected` in `UpdateTask`/`UpdateTicket` never fires: inside `BEGIN IMMEDIATE` there are no other writers, on a miss the code throws `InvalidOperationException` (`TaskChange.Save`, `TicketChange.Save`, decision 45). The version works only as a comparison with the number the agent brought.
- Not protected without a version: ABA (the record went to another state and came back, a stale call passes). The agent's intention usually remains right.
- Price for the agent: four mutating tools (`claim_task`, `change_task_state`, `commit_ticket`, `change_ticket_state`) require a version; before each change you have to remember the version from the last response or read the record again; a miss costs an extra round. This contradicts decision 14 ("the agent keeps no accounting of its own") and the advice "retry once" (a retry after a failed response gives `VERSION_CONFLICT`).
- Simple variant: no parameter; the state in the database serves as the check; the `Version` columns can be left as a counter or removed. Price: ABA; porting the tests that expect `VERSION_CONFLICT` (`SharedDatabaseTests`, `TrackingToolsTests`, `ConcurrencyTests`).
- Size (per `git grep`): 38 lines of `expectedVersion` in 9 `src` files, 13 lines of `VERSION_CONFLICT/Stale` in 8 files, 31 + 14 lines in tests; plus the `Version` columns in `Tasks`, `Tickets`, `Journal`.

**Role at the ticket number.**
- Protects from: a typo in the number that hit a ticket of another role. It catches only such typos (probabilistically).
- Origin: the model, "Commands" ("with number and role. An unknown number or a mismatched role is an error, not creation") and P2 step 4 ("strict upsert: on update the number and role are cross-checked"). Creation is now separate (`get_or_create_ticket`), "not creation" is not needed.
- Simple variant: remove the `role` parameter from `change_ticket_state` and `commit_ticket`; the role is taken from the record (the file name prefix is already computed from the record). Price: no way to catch a typo on a ticket of another role; the response still contains the role, the lead sees it.
- Size: 2 tool parameters, 2 command fields, `TicketChange.OtherRole`, 9 lines in `src`/`tests` tests for `ROLE_MISMATCH` (7 in `TicketCommandTests`); a small edit.

**Two steps (16, 25, 26).**
- Protects from: a break between issuing the number and writing the file (a draft remains), from `IN_PROGRESS` without a task statement file, from a file name that does not match the number. The scenario is real for LLM sessions (context compaction, a break).
- Unavoidable: issuing the number before the file and the beginning of the name (`fileNamePrefix`): otherwise the agent invents an identifier (a violation of decision 14).
- Not unavoidable: `commit_ticket` with the file check and `TicketPath` in the database. Simple variant: the lead writes the file and calls `change_ticket_state NEW → IN_PROGRESS`, without a path; the assignee finds the file by number (`MAIL/<ROLE>/IN/T0049_*`, decision 17). Lost: the guarantee "`IN_PROGRESS` ⇒ the file exists" (the owner confirmed it by voice, T0046), the path in `show_ticket`. HYPOTHESIS: for assignees a path is more convenient than a search by number; no check on a real run was done.
- Size: `CommitTicket.cs`, `TicketFileName.Matches`, the path column and `CHECK`, the triggers `Tickets_PathSetOnPublication`, the `PUBLISHED` event, the special branch `NEW → IN_PROGRESS` in `ChangeTicketState` and `AllowedMoves`, `RuntimeRoot` in `CommandContext`/`CommandRunner`, the argument `--runtime-root`, 41 lines in `src` and 44 in tests. Linked with `--runtime-root`: the only use of `RuntimeRoot` is `File.Exists` in `CommitTicket.cs:55`. Without `commit_ticket` the argument is needed only for the default database path (decision 3).

**External task number.**
- Requirement: `common.md` ("Identifiers") — the ticket's `Task` field copies the external number if the project requires it. Conditional. In the lab it was used 0 times out of 54 tickets.
- Protects uniqueness: one external number on two tasks, one title with different numbers. The scenario is a lead's input error; the consequence is two tasks under one Jira number.
- In reading there is no search by `ExternalId`: `ExternalId` is only returned; the search is indirect — via `get_or_create_task` with the `EXTERNAL_ID_MISMATCH` refusal.
- Simple variants: (a) an ordinary column without `UNIQUE`, without a refusal, without the immutability trigger (45) and without the empty value rule (46); (b) remove it until the first project that needs it. Price of (a): duplicates are not caught. Size: 29 `src` lines, 29 test lines, a refusal code, `FindTaskByExternalId`, two branches of `GetOrCreateTask`, `CHECK`, `UNIQUE`, part of a trigger.

**`claim_task` separately.**
- Requirement R4 is met without it too: a second `NEW → IN_PROGRESS` fails by the transition graph (`INVALID_TRANSITION`) or by `NOT_CLAIMABLE`. The real scenario (two leads in parallel sessions) is covered by `SharedDatabaseTests` and in P3 step 4.
- The separate operation arose for the sake of writing the lead name (decisions 9, 10). After decision 52 what remains is writing the session hash (`Tasks.LeadName`) and the `Caller` journal. If the hash in the task is kept (the owner's choice 52), the write can be done inside `change_task_state` on the transition from `NEW`.
- Simple variant: merge with `change_task_state`. Price: the tool name "claim" hints the meaning to the agent (HYPOTHESIS); the refusal texts will have to be preserved.
- Size: `ClaimTask.cs`, the tool, `CLAIM_REQUIRED`, `NOT_CLAIMABLE`, the `CLAIMED` event, a branch in `ChangeTaskState`/`AllowedMoves`, the trigger `Tasks_LeadNameWrittenOnce`, two `CHECK`s; 11 `src` lines, 21 test lines.

**Checking transitions twice.**
- Protects from: an error in the core code and a manual SQL edit. On a developer's machine without other writers only the first case is real; it is closed by tests. The price of a second copy of the rules: `TransitionRules` and the triggers must be changed in sync (the comments say so directly), the test `TransitionTests` exists to cross-check the copies.
- Simple variant: keep `CHECK` on values and the unique indexes, check transitions only in the core, as decision 44 already did with the journal. Price: a direct write into the database bypassing the core is not blocked.
- Whether to keep the triggers is the owner's decision. Specifically the five immutability triggers protect columns that no command writes; their tests are 13 in `DatabaseConstraintTests`.

**Other.** DbUp (decision 4) serves one script `0001` and the "database is newer" flag (`GetExecutedButNotDiscoveredScripts`); `Deploy` keeps a workaround through `SharedConnection` and a manual `BEGIN IMMEDIATE`. `PRAGMA user_version` with the schema number closes the same requirements (R9, decision 39) in about 30 lines and removes a package. The gain is small, the risk is one's own deployment code; the test `Open_ManyStoresAtOnce` checks it. Dapper (decision 7) is used in two files for mapping rows; keep.

### Question 4. Steps 3 and 4 of plan P3 and decision 53

| Element | Requirement that is not met without it |
|---|---|
| `PreToolUse` hook | R6 (the assignee gets an explicit refusal: P2 step 4, decisions 21, 23, 24); R7 (decision 53): without the hook the server does not tell a subagent from the lead, because a subagent shares the process and the session hash (T0015). |
| `LEAD_REQUIRED` | R6. The server issues the code when there is no lead flag (decision 23: no flag → assignee). Replaces the `McpException` "call bind_lead first" from `RequireLead`. |
| Call journal as a file (41) | R8 ("every action": P2 step 3, decision 31) and R7 (the line contains the agent flag). The change journal in the database does not record reads and refusals. |
| Run: two leads claim one task | R4. The test `SharedDatabaseTests` checks this on two server processes; a run in CLI checks the same on a real client and the real `CLAUDE_CODE_SESSION_ID`. The binding after `--resume`/`--continue`/`--fork-session` is removed by decision 52. |
| Run: an assignee calls a lead tool | R6; checks the chain "hook → flag → server". The only way to check `updatedInput` on an MCP tool (T0023 did not check this). |

None of these four can be removed. Beyond R6–R8, the excess in them:

- A separate "lead or not" flag set by the hook, if the hook already passes `agentId`: the server derives the flag itself (empty `agentId` — the main chat). One field instead of two.
- The session hash in every line of the call journal with a file per session (decision 41): the file already belongs to one session; the hash in the file name is enough. A trifle; the owner's decision.
- A copy of the arguments in the journal (decision 31) is needed only if the owner is interested in what exactly the agent called; for "who called what" the tool, outcome and `agentId` are enough. HYPOTHESIS: the log volume is small at a few calls per minute, the gain is insignificant.

**The simplest way to fulfill requirement 53.**

1. One `PreToolUse` hook on .NET with the matcher `mcp__gray-factory-mcp__.*`. On every call it reads the input and always writes into `updatedInput` one field `agentId`: `agent_id` if it is in the hook input, otherwise an empty string. The value is always overwritten, to erase the model's substitution (T0021, T0023). Adding the `agentType` field is not required: for `general-purpose` it is known (`general-purpose`, T0022) but does not give the assignee role; it can be written for a human to read.
2. The server declares `agentId` as an optional parameter of all 13 tools (except, possibly, `probe`), reads it first: empty — the main chat calls; otherwise a subagent. A mutating call without the lead flag (decision 23: both an empty `agentId` and "the hook did not fire") — `LEAD_REQUIRED`. "The hook did not fire" cannot be told from "main chat" by one empty field: to tell them apart, the hook writes an explicit value (for example `agentId = "main"`), and the absence of the field means "the hook did not fire".
3. The call journal (a file per process) writes a line: time, tool, `agentId`, outcome (and arguments, if the owner keeps them). The change line in the database, if needed, stores the same `agentId` instead of `Caller` after T0053; this is not required if the call journal is stored alongside.

What is known (T0021–T0023): the hook fires on `mcp__<server>__<tool>` (documentation and T0022 on `Read`); `agent_id` and `agent_type` exist only for a subagent, the main chat does not have them; `updatedInput` is executed instead of the model's arguments, the model does not notice the substitution (T0023, the built-in `Read`); a `deny` refusal for a subagent only works (T0022 H3).

What is missing (all `UNCHECKED`):
- A check on an MCP tool of our own server: an input schema with the `agentId` parameter, how the client handles `updatedInput` if the field is declared, and what the .NET SDK does if the field is not declared. T0021 directly leaves this open.
- Stability of `agent_id` between calls of one subagent and behavior on resume and with nested subagents: in T0022 there is one call per subagent, one run.
- Behavior of the hook in the owner's Windows app (all trials are in `claude -p`); for CLI trials the rule "MCP lab target client" confirms the CLI client.
- Matching `agent_id` with the assignee's role and ticket: decision 53 calls it unsolved. `agent_id` is created when a subagent is launched, the lead gives the role and ticket number in the request; the server has no event "a subagent started work on T0049". HYPOTHESIS: the simplest answer is not to match in real time, but to see from the call journal which `agentId` called `show_ticket T0049` (reading calls get into the journal per decision 31). This gives the correspondence after the fact without a new mechanism. The `SubagentStart` hook is an alternative, it was not studied in T0021–T0023 (`UNCHECKED`).
- Of the wording "tell apart the main chat and each subagent": does the owner require telling apart two subagents of one role in one session? `agent_id` gives this; the role does not.

### Question 5. Links and order

- T0053 (lead name, `bind_lead`, `LeadBindings`, `Caller`) goes first: after it `Caller` and `LeadName` become a hash, `SessionHash` reduces to `string?` (removes `SessionHashStatus`), `boundLead` in `probe` disappears, `CreatedInSessionId` duplicates `Journal.Caller` of the `CREATED` line. Note a hidden dependency: `CommandRunner.Execute` rejects an empty `Caller` (`INVALID_ARGUMENT`), and the column `Journal.Caller` is `NOT NULL`; decision 52 allows an empty hash. This must be solved in T0053, otherwise a call without a hash will fail.
- `expectedVersion` → `VERSION_CONFLICT`, `Stale`, the `Version` columns (3 tables), `VersionBefore/After`, the returned `bool` of `UpdateTask/UpdateTicket`, the contract `InvalidOperationException` and `StoreContractViolationTests`. Remove with one ticket together with the role: they change the same four tool signatures and tests.
- `role` at the number: independent of the rest, but touches the same signatures; convenient in one ticket with the version.
- `commit_ticket` → `TicketPath`, `TicketFileName.Matches`, `PUBLISHED`, `--runtime-root`, `CommandContext`, the special branch `NEW → IN_PROGRESS`, the path trigger, the path `CHECK`. `--runtime-root` cannot be removed without removing `commit_ticket`; `TicketPath` cannot be removed without deciding how the assignee finds the file.
- `claim_task` → `CLAIM_REQUIRED`, `NOT_CLAIMABLE`, `CLAIMED`, the trigger `LeadNameWrittenOnce`, two `CHECK`s, an `AllowedMoves` branch. Do it after T0053 (otherwise the edit goes twice).
- `ExternalId` → `EXTERNAL_ID_MISMATCH`, `FindTaskByExternalId`, the trigger `KeyFieldsImmutable` (decision 45), the empty value rule (46); independent.
- Triggers: independent of the code, but their tests (`DatabaseConstraintTests`, `TransitionTests`) touch the same `TemporaryDatabase`; the decision on triggers should be made before the removals above, otherwise tests will have to be edited twice.
- Step 3 of P3 (hook, `LEAD_REQUIRED`, call journal) adds the `agentId` argument to every tool. Build it after simplifying the signatures (version, role), so as not to edit each one twice. HYPOTHESIS: the order is T0053 → simplifications → hook and journal → run in CLI.

Order: 1) T0053; 2) trifles without losses (`instanceId`, hash statuses, `TICKET_NUMBERS_EXHAUSTED`, the field in responses); 3) the owner's decisions on version, role, `commit_ticket`, `claim_task`, `ExternalId`, triggers; 4) step 3 of P3; 5) the step 4 run.

## INCONCLUSIVE

- The usefulness of `probe` for the owner (section of question 3): whether it is needed if T0053 removes `boundLead`, while the hash is visible through `CreatedInSessionId`/the journal. There is no data on how the owner uses it.
- How many calls LLM leads really make superfluous because of `VERSION_CONFLICT`: there were no runs with a real lead on the server; the estimate of the cost for the agent is based only on reading the code and signatures. It can be measured in the step 4 run.
- Whether `fileNamePrefix` and the `Outcome` field in the journal are needed as separate columns and in what form: no requirements found, but there is almost no cost either; left.

## FACTS

### Delivered

#### Requirements

| № | Requirement | Source |
|---|---|---|
| R1 | The server issues ticket numbers `T` + four digits, does not change or reuse them | ticket Inputs; `common.md`; P2 step 4 |
| R2 | Store task and ticket states and a change journal | ticket Inputs; P2 step 3; decisions 29, 30 |
| R3 | Assignees read tickets (read only) | P2 step 4 (the owner's requirement) |
| R4 | Two leads do not claim one task | ticket Inputs; P3 step 4 |
| R5 | The server holds the invariants; the agent keeps no accounting and does not invent identifiers | decision 14 |
| R6 | An assignee that called a lead tool gets an explicit refusal with a reason | P2 step 4; decisions 21, 23, 24 |
| R7 | Know which agent (main chat or subagent) called which tool | decision 53 |
| R8 | A journal of every call, including reads and refusals | P2 step 3; decisions 31, 41 |
| R9 | The database is deployed and updated without manual work; an old server does not work with a new database | model "Deployment"; decisions 28, 39, 48 |
| R10 | Refusals are explanatory, with the current record | decisions 14, 49, 50 |

#### Inventory: tools (14 in `aced70d`)

| Tool | Arguments | Requirement / decision |
|---|---|---|
| `probe` | none; response `processId`, `instanceId`, `claudeCodeSessionId{status,sha256}`, `boundLead` | decision 43; no requirement (`instanceId`, `status`, `boundLead` see candidates) |
| `bind_lead` | `name` | outside scope (T0053) |
| `show_ticket` | `ticket` (`T0049`) | R3; "show a ticket" was named by the owner |
| `list_tickets` | `role`, `state` | R3 ("my tickets by role and state", approved by the owner) |
| `search_tickets` | `fragment` | R3; named by the owner; the rule for finding a lost ticket (P2 "After the lab") |
| `list_task_tickets` | `taskId` | decision 6 / model "Reading"; the scenario is not named in the rules; `NOT_FOUND` refusal — decision 49 |
| `show_task` | `taskId` | decision 6; the lead needs it to learn the version |
| `list_tasks` | `state` | decision 6; the only way to find a task number without remembering it |
| `get_or_create_task` | `title`, `externalId?` | R5; decisions 22, 34, 35, 45, 46 |
| `claim_task` | `taskId`, `expectedVersion` | R4; decisions 9, 10, 20 |
| `change_task_state` | `taskId`, `expectedVersion`, `newState` | R2; decision 20; `CLAIM_REQUIRED` |
| `get_or_create_ticket` | `role`, `title`, `taskId?`; response with `fileNamePrefix` | R1, R5; decisions 16, 18, 26, 34 |
| `commit_ticket` | `ticket`, `role`, `expectedVersion`, `ticketPath` | decisions 16, 25; R2 (state `IN_PROGRESS`) |
| `change_ticket_state` | `ticket`, `role`, `expectedVersion`, `newState`, `outcome?` | R2; decision 20; model "Commands" |

Response envelopes: `ToolResponse{record, rejectionCode, rejection}`, `ListResponse{items, ...}`, `IssuedTicketResponse{record, fileNamePrefix, ...}` — R10 (a refusal as an ordinary response, not a tool error). Database failure — `McpException` (decision 32). `TicketView` fields: `ticketId, taskId, role, title, state, outcome, ticketPath, createdInSessionId, version, createdAt, updatedAt`; `TaskView`: `id, externalId, title, leadName, state, version, createdAt, updatedAt`. The `createdInSessionId` field in the response to the agent is needed by no requirement (decision 19: "origin and diagnostics").

#### Core refusal codes (9 in `RejectionCodes.cs`) and server ones

| Code | Where it is used | Requirement / decision |
|---|---|---|
| `INVALID_ARGUMENT` | argument parsing, `CommitTicket` checks, empty title, `Caller` empty | R10; decision 12 |
| `NOT_FOUND` | `TaskChange.Missing`, `TicketChange.Missing`, `GetOrCreateTicket`, reads | R10; decisions 12, 49, 50 |
| `ROLE_MISMATCH` | `get_or_create_ticket` (key), `change_ticket_state`, `commit_ticket` | decision 18 / model "Commands" |
| `VERSION_CONFLICT` | 4 commands | decision 20 |
| `CLAIM_REQUIRED` | `ChangeTaskState` | decision 10 |
| `NOT_CLAIMABLE` | `ClaimTask` | R4 |
| `INVALID_TRANSITION` | `ChangeTaskState`, `ChangeTicketState`, `CommitTicket` | R2; decision 12 |
| `TICKET_NUMBERS_EXHAUSTED` | `GetOrCreateTicket` | no requirement; a consequence of the format `T`+4 digits |
| `EXTERNAL_ID_MISMATCH` | `GetOrCreateTask` | decisions 22, 35 |
| `LEAD_REQUIRED` (not yet) | step 3 of P3 | R6; decision 24 |

#### Inventory: schema `0001_CreateSchema.sql`

| Element | Requirement / decision |
|---|---|
| `Tasks`: `Id AUTOINCREMENT`, `Title UNIQUE`, `ExternalId UNIQUE CHECK`, `LeadName`, `State CHECK`, `Version`, `CreatedAt`, `UpdatedAt` | R1, R2; decisions 22, 34, 45, 46; `LeadName` and its `CHECK` — decision 9, after 52 a hash |
| `CHECK (State<>'NEW' OR LeadName IS NULL)` and its pair | decisions 9, 10; no requirement (internal consistency) |
| Triggers `Tasks_IdImmutable` (13), `Tasks_KeyFieldsImmutable` (45), `Tasks_LeadNameWrittenOnce`, `Tasks_StateTransition` (model "Transitions twice") | decisions; no requirement, the scenario is a code error or manual SQL |
| `Tickets`: `Number AUTOINCREMENT CHECK 1..9999`, `TaskId FK`, `Role CHECK`, `Title`, `State CHECK`, `Outcome`, `TicketPath`, `CreatedInSessionId CHECK`, `Version`, dates | R1, R2; decisions 16, 19, 27 |
| `CHECK` of the consistency of state and path | decision 16 |
| Indexes `Tickets_TaskIdTitle`, `Tickets_TitleWithoutTask` | decision 18; R5 |
| Triggers `Tickets_StateTransition`, `Tickets_PathSetOnPublication`, `Tickets_FixedFields` | decisions 16, model; no requirement |
| `Journal`: `Id, At, Caller, Event, Entity, EntityKey, StateBefore/After, VersionBefore/After, Outcome, TicketPath`; without triggers (44); no tool reads it | R2; decisions 29, 30; the version columns go away with decision 20 |
| Table `LeadBindings` (created in code, not in the schema) | outside scope (T0053) |
| `SchemaVersions` (DbUp) | R9; decision 4 |
| WAL, lock wait 30 s, pool off | decisions 8, 38; R9 |

#### Inventory: core and packages

- `GrayFactory.Tracking`: the commands `GetOrCreateTask/Ticket`, `ClaimTask`, `ChangeTaskState`, `ChangeTicketState`, `CommitTicket`; `CommandRunner` (one transaction per command, decision 38); `TransitionRules` (a duplicate of the triggers); `ModelNames`; `TicketFileName`; `JournalEvent` (`CREATED`, `CLAIMED`, `STATE_CHANGED`, `PUBLISHED`); `ITrackingReader/Store/Transaction`.
- `GrayFactory.Tracking.Sqlite`: `SqliteTrackingStore` (deployment, reads, write), `SqliteTrackingTransaction`, `DatabaseSchemaTooNewException` (decisions 39, 48), `StoredTime`, the rows `TaskRow`, `TicketRow`.
- Server: `Program` (exit code 2), `ServerArguments` (`--runtime-root` required, `--db` optional; decision 51 outside scope), `ServerOptions`, `ModelArguments`, `SessionHashReader`, `DatabaseCalls`.
- Packages: `ModelContextProtocol.Core` 2.4.1, `Microsoft.Data.Sqlite` 11.0.1, `Dapper` 2.1.100 (decision 7), `dbup-sqlite` 6.0.4 (decision 4).
- Tests (count of `[Fact]`/`[Theory]` in `aced70d`): server 38 (of them `BindLeadToolTests` 8, `LeadBindingStoreTests` 3, `ProbeToolTests` 5), core 66.

#### Candidates

| № | Element | Place | Origin | What is lost | Goes away with it | Size | Recommendation |
|---|---|---|---|---|---|---|---|
| 1 | `instanceId` | `ProbeResult.cs`, `ProbeTool.cs`; user — `ProbeToolTests` | experiment P0 (`d700e67`) | nothing (`processId` stays) | 2 tests, a JSON field | ~10 lines | remove |
| 2 | Statuses `missing`/`invalid` | `SessionHashStatus.cs`, `SessionHashReader.cs`, `SessionHash.cs`; users check only `Present` | experiment P0; the type appeared in `aced70d` | the difference between "none" and "empty" in `probe` | the file `SessionHashStatus.cs`, 1 Theory variant | ~25 lines | remove (do after T0053) |
| 3 | `TICKET_NUMBERS_EXHAUSTED`, `ReadLastTicketNumber` | `GetOrCreateTicket.cs:60-65`, `RejectionCodes.cs`, `ITrackingTransaction.cs`, `SqliteTrackingTransaction.cs`, `StoreStub`; description in `ServerOptions.cs`, `README.md` | core `af32f1f`, rule `T`+4 digits | a clear message on the 9999th ticket (you get a `CHECK` error) | 1 test, an interface method | ~25 lines | remove: `INSERT` without an explicit number, `RETURNING Number` |
| 4 | Field `createdInSessionId` in `TicketView` | `TicketView.cs`; no users among agents, 1 test | decision 19 | 64 characters in every response | one line | ~3 lines | remove from the response (for the column see candidate 5) |
| 5 | `CreatedInSessionId` in the database | schema (column, `CHECK`, trigger `FixedFields`), `GetOrCreateTicket` (64 hex check), `TicketRecord`, `TicketRow`, `SqliteTrackingTransaction`; 17 `src` lines, 4 tests | decisions 19, 27 | ticket origin without SQL over the journal | `CHECK`, a check, 3 tests | ~40 lines | the owner's decision; after T0053 it duplicates `Journal.Caller` of the `CREATED` line |
| 6 | `expectedVersion`, `VERSION_CONFLICT`, `Version` columns | see question 3 | decision 20 | protection from ABA and from "a decision on an old read" | `Stale`, `bool` in `Update*`, `StoreContractViolationTests`, `VersionBefore/After` | ~51 `src` lines, ~45 test lines | the owner's decision (I recommend removing) |
| 7 | `role` at the ticket number | `change_ticket_state`, `commit_ticket`, `ChangeTicketState`, `CommitTicket`, `TicketChange.OtherRole` | model "Commands"; P2 "strict upsert" | a typo check on a ticket of another role | a parameter, part of the tests | ~30 lines | simplify |
| 8 | Five immutability triggers | schema: `Tasks_IdImmutable`, `Tasks_KeyFieldsImmutable`, `Tasks_LeadNameWrittenOnce`, `Tickets_PathSetOnPublication`, `Tickets_FixedFields` | decisions 13, 16, 45 | protection from manual SQL and a future code error | 13 tests of `DatabaseConstraintTests` partly | ~35 SQL lines | the owner's decision (keep `CHECK` and indexes) |
| 9 | Transition triggers and `TransitionRules` in two copies | schema `*_StateTransition`, `TransitionRules.cs`, `TransitionTests` | model, P2 step 4 | manual SQL | the cross-check test | ~20 SQL lines | the owner's decision |
| 10 | `commit_ticket`, `TicketPath`, `--runtime-root` | see question 3 | decisions 16, 25, 26 | "`IN_PROGRESS` ⇒ the file exists"; the path in responses | see question 3 | 41 `src` lines, 44 test lines | the owner's decision |
| 11 | `claim_task` separately | see question 3 | decisions 9, 10 | the explicit name "claim" | see question 3 | 11 `src` lines, 21 test lines | the owner's decision, after T0053 |
| 12 | `ExternalId`: `UNIQUE`, `EXTERNAL_ID_MISMATCH` | see question 3 | decisions 22, 35, 45, 46 | protection from a duplicate Jira number | see question 3 | 29 `src` lines, 29 test lines | the owner's decision (simplify to a column or remove) |
| 13 | `PAUSED`, `BLOCKED`, `IN_REVIEW` | `TaskState.cs`, `TransitionRules`, schema, `ModelNames` | model of December 13 | the ability to tell apart pause, block, acceptance | 10 lines of `TransitionTests` | ~15 `src` lines | keep (removing later is more expensive: adding a value to `CHECK` in SQLite requires recreating the table) |
| 14 | `probe` entirely | `ProbeTool.cs`, `ProbeResult.cs`, `ProbeToolTests` | decision 43 | environment diagnostics | 5 tests | ~60 lines | the owner's decision |
| 15 | DbUp instead of `PRAGMA user_version` | `SqliteTrackingStore.Deploy`, package | decision 4 | a ready library | the `SharedConnection` workaround | ~35 lines | keep; the gain is small |

### ChecksRun

- `git -C ... ls-tree -r --name-only aced70d`: 82 files; read `src` in full (core, Sqlite, server, schema), `README.md`, part of the tests (`ProbeToolTests`, `ToolCatalogTests`, `StoreContractViolationTests`, the headers of the rest).
- `git grep` over `aced70d` for `InstanceId`, `TICKET_NUMBERS_EXHAUSTED`, `SessionHashStatus.(Missing|Invalid)`, `ReadLastTicketNumber`, `ListTicketsByTask`, `ClaimRequired`, `NotClaimable`, `TargetsFrom`, `FindLeadName`, `Journal`, `ExternalIdMismatch`, `ExpectedVersion`, `VersionConflict|Stale`, `RoleMismatch|OtherRole`, `TicketPath|FileNamePrefix|TicketFileName`, `ExternalId`, `Paused|Blocked|InReview`, `CreatedInSessionId`, `RuntimeRoot|runtime-root`: users found, line counts taken from the output.
- `git log -S` for `TICKET_NUMBERS_EXHAUSTED`, `InstanceId`, `SessionHashStatus`: the introducing commits are determined.
- `grep "^Task:" MAIL/*/IN/*.md`: all 54 tickets with an empty `Task:`; `grep PAUSED|IN_REVIEW` in rules and plans: only P1 and P2-model.
- Decision 53 and reports T0021–T0023 were read selectively (lines with `agent_id`, `updatedInput`, outcomes H1–H3, U1–U2).
- `git -C ../gray-factory-mcp diff --cached` is empty.

### EvidenceAndArtifacts

- `MAIL/ANALYST/IN/T0054_20261214-0643_ANALYST_excess.md` — ticket.
- `PLANS/P2-model.md` (decisions 1–53), `PLANS/P3.md`, `PLANS/P2.md` (step 4 and "After the lab").
- Product `gray-factory-mcp`, commit `aced70d`: `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql` (triggers, `CHECK`, indexes), `src/GrayFactory.Tracking/CommandRunner.cs`, `CommitTicket.cs:55` (the only use of `RuntimeRoot`), `TaskChange.cs` and `TicketChange.cs` (`Save` throws an exception on a version miss), `ClaimTask.cs`, `ChangeTaskState.cs`, `GetOrCreateTicket.cs:60-65`, `src/GrayFactory.Mcp.Server/ServerOptions.cs`, `TrackingLeadTools.cs`, `SessionHashReader.cs`.
- `MAIL/ANALYST/OUT/T0021_20261213-2022_ANALYST_hook_report.md`, `MAIL/TESTER/OUT/T0022_20261213-2026_TESTER_hook_report.md`, `MAIL/TESTER/OUT/T0023_20261213-2029_TESTER_input_report.md`.

## JUDGMENT

### LimitsOfAnalysis

- Edit sizes are by the number of lines found by `git grep` and by the set of files, not by a real edit; these are order-of-magnitude estimates.
- Tests were read selectively; the number of mentions in tests was obtained by search, the content of all tests was not checked.
- The real behavior of an LLM lead with and without `expectedVersion` was not checked; the conclusions about "extra rounds" follow from the signatures.
- The behavior of the hook on an MCP tool, `agent_id` for repeated calls and resumed subagents was not checked (`UNCHECKED`).
- The product working copy was not read (the T0053 edit goes in parallel); the conclusion applies only to `aced70d`.

### IssuesAndRisks

- Decision 51 (a silent default database on a typo in `--db`) together with `expectedVersion`: if two leads end up in different databases, neither the version nor `NOT_CLAIMABLE` will protect them; the version does not reduce this risk.
- An empty session hash under decision 52 (`Caller` empty): the current `INVALID_ARGUMENT` and `NOT NULL` will break a call without a hash; this must be solved in T0053.
- On merging `claim_task` with `change_task_state` and removing `expectedVersion`, the refusal messages for the losing lead must be kept explanatory (decision 50).
- Any removal of columns or `CHECK` values after the first working database will require a migration; decision 28 ("no migrations") holds only while there are no working databases. It pays to simplify the schema before the first working database.

### FollowUp

- Owner: choose for each item of group 4 from `Summary` (version, `commit_ticket`, `claim_task`, `ExternalId`, triggers, DbUp, `probe`, task states) — remove, simplify or keep.
- LEAD: confirm with the owner the wording of decision 53 (in particular, whether the assignee's role or ticket is needed, or `agentId` in the journal is enough) before the step 3 ticket.
- LEAD → TESTER: a check of the `PreToolUse` hook on a tool of our own server: a declared parameter `agentId`, overwriting the model's value, stability of `agent_id` between subagent calls, a nested and a resumed subagent; conditions — local `claude -p`, one main chat and one subagent, 3–5 calls each.
- LEAD: decide whether a ticket is needed to edit `principles.md`/`state.md` for the divergence in the meaning of `NEW`, and a separate "all active tickets" call to replace the `Active` section.
