# `T0199` — Board: collapsing of `DONE` branches in the tree is removed

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0199_20261227-0455_CODER_remove-branch-collapse.md`

## Summary

Branch collapsing is removed together with the code: the `−N DONE` / `+N DONE` and `Expand all` buttons, the branch computation, the panel state; the graph is always visible whole.
Cards, arrow paths and canvas sizes on the three snapshots and the example match the layout before the change: 0 discrepancies.
`typecheck`, tests (73 of 73) and the Vite build passed; checks in headless Edge on `b5180` 11 and `b5186` 23 passed.
The test instance `http://127.0.0.1:5188/` is replaced once with a ready build, PID `56688`; the previous PID `37216` was stopped.
The changes `T0195`, `T0197`, `T0198` are kept, no commit. Storybook was not run.

## FAILED

- The first Edge run on `b5186` 23: the check "small zoom is visible" did not pass because of a script error — `Fit` on a small tree brought back large cards. `Fit` before this check was removed, the repeated run of both tasks passed in full.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ticketLayout.ts`: removed `collapsedBranchRoots`, `collapsibleDoneCount`, `collapsedCount`, the computation of collapsible branches and the filtering of visible cards.
- `ticketLayout.ts`: ticket state is removed from the layout input and from the recompute key — only collapsing needed it. `visibleNodes` was renamed to `cardNodes`, step numbers in comments run consecutively.
- `TicketTreeView.tsx`: removed the button on the card, `Expand all`, `toggleCollapseBranch` and two component properties.
- `TaskDetail.tsx`: removed the state `collapsedRoots`.
- `styles.css`: removed three `.chip.branch-btn` rules.
- `TicketTreeView.stories.tsx`: fixed two example comments.
- `ticketLayout.test.ts`: the collapsing test was removed; the recompute key test checks independence from ticket order and a change when links and the transitive toggle change; `node()` without state.

## FACTS

### Delivered

- Screenshots `RUNLOGS/T0199_*.png`, for example large (T0199_b5180_task11_large.png), small (T0199_b5180_task11_mini.png), full screen (T0199_b5180_task11_full.png), branch move (T0199_b5186_task23_shift_during.png).
- Test instance: `node BUILD/T0199/stand.mjs 5188 BUILD/T0199/dist`, started hidden, PID `56688`. Data from `BUILD/T0195/data/` (`?data=b5180` by default, `b5182`, `b5186`, `example-cycle`), ticket texts — only `GET` from the live boards. The page on the test instance needs to be reloaded.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- All changes are on top of the uncommitted `T0195`, `T0197`, `T0198`.
- `BUILD/T0199/` — build `dist/`, test instance, `check.mjs`, `verify.mjs`, files before the change in `old/`.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0199_typecheck_log.txt).
- `npm test` — code 0, 73 of 73: [log](../../../RUNLOGS/T0199_test_log.txt).
- Vite build into `BUILD/T0199/dist` — code 0: [log](../../../RUNLOGS/T0199_vite_log.txt). `npm run build` was not run.
- [Layout comparison](../../../RUNLOGS/T0199_verify.mjs) of all tasks, with and without transitive links (330 layouts): as many cards as tickets; cards, arrows, sizes and counters match: [log](../../../RUNLOGS/T0199_verify_log.txt).
- Search in `board/src/` for `collapsib`, `collapsedCount`, `collapsedRoots`, `collapsedBranch`, `branch-btn`, `Expand all` — no matches.
- Headless Edge on port 5189 (process stopped), 15 checks each, all `ok`: logs [b5180 11](../../../RUNLOGS/T0199_edge_b5180_task11_log.txt) and [b5186 23](../../../RUNLOGS/T0199_edge_b5186_task23_log.txt). No collapse buttons in large zoom, small zoom and full screen; moving a card and a branch with `Shift`, click, `Fit` work; no page or console errors.
- On the new test instance the page, the board snapshot and the ticket text are returned with code 200. The live boards are listening, `state.db` was not used.

## JUDGMENT

### IssuesAndRisks

- Big trees (up to 51 cards in task 11) can no longer be shortened: small zoom, `Fit` and moving remain. This is the owner's decision `#36`.
- Card offsets made by the owner on the previous test instance were lost together with the page reload: they are not saved.

### FollowUp

- `LEAD`: check the test instance and decide on the commit together with `T0195`, `T0197`, `T0198`.
