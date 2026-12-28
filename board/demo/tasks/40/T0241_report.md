# `T0241` — Folders dim together with the cards, the arrow enters the card straight

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0241_20261228-0555_CODER_dim-folders-arrow-loop.md`

## Summary

- Mouse on `T0140`: all five folders dim. Mouse on `T0141`: the folders are light, the lines from them to the cards are visible as without hovering. The same at small zoom and with the cycle filter.
- The tip of a dragged card and of pulled-in cards sits on a straight segment, including from the side.
- On the untouched tree of the task's own tickets the tip is still slanted on 110 lines of 162 (deviation up to 10.5 px over the length of the tip). The ticket requires both a straight segment before the tip and that the lines of the untouched tree do not change. The second was met. A decision is needed: whether to straighten these lines too (a change in one condition, card places will not change).
- The places of pulled-in cards on 226 canvases of `b5186` on 5190 and 5191 are the same, the lines of the untouched tree (1428 comparisons) matched. `tsc`, 162 tests, build, Storybook, `git diff --check`, `walk.mjs` passed.
- The fix as started took 11 lines to pulled-in cards under other cards (98 were under cards against 66). Fixed: only a dragged line gets the wide loop, it is 66 again. Intersections of arrow pairs 186 against 182.
- Test instance 5191, PID `50344`, serves the new build. Test instances 5189, 5190, 5192 are untouched, there is no commit.

## FAILED

- The first `CODER` was interrupted by an app restart without a report. Its changes were checked and finished, all `Checks` were passed anew.
- Its `straightTips` widened the loop for the lines routed to pulled-in cards too: some of them went under cards. Found by comparing the `layout.mjs` measures, fixed, a test added.
- Mutation check: cancelling the wide loop on a dragged line was not caught by any test. The test was extended, the mutation is caught.
- The "small zoom" screenshots were ordinary at first: `shots.mjs` pressed `Fit` after zooming out. The scenario was fixed, the screenshots redone.
- One command had a superfluous `rm -f /dev/null`; it is a Git Bash device, no files on disk were deleted.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- A folder dims if none of its cards on the canvas is highlighted. A folder line to a highlighted card does not dim and does not turn turquoise, the others dim. Hovering over the folder itself dims nothing. The code does not touch dragging with `Shift`; I did not check it separately (`UNCHECKED`).
- Before the tip of a dragged line and of a line to a pulled-in card there is a straight segment of 15 px (the longest tip is 12.6 px). Lines where it already exists do not change. A dragged line gets a wider loop, up to 110 px, when it comes in from above or below.
- Why `bent` and a separate `straightTips` pass rather than a change to `linkCurve`: `linkCurve` and the paths after dragging are read by the search for pulled-in card places, and a change there would have moved them. `bent` tells a dragged line from one routed by the layout: without it the lines of the untouched tree would change, which `Acceptance` forbids.
- Arrows from the side: the same fix closes them. There were 683 slanted ones on 226 canvases, now 0 (lines are counted on each canvas).
- The "little loop" from above applies to arrows that dragging turns into an ordinary curve. For pulled-in cards the side of entry is chosen by the path search, as before.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5191/`, PID `50344`, build `BUILD/T0241/dist` (the process was not restarted, it reads files from disk).
- Mouse on `T0140`: before (T0241_5190_hover_T0140.png), after (T0241_5191_hover_T0140.png). Small: before (T0241_5190_small_T0140.png), after (T0241_5191_small_T0140.png).
- Mouse on `T0141`: before (T0241_5190_hover_T0141.png), after (T0241_5191_hover_T0141.png). Small: before (T0241_5190_small_T0141.png), after (T0241_5191_small_T0141.png).
- `T0091` aside: before (T0241_5190_aside_card.png), after (T0241_5191_aside_card.png); tip before (T0241_5190_aside_tip.png), after (T0241_5191_aside_tip.png).
- `T0091` above `T0090`: before (T0241_5190_above_card.png), after (T0241_5191_above_card.png); tip after (T0241_5191_above_tip.png), the whole canvas (T0241_5191_above_field.png).
- Cycle filter (T0241_5191_cycles.png) (`example-cycle`, `#23`).
- [Check log](../../../RUNLOGS/T0241_20261228-0610_CODER_dim-folders-arrow-loop_log.txt).

### Files

Paths from `gray-factory-mcp/`, changed, not committed:

- `board/src/components/TicketTreeView.tsx`: highlighting of folders and their lines, the call of `straightTips`.
- `board/src/layout/ticketLayout.ts`: the `bent` flag, `straightTips`.
- `board/src/layout/ticketLayout.test.ts`: the cases "aside and below", "above", "already straight", "turn at the side", "routed line without a wide loop".
- `board/src/styles.css`: `.node-folder.dimmed`.

Scenarios and builds are in `BUILD/T0241/`.

### ChecksRun

- `tsc --noEmit --noUnusedLocals --noUnusedParameters`: clean. Tests: 162 of 162. Build, Storybook build (into `BUILD/T0241/storybook`), `git diff --check`: code 0.
- `BUILD/T0241/layout.mjs` (a copy of `T0233`, two Edge instead of four, canvases without calls, places and paths added) on 5190 and 5191: 226 canvases, errors 0; `cmp.mjs`: places differing 0, lines of the own tree differing 0, lines involving pulled-in cards changed 807 of 1410.
- 7 changed lines now pass closer than 6 px to a card foreign to them. The new shape does not take them under the card itself: `variants.mjs 6` gives 0 new cases, the `under` measure is the same — 66.
- `walk.mjs` on 5191: all checks `ok`, refusals and page errors 0.
- `shots.mjs` on 5190 and 5191, headless Edge 1920×1080: `#14` with six cards in ticket order and `#4`. The screenshots were looked through.
- `cycle.mjs` on 5191: with the cycle filter foreign folders and their lines dim, at small zoom too.
- `sweep.mjs`: 12231 positions of a dragged card, there were 2920 slanted tips, now 0.
- At most five browsers and heavy scripts at once, priority below normal.

## JUDGMENT

### IssuesAndRisks

- The slanted tips on the untouched tree remain (see `Summary`). The owner may see them and take them for a flaw that was not fixed.
- For a dragged card the wide loop may pass under a neighboring one: the person chose the place, the search for a detour does not work here.
- Not checked with a live hand on the test instance.

### FollowUp

- `LEAD`: acceptance and a question to the owner about the lines of the untouched tree. If all are to be straightened, remove the condition `edge.bent || !routed.has(edge)` and the `routed` set in `TicketTreeView.tsx`; these lines will not get the wide loop. `UNCHECKED`: whether some of them will then go under cards.
- Owner: look at 5191.
