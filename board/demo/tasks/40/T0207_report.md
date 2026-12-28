# `T0207` — Round 2: a task looks like a folder in the kanban and in the tree

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0207_20261227-0728_CODER_task-folders.md`

## Summary

Task cards in the kanban became folders with a tab, above the ticket tree stands a turquoise folder of the selected task with thin lines to the top tickets.
The task card grew by 7 px; without scrolling as many cards are visible, except `DONE` in `b5186` at width 80%: 15 instead of 20.
`typecheck`, tests (82 of 82) and the Vite build passed; on 165 layouts cards and arrows match the previous ones up to a downward shift.
Checks in headless Edge on `b5180` (tasks 28 and 11) and `b5186` (task 1) passed, no errors in the console.
Beyond the files named in `Scope`, `components/revealCard.ts` was changed and `components/TaskFolder.tsx` added.
The test instance `http://127.0.0.1:5188/` is replaced with the new build, PID `6712`; no commit. Storybook was not run.

## FAILED

- The Edge check script stopped twice on its own errors (a wrong search for the column width button and a helper function not carried over). The script was fixed, the full run after that passed.
- On the first type check the new tests did not pass: the local declaration of `node:assert` does not know `deepEqual`. Replaced with `deepStrictEqual`.
- On a screenshot with keyboard focus the folder outline broke: the browser focus ring covers the body frame, while the tab stayed in the age color. The tab on focus is given the ring color; after that the runs were repeated.

## BLOCKED

none

## OUT_OF_SCOPE

- The keyboard focus ring on a task card is almost black and covers the age border; it was so on the `T0206` build too. Our own focus style would make the card more noticeable.

## IMPLEMENTED

- Folder in the kanban (`styles.css`): the tab is a pseudo-element of the task card with its same frame, it covers the top line under itself, so there is one outline. The top inner padding is reduced from 9 to 7 px. `TaskCard.tsx` did not change.
- `revealCard.ts`: when jumping by a task link, column scrolling takes the tab into account, otherwise it would be cut off at the top.
- `ticketLayout.ts`: a pure function `addFolder(layout, folderId)` on top of the ready layout: puts the folder centered above the top tickets, shifts the cluster down by 140 px and adds lines of type `folder`. The folder becomes the parent of the top tickets, so a move with `Shift` takes the whole cluster. The ticket layout did not change.
- `TicketTreeView.tsx`, `TaskFolder.tsx`: the folder node (state icon, number, title in two lines, tooltip), dragging, `Shift`, `Reset Layout`, `Fit`; click and double click do nothing. Hover on a ticket dims the folder lines but not the folder; hover on the folder dims nothing. In small zoom a large number and thicker lines.
- `TaskDetail.tsx`: passes the task number and title to the tree.
- Tests: two new ones in `ticketLayout.test.ts` — folder place, lines to all top tickets, cluster shift; moving the folder and the folder with the cluster.
- Stories did not change: `TicketTreeView.stories.tsx` shows the tree through `TaskDetail`, the folder appears there by itself.

## FACTS

### Delivered

- Task kanban: `b5180` (T0207_b5180_task28_lanes.png), 50% (T0207_b5180_task28_lanes_50.png), 80% (T0207_b5180_task28_lanes_80.png), `b5186` (T0207_b5186_task1_lanes.png); close up the selected one (T0207_b5180_card_selected.png), the finished one (T0207_b5180_card_DONE.png), focus (T0207_b5180_card_focus.png).
- Tree: large (T0207_b5180_task28_tree.png), small (T0207_b5180_task28_tree_small.png), `Shift` over the folder (T0207_b5180_task28_tree_shift.png), a wide cluster by `Fit` (T0207_b5180_task11_tree_fit_wide.png).
- Test instance: `node BUILD/T0207/stand.mjs 5188 BUILD/T0207/dist`, started hidden and detached, PID `6712`. The previous PID `53336` was stopped after verifying the command line.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskFolder.tsx` — created.
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/components/revealCard.ts` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- `BUILD/T0207/` — build `dist/`, test instance, check scripts, files before the change in `old/`.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0207_typecheck_log.txt).
- `npm test` — code 0, 82 of 82: [log](../../../RUNLOGS/T0207_test_log.txt).
- Vite build into `BUILD/T0207/dist` — code 0: [log](../../../RUNLOGS/T0207_vite_log.txt). `npm run build` was not run.
- Comparison with the `108c3f6` layout (`node BUILD/T0207/verify.mjs`): 165 layouts, 454 folder lines, 0 discrepancies; the folder does not cover cards, lines do not go over cards, there are as many of them as tickets without a parent: [log](../../../RUNLOGS/T0207_verify_log.txt).
- Headless Edge, real mouse events, the new build on 5189 next to `T0206` on 5188: [`b5180` 28](../../../RUNLOGS/T0207_edge_b5180_task28_log.txt), [`b5186` 1](../../../RUNLOGS/T0207_edge_b5186_task1_log.txt), [`b5180` 11](../../../RUNLOGS/T0207_edge_b5180_task11_log.txt), `failed 0`. Card heights and the number visible without scrolling by column are in the first two logs. The round 1 behavior (clicks on a card, chip, "⋯") is not broken.
- Outline: on all 39 and 33 task cards the tab frame matches the body frame (color and thickness); the screenshots have `NEW`, `IN_PROGRESS`, `PAUSED`, `DONE`, `CANCELLED`.
- Into the `/api/board` response the check added one `RELATED` link to check the jump to a card; it is visible in the task header on the screenshots. The jump check is meaningful on `b5180` (#28 → #1); on `b5186` the link turned out to be of the task with itself.
- The live boards and `state.db` did not change.

## JUDGMENT

### IssuesAndRisks

- After cards are moved, `forward` and `cycle` arcs also go around the folder like an ordinary card.
- On `Fit` of a big cluster (task 11, zoom 15%) the folder lines, like other arrows, are barely visible.
- The tab background is the color of the start of the card gradient; no seam is visible on the screenshots.

### FollowUp

- `LEAD`: look at the test instance (reload the page), commit round 2 and move to round 3.
