# `T0247` — A card with the `Show all links` checkbox can be dragged without freezing

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0247_20261228-0655_CODER_all-links-closed-card.md`

## Summary

- The freeze was reproduced on the previous build: in three passes of four over `#15` one mouse movement lasted more than 30 s, the measurement did not wait further.
- After the change all four passes reach the end: worst movement 69–175 ms, a repeat of the heaviest pass gave 200 ms.
- An arrow hugging a card corner closely is no longer searched anew on a foreign drag and does not jump.
- Without dragging, arrow paths on all 224 canvases of `b5186` coincided with `e283f0a`.
- `tsc`, 172 tests, build and `git diff --check` passed. There is no commit.
- Test instance 5193 serves the new build, PID `43384`.
- The longest steps are held by the search over the whole canvas, when there is a free entry but it cannot be reached. It fits within 200 ms, was not changed.
- Releasing a card on `#15` takes 154–242 ms: this is a one-time full recomputation of the picture, it did not change.
- Foreign changes appeared in the working copy during the work: `BoardHost.cs` and `SecurityHeaderTests.cs`.

## FAILED

- The first attempt at a test for the closely hugging arrow (dragging a far card on a simple chain) did not catch the bug: nothing runs closely there. A different card arrangement was picked, with it the test fails before the change.
- The line endings in the appended part of the test came out at first as LF with CRLF in the rest of the file. Fixed before the checks.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/layout/allLinks.ts`, `routeLink` and `wayRound`: if a card has a free entry but all paths to it are blocked, the search goes through the whole canvas (`room = Infinity`) and finds nothing. On `#15` this is about 50 ms per such arrow in node, and with two such arrows you get the longest drag step. If smoother is wanted, one can refrain from widening the search to the whole canvas during a drag; the picture after release will not change.
- In `gray-factory-mcp/` during the work `src/GrayFactory.Board/BoardHost.cs` was changed and `tests/GrayFactory.Board.Tests/SecurityHeaderTests.cs` was created. At the start of the work the copy was clean, I did not touch or read these files. They need to be separated before the commit.

## IMPLEMENTED

- `wayRound`: if one of the ends has not a single free place, there is no detour right away, and the former short path `openWay` is drawn.
- Keeping an arrow during a drag: only the cards that moved relative to this arrow, and new ones, are checked.
- Test for a closed entry: `T0003` between row neighbors, a third card on its top, the canvas stretched by far cards. Before the change it failed (about 8 s with a threshold of 1.5 s), after the change 30 ms.
- Test for a closely hugging arrow: dragging a card without links far away changes no arrow. Before the change it failed on `T0002` → `T0006`.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5193/?data=b5186`, PID `43384`, build `BUILD/T0247/dist`, started detached and without a window (`BUILD/T0247/start.ps1`).
- [Log of measurements and checks](../../../RUNLOGS/T0247_20261228-0708_CODER_all-links-closed-card_log.txt).

### Files

Paths from `gray-factory-mcp/board/src/layout/`, not committed.

- `allLinks.ts`: the two changes above, +8 −1.
- `allLinks.test.ts`: two tests, +26.

Measurement scenarios are in `BUILD/T0247/`: `measure.mjs`, `same.mjs`, `why.mjs`.

### ChecksRun

- Drag on `#15`, `measure.mjs`, one browser at a time with lowered priority, ms per movement:

| Card and path, px | Before: median / worst | After: median / worst |
|---|---|---|
| `T0038`, right 1220 | 56 / more than 30000 at px 227 | 34 / 175 (repeat 34 / 200) |
| `T0038`, right 1220, up 40 | 49 / 84 | 34 / 84 |
| `T0018`, right 1300 | 51 / more than 30000 at px 240 | 34 / 69 |
| `T0041`, right 800 | 51 / more than 30000 at px 227 | 35 / 101 |

- After the drag on the new build there are 147 arrows on the canvas, page errors 0.
- "Before" was measured on a copy of `BUILD/T0242/dist` on my own test instance 5197 (PID `2484`, stopped after the measurements). The folder itself and test instance 5191 did not change.
- `BUILD/T0247/same.mjs`: the picture with the checkbox without dragging, code `e283f0a` against the working copy, 224 canvases of `b5186`, 1647 additional arrows, 0 differences.
- `BUILD/T0242/every.mjs`: under cards 0, mergers 0, errors 0.
- `tsc --noEmit`, `node --test` (172 of 172), `vite` build, `git diff --check`: passed.
- Test instances 5189–5192 are listening with the former PIDs: `23032`, `29868`, `32736`, `29760`.

## JUDGMENT

### IssuesAndRisks

- The margin to 200 ms on the heaviest pass is small: 175 and 200 ms in two repeats. The measurements were taken with the demo browser working alongside; on another machine or a denser task it may come out longer.
- While a card is being dragged, a short arrow without a detour (under cards) may stay so until release, if nothing else moves near it. After release the picture is computed in full.
- The closed-entry test checks time (threshold 1.5 s): on a heavily loaded machine it may fail with no bug in the code (`HYPOTHESIS`).

### FollowUp

- `LEAD`: acceptance; find out whose changes are in `BoardHost.cs` and `SecurityHeaderTests.cs`, and do not include them in the commit of this change.
