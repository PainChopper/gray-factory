# `T0219` — Top line of a folder and foreign cards without lines

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0219_20261227-1922_CODER_folder-edge-and-orphans.md`

## Summary

- The folder line is whole at all zooms 50–150%, the step at the left edge is gone.
- Cause: the browser rounds border thickness to whole screen pixels, while the tab was computed from `2px` and stuck out past the edge of the column. Reproduced on the base at 67% and 90%: `#33` and `#7`, first in their columns, without a line.
- At 100% the sizes of columns and cards match the base to the pixel. At fractional zoom a card is 1–2 px taller than before.
- Foreign cards that closing left without lines to the tree now leave together with the closed one. Those connected by another path stay, the rest does not shift.
- The owner's case is reproduced on the base and gone after the fix (task `#27`, a chain of three foreign cards).
- Per the owner's clarification, checks and screenshots are on `b5186`.
- **A decision is needed:** folding a foreign task with the "−" button can also leave cards without lines. The ticket rule speaks only of the close cross and the chip, so this was not changed.
- No commit.

## FAILED

- The first measurements of the line were made with zoom emulation and on `b5180`: emulation does not round the border and did not show the owner's case. Replaced by a measurement with the real Edge zoom on `b5186`. The `b5180` screenshots are left on disk and are not part of the report.
- The first two variants of the style fix gave two new flaws at fractional zoom: a little tail at the right edge of the tab and a gap of the line showing through the tab on closed tasks. The third variant removed both.
- A border drawn on top of the card at first ended up on top of the focus ring. Noticed from a screenshot, fixed.
- The first "after" closing run went on the old build and showed nothing. I rebuilt and repeated.
- One of the new tests was at first written with a wrong expectation. The test was fixed, not the code.

## BLOCKED

none

## OUT_OF_SCOPE

- `foldTask` in `board/src/layout/walk.ts`: after the "−" button on a foreign folder, a foreign card pulled in from the chip of a ticket that is gone after folding is left without lines. If the rule should apply here too, it is a call of `closeStrays` after folding. Checked by the code, not reproduced in the browser: `UNCHECKED`.

## IMPLEMENTED

- Folder line (`styles.css`): on task cards the border and the tab are drawn on top of the card box, not by its `border`, so the tab position does not depend on rounding. The tab starts exactly 9 px above the card, where the top margin ends too. The colored stripe of closed tasks was moved to this border. Kanban ticket cards were not changed.
- Foreign cards (`walk.ts`): `closeStrays` removes tasks from which you cannot reach your own tree along the links on the canvas, including folder lines. Folder lines connect all tickets of their task, so a task stays or leaves as a whole; an unfolded one counts with all its tickets. Moved ones leave too, their offsets are forgotten.
- Call (`TaskDetail.tsx`): after any canvas change where there are fewer pulled-in tickets. `TicketTreeView.tsx` was not changed.

## FACTS

### Delivered

- The edit is in the working copy on top of `280d42c`, the four files from `Scope`, no commit.

### Files

- `gray-factory-mcp/board/src/styles.css` — changed: folder card rules
  - After `T0220` the file is shared: only the hunks in lines 221–247 (after the line removal per `T0224`) belong to `T0219`. The `T0220` parts are committed in `38de1d4`.
- `gray-factory-mcp/board/src/layout/walk.ts` — changed: `closeStrays`
- `gray-factory-mcp/board/src/layout/walk.test.ts` — changed: five new tests
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed: call after closing
- `RUNLOGS/T0219_20261227-1940_CODER_folder-edge-and-orphans_log.txt` — created: all checks
- `RUNLOGS/T0219_20261227-1934_CODER_folder-edge-and-orphans_red-tests_log.txt` — created: new tests on the base
- `RUNLOGS/T0219_folders_before_after_b5186_90.png`, `..._67.png`, `..._100.png` — created: top of folders `#33`, `#7`, `#32`, `#31`, base on top, after at the bottom
- `RUNLOGS/T0219_base_b5186_native_90.png`, `RUNLOGS/T0219_final_b5186_native_90.png` — created: whole columns
- `RUNLOGS/T0219_states_b5186_90.png`, `RUNLOGS/T0219_wide_b5186_67.png` — created: selected, hover, scroll, 50% and 80% width
- `RUNLOGS/T0219_base_b5186_close_chain_first_after.png` — created: base, cards without lines
- `RUNLOGS/T0219_after_b5186_close_chain_first_before.png`, `..._chain_first_after.png`, `..._two_ways_after.png` — created: chain before and after, two paths

### ChecksRun

- `npm run typecheck`, `npm test` (138 of 138), build, `git diff --check`: clean.
- New tests on the base layout with an empty `closeStrays`: 4 fail. The fifth, about closing the last card of a chain, passes on the base too: there is nothing to leave there.
- Headless Edge with real zoom (`--force-device-scale-factor`) 50, 67, 75, 80, 90, 100, 110, 125, 150%, window 1920×1080. Base: `#33` and `#7` without a top line at 67% and 90%. After: open and completed ones have the line everywhere. For the cancelled `#31` and `#12` the pixel threshold does not see the line: it is almost the background color both on the base and after.
- Selected, selected closed, hover, focus, scrolled column, column at 50% and 80% — screenshots were viewed.
- Sizes against the base: at 100% the difference is 0. At 67, 90, 125% the column height is as before, except 80% width at 67% zoom (4 px lower); cards are 1,0, 1,8 and 0,8 px taller, so the lower cards of a long column are shifted by up to 27 px when scrolling.
- Closing with the mouse, task `#27`, chain `T0182 → T0180 → T0172 → T0163`: first, middle, last, with the close cross and the chip; `T0181` and `T0185` with two paths; the same with `#24` unfolded. No remaining card shifted, no page errors.
- A card moved by the owner is checked by a unit test, it was not moved in the browser.

## JUDGMENT

### IssuesAndRisks

- The owner's zoom is unknown. `HYPOTHESIS`: 90% or 67%, at those the base gives his picture.
- The rule is checked only after closing. If a link disappeared in a poll, a foreign card may be left without a line.

### FollowUp

- `LEAD`: decide on folding; commit the four files.
- `TESTER`: independently repeat on test instance 5189.

## Rework after acceptance (folding a task)

### Summary

- The "−" button on a foreign task now also removes the cards left without a path along lines to their own tree, together with their folders; a card with another path stays.
- Dragging a pulled-in card with the mouse and closing the caller were checked in the browser.
- This replaces the former caveat: the case with "−" was not checked, the drag only by a unit test.

### FAILED

- The first run of the scenario in the browser stopped on an error in the scenario itself (the list of pull-ins was not set); fixed and repeated in full.
- `sed -i` while checking the test changed the line endings of `walk.ts` to LF; CRLF restored.

### IMPLEMENTED

- `walk.ts`: `withoutStrays` calls the former `closeStrays` when there are fewer cards or unfolded tasks.
- `TaskDetail.tsx`: walk changes go through `withoutStrays`.
- `walk.test.ts`: a test for folding; without the new condition it fails. 151/151 in total.

### ChecksRun

Headless Edge, `b5186`, task 27 ([log](../../../RUNLOGS/T0219_20261227-2010_CODER_folder-edge-and-orphans_fold_log.txt)).

- `#28` unfolded, `T0108` and `T0181` pulled in from the chips of `T0184` (visible only in the unfolded one), then "−": `T0184`, `T0108` and the `#6` folder left; `T0181` stayed. `#28` and `T0185` returned to their places from before unfolding, `T0183` did not shift. Before (T0219_fold_fold_before.png), after (T0219_fold_fold_after.png).
- `T0163` moved with the mouse, `#24` closed: `#24`, `T0172`, `#23`, `T0163` left; the rest did not shift. Before (T0219_fold_drag_leaves_before.png), after (T0219_fold_drag_leaves_after.png).
- `T0185` (has another path) moved, `#26` closed: it stayed where it was moved to. Before (T0219_fold_drag_stays_before.png), after (T0219_fold_drag_stays_after.png).

### IssuesAndRisks

- If on "−" the folded task itself leaves too, and before that its folder would have returned beyond the edge of the canvas, the view may shift to an empty spot. `UNCHECKED`: such a case was not reproduced.

### Files

- `board/src/layout/walk.ts`, `walk.test.ts`, `board/src/components/TaskDetail.tsx` — changed, no commit.
- Test instance 5189: PID 39476, build with this rework and `T0224`.
