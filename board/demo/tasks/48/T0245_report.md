# `T0245` — Review of the code of the `Show all links` checkbox

Role: `REVIEWER`
Task: 
SourceTicket: `MAIL/REVIEWER/IN/T0245_20261228-0650_REVIEWER_all-links-review.md`

## Summary

Commit `e283f0a` has been checked: the `Show all links` checkbox, the search for a way around for the additional arrows and the related code. Tests, the build and the browser were not run.

Overall assessment: the solution is good. The search is built correctly, the module is separate, the old arrows do not change with the checkbox off, there is almost nothing superfluous. The commit can be left, but one bug has to be fixed before rollout to the live boards.

Must fix:
- With the checkbox on, the page can freeze for a long time if a card is dragged on top of another one that additional arrows go into, or is put there. The search does not notice that the entrance is closed and, with nothing to steer by, goes through the whole field. Fix: one line and a test. How long the search lasts has not been measured (`HYPOTHESIS`).

Worth fixing:
- While dragging, the arrows the drag does not concern are also searched again: if they go round a card corner closely, the code takes them for closed. This is extra work on every movement, and an arrow can jump before the mouse is released. Fix: 2–3 lines.

The rest is a matter of taste. `allLinks.ts` cannot be noticeably shortened without losing requirements; the own priority queue is needed. The architectural debt from `T0244` (the arrow path as a string) has grown a little: there are no new parsings, but one more file has appeared that depends on this string.

After a poll, closing a card, changing the task and turning the checkbox off in the middle of a drag, no old arrows remain.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

Commit `e283f0a` can be left in `main`: the checkbox is off initially, without it the new search is not called. The item from `CHANGES_REQUIRED` has to be fixed before rollout to the live boards.

## CHANGES_REQUIRED

Paths are given from `gray-factory-mcp/board/src/`, line numbers — according to `e283f0a`.

1. **`layout/allLinks.ts:100-101, 140-160` — the search does not stop when a card has no free entrance at all.** Belongs to the current change.
   - Conditions. The checkbox is on, an additional arrow goes into card `v`, and all entrance places are closed. It can be entered from above and from the sides.
     - If `v` has neighbours in the row on the left and on the right, the sides are always closed: the gap between cards is 24 px, while the approach needs 26 px and 6 px more to the neighbour (`ticketLayout.ts:164`, `allLinks.ts:11`, `openWay.ts:14`).
     - Then a card that covers the top of `v` with a horizontal shift of less than 18 px is enough. An ordinary drag along a row or from top to bottom passes through this position.
     - Without neighbours it has to be covered almost exactly: less than 6 px horizontally.
   - What happens. `goals` is empty, while `starts` is not. `Math.min()` and `Math.max()` of an empty list give `Infinity` and `-Infinity` (line 141), and the estimate in line 156 equals `Infinity` for any state. The queue stops ordering: at equal costs it almost always returns the last added one (lines 203, 222). The search goes depth-first over the whole grid and improves the same points many times; every improvement adds an entry to the queue.
   - Consequences. It will end, because costs only decrease, but time and memory are no longer bounded by the size of the grid. The search is repeated twice, for `ROOM` and for the whole field (line 237), for each such arrow and on every mouse movement. Whether the page will freeze for seconds or minutes is a `HYPOTHESIS`.
   - Why it was not caught. The test for a covered card (`allLinks.test.ts:98-102`) puts both ends of one link on top of each other: both `starts` and `goals` are empty, the search exits at once. `every.mjs` checks fields without dragging, `speed.mjs` leads a card along a short diagonal.
   - Fix. After line 101: `if (starts.length === 0 || goals.length === 0) return undefined;`. Then the already existing short path `openWay` (line 245) takes over. A test is needed: a third card lies on the end of a link, the arrow is drawn. About 10 lines in all. A test is possible in `node --test` through `drawAllLinks`.

## FACTS

### Inputs

- `git show e283f0a`: 10 files, +538 −24. All were looked at; the related code — `openWay.ts`, `ticketLayout.ts`, `walk.ts`, `TicketTreeView.tsx`, `TaskDetail.tsx`.
- The `T0242` ticket and report, the `T0244` report.
- `RUNLOGS/T0242_20261228-0643_CODER_show-all-links-toggle_log.txt` and the scripts in `BUILD/T0242/`: `every.mjs`, `same.mjs`, `speed.mjs`, `mut.mjs`. The measurements below are taken from there, I ran nothing myself.

## JUDGMENT

### Answers to the review questions

**1. Whether `wayRound` is correct.** Yes, except for the case in `CHANGES_REQUIRED`.
- Costs. Passing under a card is forbidden, along a foreign line costs 100 per pixel, a turn — 40. The estimate of the remaining path is not overstated, apart from the deliberate multiplier `1.0001`, so the path is optimal to within a hundredth of a percent.
- Directions and edges. The line does not turn back, going beyond the grid is cut off, it enters a card with a straight section of no less than 26 px. The path restoration is correct: only the turns remain.
- No way around although the entrance is free. The search goes through the whole grid and returns "nothing", then a short path is drawn. This is limited to four states per grid point and is repeated twice.
- Memory. The grid is no larger than "field width / 4 by field height / 4", the arrays live for one call. According to the `T0242` log, the worst field without dragging takes 196 ms to compute (`#15`), this is a one-off delay after a drag or after turning it on.

**2. Dragging mode.** Correct, no old arrows remain.

| Case | What happens |
|---|---|
| Poll with no changes | The key (places, paths, links) is the same, the arrows are taken ready. Without this every poll would compute everything again. |
| Poll in the middle of a drag | Only the current links are gone through (line 275), a vanished one disappears, a new one is searched. |
| Closing a card, changing the task | The key is different, there is no drag, everything is searched again (line 271). |
| End of a drag | `kept` forces everything to be recomputed, even if the places have not changed (line 270). |
| The checkbox turned off in the middle of a drag | The picture is drawn without the added arrows. When turned on, the paths are shifted from the places they were found for, so they stay correct. |

Writing into a `ref` during render formally goes against the React rules, but here it is harmless: the memory always holds a consistent set of places and paths, a repeated call in `StrictMode` gives the same, and after a drag everything is computed without history. No need to change it.

**3. Simplification.** It cannot be noticeably shortened. The grid, the entrance places and the dragging mode answer direct requirements of the ticket, and the simple way led 106 arrows of 118 under cards. The queue (38 lines) is needed: JavaScript has no ready one, new dependencies are forbidden, and a linear search for the minimum on such a grid is slow. About 10 lines can be removed, see matter of taste.

**4. Connection with `openWay.ts` and `ticketLayout.ts`.** The dependencies go one way, there are no circular ones.
- Good: `roundCorners` generalized the former rounding, `merge` and `undrawnLinks` were moved out rather than copied.
- Repetitions: widening the field for new lines is now in a third place (`allLinks.ts:297-307`, `walk.ts:370-380`, `applyCardOffsets` in `ticketLayout.ts`). The form of the arrow id `from->to:kind` is now important for finding links without an arrow (`undrawnLinks`), although it is assembled by hand in several places.
- The `T0244` debt: there are no new regular expressions. But the path points, already ready in `wayRound`, are turned into a string and immediately parsed back (lines 174, 240), and line 297 parses all added paths on every change of the picture. If recommendation 4 from `T0244` is taken on, this file must be included.

**5. Tests.** They catch real bugs: they check rules (not under a card, not on top of another, on the field, straight entrance), not strings. The assignee checked them by damaging the code, 13 cases of 13. Missing:
- a closed entrance — this is exactly the missed bug;
- cards in one row: the whole set is built on one chain;
- widening the search from `ROOM` to the whole field;
- a link or card that vanished in the middle of a drag.

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Direct answers to the five questions | section above | Given | met |
| Findings divided, size of the change stated | `CHANGES_REQUIRED`, `Recommendations` | One required, one "worth it", the rest matter of taste | met |
| Findings have a place, conditions, consequences, a fix | same | Checked again against the code; the unconfirmed is marked | met |
| All links get an arrow, the former arrows stay in place | `allLinks.ts:262-308`, `T0242` log | Confirmed by the code and the assignee's checks | met |
| Dragging works with additional arrows as with ordinary ones | `allLinks.ts:100-160, 284` | Search with nothing to steer by at a closed entrance; extra recomputation at corners | not met |
| Foreign or unavailable storage does not bring the board down | `showAllLinks.ts`, tests | The checkbox is off | met |
| `cd`, tests, build, browsers and analyzers not used | command log | Observed | met |
| Duration of the search and noticeability of the jump on the live board | — | Running is forbidden by the ticket | not checked |

### Recommendations

**Worth fixing.**

1. **`layout/allLinks.ts:284` — during a drag, arrows the drag does not concern are recomputed.**
   - Reason. The nearest lane runs 8 px from a card, a corner is rounded with a radius of 11 px. The middle of such a corner passes 5.25 px from the card on both axes, while `runsUnder` considers everything closer than 6 px closed. The test has a tolerance for this (`allLinks.test.ts:29-30`), the code does not.
   - Consequences. An arrow going closely round a corner is not kept and is searched again on every movement of any card. The search order is different then, so it may lie differently and come back after release (`HYPOTHESIS`). Possibly part of the delays of up to 156 ms on `#15` come from this (`HYPOTHESIS`).
   - Fix. Check only the cards that have moved relative to this arrow: compare the card shift by `last.nodes` with `by`. The condition `n !== u && n !== v` becomes unnecessary. 2–3 lines.

**Matter of taste.**

- `allLinks.ts:21-23, 118-121` — a separate cost for passing over a foreign arrowhead. The ticket did not ask for this; if the owner sees no difference, this is minus 7 lines.
- `allLinks.ts:297` — keep the finished lines in memory instead of parsing the paths again.
- `ticketLayout.ts`, `hiddenLinks` — `splitLinks` is now called twice, the second time inside `undrawnLinks`.
- `styles.css`, `.d-stats` — the number `170px` is worth explaining: it is the room for the checkbox.

### FollowUp

- `CODER`: the required fix and recommendation 1 as one ticket, about 15 lines with tests. There is one file, this can be combined with the fixes from `T0244`.
- `TESTER`: on `#15` with the checkbox on, drag a card along a row over the neighbouring ones, before the fix and after. This will show how much the page actually freezes.
