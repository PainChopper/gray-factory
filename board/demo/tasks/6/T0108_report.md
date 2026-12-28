# `T0108` — Code review of migration `0003`, the `BoardSnapshot` API and the board client indicators UI (`T0106` + `T0107`)

Role: `REVIEWER`
Task: `6`
SourceTicket: `MAIL/REVIEWER/IN/T0108_20261215-1845_REVIEWER_client-0003-ui-review.md`

## Summary

- **Verdict: `APPROVED`.** The combined uncommitted diff of tickets `T0106` (backend) and `T0107` (frontend) in the `gray-factory-mcp` repository from commit `a0a34a5` meets the requirements of task #6 (`DOCS/board/requirements.md` item 9, `T0104`, `T0106`, `T0107`) and the rules `rules/review-csharp.md` and `AGENTS.md`.
- **Backend (`T0106`):** migration `0003_AddTaskAndJournalClient.sql` was added correctly with `0001_CreateSchema.sql` and `0002_AddTicketCreatorSession.sql` completely unchanged; `TrackingCommand.Client` is validated centrally in `CommandRunner.Execute`, passed into all 5 mutating commands in `TrackingLeadTools` and saved in `Tasks`, `Tickets` and `Journal` without overwriting the task's creator/claimer; `SqliteTrackingStore.ReadLastActivities()` selects the last event by `MAX(Id)` with one SQL query using the covering index `Journal_Entity_Id`; `GrayFactory.Board` keeps the ban on migrations (`OpenExisting` rejects schemas `0001` and `0002` with exit code `2`); no violations of the `review-csharp.md` rules were found.
- **Frontend (`T0107`):** the `BoardTask` and `BoardTicket` JSON fields in `board/src/model.ts` exactly match the C# models `BoardTask.cs` and `BoardTicket.cs`; Variant D and Quiet monochrome are implemented (`ClientIcon.tsx`, `ClientIndicator.tsx`, `ClientTrail.tsx`), `0px` on `null`, a portal tooltip with `position: fixed`, listeners removed on close/unmount and no interception of clicks or `Enter`; integration into all 6 board surfaces keeps the tree node height `220×132`, the `50%`/`80%` column width and `Full screen`, there is no filter in the board header, the old `taken by session` line is removed.
- **Recommendations (do not block acceptance):** in `board/src/clientActivity.ts:128-135` move `distinctSessions.add(point.session)` after the check `if (point.client === null) continue`, so that on transitional tasks from `0001`/`0002` with `ClaimedInSessionId` without `ClaimedByClient` no false session-switch flag appears on the first move after `0003`; in `board/src/components/ClientIndicator.tsx` close the tooltip on `Escape` also when it was opened by mouse hover (without focus), fix the order of `Math.max`/`Math.min` for windows narrower than `254px` and tie the listener effect to `activity.leadClient`.
- **Review limitations (`UNCHECKED`):** under `rules/reviewer.md` and the ticket's conditions, builds, automated tests, SQLite `EXPLAIN QUERY PLAN`, Storybook and applications were not run; the conclusion on them relies on reading code/tests and the run records in the `T0106` (`505/505` .NET, `29/29` JS) and `T0107` (`38/38` JS, `0` errors of `typecheck`/`vite`/`build-storybook`) reports; live rendering in a browser is left for the `TESTER` stage.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The current changes (`T0106` + `T0107`) in `gray-factory-mcp` can be accepted: no critical or blocking defects were found in the code, SQL schema, API contracts, resource management or compliance with the owner's UI decisions.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- Ticket task statement: `RUNTIME_ROOT/MAIL/REVIEWER/IN/T0108_20261215-1845_REVIEWER_client-0003-ui-review.md`.
- Reports and source requirements:
  - `RUNTIME_ROOT/MAIL/CODER/OUT/T0106_20261215-1818_CODER_task-journal-client-0003_report.md` and the task statement `MAIL/CODER/IN/T0106_20261215-1818_CODER_task-journal-client-0003.md`.
  - `RUNTIME_ROOT/MAIL/CODER/OUT/T0107_20261215-1833_CODER_board-client-badges-ui_report.md` and the task statement `MAIL/CODER/IN/T0107_20261215-1833_CODER_board-client-badges-ui.md`.
  - `RUNTIME_ROOT/MAIL/ANALYST/OUT/T0104_20261215-1756_ANALYST_board-client-indicators_report.md`.
  - `RUNTIME_ROOT/DOCS/board/requirements.md` (item 9) and the reference mockup `RUNTIME_ROOT/DOCS/board/client-badges/index.html`.
- Rules: `D:\.DEV\gray-factory\router.md`, `D:\.DEV\gray-factory\principles.md`, `D:\.DEV\gray-factory\rules\common.md`, `D:\.DEV\gray-factory\rules\reviewer.md`, `D:\.DEV\gray-factory\rules\review-csharp.md`, `D:\.DEV\gray-factory\templates\review-report.md`, `gray-factory-mcp\AGENTS.md`.
- Diff under review: uncommitted changes of the `gray-factory-mcp` working copy from `HEAD` `a0a34a51f3fc5f5ac2df73adb8aa2b39f59248d0` (`git status -s` and `git diff a0a34a5`: 48 changed files and 10 new files; 1084 additions, 224 deletions).

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Migration `0003_AddTaskAndJournalClient.sql` and `0001`/`0002` unchanged | `src/GrayFactory.Tracking.Sqlite/Scripts/{0001_CreateSchema.sql,0002_AddTicketCreatorSession.sql,0003_AddTaskAndJournalClient.sql}`, `GrayFactory.Tracking.Sqlite.csproj`, `git diff a0a34a5` | `0001` and `0002` are not changed; `0003` adds `Tasks.{CreatedByClient,CreatedInSessionId,ClaimedByClient}`, `Journal.Client` with `CHECK` rules matching `TrackingIdentifiers`, and the index `Journal_Entity_Id (Entity, EntityKey, Id)`; it is included through `Scripts\*.sql` (`EmbeddedResource`). | met |
| Core: `TrackingCommand`, `CommandRunner.Execute`, 5 commands, `TaskRecord`, `TicketIndexImporter`, `SqliteTrackingTransaction` | `src/GrayFactory.Tracking/{TrackingCommand,CommandRunner,TaskRecord,GetOrCreateTask,ChangeTaskState,GetOrCreateTicket,CommitTicket,ChangeTicketState,TaskChange,TicketChange,TicketIndexImporter,ITrackingTransaction,TrackingIdentifiers}.cs`, `src/GrayFactory.Tracking.Sqlite/{TaskRow,SqliteTrackingTransaction}.cs` | `Client` is added to `TrackingCommand<TRecord>` (by analogy with `SessionId`, instead of the common `CommandContext` shared between chats) and validated in `CommandRunner.Execute` through `TrackingIdentifiers.IsValidClient` before the transaction; `GetOrCreateTask` and `GetOrCreateTicket` write the creator only on creation; `ChangeTaskState` writes `ClaimedByClient` only on `NEW -> IN_PROGRESS`; `UpdateTask` does not overwrite `Created*`; `AppendJournalLine` writes `Journal.Client` for all events; `TicketIndexImporter` writes `null`. | met |
| `SqliteTrackingStore.ReadLastActivities()` (one query, index, `MAX(Id)`, empty journal, `NULL`) | `src/GrayFactory.Tracking/{ITrackingReader,EntityLastActivity,LastActivities}.cs`, `src/GrayFactory.Tracking.Sqlite/{SqliteTrackingStore,LastActivityRow}.cs`, `tests/GrayFactory.Tracking.Tests/ReadTests.cs:123-158` | One SQL query with the subquery `SELECT MAX(Id) AS MaxId FROM Journal GROUP BY Entity, EntityKey` and an `INNER JOIN` on `j.Id = latest.MaxId` (on a unique `INTEGER PRIMARY KEY AUTOINCREMENT`, without duplicates or N+1); with an empty `Journal` returns empty dictionaries; with `NULL` in `Client`/`SessionId` of the last row returns `EntityLastActivity(null, null)`; the result is materialized inside `using SqliteConnection`. The `EXPLAIN QUERY PLAN` plan was not run by the reviewer (confirmed in `T0106`). | met |
| Ban on migrations in `GrayFactory.Board` (`OpenExisting` on `0001` and `0002`) | `src/GrayFactory.Board/Program.cs:11-25`, `src/GrayFactory.Tracking.Sqlite/SqliteTrackingStore.cs:61-79, 235-262`, `tests/GrayFactory.Board.Tests/BoardStartupTests.cs:23-76`, `tests/GrayFactory.Tracking.Tests/SchemaDeploymentTests.cs:230-387` | `GrayFactory.Board` opens the database only through `OpenExisting` (`VerifyExistingSchema`), exits with code `2` on schemas `0001`/`0002` naming `0003`; tests check that `SchemaVersions`, the columns and the database file are unchanged byte for byte. | met |
| `TrackingLeadTools`, `TaskView`, `BoardTask`, `BoardTicket`, `BoardSnapshotReader`, `ServerOptions`, `README.md` | `src/GrayFactory.Mcp.Server/{TrackingLeadTools,TaskView,ServerOptions}.cs`, `src/GrayFactory.Board/{BoardTask,BoardTicket,BoardSnapshotReader}.cs`, `README.md` | `TrackingLeadTools` passes `(identity.SessionHash, ..., identity.Client)` into all 5 commands; `TaskView` includes `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`; `BoardSnapshotReader.Read()` calls `ReadLastActivities()` once per snapshot; `README.md` and the tool descriptions in `ServerOptions.cs` are up to date. | met |
| Conformance of the C# diff to `rules/review-csharp.md` and `AGENTS.md` | All changed and new `.cs` files in `src/` and `tests/` | One top-level type per file, file names match the types, all types are in namespaces, `Program.cs` is not touched; no `using` resource leaks, `#pragma warning disable`/`NoWarn`/`SuppressMessage`, unnecessary interfaces/wrappers, `IServiceProvider`, `async void`/blocking, empty `catch`, reflection, `DateTime.Now`/`UtcNow`, `Thread.Sleep`/`Task.Delay` or secrets. | met |
| Exact match of the `BoardTask`/`BoardTicket` JSON fields with `board/src/model.ts` | `src/GrayFactory.Board/{BoardTask,BoardTicket}.cs`, `board/src/model.ts:23-53`, `tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs:88-187` | All camelCase fields match 1:1 (`createdByClient`, `createdInSessionId`, `claimedByClient`, `claimedInSessionId`, `lastMovedByClient`, `lastMovedInSessionId` in `BoardTask`; `createdByClient`, `createdInSessionId`, `lastMovedByClient`, `lastMovedInSessionId` in `BoardTicket`). | met |
| Pure logic `clientActivity.ts` and tests `clientActivity.test.ts` | `board/src/clientActivity.ts`, `board/src/clientActivity.test.ts` | `leadClient`, `handoffClient`, deduplication of consecutive `(client, session)`, unknown slug (`unknown`, 2-letter prefix, full name), legacy `claimedInSessionId` and all 7 scenarios (9 tests) are covered. A transitional nuance with `distinctSessions` when `point.client === null` is recorded (see `Recommendations`). | met |
| Portal tooltip `ClientIndicator.tsx` (listeners, screen edges, `Esc`/scroll/unmount, clicks and `Enter`) | `board/src/components/ClientIndicator.tsx`, `board/src/components/{TaskCard,TicketCard,KanbanCard,TicketTreeView}.tsx` | The portal into `document.body` (`z-index: 200`, `position: fixed`, `pointer-events: none`) works correctly over the scalable `.tree-stage` and `Full screen` mode; `scroll` (`capture: true`) and `blur` are removed on close/unmount; clicks and `Enter` of parent cards are not intercepted; there are no unnecessary DOM remounts on the 5-second refresh. Notes on `Esc` without focus and a window `< 254px` are moved to `Recommendations`. | met |
| Variant D, Quiet monochrome, `0px` on `null`, no filter, the `220×132` layout, `50%`/`80%`, `Full screen` and Storybook | `board/src/components/{ClientIcon,ClientTrail,TaskCard,TicketCard,KanbanCard,TicketTreeView,TaskDetail,TicketDialog,ClientIndicators.stories}.tsx`, `board/src/styles.css`, `board/src/App.tsx` | The 4 vector SVG icons match `DOCS/board/client-badges/index.html`; `null` renders `0px`; monochrome by default, color is revealed on hover/focus and in `ClientTrail`; `.card.sel` and `DONE` contrast is ensured; `App.tsx`, `TaskLane.tsx`, `laneWidth.ts` and `Full screen` are not broken; the `taken by session` line in `TaskDetail` is replaced with `<ClientTrail />`; `.dlg-cli-strip` is added to `TicketDialog`; `.node-card` keeps `220×132` (`107px <= 112px` of content height). Live rendering in a browser was not checked (`UNCHECKED`). | met |
| Clean boundaries | `git status -s`, `git diff a0a34a5` on protected paths | `package.json`, `package-lock.json`, `.csproj`, `GrayFactory.Mcp.slnx`, `hooks/`, `plugins/`, `0001_CreateSchema.sql`, `0002_AddTicketCreatorSession.sql` are not affected. | met |
| Build, test and Storybook runs and checking the live UI in a browser | Reports `T0106` (`ChecksRun:110-119`), `T0107` (`ChecksRun:82-95`) | Running them myself is forbidden by `rules/reviewer.md` and ticket `T0108`. Per the reports after the final fixes: `dotnet build -c Release` (`0 Warning(s)`, `0 Error(s)`), `dotnet test --no-build` (`505/505`), `npm test` (`38/38`), `typecheck` (`0` errors), `vite build` (`0` errors), `build-storybook` (`0` errors). The visual check in a browser is left to `TESTER`. | not checked |

### Recommendations

1. **`board/src/clientActivity.ts:128-135` — exclude the sessions of points with `client === null` from the `hasSessionSwitch` calculation:**
   - **Condition and consequence:** currently `distinctSessions.add(point.session)` runs before `if (point.client === null) continue;`. When existing tasks from the live databases are migrated (`0001` -> `0003`) with the legacy field `ClaimedInSessionId` filled but `CreatedByClient = null` and `ClaimedByClient = null`, the first move of the task by a new client (for example, `claude-code` in a new session) gives `distinctClients.size === 1` and `distinctSessions.size === 2` (`hasSessionSwitch = true`). As a result a white session-switch dot appears on the card, and the tooltip shows the inaccurate caption `Different sessions of Claude Code` under the single line `Moved: Claude Code`.
   - **Proposal:** move `if (point.session !== null) distinctSessions.add(point.session);` after `if (point.client === null) continue;` (and after the `meta === null` check) and add a regression test to `board/src/clientActivity.test.ts`.
2. **`board/src/components/ClientIndicator.tsx:66-75, 110-115` — closing the tooltip on `Escape` when opened by mouse hover (without focus) and a stable `useEffect` dependency:**
   - **Condition and consequence:** the `onKeyDown` handler hangs only on `<span className="cli-hit" tabIndex={0}>`, so when the tooltip is opened by mouse hover (without keyboard focus) pressing `Escape` does not close the tooltip (and in the `Full screen` mode of the `TaskDetail` panel it immediately collapses the panel itself under the open tooltip). Also, for an unknown slug (`unknown`) `getClientMeta` creates a new object on every render, which makes the `[open, leadMeta]` dependency in `useEffect` re-register the `scroll` and `blur` listeners on every parent render.
   - **Proposal:** when `open === true`, subscribe to `window.addEventListener('keydown', ..., true)` to close on `Escape` (with `event.stopPropagation()` only while the tooltip is open) and pass the string `activity.leadClient` in the `useEffect` dependency array instead of the `leadMeta` object.
3. **`board/src/components/ClientIndicator.tsx:44` — the order of `Math.max` / `Math.min` for the tooltip's left edge on very narrow screens:**
   - In `const left = Math.min(vw - width - margin, Math.max(margin, anchor.x + 14));`, with a window width smaller than `width + 2 * margin` (roughly `< 254px`) the outer `Math.min` shifts the tooltip left of `margin` (even into negative coordinates). Replacing it with `Math.max(margin, Math.min(vw - width - margin, anchor.x + 14))` keeps the left margin in any window.
4. **`board/src/components/ClientTrail.tsx:18-27` — a neutral label for a ticket's legacy session:**
   - In `TicketDialog`, when showing a pre-`0002` ticket that has no `Client` but has a `SessionId` saved in `Journal`, `Claimed session <8hex>` is currently shown, although tickets in the model have no `Claimed` state (the session belongs to creation/publication/state change). If desired, an optional label can be passed (for example, `'Claimed'` for a task and `'Session'` for a ticket).

### FollowUp

- `LEAD` / the owner — decide whether to accept the changes right away (the recommendations can be moved into a separate small fix or left as is) and hand the task over to `TESTER` for acceptance testing.
- `TESTER` — check the built board and the Storybook `Board/ClientIndicators` in a live browser (contrast on regular cards, `DONE`, `.card.sel`, color reveal on hover, the portal tooltip at window edges and in the scaled `TicketTreeView`, `220×132` with long names/chips, `50%`/`80%` widths, `Full screen`, `null` records), and also the end-to-end migration `0001 -> 0002 -> 0003` and `0002 -> 0003` on temporary copies of `state.db`.
