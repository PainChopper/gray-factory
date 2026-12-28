# `T0197` — Board: merge markers in the tree are removed

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0197_20261227-0405_CODER_merge-marks-remove.md`

## Summary

The `N merges` button, the `⑂ N` chips, the orange dot, the orange dashed line and the legend row about it are gone; all direct links are drawn with the same gray line.
Cards, paths of all arrows and canvas sizes on the three snapshots and the example match what they were after `T0195`: 0 discrepancies.
`typecheck`, tests (71 of 71) and the Vite build passed; on the previous layout two tests fail.
Highlighting on hover lights up as many arrows and cards as before; the `cycle` markers are in place.
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `53184`; the previous PID `16576` was stopped.
The `T0195` change is kept, no commit. Storybook was not run.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ticketLayout.ts`: removed the `cross` link type, `isMerge`, `directParentIds`, `mergeNodeCount`, `mergeNodeIds`, `crossEdgeCount`. The choice of the primary parent and `primaryParentId` were kept.
- `TicketTreeView.tsx`: removed the legend row, the `gf-arr-cross` marker, `warn-merge`, the `chip warn` chip, the `'merges'` variant in `SignalFilter` and its highlighting.
- `TaskDetail.tsx`: removed the `N merges` button.
- `styles.css`: removed `--edge-cross`, `.edge-path.cross`, `.warn-merge` (large and small cards, with the comment), `.chip.warn`, `.stat-pill.sig-warn`.
- `TicketTreeView.stories.tsx`: the example `MergesAndCycle` was renamed to `LinksAndCycle`, `mergeTickets` and `mergeLinks` to `treeTickets` and `treeLinks`, comments and the task name were fixed.
- `ticketLayout.test.ts`: a new test "both links into a ticket with two parents are of one type"; checks of removed fields were taken out.

## FACTS

### Delivered

- Screenshots 1920 × 1080, `RUNLOGS/T0197_{before,after}_*.png` (large, on hover, small zoom):
  - 5186, task 23: before (T0197_before_b5186_task23.png), after (T0197_after_b5186_task23.png), small (T0197_after_b5186_task23_mini.png);
  - 5180, task 25: before (T0197_before_b5180_task25.png), after (T0197_after_b5180_task25.png), small (T0197_after_b5180_task25_mini.png);
  - `cycle` example: after (T0197_after_example-cycle_task23.png).
- Test instance: `node BUILD/T0197/stand.mjs 5188 BUILD/T0197/dist`, started hidden, PID `53184`; data from `BUILD/T0195/data/`, selected by the address `?data=b5180` (default), `b5182`, `b5186`, `example-cycle`.

### Files

- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed (on top of `T0195`).
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed (on top of `T0195`).
- `gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed (on top of `T0195`).
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed (on top of `T0195`).
- `gray-factory-mcp/board/src/styles.css` — changed (on top of `T0195`).
- `BUILD/T0197/` — build `dist/`, scripts for the test instance, screenshots and checks, files after `T0195` in `old/`.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0197_typecheck_log.txt).
- `npm test` — code 0, 71 of 71: [log](../../../RUNLOGS/T0197_test_log.txt).
- New tests with the previous `ticketLayout.ts` — 2 failures of 71 (link type and the empty layout without the removed fields): [log](../../../RUNLOGS/T0197_test-old_log.txt).
- Vite build into `BUILD/T0197/dist` — code 0: [log](../../../RUNLOGS/T0197_vite_log.txt). `npm run build` was not run.
- [Layout comparison](../../../RUNLOGS/T0197_verify.mjs) of all tasks, with and without transitive links (330 layouts): cards, paths, canvas sizes and other counters match, the type changed only for `cross` → `tree`: [log](../../../RUNLOGS/T0197_verify_log.txt).
- Headless Edge ([after](../../../RUNLOGS/T0197_shots_log.txt), [before](../../../RUNLOGS/T0197_shots-before_log.txt); the previous page is `BUILD/T0195/dist` on 5189, process stopped), large and small zoom:
  - 5186 task 23, 5180 task 25, `cycle` example: 0 merge markers; all direct links have one color, thickness and arrowhead, no dashes;
  - a legend of three items, no `merges` in the header;
  - hover on `T0161`, `T0164`, `T0615`: the number of highlighted arrows and cards is the same as before the change;
  - `cycle` example: borders, two chips, label and arrow in place, borders and label in small zoom too;
  - no page errors.
- Search in `board/src/` for leftovers of merge markers (`merg`, `cross-link`, `edge-cross`, `sig-warn`, `chip warn` and others) — empty.
- The live boards 5180, 5182, 5186 are listening, `state.db` was not used.

## JUDGMENT

### IssuesAndRisks

- In dense places (5180, task 25) direct links are now told apart only by their path; hovering over a card helps trace one of them.

### FollowUp

- `LEAD`: check the test instance and decide on the commit together with `T0195`.
