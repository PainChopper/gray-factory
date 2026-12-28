# `T0074` — The owner's board: a read-only host, a page by mockup 6 and Storybook

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0074_20261214-2220_CODER_board-read-host.md`

Paths like `src/...`, `tests/...`, `board/...` are relative to the product directory `gray-factory-mcp/`. Paths `RUNLOGS/`, `MAIL/` are relative to `RUNTIME_ROOT`.

## Summary

- The host `GrayFactory.Board` was made (ASP.NET Core, no NuGet packages): `GET /api/board` returns a snapshot from `ITrackingReader`, the built page is served from `wwwroot`, it listens only on `127.0.0.1:5180`.
- The page `board/` was made (React, TypeScript, Vite) by mockup 6 on the `/api/board` data: roles, seven columns, the age border of six steps, role badges, marks of closed ones, the selected task, tickets without a task, the "Refresh" button. There are no change buttons.
- A minimal Storybook was made without additions and with telemetry off: stories of the task card, the ticket card and ticket row, the role badge, the age border on all steps and closed states.
- Checks: the solution build has no errors or warnings; tests pass (hook 21, server 80, core 158, new host tests 12); `npm run build`, type check and `npm run build-storybook` without errors.
- Launch of the host on the lab database: `GET /api/board` answers 200 with JSON, the page opens. In the answer 1 task (`IN_PROGRESS` 1) and 74 tickets (`DONE` 71, `CANCELLED` 2, `IN_PROGRESS` 1); 64 tickets without a task. The host is stopped.
- Not checked: the test "reading changes nothing in the database" was not run with a deliberate violation (see `IssuesAndRisks`). There are no commits; the core, MCP server, hook and database schema are not changed.

## FAILED

- The first build of the host test project failed: there was no reference to the framework `Microsoft.AspNetCore.App` and no `using` for `WebApplication`. I added a `FrameworkReference` to the test project and a `using`; then the analyzers pointed at `int.ToString()` without a culture, a synchronous `File.WriteAllText` in an async test and a wrong `ICollection` type in a property. All fixed in the code, there are no suppressions. The final build: 0 warnings, 0 errors.
- Going beyond the instruction "do not change the working directory": once I ran `cd /c` before starting the host on the lab database. There are no consequences, except that the content root directory of the host in that run was `C:\`; it did not affect the files or the database.

## BLOCKED

none

## OUT_OF_SCOPE

- `SqliteTrackingStore.Open` applies schema scripts at startup and switches the database to WAL (as the MCP server does). For a "read-only" host this is the only thing that can write to the database file, and only if the schema lags behind. If the owner wants strict reading, a read-open mode in `GrayFactory.Tracking.Sqlite` is needed; this is a core change, a separate ticket.
- Storybook 11 prints a warning: with TypeScript 7 (`typescript@^7.0.2`) the Controls and Docs tables will not show component properties. The build and stories work; the variant Storybook proposes (put `typescript@6` alongside) adds a package, so I did not do it. Needed only if Controls for properties are required.
- For tickets loaded from the old index, `UpdatedAt` equals the loading time (a T0073 finding): their age on the board is counted from it. I did not fix it, as the ticket says.

## IMPLEMENTED

- Host `src/GrayFactory.Board/`: `GET /api/board` with a snapshot (database path, reading time, tasks of all seven states, tickets of all five states, tickets by task); serving `wwwroot` with `index.html`; only `127.0.0.1`; argument `--runtime-root`, database `<runtime-root>/state.db`. There are no write routes: to POST, PUT, PATCH, DELETE the host answers 405. The database path is shown in the page header.
- Host tests `tests/GrayFactory.Board.Tests/` (12 tests, xunit, temporary database, a real Kestrel on a free port, no new packages): tasks composition by seven states, tickets composition by five states and four roles, tickets by task and tickets without a task, snapshot fields and database path, empty database, reading does not change database files, write methods answer 405, address only `127.0.0.1`, serving of the page.
- Page `board/`: the look by `board-mockup-6` (styles moved from the mockup), data from `/api/board`, updating by a button. The age border by a scale of 1, 3, 7, 14, 30 days from `updatedAt` to the snapshot time; closed ones have no border. A flag on completed, pale and struck-through cancelled and rejected. The selected card is a fill, without a second border. Selecting a task shows its tickets; tickets without a task have the "Show closed" switch.
- Storybook (`board/.storybook/`, `board/src/components/*.stories.tsx`): `Board/TaskCard` (in progress, selected, without tickets, paused, blocked, in review, completed, cancelled, cancelled and selected, age scale), `Board/TicketCard`, `Board/TicketRow` (in progress, new, completed, rejected, cancelled, all steps), `Board/RolePlate` (one and all roles), `Board/AgeFrame` (the scale and the border on a card, ticket card and row for all six steps and a closed one). Telemetry is turned off in `main.ts` (`disableTelemetry`) and by the `--disable-telemetry` flag in the scripts.
- `.gitignore`: `node_modules/`, `dist/`, `storybook-static/`, `src/GrayFactory.Board/wwwroot/`. Both projects were added to `GrayFactory.Mcp.slnx`.
- Done on my own along the way: the test "reading does not change the database" compares the bytes of the database file and `-wal` before and after the request.

## FACTS

### Delivered

- Host launch (after `npm run build` in `board/`): `dotnet run --project gray-factory-mcp/src/GrayFactory.Board -c Release -- --runtime-root runtime`, or the built `src/GrayFactory.Board/bin/Release/net10.0/GrayFactory.Board.exe --runtime-root runtime`. Page: `http://127.0.0.1:5180/`, snapshot: `http://127.0.0.1:5180/api/board`. Port 5180 is set by a constant in `Program.cs`.
- Page development: `npm --prefix gray-factory-mcp/board run dev` (Vite, `http://localhost:5173`, `/api` is proxied to `http://127.0.0.1:5180`; the host must be running).
- Storybook launch: `npm --prefix gray-factory-mcp/board run storybook` → `http://127.0.0.1:6006/` (port 6006, without opening the browser automatically). Build: `npm --prefix ... run build-storybook` → `board/storybook-static/`.
- `wwwroot` gets into the host output when the project is built (`dotnet build` or `dotnet run`), so after changing the page `npm run build` is needed, and then a rebuild of the host.
- Installed npm packages: `react` 19.3.1, `react-dom` 19.3.1; dev: `typescript` 7.0.2, `vite` 8.4.3, `@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `storybook` 11.0.5, `@storybook/react-vite` 11.0.5 (plus their dependencies in `board/package-lock.json`). No other npm packages or NuGet packages were added.
- Numbers for the lab database (request in `RUNLOGS/T0074_20261214-2226_CODER_board-read-host_log.txt`, section "host run on the lab database"): tasks 1 (`NEW` 0, `IN_PROGRESS` 1, `PAUSED` 0, `BLOCKED` 0, `IN_REVIEW` 0, `DONE` 0, `CANCELLED` 0); tickets 74 (`NEW` 0, `IN_PROGRESS` 1, `DONE` 71, `REJECTED` 0, `CANCELLED` 2); in `ticketsByTask` one task with 10 tickets; tickets without a task 64.

### Files

- `src/GrayFactory.Board/GrayFactory.Board.csproj`, `Program.cs`, `BoardArguments.cs`, `BoardHost.cs`, `BoardSnapshot.cs`, `BoardSnapshotReader.cs`, `BoardTask.cs`, `BoardTicket.cs` — created.
- `tests/GrayFactory.Board.Tests/GrayFactory.Board.Tests.csproj`, `BoardHarness.cs`, `BoardSnapshotTests.cs` — created.
- `board/package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.storybook/main.ts`, `.storybook/preview.ts` — created.
- `board/src/`: `main.tsx`, `App.tsx`, `api.ts`, `model.ts`, `age.ts`, `sample.ts` (samples only for stories), `styles.css`, `components/` — 13 components and 5 story files — created.
- `GrayFactory.Mcp.slnx`, `.gitignore` — changed (projects and ignore lines added).
- `RUNLOGS/T0074_20261214-2226_CODER_board-read-host_log.txt` — check log: commands, output and exit codes.
- Nothing was changed outside `WriteAllowlist`. The built `src/GrayFactory.Board/wwwroot/`, `board/node_modules/`, `board/storybook-static/` were created and are ignored by Git.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (`NUGET_PACKAGES` = `BUILD/nuget/`) → 0 warnings, 0 errors.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` → hook 21, server 80, core 158, host 12; all pass.
- In `board/` with `npm_config_cache` = `BUILD/npm-cache/`: `npm run typecheck` → no errors; `npm run build` → no errors, files in `src/GrayFactory.Board/wwwroot/` (`index.html`, `assets/*.js`, `assets/*.css`); `npm run build-storybook` → "Storybook build completed successfully" (with a warning about TypeScript 7, see `OUT_OF_SCOPE`).
- Host launch on `runtime`: `GET /api/board` → 200, `application/json`; `GET /` → 200, `text/html`. The page was opened in the built-in browser: a header with the database path and reading time, four role blocks (`ANALYST` and `REVIEWER`, `TESTER` with no open ones; `CODER` with `T0074` in a "today" border), seven columns, the card of task `#1`, on click it is selected and shows its 10 tickets, "Show closed" opens 64 tickets without a task with flags on `DONE`. The appearance matched `board-mockup-6.png`. The host was then stopped (process 43528).
- Storybook dev on 6006 was started for checking and stopped (process 1884): the story `Board/AgeFrame → OnEveryElement` shows six steps from lime to red and a closed one without a border. The other stories were not looked through by eye, they only build.
- `git -C gray-factory-mcp status --short -uall` → `.gitignore`, `GrayFactory.Mcp.slnx` changed; only `board/`, `src/GrayFactory.Board/`, `tests/GrayFactory.Board.Tests/` added; `node_modules/`, `dist/`, `storybook-static/`, `wwwroot` and `bin/obj` are not in the list.
- After the work there are no listeners on ports 5180 and 6006.

## JUDGMENT

### IssuesAndRisks

- At startup the host opens the database through `SqliteTrackingStore.Open` (schema and WAL, as the server does). On the lab database the schema was current, no write was needed during the check, but I have no proof that "the file did not change" on a live database (open sessions write to it).
- `UNCHECKED`: the test "reading does not change database files" was not checked with a deliberate violation (for example, writing into the database inside the read); it passed, but sensitivity to a violation was not shown.
- The snapshot is assembled from several independent reads (`ListTasks` by states, `ListTickets` by states, `ListTicketsByTask` by tasks), not in one transaction: if a session changes data between reads, `ticketsByTask` may not match `tickets` (the page loses such a ticket in the task card until the next update). The page counts age from the snapshot's `generatedAt`, not from the browser clock.
- The age step boundaries (1, 3, 7, 14, 30 days) are an example from the mockup, put into one constant `AGE_STEP_DAYS` in `board/src/age.ts`.
- Port 5180 and the address are set in `Program.cs`; if the port is busy, the host will not start.
- Closed tickets and tasks are all loaded at once (loading in parts is the next step); on a database of hundreds of records the page stays light, on thousands it was not checked.

### FollowUp

- `LEAD`: accept the report and decide whether a `TESTER` is needed for the owner's launch of the board (open `http://127.0.0.1:5180/`, update by the button after a change in the database) and a `REVIEWER` for the code; I create no tickets for them.
- Next steps by `DOCS/board/requirements.md`: changes (accept, return, cancel, drag) through `CommandRunner` with the owner's marker, ticket history, project working days, loading of closed ones in parts. They require the core changes from the T0073 report (readable transition rules, journal reading).
- A decision of the owner or `LEAD`: whether a strictly read-only database mode is needed for the host (see `OUT_OF_SCOPE`).
