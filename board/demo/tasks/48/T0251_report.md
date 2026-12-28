# `T0251` — Three fixes from the board review

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0251_20261228-0708_CODER_board-review-fixes.md`

## Summary

- All three fixes are made, not committed.
- A card pushed aside by the board is laid out by itself on the next change of the tree. One moved by the owner stays in place.
- The balloon shows the appended report without `F5` and without a change of the ticket state.
- The unused is deleted. The pictures of canvases without a move and a poll match `06bf18b`.
- `tsc`, 176 tests of 176, build, Storybook build and `git diff --check` passed. Scenarios `A`, `B`, `C` from `T0216` do not reproduce.
- Noticed outside the ticket: after going to another task and back, a moved card can shift on the canvas together with the tree shift. It is the same at `06bf18b`.
- Noticed outside the ticket: the `lane-expanded-80` class the reviewer called unused is in fact used. It must not be deleted.
- Test instance `http://127.0.0.1:5196/`, PID 31428.

## FAILED

- The first browser run of my scenario did not get a pushed-aside card: with a partly visible canvas the board chooses a different tree shift than in my selection of the case. The drag was moved to `Fit`, the repeat reproduced the case on both builds.
- The first assembly of the patches for the fixes failed on my mistake in the script, and the balloon patch came out with foreign line endings. Both were reassembled and checked in a temporary Git index.
- In the repeated browser run one check gave `FAIL` on both builds: the displacement after going to another task, see `OUT_OF_SCOPE`.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/components/TaskDetail.tsx`, returning to a task: the tree is laid out again without the shift that polling accumulated (`stayShift`), while the moves are counted from the layout places. If the tree had shifted before leaving, a moved card stands at a different point of the canvas after the return (in the check by 21 px horizontally). It is the same at `06bf18b`. Solution: keep the tree shift together with the moves.
- `board/src/styles.css:93`: `lane-expanded-80` from the `T0244` report is assembled in `TaskLane.tsx:48` from the value `LaneExpandMode = '50' | '80'`. The reviewer's note is wrong.

## IMPLEMENTED

- Fix 1, moves. Next to the offsets two sets of numbers are kept: what the owner moved himself (a card or a branch with `Shift`) and new tickets that stood next to a moved parent. `keepDragged`, `stayShift` and `keepPlaces` hold only the first in place. The second follow the parent and do not count as moved. Those pushed aside by the board are laid out anew on the next change. All of it together is remembered on going to another task and reset by `Reset Layout`; the button is active when there is any offset.
- Fix 2, balloon. The known text is shown at once and reread every time. The same text causes no re-render. If the repeated read failed, the known text remains.
- Fix 3, unused: the `LayoutTicketGraphOptions` settings, `directEdgeCount`, `wrappedFanCount`, the node's `rank`, `strength` and `sections` of the finished line, two identical branches, the comment about `dagre`, the form with a function at `onWalkChange`, `curveHeights` (replaced with `pathPoints`). Before deletion the places were checked by search, afterwards — by `tsc`. Test checks of the deleted fields were removed where neighbouring lines already checked the same, in two places replaced with a check by coordinates (wrapping a fan into rows, order of levels).

## FACTS

### Delivered

- The changes in the working copy. `HEAD` advanced to `06d138d` during the work (`T0248`, `T0252`); `tsc`, tests and build were repeated on it.
- Patches for separate commits: `BUILD/T0251/fix1_drags.patch`, `fix2_balloon.patch`, `fix3_dead_code.patch`. They are applied in order with `git apply --cached` to `HEAD` and together give the working copy (checked in a temporary index, the real one was not changed). `TaskDetail.tsx`, `TicketTreeView.tsx`, `ticketLayout.ts` belong to several fixes, so they cannot be split by whole files.
- Test instance 5196 with the build `BUILD/T0251/dist`, started detached and without a window.

### Files

All paths are from `gray-factory-mcp/board/src/`, all files are changed.

- Fix 1: `layout/regrow.ts`, `layout/regrow.test.ts`, `layout/walk.test.ts`, `components/TaskDetail.tsx`, `components/TicketTreeView.tsx`, `layout/ticketLayout.ts` (two comments).
- Fix 2: `components/Balloon.tsx`, `ticketTexts.ts`, `ticketTexts.test.ts`.
- Fix 3: `layout/ticketLayout.ts`, `layout/ticketLayout.test.ts`, `layout/walk.ts`, `layout/allLinks.ts`, `layout/openWay.test.ts`. The `onWalkChange` type in `TaskDetail.tsx` and `TicketTreeView.tsx` lies in the fix 1 patch: it is in the same lines.
- `RUNLOGS/T0251_20261228-0723_CODER_board-review-fixes_red_log.txt` — the new tests fail before the fix (moves and balloon memory).
- `RUNLOGS/T0251_20261228-0723_CODER_board-review-fixes_log.txt` — outputs of the checks.
- `BUILD/T0251/` — builds, scripts, patches, copies of the `06bf18b` sources for comparison (`git archive`).

### ChecksRun

- The test "the pushed-aside one returns" and the balloon memory test failed before the fix for the expected reason, after it they pass.
- The test about the ticket at a moved parent: with following the parent switched off it fails, the fix was returned.
- `tsc --noEmit`, `node --test` (176 of 176), build, Storybook build, `git diff --check`: clean.
- `same.mjs`: the `06bf18b` layout against the working copy with pulled-in cards, without `Show all links` and with it; `b5186` 448 pictures, `b5180` 648, `b5182` 622, no differences (deleted fields excluded from the comparison).
- `dom.mjs`: the drawn canvas of all `b5186` tasks in the browser, test instance 5196 against a temporary test instance 5197 with the `06bf18b` build, 60 pictures, no differences.
- `abc.mjs` on 5196, `b5180` data: `A`, `B`, `C` twice each, not one `FAIL`.
- `check.mjs`, `b5186`, task 4: a new ticket pushes `T0085` aside; after the next change the card on 5196 is in its usual place, on 5197 it stays pushed aside. The same with going to task 6 and back. `Reset Layout` is active and returns everything. The `T0088` balloon on 5196 showed the appended line (the `/documents` response was substituted in the browser), on 5197 — the old text; with the same text the balloon was drawn once.
- One headless Edge at a time, priority below normal. The temporary test instance 5197 (PID 64240) was stopped.

## JUDGMENT

### IssuesAndRisks

- If the owner later moves the parent alone, the ticket that stood next to it will go to the parent's new place only on the next change of the tree, that is, with a delay. That is how the decision "stays with it" was read.
- A pushed-aside card whose usual place is still taken searches for a free one again and may stand somewhere other than where it was pushed last time.
- The height of the canvas under a curved moved line is now computed by the `pathPoints` points (24 segments instead of 20), a difference of fractions of a pixel is possible. Pictures with a move were not compared with `06bf18b`.
- The ticket at a moved parent is checked only by a layout test, in the browser — `UNCHECKED`.
- The mouse is synthetic, I did not check with a real one.

### FollowUp

- `LEAD`: commit by the three patches if separate commits are needed; decide whether to take the offset after returning to a task as a separate ticket.
