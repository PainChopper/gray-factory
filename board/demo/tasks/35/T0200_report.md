# `T0200` — Board: a straight arrow between neighboring cards of the same level

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0200_20261227-0459_CODER_direct-neighbour-arrow.md`

## Summary

The `forward` arrow between neighboring cards goes directly, from edge to edge; all six known pairs are joined, they have no loops.
The layout puts such pairs no closer than 72 px; only the row with a pair moves apart, equally in both directions.
Trees without pairs match the previous ones completely: 322 layouts of 330; in the other 8 the order in rows is the previous one, no overlaps.
The same rule applies during dragging; the detour stays if the gap is less than 24 px, the heights differ by more than half a card or there is a card in the way.
`typecheck`, tests (80 of 80), the Vite build and checks in headless Edge (`b5186` 23, `b5180` 11, 13, 14) passed.
Rework: a row moves apart together with the gray lines passing through it; on the three snapshots there are no new lines under cards.
On made-up trees new collisions remain in 88 of 2692 (were 120): this is the bend of a line between rows.
The test instance `http://127.0.0.1:5188/` is on the new build, PID `24468`.
No commit.

## FAILED

- The first variant built the gap into the layout computation itself. The pairs got joined, but relaxation pulled other rows along: in task 23 the canvas grew by 165 px, in tasks 11 and 13 cards shifted although there is nothing to spread there. Replaced with one pass after the computation; before that the layout file was returned to the copy after `T0199`.
- After the replacement two tests failed: the set of linked pairs was declared later than the fan read it. The declaration was moved up, 79 of 79.
- Rework: the pass spread only cards, while the points of long lines in the row stayed in place — in `b5180` task 14 the line `T0486` → `T0490` went under `T0487`. LEAD found this; my check looked only at straight arrows under cards. Fixed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ticketLayout.ts`, `directPath`: a straight horizontal path for `forward` if the gap is at least 24 px, the cards differ in height by no more than half (66 px) and there are no other cards on the segment. `cycle` does not change.
- The height of the straight arrow is 0,65 of the left card's height (with the right one strongly shifted up — 0,2): side arcs occupy 0,35 and 0,45 on this edge, the distance is at least 26 px.
- `ticketLayout.ts`, layout: after places are computed, a row with a pair is spread to 72 px (a pair counts as neighboring even if vertical lines pass between the cards). In a three-column fan the column gap is widened for all its rows so that the columns stay even; a fan neighboring a single card or another fan is also taken into account.
- `applyCardOffsets` recomputes all `forward` and `cycle` links, so the arrow changes look during a move.
- `ticketLayout.test.ts`: six new tests (arrow left and right, card between the ends, fan, height against arcs, move into a row and out of a row).
- Rework: points of long lines are ordinary participants of the row being spread; the neighbors of a pair are cards with only such points between them, the missing gap is added before the right card, so the line stays between them. Previous gaps between a card and a line do not shrink.

## FACTS

### Delivered

- Pairs in the snapshots (gap without transitive links, px): task 11 `T0317` → `T0316` 400; 13 `T0450` → `T0449` 188; 14 `T0488` → `T0487`, `T0504` → `T0501`, `T0504` → `T0502` 72 each; 23 `T0163` → `T0162` 72. There are no other pairs. `T0504` → `T0503` goes by detour.
- Canvas width: tasks 11 and 13 unchanged (cards did not move), 14 — plus 48 px (38 with transitive), 23 — plus 22 px.
- 72 px reads well at 100%; in small zoom the arrow is thin, like all lines, but visible. I do not propose another number.
- Screenshots `RUNLOGS/T0200_*.png`, for example task 23 (T0200_b5186_task23_large_T0163_T0162.png), task 11 (T0200_b5180_task11_large_T0317_T0316.png), task 14 (T0200_b5180_task14_large_T0504_T0501.png), small (T0200_b5180_task14_mini_T0504_T0501.png).
- Test instance: `node BUILD/T0200/stand.mjs 5188 BUILD/T0200/dist`, started hidden, PID `24468`. During rework my test instances `54444` (5188) and `61328` (5189) were stopped. PID `56688` was stopped by the permission in the ticket; my intermediate test instance on 5189 (PID `47820`) was stopped. The page on the test instance needs to be reloaded.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- The changes `T0195`, `T0197`, `T0198`, `T0199` are kept.
- `BUILD/T0200/` — a copy of `src` before the change in `old/`, build `dist/`, `verify.mjs`, `edge.mjs`, test instance.

### ChecksRun

- Rework: `typecheck`, tests (80 of 80), build and `verify.mjs` repeated, code 0, the logs are the same. The new test fails on the previous code (`T0003->T0006 goes through T0004`): [log](../../../RUNLOGS/T0200_test-rework-before_log.txt).
- `node BUILD/T0200/under.mjs` — on the three snapshots there are no added lines under cards; on made-up trees 88 of 2692: [log](../../../RUNLOGS/T0200_under_log.txt). The script was checked by reading: it compares only new "line — card" pairs, except `forward` and `cycle`, by 41 points per path segment (it may miss a very slight corner touch).
- `node BUILD/T0200/why.mjs` — analysis of the 89 remaining collisions: in none does a line point stand inside a card, the card is touched by the bend between points when the other end of the segment is in an unshifted row: [log](../../../RUNLOGS/T0200_under-why_log.txt).
- Headless Edge again on `b5180` 14 and `b5186` 23, all `ok`; task 14: `T0487` and the line `T0486` → `T0490` side by side (T0200_b5180_task14_large_T0488_T0487.png).
- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0200_typecheck_log.txt).
- New tests before the code change — 5 failures of 79 (the test about a card between the ends describes the previous behavior and passed): [log](../../../RUNLOGS/T0200_test-before_log.txt). After — code 0, 79 of 79: [log](../../../RUNLOGS/T0200_test_log.txt).
- Vite build into `BUILD/T0200/dist` — code 0: [log](../../../RUNLOGS/T0200_vite_log.txt). `npm run build` was not run.
- `node BUILD/T0200/verify.mjs` — all tasks of the three snapshots and the `cycle` example, with and without transitive links: trees without pairs equal the previous ones; in trees with pairs the order in rows is the previous one, rows without pairs are shifted only together with the whole tree, no overlaps, the gap of pairs is at least 72, straight ones do not go under cards; 13200 random moves — 435 straight arrows, not one under cards: [log](../../../RUNLOGS/T0200_verify_log.txt).
- Headless Edge on port 5189, four tasks, large and small: pairs are joined by a straight arrow; moving the source out of a row gives a detour, back gives a straight one, before the button is released; no page or console errors. Logs `RUNLOGS/T0200_edge_<board>_task<number>_log.txt`, all `ok`.

## JUDGMENT

### IssuesAndRisks

- The horizontal ends of side arcs going into the left card of a pair pass through the same gap 27–40 px above the straight arrow: in tasks 11 and 14 two parallel dashed lines are visible there.
- After a row is spread, the bend of a gray line between rows occasionally touches a card (there is none on the three snapshots).
- A spread row is not re-centered under its parents: cards in it shift by no more than half of what was added.
- `UNCHECKED`: a fan with a pair exists only in a test, the snapshots have none. Storybook was not run.

### FollowUp

- `LEAD`: check the test instance and decide on the commit together with `T0195`, `T0197`, `T0198`, `T0199`.
