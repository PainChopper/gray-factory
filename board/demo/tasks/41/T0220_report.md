# `T0220` — The balloon does not cover the arrow

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0220_20261227-1922_CODER_balloon-off-the-line.md`

## Summary

- The arrow balloon no longer covers the highlighted arrow: on `b5186` it was 78 of 231 (24 by more than 10%, the ends on 68), now 0.
- By the owner's additions, only the fragments explaining the link remain in the arrow balloon, and all such places are shown by section.
- The balloon adjusts its width and height to the text and stands near the cursor (median 16 px); the mouse moved onto it from 231 arrows of 231.
- More than one fragment: `b5180` 254 of 1821 links, `b5182` 337 of 1449, `b5186` 169 of 361. Scrolling is needed by 5, 7 and 20 links.
- Unit tests 150/150, `tsc` and build clean; test instance 5189 replaced (PID 11192).
- Not checked: a dashed arc of a mutual link (`cycle`) was not found in the checked `b5186` trees; a dashed direct `forward` link was checked.
- `styles.css` is shared with `T0219`: the lines are separated in `Files`.

## FAILED

- First run at 100% canvas zoom (it ran at the same time as the second run): on task 6 the mouse reached the balloon from 1 arrow of 4. A repeat of the same points and three repeat runs gave 4 of 4. The cause is not established; `HYPOTHESIS`: a delay because of load. Earlier one such case was on task 17 (`T0143` → `T0145`) and did not repeat in two runs.
- My first count after the place change had to be stopped and redone: while it was running, an addition about the balloon contents arrived.
- The first test for adjacent fragments was built wrong (the separating sentence was too short); the test was fixed.
- `SubagentHandback` was by mistake called before the end of the work with an empty note; the result was passed by a repeated call.

## BLOCKED

none

## OUT_OF_SCOPE

- `PLANS/board-balloons.md` and item 21 of `DOCS/board/requirements.md`, `UNCHECKED` for discrepancies: the composition of the arrow balloon changed (no ticket cards and no `is named by` line, several fragments). I suggest updating them by a separate assignment.
- For a mutual link two captions show whose text it is, but the former words `name each other` are no longer in the arrow balloon; the icon on the card remained.

## IMPLEMENTED

- `balloonPlace.ts`: for an arrow the place is tried around the cursor so as not to cover the visible part of the line; if there is none, the one with the least overlap is taken. The measured balloon size is taken into account.
- `TicketTreeView.tsx`: passes the visible part of the highlighted line.
- `Balloon.tsx`: the arrow balloon first reads the text out of sight (no longer than 700 ms), then is placed by its size; the closing delay grows with the distance to the balloon. From the arrow balloon the ticket cards, the `is named by` line and the separator were removed; the phrase about a bare list stayed.
- `ticketTexts.ts`: instead of one best place, all explanations are returned in text order, under sections; repeats and overlaps are not output, bare lists are not shown if there is an explanation. The old section weights and the demotion of "do not touch / out of scope" were removed: such phrases are now shown too, if they hold an explanation.
- The external link chip balloon gets the same fragment rule and keeps the ticket information and the former place. The icon balloons did not change.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/`, without the `data` parameter it opens `b5186`; PID 11192.
- A fork instead of `T0609` → `T0621`: `T0015` → `T0021` in task 15, Fit (three arrows from `T0015`). Before: 46% covered, after: 0.
  - before (T0220_before_b5186_fork_T0015_T0021.png), after (T0220_after_b5186_fork_T0015_T0021.png)
- More forks and arrows before and after: T0087 before (T0220_before_b5186_fork_T0087_T0088.png), after (T0220_after_b5186_fork_T0087_T0088.png); T0062 before (T0220_before_b5186_fork_T0062_T0063.png), after (T0220_after_b5186_fork_T0062_T0063.png)
- Balloon with two sections: task 15 (T0220_balloon_b5186_task15.png); scrolling: task 1 (T0220_after_b5186_scroll.png)
- [Check log](../../../RUNLOGS/T0220_20261227-2007_CODER_balloon-off-the-line_log.txt)

### Files

Paths relative to `gray-factory-mcp/board/src/`, all changed:

- `components/Balloon.tsx`
- `components/balloonPlace.ts`, `components/balloonPlace.test.ts`
- `components/TicketTreeView.tsx`
- `ticketTexts.ts`, `ticketTexts.test.ts`
- `styles.css`, only the `T0220` lines (numbers in the new version): the `.bl-arrow` rule was removed (hunk `-569 +579,0`), lines 581, 584, 585 were added (`.bl-quote:first-child`, `.bl-text+.bl-text`, `.bl-text+.bl-src`). Everything in lines 222–248 belongs to `T0219`.

### ChecksRun

- `npm run typecheck`, `npm test`, build, `git diff --check`: clean, 150/150.
- New place tests on the former `placeBalloon`: [7 passed, 5 failed](../../../RUNLOGS/T0220_20261227-1948_CODER_balloon-off-the-line_red-tests_log.txt). Fragment tests (two sections, two places in one, an explanation together with a list) pass.
- Headless Edge, real mouse events, `b5186`, window 1920×1080, tasks 15 (ordinary view, Fit, full screen), 10, 1, 4, 6, 24, 23, 17 and a chain of called foreign cards in task 27: 231 arrows, covered 0, none went out of the window.
- Canvas zoom 100%: in tasks 6 and 24 ten arrows, before 8 covered (largest 64%), after 0. In tasks 15 and 10 at 100% there were no free points on arrows in the frame.
- Steep, almost horizontal, dashed `forward`, cursor at each window edge: covered 0.
- Selecting text with the mouse and scrolling with the wheel work.
- Icons: place before and after coincides (6 places). Chips: position and width coincide (6 places), height grows where a second section appeared.
- Fragment count over three data sets: texts by GET only; height measured on the same markup in a page, this is not hovering over each link.

## JUDGMENT

### IssuesAndRisks

- The arrow balloon appears after the text is read; if reading takes longer than 700 ms, it is placed with a margin for the largest size and then does not move.
- The balloon does not cover the arrow, but may cover neighboring cards and foreign arrows.
- When there is no place without overlap anywhere, the smallest overlap is taken; this was checked only by a unit test.
- On `b5186` there are often many fragments (up to 10), so some balloons are tall.

### FollowUp

- `LEAD`: commit `T0219` and `T0220` separately, splitting `styles.css` by the lines above.
