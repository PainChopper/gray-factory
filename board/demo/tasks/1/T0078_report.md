# `T0078` — The owner's board: a kanban of the selected task's tickets instead of a table

Role: `CODER`
Task: `1`
SourceTicket: `MAIL/CODER/IN/T0078_20261214-2257_CODER_board-task-kanban.md`

Paths `board/...` are relative to the product directory `gray-factory-mcp/`; `RUNLOGS/`, `MAIL/` are relative to `RUNTIME_ROOT`.

## Summary

- At the bottom of the board for the selected task: a header (number, title, state, age, as it was) and under it a kanban at full width, five columns `NEW`, `IN_PROGRESS`, `DONE`, `REJECTED`, `CANCELLED` with the number of tickets in the header. Card: number, name, role badge, age (on open ones), age border on open ones, a flag on `DONE`, pale and struck-through `REJECTED` and `CANCELLED`. A click and `Enter`/space open the viewer. A column taller than 420 px scrolls inside.
- The "Tickets without a task" block with the "Show closed" switch was removed; the blocks of open tickets by role were not touched. Without a selected task — the prompt "Select a task above to see its tickets".
- Storybook: `Board/TicketKanban` (all five states, only open ones and empty closed columns, without tickets, a long column with scroll). The `TicketRow` stories were deleted; in `Board/AgeFrame` the new card stands in place of the table row.
- The checks pass: types, `npm run build`, `npm run build-storybook`, `dotnet build ... -c Release` (0 warnings, 0 errors). On the host (port 5181, lab database) tasks #1 and #3 show tickets in the needed columns, a click opens the window. The host is stopped, there are no commits.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- I did not run tests (host, core, server did not change; the ticket's `Checks` does not have them).
- In a narrow window (800 px) the page still scrolls horizontally: the task row is 7 columns wide; I did not touch it. The ticket kanban meanwhile scrolls inside its block.

## IMPLEMENTED

- New components `KanbanCard` (a card in the style of `TaskCard`) and `TicketKanban` (columns, tickets inside, newer numbers on top). `TaskDetail` draws a kanban instead of a table; in `App` the block without a task and the `showClosed` state were removed; the block under the board is one section at full width.
- Deleted the ones that became unnecessary: `TicketTable`, `TicketRow`, `TicketRow.stories`, `UnassignedTickets` (via `git rm`, so they are marked as deleted in the index, not committed). The table and row rules (`.tt`, `.trow`, `.chk`, `.role`) were removed from `styles.css`, `.kanban`, `.kcol-body`, `.card-role` added; the `REJECTED`/`CANCELLED` rules were moved to `.card`.

## FACTS

### Delivered

- Columns by the lab database data (checked by a script on the page): task #1 — `IN_PROGRESS` 1 (T0078), `DONE` 11 (T0065–T0075), the rest 0; task #3 — `DONE` 1 (T0076), `CANCELLED` 1 (T0077), the rest 0. There is no "Tickets without a task" line on the page; "Open tickets by role" is in place.
- A click on a card opens the window (T0076 board-ticket-viewer, CODER, DONE, task #3).
- There are no new packages, commits, changes of the host, core, server, hook, schema or published board.

### Files

- Created: `board/src/components/KanbanCard.tsx`, `TicketKanban.tsx`, `TicketKanban.stories.tsx`.
- Changed: `board/src/App.tsx`, `board/src/styles.css`, `board/src/components/TaskDetail.tsx`, `AgeLegend.stories.tsx`.
- Deleted: `board/src/components/TicketTable.tsx`, `TicketRow.tsx`, `TicketRow.stories.tsx`, `UnassignedTickets.tsx`.
- `RUNLOGS/T0078_20261214-2330_CODER_board-task-kanban_log.txt` — log: types, page build, Storybook, `dotnet build`.
- `RUNLOGS/T0078_20261214-2330_CODER_board-task-kanban_screenshot.jpg` — bottom of the board, task #1 selected (window 800 px).
- `RUNLOGS/T0078_20261214-2330_CODER_board-task-kanban_host_stdout.txt` — host output.

### ChecksRun

- In `board/` (`npm_config_cache` = `BUILD/npm-cache/`): `npm run typecheck`, `npm run build`, `npm run build-storybook` → no errors (the vite warning about chunk size is as before).
- `dotnet build GrayFactory.Mcp.slnx -c Release` (`NUGET_PACKAGES` = `BUILD/nuget/`) → 0 warnings, 0 errors.
- Host `GrayFactory.Board.dll --runtime-root .../runtime --port 5181`: selecting tasks #1 and #3, columns, click, absence of the block — see `Delivered`. The host is stopped (process 47988); there are no listeners on 5181.
- `git -C gray-factory-mcp status --short` → only `board/` paths from `Files`.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: I did not open Storybook by eye, the stories only build.
- `UNCHECKED`: the age border, the flag and pale cards in the kanban I looked at on the screenshot only for `IN_PROGRESS` and `DONE`; `REJECTED`/`CANCELLED` on the lab database were checked by the number of cards and CSS, I did not look at them on screen.
- The column scroll height (420 px) was chosen by me; the requirements have no value.
- Cards of closed tickets show no age (as before in the table).

### FollowUp

- `LEAD`: accept the report; publication to `D:/.DEV/gray-factory-2/board` and restarting the board on 5180 — in a separate ticket.
