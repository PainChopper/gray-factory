# `T0243` — The arrow enters the card straight also where the cards were not touched

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0243_20261228-0612_CODER_straight-tips-everywhere.md`

## Summary

- All arrows are straightened. There were 110 slanted tips of 162 on untouched trees, now 0; on all 226 canvases of `b5186` there were 996 (lines are counted on each canvas), now 0.
- Card places are the same. There are no new lines under cards, no new intersections of line pairs, so there was no need to leave any line as before.
- The shape above the tip changes more noticeably than "barely changes": on untouched trees the changed line departs from the former one by 12.3 px in the middle case, at most 14.5 px. On short arrows the bend before the straight segment got steeper. It is worth looking at by eye.
- The `crossing` measure of `layout.mjs` grew from 186 to 200. These are not new intersections: for the same pairs the intersection point moved farther than 40 px from the common card, and the measure started counting them.
- The code got 4 lines shorter, tests included. `tsc`, 162 tests, build, `git diff --check` passed. There is no commit.
- Test instance 5191 (PID `50344`) serves the new build.

## FAILED

- The test "an already straight line does not change" failed after removing the condition: its tree also has other, slanted lines, which are now straightened too. The test checks the one straight line separately, it passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `straightTips` takes all lines except folder lines; the list of lines in the parameter and the `routed` set were removed. `bent` stayed: only a dragged line gets the wide loop.

## FACTS

### Delivered

- Tip `T0139` → `T0140`: before (T0243_before_tip_T0140.png), after (T0243_after_tip_T0140.png).
- `#14` without pulled-in ones: before (T0243_before_14.png), after (T0243_after_14.png). `#4`: before (T0243_before_4.png), after (T0243_after_4.png).
- [Check log](../../../RUNLOGS/T0243_20261228-0616_CODER_straight-tips-everywhere_log.txt).

### Files

Paths from `gray-factory-mcp/`, changed, not committed:

- `board/src/components/TicketTreeView.tsx`
- `board/src/layout/ticketLayout.ts`
- `board/src/layout/ticketLayout.test.ts`

Scenarios are in `BUILD/T0243/`; the build is in `BUILD/T0241/dist`.

### ChecksRun

- `tsc --noEmit --noUnusedLocals --noUnusedParameters`: clean. Tests 162 of 162. Build and `git diff --check`: code 0.
- `BUILD/T0243/layout.mjs` on 5191: 226 canvases, errors 0, `under` measure 66, as before the change.
- `BUILD/T0243/cmp.mjs`, comparison with the `T0241` canvases: places differing 0; new lines under a card 0 and closer than 6 px also 0; new intersecting pairs 0.
- `shots.mjs` before and after, page errors 0, screenshots looked through.
- `tsc`, tests, `layout.mjs` and screenshots ran at the same time, no more than three browsers.

## JUDGMENT

### IssuesAndRisks

- Storybook and `walk.mjs` were not run: the ticket does not require them, the change does not alter tooltips or story components.
- Not checked with a live hand.

### FollowUp

- `LEAD`: acceptance. The owner is to look at short arrows on 5191, for example `#4`.
