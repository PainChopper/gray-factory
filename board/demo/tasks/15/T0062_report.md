# `T0062` — Review of the Gray Factory rule fixes for the ticket tracking server

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0062_20261214-1534_REVIEWER_rules-server.md`

## Summary

Commits `9ae08f4` and `489167e` of the rules repository `D:/.DEV/gray-factory` (state `489167e`, branch `main`) were checked for consistency between the rule files and with the server contract `a9f26d8` (README and code). Verdict: `CHANGES_REQUIRED`, there are two findings, both minor and concerning an inaccurate description of the contract.

- F1. The rules describe the ticket key as "name", but the server keys an unclosed ticket by task and name across all roles; the `ROLE_MISMATCH` response is not mentioned in the rules (`rules/lead.md:54`, `:63`).
- F2. The rules attribute the `INVALID_TRANSITION` refusal on taking a task to a single cause "another chat has already taken the task" (`rules/lead.md:53`); by the contract there are more causes, and for the task title there is no uniqueness rule that the ticket title had.

Recommendation R1 — `NOT_FOUND` in `rules/lead.md:64` is described only as a lost ticket.

There are no leftovers of `00_STATE.md`, the index, `templates/state.md`, `fileNamePrefix`, the ticket title and the path in `commit_ticket`; there are no dangling links and instructions that cannot be carried out; the names of tools, parameters, response fields, states and transitions match the product. Three hypotheses (H1–H3) are put separately, they are not included in the verdict. The rules repository and the product are not changed.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

none

## CHANGES_REQUIRED

- **F1. The key of an unclosed ticket is described incompletely: task and role are not named, `ROLE_MISMATCH` is not mentioned.**
  - Rules:
    - `rules/lead.md:54`: "While a ticket is not closed, a call with its name returns that ticket instead of creating a new one".
    - `rules/lead.md:63`: "Repeating `get_or_create_ticket` with the same `role` and `name` is safe: it returns the ticket already created."
  - Product:
    - `gray-factory-mcp/README.md:133-136`: the key is "the same role, task and name", with another role — `ROLE_MISMATCH`.
    - `src/GrayFactory.Tracking/GetOrCreateTicket.cs:29-39`: the search `FindOpenTicketByName(TaskId, name)` goes without the role; a found ticket of another role gives a `ROLE_MISMATCH` refusal, a new ticket is not created.
    - `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql:40,42`: `(TaskId, Name)` and `(Name)` without a task are unique among `NEW` and `IN_PROGRESS` tickets, the role does not take part in the index.
  - Discrepancy: by `lead.md:54` a call with the name of an unclosed ticket returns that ticket. By the product this is true only when task and role match. Another role with the same name is a refusal, another task is a new ticket. `lead.md:63` does not name `taskId`: for a ticket issued within a task, a repeat without it will not return the created ticket but will create a second one.
  - Consequence: the rules describe ticket identity differently from the server and do not name the refusal that the contract itself gives when issuing tickets with a common name (for example, `CODER` and `REVIEWER` under one name while the first is open). Related to the current change: the item appeared in `489167e`.
  - What to fix: in two places name the key "task and name" among unclosed tickets of any role and add `ROLE_MISMATCH` to the list of refusals.
  - Does it block accepting the change: it does not, the verified runs 1–3 went along a path where the first ticket was closed before the second was issued.

- **F2. The `INVALID_TRANSITION` refusal on taking a task is attributed to one cause; there is no uniqueness rule for the task title.**
  - Rules: `rules/lead.md:53`: "If this call is rejected with `INVALID_TRANSITION`, another chat has already taken the task: do not work on it and tell the owner."
  - Product:
    - `gray-factory-mcp/README.md:98-100`: `INVALID_TRANSITION` for `change_task_state` also in the case when the task is "already in the requested state".
    - `src/GrayFactory.Tracking/GetOrCreateTask.cs:24-27` (comment on the command, lines 3-7): an existing task with that title is returned "in any state".
    - `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql:9`: `Title TEXT NOT NULL UNIQUE` — the title is unique across all tasks, closed ones too.
    - `src/GrayFactory.Tracking/TransitionRules.cs:11-14`: there is no transition into `IN_PROGRESS` from `DONE` and `CANCELLED`.
  - Discrepancy: the refusal will also come to a call with the title of an already closed task (`get_or_create_task` will return it, `change_task_state` to `IN_PROGRESS` will refuse) and to a repeat of one's own call whose response was lost (`IN_PROGRESS` → `IN_PROGRESS`). The rules name a single cause and tell to stop and tell the owner that another chat took the task. For tickets, a rule is dedicated to such a trap, "give a name that others do not have" (plan P4, "Finding during preparation", the line about `Tickets_TitleWithoutTask`); for the task title, which is globally unique, there is no analogue in the rules.
  - Consequence: a wrong explanation to the owner on reuse of a title or on a repeated call. Related to the current change: the item was introduced in `9ae08f4`.
  - What to fix: in `lead.md:53` do not limit the cause to "another chat" (the refusal means that the task is not in `NEW`) and add a rule about a task title that other tasks, closed included, do not have.
  - Does it block accepting the change: it does not, runs 2 and 3 went with a new title and a free task.

## FACTS

### Inputs

- Diffs: `git -C D:/.DEV/gray-factory show 9ae08f4` and `show 489167e` (8 files; `templates/state.md` deleted); the whole rules repository at state `489167e`, including `router.md`, `principles.md`, `README.md`, `roadmap.md`, `rules/`, `templates/`, `setup/`.
- Plan `PLANS/P4.md` in full: the owner's decisions 1–10, runs 1–3.
- Product contract `a9f26d8`: `README.md`, and where it is silent — the code `src/GrayFactory.Tracking/` (`TransitionRules.cs`, `GetOrCreateTicket.cs`, `GetOrCreateTask.cs`, `ChangeTaskState.cs`, `ChangeTicketState.cs`, `CommitTicket.cs`, `TicketFileName.cs`), `src/GrayFactory.Mcp.Server/` (`TrackingLeadTools.cs`, `ServerOptions.cs`, `IssuedTicketResponse.cs`, `TicketView.cs`), schema `0001_CreateSchema.sql`.
- Role rules: the snapshot `../gray-factory/` (`router.md`, `principles.md`, `rules/common.md`, `rules/reviewer.md`, `templates/review-report.md`); I did not read `rules/review-csharp.md`, there is no C# in the ticket.
- Check journal: `RUNLOGS/T0062_20261214-1534_REVIEWER_rules-server_log.txt` — the state of both repositories at the end and the search results.
- `git -C D:/.DEV/gray-factory status --short` at the beginning and at the end — empty; `rev-parse --short HEAD` — `489167e`. `git -C ../gray-factory-mcp status --short` at the end — empty, `HEAD` — `a9f26d8`.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Contradictions inside the rules: ticket states and transitions | `principles.md:67-71`, `rules/lead.md:56-60`, `rules/common.md:76` | The states `NEW`, `IN_PROGRESS`, `DONE`, `REJECTED`, `CANCELLED` and the transitions match in all places; `NEW` → `IN_PROGRESS` only through `commit_ticket`. | met |
| Contradictions: task states and transitions | `rules/lead.md:53`; `TransitionRules.cs:9-16` | `NEW`→`IN_PROGRESS`, `IN_PROGRESS`→`IN_REVIEW`/`PAUSED`/`BLOCKED`, `IN_REVIEW`→`DONE`/`IN_PROGRESS`, `PAUSED`/`BLOCKED`→`IN_PROGRESS` are allowed. | met |
| Contradictions: who is allowed to do what | `rules/common.md:76`, `rules/lead.md:52`, `rules/watchdog.md:3`, `rules/teacher.md:18,27`, `principles.md:124` | Only `LEAD` creates and changes; `TEACHER` and subagents read; `WATCHDOG` does not create tickets. Matches `LEAD_REQUIRED` in the product. | met |
| Contradictions: ticket file name and path | `rules/common.md:65-69`, `rules/lead.md:54`, `templates/lead-prompt.md:5`, `templates/task.md:46` | The format `<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<slug>.md` is one in all places and matches `TicketFileName.cs:20`. | met |
| Contradictions: the `Task` field of the template and the task in the database | `rules/common.md:53`, `rules/lead.md:53`, `templates/task.md:4` | `Task` takes the owner's external identifier, in the database it is the task's `externalId`; the task number is not written into the file. There is no contradiction. | met |
| Discrepancies with the product: tools, parameters, response fields | `rules/lead.md:52-64`, `rules/common.md:76`, `rules/teacher.md:18`; `README.md:103-142`, `TrackingLeadTools.cs`, `IssuedTicketResponse.cs`, `TicketView.cs` | `get_or_create_ticket` (`role`, `name`, `taskId`), `commit_ticket` (`ticket`), `change_ticket_state` (`ticket`, `newState`, `outcome`), `get_or_create_task` (`title`, `externalId`), `change_task_state` (`taskId`, `newState`), `show_ticket`, `search_tickets`, `list_tickets` without arguments, the fields `record.ticketId`, `ticketPath`, `rejectionCode`, `rejection` match. | met |
| Discrepancies: refusals, ticket key, titles | `rules/lead.md:53,54,63,64` | F1, F2 and R1 found. | not met |
| Leftovers of the former design | search for `00_STATE`, `state\.md`, `fileNamePrefix`, `title` (see journal) | The first three — zero occurrences. `title`: 8 occurrences, none refers to a ticket title in the database (analysis below). Index, `Active`, `History` — zero occurrences. | met |
| Dangling links and anchors | all `](...)` in `README.md`, `principles.md`, `roadmap.md`, `router.md`, `rules/lead.md`, `common.md`, `teacher.md`, `watchdog.md` | All target files exist; the anchors `#4-ticket-its-state-and-report`, `#3-runtime-directory-structure`, `#report-templates-by-role`, `#models-and-reasoning-depth`, `#acceptance` match the headings. There are no links to `templates/state.md` or to a nonexistent instruction. | met |
| Instructions that cannot be carried out | `rules/common.md:76`, `rules/teacher.md:18`, `rules/lead.md:52-64` | `show_ticket` and `list_tickets` are reading ones and open to all roles (`README.md:103-108`); modifying calls are assigned only to `LEAD`. Writing the ticket file at `ticketPath` is an action of `LEAD`. | met |
| Language errors that change meaning | changed lines of the two commits | There are none; terminology discrepancies are put as hypotheses. | met |

Analysis of the `title` occurrences: `roadmap.md:9` and `rules/lead.md:22` — commit title; `rules/lead.md:53` — the `title` parameter of the `get_or_create_task` tool, a task has it (`TrackingLeadTools.cs:15`); four report templates `templates/*-report.md:1` — report title. The ticket title as a database field is mentioned nowhere. In `templates/task.md:1` there remains a free file heading `<brief name of the assignment>`; the rules do not tie it to the database.

The rest was checked without findings: `principles.md:37-38` (map: `state.db`, `calls/` — product defaults, `README.md:67-68,181`), `principles.md:61` (the fields "number, role, name and state" correspond to `TicketView`), `rules/lead.md:55` and `:57` (`list_tickets` without arguments, `NEW` → `CANCELLED` is allowed by `TransitionRules.cs:20`), `rules/lead.md:62` (`LEAD_REQUIRED` with the hook not connected — `README.md:63`), `README.md:26`, `roadmap.md:3-4`, `rules/watchdog.md:3`, `rules/teacher.md:18`.

### Recommendations

- **R1.** `rules/lead.md:64`: "If you have lost the number of a ticket or the server answers `NOT_FOUND`, look for the ticket with `show_ticket` by number and with `search_tickets` by name. If it is not found, issue a new ticket and continue the work under it." By the contract `NOT_FOUND` from `get_or_create_ticket` means that there is no task with the passed `taskId` (`README.md:136`, `GetOrCreateTicket.cs:41-44`), `NOT_FOUND` for a task is also returned by `change_task_state`, `show_task`. Then "issue a new ticket" will repeat the same call with the same refusal. I propose separating in the item `NOT_FOUND` for a ticket from `NOT_FOUND` for a task (look for the task through `list_tasks` or `show_task`). Benefit: the item describes all cases in which the server answers `NOT_FOUND`. It does not block accepting the change.

### FollowUp

- After fixing F1 and F2 repeat one lead run on a case that touches what was fixed: two tickets under one name while the first is still open, and a repeated `get_or_create_task` call with the title of a closed task. Runs 1–3 did not cover this (P4: "Server refusals, an invalid name and a repeated name with an unclosed ticket the run did not touch").

## HYPOTHESIS

Not confirmed, not included in the verdict.

- **H1. "Issued" means two different moments.** `rules/lead.md:54`: "To issue a ticket, call `get_or_create_ticket`"; `principles.md:67`: `NEW` — "The ticket number has been issued. The ticket file is not yet published."; but `principles.md:59`: "Once a ticket is issued, the task statement stays unchanged" and `rules/lead.md:69`: a ban on changing "the statement of an already issued ticket". If "issued" is the issuing of a number, the ban takes effect before the file is written. If it is publication (`IN_PROGRESS`), the term in `lead.md:54` and `principles.md:67` is used differently. I am not sure that this is a defect and not my interpretation: the meaning of the ban is clear from context.
- **H2. "Assignment" and "task" carry two meanings.** `rules/lead.md:3`: "For each assignment, create a ticket … assign one subagent"; `principles.md:32`: "forms one or more assignments" — an assignment is the unit of work of one ticket. `rules/lead.md:53`: "Keep an assignment as a task in the database … Pass the `taskId` in every `get_or_create_ticket` call for this assignment … When the work on the assignment is finished and verified, move the task to `IN_REVIEW`" — here assignment is the whole of the owner's request made of several tickets. The terminology discrepancy existed before too (`lead.md:76` — "the owner's assignment"), but the word "task" is now also a database entity, while `common.md:69` and `lead.md:54` say "short task name" about the ticket name. The meaning of item 53 is restored from context, so it is left as a hypothesis.
- **H3. Time zone of the file name.** `rules/common.md:69`: "Give the date and time in the project's time zone."; the server builds the time in the ticket name in the process's local time zone (`README.md:131-132`, `TicketFileName.cs:19-20`). The "project time zone" is not set anywhere in the rules or in `setup/AGENTS.md`; if it differs from the machine's time zone mode, the time in the ticket name and in the names of reports and logs that assignees compose will diverge. The divergence is possible only with a setting I have not seen.
