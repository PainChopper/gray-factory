# `T0198` — Board: ticket cards are dragged around the tree canvas

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0198_20261227-0409_CODER_drag-ticket-cards.md`

## Summary

Ticket cards are dragged with the mouse, arrows redraw during the movement; with `Shift` a card moves with the whole branch under it.
While nothing has been moved, the layout matches the state after `T0197`: 330 layouts, 0 discrepancies.
An addition after the owner's trial: a click with `Shift` does not open the ticket, and `Shift` held over a card highlights exactly the set that will move.
The test instance `http://127.0.0.1:5188/` is running, PID `37216`; the ticket window on it shows text (taken from the live boards by `GET` only).
`typecheck`, tests (74 of 74) and the Vite build passed; checks in headless Edge on `b5180` 11 and 13, `b5186` 15 and 23 passed.
Deviations: tests were written after the code; headless Edge froze at times, some runs were repeated.
Hidden collapsed tickets are not moved with the branch (LEAD's clarification: collapsing will be removed by a separate ticket).
No commit.

## FAILED

- Tests of the new functions were written after the code, not before it. Instead of a failure "before", checked with five temporary breakages: each drops its own test, the code is restored, 74 of 74: [log](../../../RUNLOGS/T0198_test-broken_log.txt).
- `typecheck` failed on `assert.deepEqual`: it is not in `test-node.d.ts`. Replaced with `deepStrictEqual`.
- The first runs in headless Edge broke off: the screenshot and the mouse wheel froze, the board did not load after a reload, the poll every 5 s was silent, frames came once a second. `HYPOTHESIS`: Edge at times considered the tab hidden (the page does not poll the board in a hidden tab). Added focus emulation, launch flags and a screenshot retry; freezes became rarer but repeated. The final logs are runs that passed in full.
- Some of the breaks were errors of the script itself: a click on an already closed card; moving a card at the canvas edge to the left (it correctly stopped at zero); searching for a branch at the root, where branch highlighting and hover highlighting coincide. The script was fixed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ticketLayout.ts`: the building of side arrows was moved into `routeSideArcs` (links and card rectangles), behavior did not change.
- `ticketLayout.ts`: `applyCardOffsets` applies offsets to a ready layout. Without offsets it returns the same object; a card does not go left of or above zero; an arrow with two equally moved ends is carried over whole, with different ones it is a simple curve from the bottom of the parent to the top of the child; side arrows are built anew; the canvas size is computed from cards and side arrows.
- `ticketLayout.ts`: `startCardDrag` and `branchIds` — the set of cards being moved (a branch by `primaryParentId`) and the common limit at the left and top edge.
- `TicketTreeView.tsx`: a move after a shift of more than 4 screen px, only with the left button and not from buttons and links; the shift is divided by the zoom; a click after a move does not open the ticket; `pointercancel` ends the move; the highlight stays on the card for the duration of the move.
- `TicketTreeView.tsx`, addition: `Shift` + click does not open the ticket; `Shift` held over a card highlights the branch and the arrows inside it with the existing highlighting (including if `Shift` is pressed while already over the card; loss of window focus removes it); `Shift` does not select text.
- `TaskDetail.tsx`: offsets are stored by task number and `TicketId` while the page is open.
- `styles.css`: a `grabbing` cursor, the card being moved is above the others for the duration of the move.
- The live offset was left in `TaskDetail`: measurement showed there is no need to hide it inside the tree.

## FACTS

### Delivered

- The time of one move step with `Shift` (from `pointermove` to ready markup, without painting), ms; frames in all cases 16,7 ms each (p95 no higher than 16,8):

  | Tree | Cards | Without transitive: median / p95 / max. | With transitive: median / p95 / max. |
  |---|---|---|---|
  | `b5180` 11 | 47 | 3,7 / 5,1 / 7,8 | 4,2 / 7,2 / 8,0 |
  | `b5180` 13 | 56 | 5,5 / 6,3 / 8,4 | 5,8 / 6,6 / 6,9 |
  | `b5186` 15 | 64 | 2,9 / 4,6 / 8,5 | 3,2 / 5,8 / 9,0 |
  | `b5186` 23 | 5 | 3,3 / 3,9 / 5,2 | 3,0 / 4,1 / 4,7 |

- Screenshots `RUNLOGS/T0198_*.png`, for example branch highlighting with `Shift` (T0198_b5180_task11_shift_large.png), the same small (T0198_b5180_task11_shift_mini.png), a move (T0198_b5186_task23_100_during.png), full screen (T0198_b5180_task11_full_during.png), the ticket window on the test instance (T0198_b5180_task11_dialog.png).
- Test instance: `node BUILD/T0198/stand.mjs 5188 BUILD/T0198/dist`, started hidden, PID `37216`. The previous PID `53184` was stopped by the permission in the ticket, my intermediate `55832` on restart. Data is selected by `?data=b5180` (default), `b5182`, `b5186`, `example-cycle`.
- Addition about the test instance: only `GET /api/tickets/T0000/documents` is forwarded to 5180, 5182 or 5186 by `Referer`. The texts of `T0676` (`b5180`) and `T0162` (`b5186`) are returned with code 200; another path and `POST` — 404. Product code was not changed for this.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed: three new tests.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- All changes are on top of the uncommitted `T0195` and `T0197`, they are kept.
- `BUILD/T0198/` — build `dist/`, test instance, scripts `verify.mjs`, `drag.mjs`, `shift.mjs`, a copy of `src` before the change in `old/`, Edge profiles.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0198_typecheck_log.txt).
- `npm test` — code 0, 74 of 74: [log](../../../RUNLOGS/T0198_test_log.txt).
- Vite build into `BUILD/T0198/dist` — code 0: [log](../../../RUNLOGS/T0198_vite_log.txt). `npm run build` was not run.
- `node BUILD/T0198/verify.mjs` — all tasks of the three snapshots and the `cycle` example, with and without transitive links: without offsets the result matches the layout after `T0197`; 13200 random moves — no `NaN` or negative places, arrows of unmoved cards are the previous ones, side arrows are to the right of their cards: [log](../../../RUNLOGS/T0198_verify_log.txt).
- `drag.mjs`, 26 checks per tree, all `ok`: moving at 100%, small and in full screen with arrows changing before release; `Shift` moves a branch; a click opens, a move does not, 3 px is a click; background and wheel; `Fit` captures a card taken far away; `pointercancel`; auto-refresh, including during a move; `Tree` → `Kanban` → `Tree`; another task and back; the collapse and expand button; after a reload the view is normal; no page or console errors. Logs `RUNLOGS/T0198_edge_<board>_task<number>_log.txt`.
- `shift.mjs`, 21 checks per tree, all `ok`: in large and small zoom the highlighted set equals the moved one, `Shift` + click does not open and does not select text, an ordinary click opens, the ticket window shows text. Logs `RUNLOGS/T0198_shift_<board>_task<number>_log.txt`.

## JUDGMENT

### IssuesAndRisks

- Side arrows are all recomputed at once: when one card is moved, the lane of another may jump.
- A simple curve may go under other people's cards (agreed).
- A card dropped on top of a neighbor may end up under it: it is above the others only during the move.
- At the tree root, branch highlighting by `Shift` often coincides with ordinary hover highlighting.
- After a new ticket appears, a moved card may overlap another.
- `UNCHECKED`: touch input, Storybook, how the move feels in an ordinary (not headless) browser.

### FollowUp

- `LEAD`: check the test instance and decide on the commit together with `T0195` and `T0197`.
- `LEAD`: a separate ticket for removing branch collapsing (the owner's decision).
