# `T0065` — Mockups of the owner's board for tasks and tickets

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0065_20261214-2121_ANALYST_board-design.md`

## Summary

- Five clickable mockups of the board were made (one HTML file per variant) and an index page `index.html`. The contents and behaviour are the same in all five: the same sample data, the same elements, the same owner actions, the same drag. The look and the composition of the screen differ.
- An addition from LEAD during the work (in the owner's words): instead of one variant, five are needed, exactly one in sea-wave colour, the other four neither green nor turquoise. This replaced the `Inputs` line "One screen variant is needed" and the single output file. No finished `board-mockup.html` existed by the time of the addition, there was nothing to rename.
- The board as shown: 7 columns of tasks by state; a task card has the number of tickets, how many of them are open, and the time in the current state; the tickets of the selected task; tickets without a task; open tickets by role; a ticket card with history and links to the ticket file and the report; three owner actions.
- Today the server provides almost everything for reading. Missing: the change history (the `Journal` table exists, there is no read tool) and the "in progress" time as a total (there is no time of taking the task). A write path for the owner's actions does not exist at all: the change tools are available only to the lead's main chat. Choosing the way is not part of the ticket.
- Every action of the mockup is an allowed task state transition by `TransitionRules.cs`. A restriction chosen by me: drag accepts only the three owner actions, although the server allows more (question 4).
- There are five questions for the owner, see `JUDGMENT / FollowUp`.
- The ticket's checks passed for all five files (the search for forbidden strings is empty, the names are cross-checked with the README, `git status` of the product is empty).

## FAILED

- The first view of variant 5 in the browser showed a broken header: the title and two captions ended up in a four-column grid and a caption was stretched into a narrow column. The cause: the number of header elements did not match the grid. Fixed with a flexible row, a screenshot after the fix was checked.
- A direct check with the tools of the browser panel failed: the panel does not give `file://` pages to scripts. I checked drag differently, see `ChecksRun`. I did not check live mouse drag: `UNCHECKED` (synthetic `dragstart`/`dragover`/`drop` events in Edge passed).

## BLOCKED

- none

## OUT_OF_SCOPE

- The server does not notify about changes (there is no subscription in the README), so the board will have to re-read the data on a timer or by a button. This belongs to the choice of the way to read, which the ticket left for the next step.
- The journal does not mark that an action was done by the owner and not by the lead: the row has only a session hash (`Journal.SessionId`), there is no "owner" sign. If the board's write path goes through the server, this has to be decided in advance.
- `Tickets.TaskId` stays on the open tickets of a closed task: decision 2 in `PLANS/P2-model.md` allows closing a task with open tickets. The mockup shows a warning, but does not solve the problem.

## CONCLUSIVE

- All read elements, except the history and the total "in progress" time, can be assembled from the existing read tools. Confirmed by the code of `TrackingReadTools.cs`, `TaskView.cs`, `TicketView.cs` and the README. The cross-check table is below.
- The three owner actions are allowed task transitions: accept = `IN_REVIEW → DONE`, return = `IN_REVIEW → IN_PROGRESS`, cancel = `NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED` or `IN_REVIEW → CANCELLED`. Source — `gray-factory-mcp/src/GrayFactory.Tracking/TransitionRules.cs`, method `IsAllowed(TaskState, TaskState)`, and the section "States and transitions" in `PLANS/P2-model.md`. The mockup builds the allowed drag targets as the intersection of the owner's set and the `SERVER` table (a copy of the core rules) in the script.
- The state names (`NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `IN_REVIEW`, `DONE`, `CANCELLED` for a task; `NEW`, `IN_PROGRESS`, `DONE`, `REJECTED`, `CANCELLED` for a ticket) and role names (`ANALYST`, `CODER`, `TESTER`, `REVIEWER`) in the mockups match `ModelNames.cs` and the README.

## INCONCLUSIVE

- Whether it is true that `UpdatedAt` of an open ticket in `IN_PROGRESS` equals the publication time: by the code of `commit_ticket` and `change_ticket_state` a ticket has no other changes, but I did not check it by running. `UNCHECKED`.
- Whether a `Journal` row is written when only `outcome` changes without a state change: `UNCHECKED` (I did not work through the journal writing code).
- Whether report files exist at the derived path for real tickets: the path is computed by the naming rule, the files were not checked. `UNCHECKED`.

## FACTS

### Delivered

Files in `DOCS/board/` (all open with a double click, without a network; every page says that the data is an example; every one has the variant's name and idea written on it):

| File | Name | Idea | Base and composition |
|---|---|---|---|
| `board-mockup-1.html` | Sea Glass | A calm board in sea-wave colour: roles on top, seven task columns under them, tickets below. | Turquoise, light, system sans-serif font; columns |
| `board-mockup-2.html` | Night Desk | A dark dense monospace console: states in a column on the left, the selected task in the centre, roles and tickets without a task on the right. | Dark grey with amber; three panels, states as a stack of rows |
| `board-mockup-3.html` | Ledger | A paper ledger with serifs and brick-red ink: each state is a horizontal row of cards, roles and tickets without a task in a side column. | Cream, serif font, blue and brick; horizontal lanes |
| `board-mockup-4.html` | Pop Board | A bright rounded board in violet-coral tones with a large font: a role strip on the left, task columns in two rows, task details below. | Lilac, light, rounded; left strip + columns in two rows |
| `board-mockup-5.html` | Swiss Rail | Strict black-white-red typography: flat task columns, a strip of roles and tickets without a task under them and a permanent panel of the selected task on the right. | Black and white with red, Helvetica, no rounding; columns + slide-out panel |
| `index.html` | — | Links to the five mockups and a line about each. | — |

Common behaviour (one and the same script, embedded in every file):

- Sample data: 8 tasks in all seven states (task 1 — 13 tickets, including rejected and cancelled ones, 2 open; it shows the case "tickets have piled up, the task is not getting solved"), 38 tickets, 8 of them without a task.
- A click on a task card selects it; a click on any ticket (in a table, in a role block) opens a card: number, role, name, state, task (link), outcome, dates, history (event, transition, note), links to the ticket file and the report.
- Buttons of the selected task: "Accept", "Return for rework", "Cancel task". Unavailable ones are disabled with a tooltip. Before the action a confirmation opens with the transition and a warning about open tickets.
- Dragging a task card: during the move the allowed columns are highlighted, disallowed ones are dimmed and labelled "Not allowed" and do not take the card; an allowed one gives the same confirmation. Closed tasks are not dragged.
- A search field by ticket name (case does not matter) filters the tables; the "Show closed" checkbox opens closed tickets without a task. The "Reset sample" button brings the data back. Changes live only in the page's memory.

Cross-check of every element and action with the server (tools of the `gray-factory` server):

| Mockup element | Does the server provide it today |
|---|---|
| Task columns for seven states; number, external number, title | Yes. `list_tasks(state)`, seven calls; fields `id`, `externalId`, `title`, `state` in `TaskView`. There is no common "all tasks", seven calls are needed. |
| Number of tickets of a task and how many are open | Yes, but without a summary. `list_task_tickets(taskId)` for each task, or `list_tickets` (without arguments — open ones, then with `state` `DONE`, `REJECTED`, `CANCELLED`) and grouping by `taskId` on the board side. |
| "How long in progress" (on the card: "in state …") | Partly. The server provides `updatedAt`; from it the time in the current state is obtained. There is no total "in progress" time and no time of taking the task: they exist only in `Journal` rows (`At`, `StateAfter`), they have no read tool. A journal read tool is needed. |
| Tickets of the selected task | Yes. `list_task_tickets(taskId)`. |
| Tickets without a task | Yes, with filtering on the board side: `list_tickets` returns `taskId`, the tool has no "without a task" filter. Open ones — a call without arguments; closed ones — calls by state. |
| Open tickets by role ("who is busy with what") | Yes, at the role level. `list_tickets()` without arguments (`NEW` and `IN_PROGRESS`), grouping by `role` or calls with `role`. The server does not know the agent on a ticket (decision 53 in `P2-model.md`): `agentId` in `calls/*.jsonl` is not linked to a ticket. The mockup does not show agents either. |
| Search by ticket name | Yes. `search_tickets(fragment)`; in the mockup the filter is local, over the already loaded set. |
| Ticket card: number, role, name, state, outcome, task, dates | Yes. `show_ticket(ticket)`: `ticketId`, `role`, `name`, `state`, `outcome`, `taskId`, `createdAt`, `updatedAt`. |
| Ticket change history | There is no tool. The data is stored: table `Journal` (`At`, `SessionId`, `Event` — `CREATED`/`STATE_CHANGED`/`PUBLISHED`, `Entity`, `EntityKey`, `StateBefore`, `StateAfter`, `Outcome`, `TicketPath`), schema `0001_CreateSchema.sql`. The README has no read tools for the journal. The "who" column in the journal is only a session hash. The history rows in the mockup are built from these columns. |
| Link to the ticket file | Yes. `ticketPath` from `show_ticket`; a `NEW` one has no path (CHECK in the schema). In the mockup the link is relative to `DOCS/board/`, that is `../../<ticketPath>`. |
| Link to the report | No. The report path is not stored in the database (decision 5). In the mockup it is derived by the naming rule: `MAIL/<ROLE>/OUT/<ticket name>_report.md`; the server does not report the file's existence (`UNCHECKED`). A cancelled ticket requires no report (`principles.md`, section 4). |
| Action "Accept" (`IN_REVIEW → DONE`) | Allowed transition (`TransitionRules.cs`). The tool `change_task_state(taskId, 'DONE')` exists, but only for the lead's main chat (`LEAD_REQUIRED` otherwise, README, section `Agent hook`). There is no write path from the board. |
| Action "Return for rework" (`IN_REVIEW → IN_PROGRESS`) | Allowed transition. Same limitations. There is no "reason" field in the model. `claimedInSessionId` does not change (`ChangeTaskState.cs`: the hash is written only on `NEW → IN_PROGRESS`). |
| Action "Cancel task" (from `NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `IN_REVIEW` to `CANCELLED`) | Allowed transition. Same limitations. The server does not close the task's tickets (decision 2). |
| Drag between columns | The same set of transitions as the three actions; disallowed columns do not take the card. The server allows the transitions `PAUSED`, `BLOCKED`, `IN_PROGRESS` from `PAUSED`/`BLOCKED`, `NEW → IN_PROGRESS`, but the mockup does not offer them (question 4). |
| Database per project | One database per project (the owner's decision, README `Storage`): the board of one project reads one database. The server does not provide the project name, the mockup does not have it. |

### ChecksRun

- Search for `http://`, `https://`, `<link`, `<script src` in all five mockups and `index.html`: `grep -c -E 'http://|https://|<link|<script src' *.html` in `DOCS/board/` → 0 in all six files.
- State and role names: I output all uppercase tokens from `board-mockup-1.html` and cross-checked them with the README and `ModelNames.cs`: no discrepancies (the script and the state table are in one and the same file for all five). Ticket states and task states are not mixed.
- `git -C gray-factory-mcp status --short` → empty (before and after the work).
- The behaviour was checked in headless Edge on test copies with an inserted script (the copies in the working directory lie outside `DOCS/board/`): for each of the five files — 8 task cards, 7 columns, 4 role blocks; selecting task 3 enables all three buttons; a synthetic `dragstart` marks `IN_PROGRESS`, `DONE`, `CANCELLED` as allowed; `dragover` over `PAUSED` is not cancelled (the column does not accept), over `DONE` it is cancelled (accepts); `drop` opens the confirmation "Accept … IN_REVIEW → DONE"; the confirmation moves the card; a click on a ticket row opens a card with history. The result is the same for the five files.
- Screenshots of the five variants were viewed; the header problem found in variant 5 was fixed (see `FAILED`).
- Live mouse drag and viewing in the real window of the Claude Windows app: `UNCHECKED`.

### EvidenceAndArtifacts

- `DOCS/board/index.html` — index of the five mockups.
- `DOCS/board/board-mockup-1.html` … `board-mockup-5.html` — the mockups.
- `gray-factory-mcp/src/GrayFactory.Tracking/TransitionRules.cs` — task and ticket transitions.
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/TaskView.cs`, `TicketView.cs`, `TrackingReadTools.cs`, `TrackingLeadTools.cs` — fields and tools.
- `gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql` — tables `Tasks`, `Tickets`, `Journal`.
- `gray-factory-mcp/README.md` — server contract; `PLANS/P2-model.md` — decisions 2, 5, 52, 53, 55, 57, 59.

## JUDGMENT

### LimitsOfAnalysis

- I did not read live server records with the `gray-factory` tools: the shape of the data was taken from the code and the README, the sample was composed by hand. Following your instruction in the ticket, I did not open `state.db`.
- The conclusions about what is missing are true for the server in the state of `gray-factory-mcp` at the time of reading (git is clean).
- The owner's wishes were said by voice and not confirmed in text; the mockup is an interpretation of them. The decoding: "accept work" = moving a task from `IN_REVIEW` to `DONE`; "return for rework" = back to `IN_PROGRESS`.

### IssuesAndRisks

- Without a new journal read the ticket card will not show the history, and the board will not show the total "in progress" time: the owner's first slice has history, so the server needs a journal read tool, or the board's way of reading has to bypass the server (a choice for the next step).
- A write path for the owner's actions does not exist yet: without it the mockup buttons change nothing. When picking the path, keep in mind the rule "only the lead's main chat can change" and that the journal will not tell the owner from the lead.
- Cancelling and accepting a task do not close its tickets (decision 2): after cancelling a task with 13 tickets the open tickets remain `NEW`/`IN_PROGRESS`, and the assignees may keep working. The mockup warns about this, but gives no solution.
- The `DONE` and `CANCELLED` columns will grow without limit; `list_tasks` has no pagination.
- "Return for rework" without a reason: the lead learns that the task was returned, but not why; the model has no field for it.

### FollowUp

Questions to the owner (the look of the board depends on the answer):

1. When cancelling a task that still has open tickets: leave them as they are (that is what the server does) or should the board offer to cancel these tickets too (each ticket is an allowed transition `NEW`/`IN_PROGRESS → CANCELLED`)?
2. When returning for rework, does the owner need to type a reason? The server does not store it; it would have to be put into the ticket outcome, into a separate ticket or passed to the lead in chat.
3. "How long the task has been in progress" — is the time in the current state enough ("in state 9 days", available today), or is the total time since the task was taken needed (requires reading the journal)?
4. Drag: keep only the three owner actions, or also allow the other transitions the server permits (`PAUSED`, `BLOCKED`, return from them to `IN_PROGRESS`, taking a task from `NEW`)? Taking from `NEW` writes into the task the session hash of whoever takes it.
5. Closed tasks (`DONE`, `CANCELLED`): show all of them in the columns or only the last week's and the rest on request?

Besides that, choosing a look variant out of five is the owner's decision. Next steps (after the look is chosen): a separate task statement for the way the board reads and writes and for the journal read tool.
