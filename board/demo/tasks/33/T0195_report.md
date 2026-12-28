# `T0195` — Board: the `forward link` chip, label and button are removed

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0195_20261227-0358_CODER_forward-link-labels-remove.md`

## Summary

In the task tree only the dashed arrow is left of a forward link: no chip on the cards and no label by the arrow.
Following an addition from `LEAD` (the owner's words during the work), the `N forward link` button in the task header was removed too, along with its highlighting and counters.
Room for a label on forward links is no longer reserved: of 42 arrows in the three snapshots 12 moved left, none moved right; cards are in the same places.
`typecheck`, tests (70 of 70) and the Vite build passed; on the previous layout two tests fail.
The `cycle` label and chip, the `merges` and `cycle` buttons and the legend are in place; the ticket window was not changed.
The test instance `http://127.0.0.1:5188/` is running, PID `16576`. No commit.
Needed: `LEAD` to fix item 11 in `DOCS/board/requirements.md` — it says the button in the header does not change.

## FAILED

- Capturing the `cycle` example as the fourth navigation in one Edge window failed: the card of task `#23` was not found (same on the previous page). A separate run of the same scenario passed without page errors. Cause not established; `HYPOTHESIS`: the page remembers the view between navigations.
- One CRLF check call did not execute because of a quoting error in the command; it was repeated separately.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/layout/ticketLayout.ts`: an arrow between cards of the same level leaves from the right of the right card and returns to the left one behind that card (task 23, `T0163` → `T0162`). Without the label a short dashed loop is left on the right, and the link reads worse. It was like this before too; if it gets in the way, a separate task statement is needed for the arrow to enter from the left.

## IMPLEMENTED

- `TicketTreeView.tsx`: removed the `chip fwd` chip, the `forward link` text by the arrow, the `'forward'` variant in `SignalFilter` and its highlighting branch.
- `TaskDetail.tsx`: removed the `N forward link` button.
- `ticketLayout.ts`: the label and room for it exist only for `cycle`; for a forward link the canvas width ends 8 px past the arrow. Removed `hasForward`, `forwardEdgeCount`, `forwardNodeIds`.
- `styles.css`: removed `.arc-label.forward`, `.chip.fwd`, `.stat-pill.sig-fwd`.
- `ticketLayout.test.ts`: a new test "a forward link has no label and no room for it" (lanes of 12 px, width by the arrow); the label check was moved to `cycle`; one of the card bypass cases was moved to `cycle` so that the label box check stays; checks of removed fields were taken out.

## FACTS

### Delivered

- Lanes "before/after": [T0195_lanes.md](../../../RUNLOGS/T0195_lanes.md).
- Screenshots 1920 × 1080, `RUNLOGS/T0195_{before,after}_*.png`:
  - 5186, task 23: before (T0195_before_b5186_task23.png), after (T0195_after_b5186_task23.png);
  - 5180, task 11: before (T0195_before_b5180_task11.png), after (T0195_after_b5180_task11.png);
  - 5180, task 25: before (T0195_before_b5180_task25.png), after (T0195_after_b5180_task25.png);
  - `cycle` example: after, with highlighting (T0195_after_example-cycle_task23_cycle.png).
- Test instance: `node BUILD/T0195/stand.mjs 5188 BUILD/T0195/dist`, started hidden, PID `16576`. The board is selected by the address: `?data=b5180` (default), `b5182`, `b5186`, `example-cycle`. Ticket documents do not open on the test instance.
- Example: `BUILD/T0195/data/example-cycle.json` — a copy of `b5186.json`, in task 23 the link `T0163` → `T0162` was made mutual and the reverse `T0162` → `T0163` was added. This is made-up data.

### Files

- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- `BUILD/T0195/` — build `dist/`, scripts for the test instance, screenshots and checks, previous files in `old/` and `oldcheck/`, the `cycle` example.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0195_typecheck_log.txt).
- `npm test` — code 0, 70 of 70: [log](../../../RUNLOGS/T0195_test_log.txt).
- The final layout test file with the previous `ticketLayout.ts` — 2 failures of 14 (the new test about label room and the empty layout without the removed fields): [log](../../../RUNLOGS/T0195_test-old_log.txt).
- Vite build into `BUILD/T0195/dist` (`node BUILD/T0195/build.mjs`) — code 0: [log](../../../RUNLOGS/T0195_vite_log.txt). `npm run build` was not run.
- [Layout check](../../../RUNLOGS/T0195_verify.mjs) of all tasks of the three snapshots and the example, with transitive links hidden and shown: 0 violations (cards, height and other lines match the previous ones; verticals and labels are not on cards and do not merge; the canvas did not get wider): [log](../../../RUNLOGS/T0195_verify_log.txt). Moved left: `b5180` — 10 of 31, `b5182` — 2 of 7, `b5186` — 0 of 4.
- Headless Edge on the test instance ([log](../../../RUNLOGS/T0195_shots_log.txt)), large cards:
  - 5186 task 23, 5180 tasks 11 and 25: `chip fwd` — 0, `arc-label` — 0, dashed arrows 1, 6 and 1, empty `.n-badges` — 0; the header has only `N merges`; a legend of four items;
  - the `merges` button highlights the same cards and as many arrows as on the previous page ([log "before"](../../../RUNLOGS/T0195_shots-before_log.txt); the previous page is `BUILD/T0191/dist` on 5189, process stopped);
  - `cycle` example: two chips, the `↻ cycle` label, the `cycle` button highlights `T0162`, `T0163` and one arrow;
  - no page errors.
- Search in `board/src/`: no leftovers of `hasForward`, `forwardEdge*`, `forwardNode*`, `sig-fwd`, `chip fwd`. `forward link` remained in the legend, the ticket window and an example comment about the arrow itself.
- The live boards 5180, 5182, 5186 are listening, `state.db` was not used.

## JUDGMENT

### IssuesAndRisks

- The ticket window was not opened on the test instance; `TicketDialog.tsx` did not change.
- A card whose bottom line has only the client among icons keeps an empty `<span />` to align the icon to the right — it was like this before.

### FollowUp

- `LEAD`: fix item 11 in `DOCS/board/requirements.md` about the header button, check the test instance and decide on the commit.
