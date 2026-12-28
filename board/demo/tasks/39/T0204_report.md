# `T0204` — Board: the `Transitive links` checkbox is removed together with the code

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0204_20261227-0652_CODER_transitive-toggle-remove.md`

## Summary

The `Transitive links` checkbox and the code that drew links repeating a path are gone; the filtering out of such links itself works.
Trees did not change: on 165 layouts cards, lines, sizes and counters match the previous ones with the checkbox off.
`typecheck`, tests (80 of 80) and the Vite build passed; checks in headless Edge on `b5180` 11 and `b5186` 23 passed.
A visible consequence: the legend row became slightly lower (the checkbox was the tallest element), the tree canvas starts a few pixels higher.
The test instance `http://127.0.0.1:5188/` is replaced once with a ready build, PID `1784`; the previous PID `5208` was stopped.
The `T0203` change is kept, no commit. Storybook was not run.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ticketLayout.ts`: removed `showTransitive`, `shownTransitive`, `transitiveDummyPred`, `transitiveOut` and their branches, the link field `transitive`, the line type `transitive`, the counter `transitiveEdgeCount`, the `options` parameter of the layout key. Redundant back links are dropped by one filter on `canReachViaOther`; the rule itself did not change.
- `TicketTreeView.tsx`: removed the checkbox with the `.tree-controls` wrapper and properties; checks of the `transitive` type are removed from highlighting and arrowheads.
- `TaskDetail.tsx`: removed the state `showTransitive`.
- `styles.css`: removed `.tree-controls`, `.tree-toggle` (three rules), `.edge-path.transitive`, `--edge-trans`.
- `TicketTreeView.stories.tsx`: the comment about a redundant link in the example.
- `ticketLayout.test.ts`: the filtering test checks that a redundant link is not drawn; `showTransitive` is removed from the spread row test (in this example the long line is straight and passes through the row without it); checks of the counter and of the switch in the key are removed.

## FACTS

### Delivered

- Screenshots with the tree header: `b5180` 11 (T0204_b5180_task11_toolbar.png), `b5186` 23 (T0204_b5186_task23_toolbar.png).
- Test instance: `node BUILD/T0204/stand.mjs 5188 BUILD/T0204/dist`, started hidden and detached, PID `1784`, data `BUILD/T0195/data/`. The page needs to be reloaded.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed (on top of `T0203`).
- `gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed (on top of `T0203`).
- `BUILD/T0204/` — build `dist/`, test instance, `check.mjs`, `verify.mjs`, files before the change in `old/`, a broken copy of the layout in `broken/`.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0204_typecheck_log.txt).
- `npm test` — code 0, 80 of 80 (the same number: no tests were removed, one was rewritten): [log](../../../RUNLOGS/T0204_test_log.txt).
- The spread row test on a copy of the layout where the points of the long line are not shifted fails (`T0003->T0006 goes through T0004`), the other 23 tests of the file pass: [log](../../../RUNLOGS/T0204_test-broken_log.txt).
- Vite build into `BUILD/T0204/dist` — code 0: [log](../../../RUNLOGS/T0204_vite_log.txt). `npm run build` was not run.
- [Layout comparison](../../../RUNLOGS/T0204_verify.mjs): 165 layouts (all tasks of the three snapshots and the `cycle` example), 0 discrepancies: [log](../../../RUNLOGS/T0204_verify_log.txt).
- A case-insensitive search for `transitive` in `board/src/` — two places, both about filtering: the comment `// 2. Transitive reduction on the back-edge DAG.` in `layout/ticketLayout.ts` and the test name `transitive reduction does not draw a redundant shortcut` in `layout/ticketLayout.test.ts`.
- Headless Edge: the new build on 5189 next to the previous one (`BUILD/T0203/dist`) on 5187, both processes stopped. Logs [b5180 11](../../../RUNLOGS/T0204_edge_b5180_task11_log.txt) and [b5186 23](../../../RUNLOGS/T0204_edge_b5186_task23_log.txt), all `ok`: no checkbox and no word `transitive` on the page; the legend is the same; lines (type and path) are the same as on the previous page with the checkbox off, 62 and 8; hover, `Shift` frame, card moving work; no console errors.
- Chip expanding was checked on task 11 (`T0317`, 4 → 5); task 23 has no cards with five or more links.
- The live boards and `state.db` did not change.

## JUDGMENT

### IssuesAndRisks

- No.

### FollowUp

- `LEAD`: check the test instance and decide on the commit together with `T0203`.
