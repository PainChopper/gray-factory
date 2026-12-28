# `T0073` — How the owner's board reads and changes the database

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0073_20261214-2206_ANALYST_board-data-access.md`

Paths like `src/...`, `README.md`, `tests/...` in the report are relative to the product directory `gray-factory-mcp/`. Paths `DOCS/`, `PLANS/`, `MAIL/` are relative to `RUNTIME_ROOT`.

## Summary

**Recommendation.** Variant A: a small web host in .NET (a new project `GrayFactory.Board`) next to the server. The owner starts it, it listens only on `127.0.0.1`, serves the built page and a short JSON interface. It reads and writes the database with the same libraries as the MCP server: `GrayFactory.Tracking` and `GrayFactory.Tracking.Sqlite`. Every change goes through `CommandRunner.Execute(...)`, so the core holds the transition rules, as now. Agents do not need this process and it is not between them and the database.

The requirement that is not met without the host: a page in a browser cannot speak over stdio and open SQLite, and writing has to be done with the core rules (decision 59: there are no triggers in the database, writing past the core is protected by nothing).

- Answers to the six questions, in order: question 1 — the section "Design variants"; question 2 — the reading table; question 3 — the change table and the section "How to tell the owner apart"; question 4 — the section "Learning about changes"; question 5 — the section "Board project"; question 6 — the section "First step and order".
- Reading: almost everything the board needs is already in the core. Three things have to be added: reading the journal by record (ticket history), the list of days on which something changed in the project (project working days), reading closed tasks in parts. Nothing needs to be added to the MCP server for the board: the host reads the core directly.
- Changes: the core performs all three owner actions and drag today. Needed: make the transition rules readable for the host (now `TransitionRules` is `internal`), agree on the owner's marker in the journal. The `LEAD_REQUIRED` check lives only in the MCP server (`ToolCallFilter`), the host does not pass through it, it need not be changed.
- Journal: changing the schema is not necessary. The owner can be marked by a reserved session hash (it fits the `CHECK` of the schema). A "who" column in the journal is a costlier variant, see decision 3.
- Learning about changes: the board re-reads the data on a timer; the lead learns about the owner's changes only by re-reading the state. No new tools are needed, the lead's rules have to be fixed in five places (the list is below).
- First step: a read-only host plus a page with task columns by the approved look, on real lab data. Neither the core nor the MCP server has to be changed for it. More in the section "First step and order".
- A finding affecting data: for tickets loaded from the old index, `UpdatedAt` equals the loading time (`TicketIndexImporter.cs:138`), not the time of their real last change. The age of such open tickets will be counted from the loading day. `HYPOTHESIS`: the lab database has such tickets (there are 73 ticket files in `MAIL/*/IN/`).
- Not checked: I did not read the live database data (`state.db` was not opened, `gray-factory` tools were not called); nothing was run or built. `UNCHECKED` items are marked in the text.

**Decisions for the owner (seven):**

1. Design: A (recommended) — our own host over the core; B — the page speaks to the MCP server over HTTP; C — read only from a snapshot, actions through the lead's chat.
2. What the host is made with: ASP.NET Core (the shared framework `Microsoft.AspNetCore.App`, included in .NET, no NuGet packages; 10.0.16 is installed on the machine) or `System.Net.HttpListener` from the base library (no framework, but we write routing and file serving ourselves).
3. How to tell the owner apart in the journal: a reserved session hash (recommended, the schema and the core do not change) or a new column `Journal.Actor` by script `0002` (the schema changes).
4. What to do when the owner takes a task from `NEW` by drag: write the owner's marker into the task (recommended), leave the field empty, or not offer this transition.
5. Toolset for the page: Node.js + npm, React, React DOM, TypeScript, Vite, the React plugin for Vite, Storybook (list below) — agree or replace.
6. Where it lies and how it is published: in the product repository (`board/` for the page, `src/GrayFactory.Board/` for the host), publication to `D:/.DEV/gray-factory-2/board` next to `server` and `hook` (recommended) or a separate repository.
7. How the lead sees the owner's changes: re-read the state (recommended, plus the owner's words in chat) or add a journal read tool to the MCP server.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- Schema version and sessions. If the board host is newer than the published server and updates the database with a schema script, sessions with the old server will refuse to start at the next launch (`DatabaseSchemaTooNewException`, decisions 39, 40, 48; `SqliteTrackingStore.cs:154-184`). The host and the server must be published from one build (section "Board project").
- Session hash and owner marker: now `CommandRunner` accepts any 64-character hash (`CommandRunner.cs:44-49`). This gets in the way of nothing in a lenient environment (decision 62), I note it only as the reason why the owner's marker is a convention and not protection.
- Tickets loaded from the index have in the journal a `CREATED` row with the loading time, without a session (`TicketIndexImporter.cs:88`). Project working days before the loading are not visible in the journal. If earlier days matter to the owner, a decision will be needed (not considered in this answer).
- The report path is not stored in the database (decision 5). A host running on the same machine can compute the path by the naming rule and check that the file exists; the T0065 mockup derived the link without knowing whether the file exists. This is an improvement of the card, not a requirement of the ticket.
- Cancelling a task with open tickets, as before, does not close the tickets by itself (decision 2). The board does it with separate commands, see question 3.

## CONCLUSIVE

- Question 1. The page can reach the database in three real ways (section "Design variants"); A is recommended. Grounds: it is the only one of the three that meets all the owner's requirements (journal reading, changes by all transitions, loading in parts, updating) without a new NuGet package and without a new layer between agents and the database. Confirmed: `src/GrayFactory.Mcp.Server/GrayFactory.Mcp.Server.csproj` contains the only MCP package (`ModelContextProtocol.Core` 2.4.1); `SqliteTrackingStore` and `CommandRunner` are public and not tied to MCP; the storage is designed for several processes on one file (`README.md`, section "Storage"; `SqliteTrackingStore.cs:36-59, 139-147`).
- Question 2. Of the owner's wishes for reading, ready today are: tasks by state, the tickets of a task, tickets without a task (filtering on the host side), open tickets by role, a ticket card without history, calendar age. Three things are missing, each a small read method in `ITrackingReader` and in `SqliteTrackingStore`: the journal by record, project working days, closed tasks in parts. The `Journal` table holds all the needed columns (`src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql:51-64`), there are no read methods for it (the word "Journal" is not in `ITrackingReader.cs`). Confirmed by a code search: `Journal` occurs only in the writing part of the core and in the server's call journal.
- Question 3. All changes go through `CommandRunner.Execute(new ChangeTaskState(...))` and `new ChangeTicketState(...)`: the command checks the rules and writes the change and the journal row in one `BEGIN IMMEDIATE` transaction (`ChangeTaskState.cs:14-38`, `TaskChange.cs:10-16`, `SqliteTrackingStore.cs:139-147`). A stale drag (a call based on an old read) is rejected by the core with `INVALID_TRANSITION` and the current record, because it checks the current state inside the write transaction. The owner is told apart by a marker in the journal's `SessionId` (decision 3). Do not touch `LEAD_REQUIRED`.
- Question 4. No new notification mechanisms are needed: the board periodically re-reads the snapshot; the lead re-reads the state before actions. Grounds: the load is negligible (the ticket's condition), reads go without blocking writers in WAL mode (`SqliteTrackingStore.cs:189-199`).
- Question 5. The board project: in the product repository; the host — `src/GrayFactory.Board/` (.NET, in `GrayFactory.Mcp.slnx`), the page — `board/` (React, Vite, Storybook), the page build puts files into the host's `wwwroot`, publication with a single `dotnet publish` command to `D:/.DEV/gray-factory-2/board`. The list of new dependencies is in the section "Board project".
- Question 6. The first step and order — the section "First step and order". The first step requires no changes to the core and the MCP server.

## INCONCLUSIVE

- Whether SQLite accepts `At` values like `2026-12-13T17:52:00.0000000Z` (seven fraction digits and `Z`) in the functions `date(..., 'localtime')`, so as to count project working days in the query itself. `UNCHECKED`: I did not run queries against SQLite. A safe way: read `At` values and convert them to local dates in .NET (this is already done for case in `SqliteTrackingStore.SearchTickets`, lines 118-132).
- Whether reading a full snapshot every few seconds is enough when hundreds of closed tasks are loaded into the columns. `HYPOTHESIS`: yes; open states and already loaded pages have to be re-read, there is little data. The check is by measurement at the first step.
- What order of closed tasks the owner needs (by number or by closing time, newest on top). The paging key depends on this. `HYPOTHESIS`: by closing time (`UpdatedAt` of a closed task is the closing time, since closed tasks do not change), newest on top. I do not bring it into the list of decisions for the owner, this is a design detail; clarify during implementation.
- Whether the owner needs indicators of "stuck" tasks and assigning an assignee (the second slice): outside the ticket.
- How to define a "project working day" at the day boundary and in the time zone: `HYPOTHESIS`: the machine's local day (the same as local time in ticket file names, `README.md`, description of `get_or_create_ticket`). Confirm with the owner together with the age scale boundaries (in `DOCS/board/requirements.md` they are marked as an example).

## FACTS

### Delivered

#### What exists today (with confirmation)

- The server is a process per agent session, speaks over stdio, `Program.cs:7-39`. Database: `SqliteTrackingStore.Open(...)` deploys the schema and turns on WAL (`Program.cs:16`, `SqliteTrackingStore.cs:36-59`). The process already has an "instead of the protocol" mode — `--import-index` (`Program.cs:29-32`).
- The core libraries are public: `ITrackingReader`, `ITrackingStore`, `CommandRunner`, the commands `ChangeTaskState`, `ChangeTicketState`, `CommitTicket`, `GetOrCreateTask`, `GetOrCreateTicket` (all `public sealed record`). `TransitionRules` is `internal` (`TransitionRules.cs:7`), `TrackingCommand.Execute` is `internal`, but is called through `CommandRunner`.
- Many processes on one database is the normal mode: each call opens its own connection without a pool, lock waiting up to 30 s (`SqliteTrackingStore.cs:46-53`; `README.md`, "Storage"). The board will be one more writer.
- `LEAD_REQUIRED` is returned only by the MCP server: `ToolCallFilter.cs:174` refuses the changing tools if `agentId` is not `main`. The core knows nothing about roles (`README.md`, "Agent hook"; decisions 21, 24 in `PLANS/P2-model.md`).
- Journal: `SessionId` is 64 lowercase hexadecimal characters or `NULL`, a `CHECK` in the schema (`0001_CreateSchema.sql:55-56`); `CommandRunner` rejects any other format (`CommandRunner.cs:44-49`). There is no column "who, besides the session".
- On the task transition `NEW → IN_PROGRESS` the command's `SessionId` is written into it, later transitions do not change the field (`ChangeTaskState.cs:31-37`). The schema allows `NULL` for a task not in `NEW` (the check is only `State <> 'NEW' OR ClaimedInSessionId IS NULL`, `0001_CreateSchema.sql:17`).
- `ChangeTicketState` does not perform `NEW → IN_PROGRESS` (only `commit_ticket`, `ChangeTicketState.cs:26-31`). Ticket transitions into `CANCELLED` from `NEW` and `IN_PROGRESS` are allowed (`TransitionRules.cs:18-23`).
- There are no subscriptions to changes (`README.md` does not describe them); there is no journal read tool (`README.md`, section "Tracking tools"; `TrackingReadTools.cs` — six read methods).

#### Design variants (question 1)

**Variant A — our own host over the core (recommended).**

- Processes: the agent session servers without changes; one additional process `GrayFactory.Board`, which the owner starts when he wants to open the board (a command or a shortcut) and closes himself. Agents do not need it: without it everything works as today. There is no proxy and no permanent service: the host does not stand between agents and the database and keeps no state.
- New parts and the requirement of each:
  1. Project `src/GrayFactory.Board` (host): a page in a browser cannot speak over stdio and open SQLite, and changes must go through the core. It reads through `ITrackingReader`, writes through `CommandRunner`.
  2. The host's JSON interface (about ten routes, sketch below): without it the page has nothing to read and change with.
  3. Folder `board/` (React): the board itself, the owner's decision.
  4. Three small read methods in the core (journal by record, project working days, closed tasks in parts): the owner's requirements "ticket history", "project working days", "loading of closed ones".
  5. Public reading of the transition rules: the page must know the allowed targets to highlight columns during drag; otherwise the rules are copied into JavaScript, as it was in the T0065 mockup (the `SERVER` table in the scripts), and diverge from the core.
  6. The owner's marker in the journal (question 3): the requirement "tell the owner's change from the lead's change".
- What is not needed: changes to the MCP server, the hook, the database schema (with the owner's marker as a hash), `LEAD_REQUIRED`.
- Sketch of the host interface (not a contract): `GET /api/board` (tasks of open states, the first page of `DONE` and `CANCELLED`, open tickets, the number of tickets per task, the list of allowed transitions, project working days); `GET /api/tasks?state=DONE&cursor=...&limit=...`; `GET /api/tasks/{id}/tickets`; `GET /api/tickets/{T0049}` (card with history); `POST /api/tasks/{id}/state`; `POST /api/tasks/{id}/cancel` with the flag `cancelOpenTickets`; `POST /api/tickets/{T0049}/state`. All reads go through `ITrackingReader`, all writes through `CommandRunner`.
- Price: one new .NET project and one process that the owner turns on. This is not the daemon come back (decisions 36, 37): the daemon stood between agents and the database and had to live permanently; the host serves one person and agents do not need it.

**Variant B — the page speaks to the MCP server over HTTP.**

- Processes: session servers and one more instance of `GrayFactory.Mcp.Server` in HTTP mode, which the owner starts; the page on top.
- New parts: the server's HTTP transport. `HYPOTHESIS`: it will require the package `ModelContextProtocol.AspNetCore` (the project now has only `ModelContextProtocol.Core` 2.4.1, `GrayFactory.Mcp.Server.csproj:11-12`); `UNCHECKED`: the existence of a package of the needed version and its contents were not checked. Plus an MCP protocol client in JavaScript (one more npm package or our own JSON-RPC parsing), plus serving static files (ASP.NET Core is needed here too).
- What it gives: ready read tools and change tools. What it does not give: the journal, working days, loading in parts — they would still have to be added, now as MCP tools and to the description for agents, although agents do not need them (the ticket requires naming a requirement for every part; there is none "for agents"). The change tools will refuse the page with the code `LEAD_REQUIRED`: you would have to either substitute `agentId = main` from the page (exactly the "trust in a field without the hook" of decision 62, but now for a permanent path and not an accident), or introduce a second kind of caller into the server. In the call journal the page would turn out to be a "lead" without a session hash.
- Conclusion: no fewer parts than A, and the requirements are met worse; there is no reason to choose it.

**Variant C — read only from a snapshot, actions through the lead's chat.**

- Processes: no permanent ones. A small .NET program, at the owner's command, reads the core and writes a JSON snapshot file; the page opens as a file and reads it.
- New parts: the export program (reads, as in A), the page.
- What is missing: changes and drag (wishes 2 and 3, behaviour 1 and 3) are not met — the page can only prompt a phrase to say to the lead in chat; updating only by hand. Closed tasks "as you scroll" would have to be exported in full. Suits as a temporary step, but in essence coincides with the first step of variant A and adds nothing.

**Dropped without analysis:** reading SQLite from the browser (WASM) and writing past the core: writing past the core rules is forbidden by the meaning of decision 59, plus a new dependency.

**Why A:** it is the only one that keeps the core rules on the change path without changing the MCP server, introduces no NuGet packages (only a framework already installed on the machine, if the owner agrees) and allows a first step without core changes. Risk: one more writer in the database. It agrees with how the storage is built (shared file, lock waiting, WAL), `UNCHECKED` in practice — I did no separate check of simultaneous writing by the board and sessions.

#### What the board needs for reading (question 2)

| What the board needs | Today | What to do and where |
|---|---|---|
| Tasks by state | Exists: `ITrackingReader.ListTasks(state)`, `SqliteTrackingStore.cs:67`; seven calls, there is no common call, none is needed | Nothing; the host gathers seven lists |
| Tickets of a task | Exists: `ListTicketsByTask`, `SqliteTrackingStore.cs:102` | Nothing |
| Tickets without a task | Partly: `ListTickets` returns `TaskId`, there is no "without a task" filter (`ITrackingReader.cs:19`) | The host filters by `TaskId == null`. No method in the core is needed |
| Number of tickets of a task and of open ones | Partly: there is no summary; N calls of `ListTicketsByTask` or `ListTickets` for five states and grouping in the host | Nothing at the first step: `HYPOTHESIS` — for hundreds of tickets grouping in memory is enough (the host is in one process with the database). Add a per-task count method only if measurement shows the need |
| Open tickets by role | Exists: `ListTickets(null, null)` (`ITrackingReader.cs:19`) | Nothing |
| Ticket card without history | Exists: `FindTicket` (`SqliteTrackingStore.cs:78`); fields `TicketPath`, dates, outcome | Nothing. Link to the report: the host computes the path by the naming rule and checks the file (optionally) |
| Ticket change history | **No.** The table exists, there is no read method | Add to `ITrackingReader` a method reading the journal by record (entity, number; ascending `Id`), a public record `JournalRecord` (columns of `Journal`), an implementation in `SqliteTrackingStore`. There is no index on `(Entity, EntityKey)` (`0001_CreateSchema.sql:51-64`); not needed for hundreds of rows, do not change the schema |
| Age, calendar days | Exists: `CreatedAt`, `UpdatedAt` in the records (`TaskRecord.cs`, `TicketRecord.cs`), `TaskView`/`TicketView` return them | Nothing: the page computes |
| Age, project working days | **No** | Add to `ITrackingReader` a method "days on which there are rows in the journal" (a list of local dates; compute in .NET from `At`, see INCONCLUSIVE). Age = the number of such days strictly after the day of the record's `UpdatedAt`, up to and including today; confirm the formula and the boundary of today with the owner. Every change writes a journal row in the same transaction (`TaskChange.Save`, `TicketChange.Save`), so "something changed" coincides with the existence of a row |
| Closed tasks with loading | **No:** `ListTasks` returns all, by number ascending (`SqliteTrackingStore.cs:67-76`) | Add a method "page of tasks of a state" with a key (`UpdatedAt`, `Id`) descending and a row count (`HYPOTHESIS` about the order, see INCONCLUSIVE). Closed tickets without a task are not named in the ticket; for now leave them in full by state |
| Allowed transition targets (for drag) | Only inside the core: `TransitionRules` is `internal` | Make readable from outside (a public method `TargetsFrom` for tasks and tickets or a public wrapper). For tickets take into account that `ChangeTicketState` refuses `NEW → IN_PROGRESS` (`ChangeTicketState.cs:26-31`); returning the targets `CANCELLED` for the owner is enough |
| Whether something changed (for updating) | No sign | Not needed at the first steps: the page re-reads the snapshot on a timer (question 4) |

The MCP server need not be changed for the board. If agents later need to read the journal, it is built on the same core methods (decision 7 above).

#### What the board needs for changes (question 3)

| What to change | Today | How and what to extend |
|---|---|---|
| Task state by all allowed transitions | The core can: `ChangeTaskState`, `CommandRunner.Execute` | The host calls the command with `SessionId` = the owner's marker. A stale call gets `INVALID_TRANSITION` with the current record (`ChangeTaskState.cs:22-29`); the page shows the reason and re-reads |
| Accept, return, cancel | Allowed transitions `IN_REVIEW → DONE / IN_PROGRESS / CANCELLED`, cancel from the other open ones (`TransitionRules.cs:9-16`) | The same calls. There is no reason for return (behaviour 2): the host passes nothing, the lead gets the owner's words in chat |
| Cancelling open tickets when a task is cancelled | The core can one at a time: `ChangeTicketState(..., Cancelled, outcome)`; there is no batch command | The host runs one command per ticket, not in a common transaction. Order: first the task, then its open tickets (`ListTicketsByTask`, states `NEW` and `IN_PROGRESS`), into each ticket's outcome write, for example, "Cancelled by the owner together with task N" (so the lead and the assignee see the reason through `show_ticket`). If some tickets were not cancelled (the lead closed a ticket between read and write), the page shows the result for each and rolls nothing back. An atomic command in the core — only if the owner demands it; there is no requirement now |
| The owner taking a task `NEW → IN_PROGRESS` | The core can and writes the command's `SessionId` into the task (`ChangeTaskState.cs:31-35`) | The owner's decision 4; by default — the owner's marker |
| The core holds the transition rules | Yes: in the write transaction, `BEGIN IMMEDIATE` (`SqliteTrackingStore.cs:139-147`) | Write only through `CommandRunner`; the host gets no direct access to change SQL |
| `LEAD_REQUIRED` | Only in the MCP server (`ToolCallFilter.cs:174`), not in the core | Do not change. The host is not an agent and does not call the server. The boundary "the lead or the owner changes" is held by the fact that only these two paths can write; we do not protect against an agent deliberately bypassing the rules (decision 62) |

**How to tell the owner apart** (question 3, second paragraph).

- Recommended: a reserved session hash, for example SHA-256 of a string with the owner's permanent name, declared as a constant in the core (for example, next to `ModelNames`). It fits the schema `CHECK` (`0001_CreateSchema.sql:55-56`) and the `CommandRunner` check (`CommandRunner.cs:44-49`). Do not change the schema or existing records. The `TaskView`/`TicketView` views and the host show "owner" instead of the hash. Requirement: tell the owner's change from the lead's change, and it is met.
- Weak point: the marker is a convention, not a separate field; a session with such a hash is unrealistic, but technically possible (decision 62: the environment is not hostile, we build no protection).
- A costlier variant: column `Journal.Actor` by script `0002`. It touches the interface `ITrackingTransaction.AppendJournalLine`, all commands, the schema and the publication order (a risk with old servers, OUT_OF_SCOPE). Justified if more kinds of actors appear; there is no requirement today.
- An empty `SessionId` for the owner does not suit: it is indistinguishable from a lead without a session hash (`README.md`, beginning: "There is either a hash or nothing").
- What to write into a task when the owner takes it: the owner's marker into `ClaimedInSessionId` (by default). Consequence: a lead who sees a task `IN_PROGRESS` with the owner's marker understands that it was not taken by a lead (lead's rules — the list below). If the owner refuses the marker, the field will be `NULL`, as for a task taken by a session without a hash (the schema allows it). Or do not offer the transition.

#### Learning about changes (question 4)

- The board learns about leads' changes by polling: the page every few seconds (`HYPOTHESIS`: 3 — 5 s) requests a snapshot of the open states and the already loaded pages of closed ones, plus an update on returning to the window and a button. Grounds: reading does not block writers in WAL (`SqliteTrackingStore.cs:189-199`), the data volume is small. Add a sign of changes in the core (for example, the largest journal `Id`) only if polling becomes heavy.
- The lead learns about the owner's changes only by reading the state: `show_task`, `list_tasks`, `show_ticket`, `list_tickets`. If the lead tries to make a transition that has already been made or is impossible after the owner's change, he gets `INVALID_TRANSITION` with the current record (`ChangeTaskState.cs:22-29`, `ChangeTicketState.cs:33-39`). Who changed it is not visible through the tools (there is no journal reading). For cases where this matters, the owner's conversation with the lead in chat applies (this is how it was decided for the reason for return). A journal read tool for the lead is decision 7.
- List of amendments to the lead's rules (`rules/lead.md`, section "State lifecycle"; I did not change the rules themselves):
  1. Before every change of a task or ticket and after waiting, re-read the state; treat an unexpected state as the owner's change, not a failure.
  2. Accepting a task: now "move to `DONE` only after the owner's acceptance in chat". If the owner accepted on the board, the task is already `DONE`: do not repeat the transition and do not treat it as an error.
  3. Return for rework: now "if the owner returned the work, move to `IN_PROGRESS`". If he returned it on the board, the task is already `IN_PROGRESS`: the lead continues and asks the owner for the reason in chat.
  4. Cancellation: if a task or its tickets are `CANCELLED` by the owner's will, the lead stops issuing tickets for the task, decides whether the assignees have to be stopped (`TaskStop`), does not treat `INVALID_TRANSITION` on such tickets as an error.
  5. "If you did not take the task in this chat, do not work on it" (the paragraph about `get_or_create_task`): add the case "the owner took the task" (marker in `claimedInSessionId`), if the owner chooses such behaviour (decision 4).
  6. Add one sentence that the owner also changes tasks and tickets through the board, without changing the prohibition for other roles.

#### Board project (question 5)

- Location, recommended: in the product repository, because the host and the page are released together and share the interface. The host — `src/GrayFactory.Board/` (in `GrayFactory.Mcp.slnx`, next to `Server` and `Hook`), tests — `tests/GrayFactory.Board.Tests/` (xunit, as for the others). The page — `board/` (product root; not in `src/`, so that the .NET solution does not touch it). Add to `.gitignore`: `node_modules/`, `dist/`, `storybook-static/`.
- Build: `npm run build` in `board/` puts files into `src/GrayFactory.Board/wwwroot/`; `dotnet publish src/GrayFactory.Board -c Release --self-contained false -o D:/.DEV/gray-factory-2/board` publishes the host with the page (as the server and hook are published, `README.md`, "Publish"; the path `D:/.DEV/gray-factory-2/server` is visible in `.mcp.json`). Publish the board and the server from one build (OUT_OF_SCOPE on the schema version). In development: `vite` with proxying of `/api` to the host. `HYPOTHESIS`: call the `npm run build` step by hand, not from MSBuild, so that the .NET build does not depend on Node.
- Launch: the owner runs `GrayFactory.Board.exe --runtime-root runtime`; the host listens on `127.0.0.1` on a fixed port (pick the number during implementation). The default database path is the same as the server's (`<runtime-root>/state.db`): it is important that the board and sessions open one file (decision 51 was taken with this risk); it is worth showing the database file name in the board header. Autostart is not needed.
- New dependencies and tools to be agreed:
  - .NET: the framework `Microsoft.AspNetCore.App` (a framework reference, no NuGet packages). 10.0.16 is installed on the machine (checked by `dotnet --list-runtimes`). The alternative without the framework is `HttpListener`, decision 2.
  - No new NuGet packages for the host; tests — the same `xunit`, `Microsoft.NET.Test.Sdk`, `coverlet.collector` as in the neighbouring test projects.
  - Page tools (npm): `react`, `react-dom`, `typescript`, `vite`, `@vitejs/plugin-react`, `storybook` and the React + Vite packages for it. The exact Storybook package names depend on the installer (`npm create storybook@latest`), the documentation page does not list them — `UNCHECKED`. The Storybook installer offers a "recommended" set (documentation, tests, accessibility) or a "minimal" one: the minimal is needed, the rest needs separate consent. Pay attention to Storybook telemetry (the documentation mentions a telemetry setting) — turn it off.
  - Node.js and npm: installed on the machine (Node v24.21.0, npm 11.19.0). The Storybook documentation requires Node 22.12+ and npm 10+, Vite 5+ (page `storybook.js.org/docs/get-started/install`).
  - Note: `react.dev` (page "Build a React app from Scratch") advises starting with a framework and warns that building with Vite without a framework means solving routing and data loading yourself. For one page on `localhost` with no routes and no server rendering this is acceptable: there are no routes, data goes through `fetch`; the decision stays with the owner (item 5).
  - No new layers: no router, state manager or UI library (`HYPOTHESIS`: not needed for the approved look; add only with consent).

#### First step and order (question 6)

**The first step — "real data in the approved look", read only.**

- What: the project `GrayFactory.Board` with one read route returning a snapshot from existing methods (`ListTasks` for seven states, `ListTickets`, `ListTicketsByTask`), and a page `board/` following `DOCS/board/board-mockup-6.html`: seven columns, task cards with the number of tickets and calendar age, the age border, role badges, the tickets of the selected task and tickets without a task, open tickets by role. There are no change buttons.
- Why without core changes: everything named exists (table above), the `UpdatedAt` field gives calendar age. Closed tasks at the first step are shown in full: the lab has few of them now, `UNCHECKED` (I did not read live data).
- What the owner will see: the lab's real tasks and tickets from `state.db`, in the look of `board-mockup-6`. Check: compare the number of tasks and tickets with the lead's `list_tasks` and `list_tickets` answers.
- What is needed before the start: decisions 1, 2, 5, 6.

**Further in order:**

2. Reading: the journal by record (ticket card with history), project working days and the age mode switch, closed tasks in parts with scroll. Three methods in the core with tests.
3. Changes: public reading of the transition rules; the owner's marker in the core; `POST` for task and ticket state; accept, return, cancel with an offer to cancel open tickets; then drag of all allowed transitions. Including working out decision 4.
4. Polling on a timer and updating on returning to the window (at the first step a button will do).
5. Storybook with cards, role badges and the age border in all states — a separate command of the owner, as written in `DOCS/board/requirements.md`.
6. Amendments to the lead's rules (list above) — after step 3 works on the lab.

The order "reading, then changes" was chosen because reading is safe on a real database and shows the look at once, while writing requires decisions 3 and 4 and core changes.

### ChecksRun

- Read in full: `AGENTS.md`, the router, `principles.md`, `rules/common.md`, `rules/analyst.md`, `rules/lead.md`, the analyst report template, `DOCS/board/requirements.md`, the T0065 report, `README.md`, `PLANS/P2-model.md`, `PLANS/P3.md`.
- Code of the core and the server read: `ITrackingReader.cs`, `ITrackingStore.cs`, `ITrackingTransaction.cs`, `CommandRunner.cs`, `CommandContext.cs`, `TrackingCommand.cs`, `ChangeTaskState.cs`, `ChangeTicketState.cs`, `TransitionRules.cs`, `JournalEvent.cs`, `TaskChange.cs`, `TicketChange.cs`, `CommandResult.cs`, `TaskRecord.cs`, `TicketRecord.cs`, `ModelNames.cs` (beginning), `TicketIndexImporter.cs` (fragments), `SqliteTrackingStore.cs`, `SqliteTrackingTransaction.cs`, `StoredTime.cs`, `Scripts/0001_CreateSchema.sql`, all source `.csproj` files, `Program.cs`, `ServerOptions.cs`, `ServerArguments.cs`, `TrackingLeadTools.cs`, `TrackingReadTools.cs`, `ToolCallFilter.cs`, `TaskView.cs`, `TicketView.cs`, `GrayFactory.Mcp.slnx`, `.mcp.json`.
- Search for the word `Journal` in `src/**/*.cs` (command `grep -rn "Journal" src --include=*.cs -l`): there are no journal read methods in the core; the word is not in `ITrackingReader.cs` and `SqliteTrackingStore.cs`.
- Number of ticket files in `MAIL/*/IN/`: `ls`, ANALYST 23, CODER 29, TESTER 12, REVIEWER 9, LEAD 0, 73 in total.
- Environment: `dotnet --list-runtimes` — there is `Microsoft.AspNetCore.App 10.0.16`; `dotnet --version` 10.0.405; `node -v` v24.21.0; `npm -v` 11.19.0.
- Documentation: `https://react.dev/learn/build-a-react-app-from-scratch` and `https://storybook.js.org/docs/get-started/install` (through `WebFetch`, a condensed retelling of the pages, not verbatim text).
- `git -C gray-factory-mcp status --short` → empty (before and after the work).
- Not performed: build, launch of the server and host, any access to `state.db` and the `gray-factory` tools.

### EvidenceAndArtifacts

- `src/GrayFactory.Tracking/ITrackingReader.cs` — the read set without the journal.
- `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs` — lines 36-59 (opening and WAL), 67-76, 84-111 (lists), 139-147 (write transaction), 154-184 (schema deployment).
- `src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql` — `Tasks` (lines 6-18), `Journal` (lines 51-64).
- `src/GrayFactory.Tracking/CommandRunner.cs` (44-49), `ChangeTaskState.cs` (22-38), `ChangeTicketState.cs` (26-39), `TransitionRules.cs` (7-23), `TaskChange.cs`, `TicketChange.cs`.
- `src/GrayFactory.Tracking/TicketIndexImporter.cs` — lines 88 and 138 (loading time in `UpdatedAt` and in the journal).
- `src/GrayFactory.Mcp.Server/ToolCallFilter.cs` — line 174 (`LEAD_REQUIRED` only at the server entry); `Program.cs` 29-39 (`--import-index` mode and launch); `GrayFactory.Mcp.Server.csproj` 10-13.
- `README.md` — sections "Agent hook", "Tracking tools", "Storage", "Publish".
- `PLANS/P2-model.md` — decisions 2, 5, 21, 24, 28, 36-37, 39-40, 44, 48, 51-53, 55, 59, 62.
- `DOCS/board/requirements.md` — sections "Wishes", "Behaviour", "Not decided".

## JUDGMENT

### LimitsOfAnalysis

- Everything about the product is by the code and `README.md` in the state of `gray-factory-mcp` at the time of reading (git is clean, last commit `443bf3f`). The workability of the solution was not checked by running: the host, the board's read and write methods do not exist in the product, the estimate of their size is judgement, not measurement.
- I did not read the lab's live database: the volumes of tasks, tickets and the journal were taken from the number of ticket files (73), not from the database. `UNCHECKED`.
- I did not check in practice simultaneous writing by the board and sessions (the owner did not require a separate test of writing from several processes, `PLANS/P3.md`, step 2).
- I read the publication directory `D:/.DEV/gray-factory-2/` and its subdirectory `server` only as a list of file names, to see where the server is published; this path is not in the ticket's `ReadAllowlist`, I did not read file contents. The server's publication path is also visible from `.mcp.json` inside the allowed directory.
- The checks `dotnet --list-runtimes`, `dotnet --version`, `node -v`, `npm -v` are not in the ticket's list of checks; these are only version queries, they change nothing.
- The conclusions about variant B rest on an assumption about the contents of the MCP HTTP transport package, `UNCHECKED`; it does not affect the choice of A, since variant B loses without it too (the journal, working days and partial loading are needed, which MCP does not have either, and the `LEAD_REQUIRED` refusal).
- Not considered: several projects on one board, assigning assignees, protection from bypassing the rules (outside `Scope`, decision 62).

### IssuesAndRisks

- Schema versions and publication. If the board host is newer than the servers and updates the schema, sessions with the old server will stop starting (`DatabaseSchemaTooNewException`). While the schema does not change (the owner's marker as a hash) there is no risk; with an `Actor` column or an index it appears. Mitigation: publish the board and the server together, with no sessions running (decision 40).
- Several databases. If the host is started with a different `--db` than the sessions, the board will show the wrong database (decision 51). Mitigation: show the database path in the header.
- Cancelling a task and tickets is not atomic: in a race with the lead some tickets may stay open; the page shows this, the lead and the owner see the same state.
- The age of imported tickets is counted from the time the index was loaded (`TicketIndexImporter.cs:138`), so open imported tickets will not redden in time; project working days before the loading are not visible in the journal. `HYPOTHESIS`: it affects only open tickets, closed ones have no borders (wish 10).
- The owner's marker is a convention: the hash can be forged (decision 62, accepted).
- If the owner chooses `HttpListener` instead of ASP.NET Core, routing, file serving and JSON parsing will have to be written by hand: more of our own code than with the framework.
- The Storybook version and exact packages are not checked; the installer may add packages beyond the minimum, so the set should be compared at installation and agreed.
- A lead who does not know about the board may take the owner's change for a failure and repeat it (lead's rules, section "Learning about changes").

### FollowUp

- The owner: seven decisions from `Summary`. Do not start the first step without decisions 1, 2, 5, 6. Decisions 3, 4, 7 are needed by steps 3 and 6.
- `LEAD`: based on the owner's answers issue `CODER` tickets for the first step (the read-only host and the page by mockup 6), then for the read methods (step 2). Change the lead's rules only at the owner's command.
- `LEAD`: clarify with the owner the definition of a "project working day" (the machine's local day, whether today without changes counts) and the order of closed tasks; the age scale boundaries remain an example.
- `TESTER` after step 3: the scenario "the owner cancels a task with open tickets while the lead changes one of them", to check the race and the report for each ticket.
- After the first step: measure the snapshot time on the real database and decide whether a sign of changes in the core is needed.
