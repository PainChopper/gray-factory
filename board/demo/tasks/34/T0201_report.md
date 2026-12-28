Role: `CODER`
Task: 
SourceTicket: T0201

## Summary

- The branch highlight on `Shift` is made per variant "A": branch cards get a separate amber frame with a gap, non-transitive lines inside the branch are amber together with the arrowhead, the rest of the tree does not fade. Ordinary hover, the `cycles` filter, the branch composition, layout and dragging did not change.
- The test instance `http://127.0.0.1:5188/` is replaced with the new build (PID 12616).
- `typecheck` code 0, `npm test` 80/80, Vite build code 0, checks in headless Edge: no notes. No commit.
- Limitation: in small zoom the frames of neighboring branch cards overlap each other and cover most of the short lines between them; the frames and the branch composition are readable.
- Deviation: there is no automated test before the change (the project has no component tests).

## FAILED

- A test before the behavior change was not added: the project's tests check only pure TypeScript, there are no component tests, and new packages are forbidden. The behavior was checked with a scenario in Edge after the change; this scenario was not run on the old build.
- In the run of `b5186` task 23 one drag screenshot first did not come out and was taken again (`note: no frame for a screenshot` in the log); this did not affect the check results.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `TicketTreeView.tsx`: the branch on `Shift` is computed separately (`branch`) and does not go through the dimming highlight (`highlight`); the previous branch inside `highlight` was removed. Branch cards get the class `in-branch`, lines the class `branch` and the arrowhead `gf-arr-branch`.
- `styles.css`: the color is set by one variable `--branch:#ffb454` next to `--edge-*`. The frame is `::after` around the card (card size and place do not change): 3px in large zoom, 12px in small, farther than the age ring and the cycle outline.
- On `REJECTED`/`CANCELLED` cards inside a branch in large zoom the opacity is raised to 0.95, otherwise the frame would fade together with the card. The separate layer is needed because of the requirement that the frame be readable on them.

## FACTS

### Delivered

- Test instance 5188: `BUILD/T0201/dist` (`index-Djw-ADxp.js`), PID 12616; the previous PID 24468 was stopped, the temporary test instance 5189 (PID 21548) was stopped.

### Files

- `gray-factory-mcp/board/src/components/TicketTreeView.tsx`
- `gray-factory-mcp/board/src/styles.css`
- A copy of `src` before the change: `BUILD/T0201/old/src`. An example in stories was not added.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0201_typecheck_log.txt).
- `npm test` — 80 of 80, code 0: [log](../../../RUNLOGS/T0201_test_log.txt).
- Vite build in `BUILD/T0201/dist` — code 0: [log](../../../RUNLOGS/T0201_vite_log.txt).
- Headless Edge, `node BUILD/T0201/edge.mjs <data> <task> <debugPort> <port>`, large and small zoom, `failed 0` in all runs:
  - [`b5186` 23](../../../RUNLOGS/T0201_edge_b5186_task23_log.txt) (including "a click with `Shift` does not open the ticket");
  - [`b5180` 14](../../../RUNLOGS/T0201_edge_b5180_task14_log.txt);
  - [`b5180` 11](../../../RUNLOGS/T0201_edge_b5180_task11_log.txt) — `CANCELLED` T0337 inside a branch, root T0317;
  - [`example-cycle` 23](../../../RUNLOGS/T0201_edge_example-cycle_task23_log.txt) — cycle cards and lines inside a branch.
  - What was checked: on hover there is no amber and the rest fades; on `Shift` frames are exactly on the `branchIds` cards, there are exactly as many amber lines as non-transitive ones inside the branch, dashes are kept, nothing fades, places and sizes do not change; after releasing `Shift` — the previous hover; the mouse leaving removes the highlight; while dragging a branch the frame holds and without `Shift` disappears after releasing the mouse; a card without `Shift` is dragged without amber; no console errors.
- A pair of screenshots on one card, large zoom: hover (T0201_b5180_task11_large_card_hover.png), `Shift` (T0201_b5180_task11_large_card_shift.png).
- A pair in small zoom: hover (T0201_b5180_task11_mini_card_hover.png), `Shift` (T0201_b5180_task11_mini_card_shift.png).
- `CANCELLED` in a branch (T0201_b5180_task11_large_closed_shift.png), cycle cards in small zoom (T0201_example-cycle_task23_mini_card_shift.png). Other screenshots: `RUNLOGS/T0201_*.png`.

## JUDGMENT

### IssuesAndRisks

- Frame overlap in small zoom: the distance between mini cards is less than two frames, and the frame has to be outside the age ring (14px). If lines inside a branch matter more than frame thickness, the frame can be made thinner.

### FollowUp

none
