# `T0206` — Tree, round 1: age border, double click, `Reset Layout`

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0206_20261227-0721_CODER_tree-small-changes.md`

## Summary

The age border is removed from tickets together with the code and stayed on tasks.
A ticket in the tree opens by double click, a single one does nothing; next to `Fit` stands `Reset Layout`.
`typecheck`, tests (80 of 80) and the Vite build passed; checks in headless Edge on `b5180` (task 28) and `b5186` (task 1) passed, no page errors.
Deviation: neither snapshot has open tickets, so the check substituted the `/api/board` response with a copy with open tickets; the test instance serves the snapshots unchanged.
In small zoom cards have no thin border (there was none before either): open ones differ by the fill by state.
The test instance `http://127.0.0.1:5188/` runs on the new build, PID `53336`. No commit. Storybook was not run.

## FAILED

- The first Edge run: two `FAIL` checks on each snapshot because of the script itself. The sign of the age ring `14px` coincided with the ordinary shadow of `DONE` cards, and a 404 on `/favicon.ico` (the test instance does not serve it) was counted as a page error. The script was fixed, the repeated run passed in full; the logs contain the repeated run.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Age border: `data-age` and `ageStep` calls are removed from `KanbanCard`, `TicketCard` and the tree card; from `styles.css` the age rules of `.role-item`, `.node-card`, `.node-mini`, `.node-mini.warn-cycle:not(…)` and the no longer needed correction `.node-mini.in-branch.warn-cycle::after` are removed; comments updated.
- The `.card` rule now acts only when `data-age` is present, that is on tasks. Kanban ticket cards (`.card[data-role]`) are given a thin border `#313d44`, as in the tree: before, under the age border they had a transparent one.
- Clicks in the tree: the card's `onClick` is replaced with `onDoubleClick`, with `Shift` it does not open; `Enter` and space did not change.
- `suppressClickRef` is removed: after dragging, a double click does not arrive on the card, checked in Edge, including a move right after a click and with a return to the starting point.
- Instead of it, `pressedButtonRef`: if a click series started on a chip or "⋯", the card does not open, even when the button moved away from under the second press.
- `Reset Layout`: clears the offsets of the selected task; inactive while the layout matches the automatic one.
- Stories: in `AgeLegend.stories.tsx` only task cards are left (`OnTaskCards`); in `TicketCard.stories.tsx` `EveryAgeStep` is renamed to `EveryAge`.
- No new unit tests: the change is in components and styles, and the project has no component tests. The behavior was checked in Edge.

## FACTS

### Delivered

- Screenshots `b5180`, task 28: tree large (T0206_b5180_task28_tree.png), tree small (T0206_b5180_task28_tree_small.png), kanban (T0206_b5180_task28_kanban.png).
- Screenshots `b5186`, task 1: tree large (T0206_b5186_task1_tree.png), tree small (T0206_b5186_task1_tree_small.png), kanban (T0206_b5186_task1_kanban.png).
- Test instance: `node BUILD/T0206/stand.mjs 5188 BUILD/T0206/dist`, started hidden and detached through `BUILD/T0206/start.ps1`, PID `53336`, data `BUILD/T0195/data/`.

### Files

- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/components/TicketCard.tsx` — changed.
- `gray-factory-mcp/board/src/components/KanbanCard.tsx` — changed.
- `gray-factory-mcp/board/src/components/AgeLegend.stories.tsx` — changed.
- `gray-factory-mcp/board/src/components/TicketCard.stories.tsx` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- `BUILD/T0206/` — build `dist/`, test instance, `check.mjs`, `edit.py`, files before the change in `old/`.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0206_typecheck_log.txt).
- `npm test` — code 0, 80 of 80: [log](../../../RUNLOGS/T0206_test_log.txt).
- Vite build into `BUILD/T0206/dist` (`node BUILD/T0206/build.mjs`) — code 0: [log](../../../RUNLOGS/T0206_vite_log.txt). `npm run build` was not run.
- Search for `data-age` and `ageStep` in `board/src/` — only tasks and the legend remain:
  - `age.ts` — declaration of `ageStep`;
  - `components/AgeLegend.tsx` — `data-age` of the legend;
  - `components/TaskCard.tsx` — import and `data-age` of the task card;
  - `components/TaskDetail.tsx` — import and `data-age` of the `.d-head` header;
  - `styles.css` — `.d-head`, the scale colors `[data-age="0"…"5"]`, `.card[data-age]`.
- Headless Edge, real mouse and key events, the build on port 5189 (process stopped): [`b5180` 28](../../../RUNLOGS/T0206_edge_b5180_task28_log.txt) and [`b5186` 1](../../../RUNLOGS/T0206_edge_b5186_task1_log.txt), `failed 0`. All items of the ticket's `Checks` were checked.
- `git diff --check` — no notes on whitespace (only `LF` → `CRLF` warnings).
- Ports 5180, 5182, 5186 are listening after the work; `state.db` files were not opened.

## JUDGMENT

### IssuesAndRisks

- A double click on a chip opens the ticket of the chip itself (by the first click), the card under it does not open.
- The double click was checked only in headless Edge.

### FollowUp

- `LEAD`: look at the test instance (reload the page) and move to round 2.
