# `T0211` — Unfolding another task in the tree

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0211_20261227-0817_CODER_foreign-task-unfold.md`

## Summary

On a foreign task folder a gray "+" / "−" button and the number of tickets appeared: "+" shows the whole task as an ordinary cluster under the folder, "−" leaves only what was pulled in by chips.
On three data snapshots all neighboring tasks of all tasks were unfolded, 400 cases one at a time and 400 on top of already unfolded ones: no overlaps, the rest did not shift, folding and closing return the previous picture.
The tree of your own task without foreign tickets is the previous one: 165 layouts equal `108c3f6`.
In headless Edge the ticket's scenario passed without console errors. A press on the biggest canvas, 326 cards and folders, takes up to 40 ms.
The case "a poll grew the cluster, and it hit a neighbor" was checked only by unit tests, it was not reproduced in the browser.
Test instance 5189 serves the new build. The changes are not committed, all in `board/src/`.
After the owner's instruction nothing was deleted on disk, the extra files are listed in `IssuesAndRisks`.

## FAILED

- A new ticket from a poll landed on a card that the owner had dragged in an unfolded task: in the browser `T9915` landed on `T0616`. A failing test was added, then a fix: a new ticket stands next to its parent and goes around an occupied place. A repeated run is clean.
- After unfolding, the folder could stand under the zoom buttons at the bottom of the screen. Now the view shifts so that it is above them.
- The edit script `edit3.py` stopped halfway: the first file was changed, the second was not. Finished with the script `edit3b.py`, no losses.
- The first scenario runs failed because of the script itself: a tolerance of 1 pixel and dragging the folder past the screen edge. The script was fixed.
- One of the intentional breakages for checking the tests at first did not apply, its text in the code had changed. Fixed, the tests notice all breakages.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- A button and the number of tickets on a foreign folder. Click and Enter work, focus stays on the button. In small zoom the button is on the left, the number in the middle, the cross on the right, 36 screen pixels between the button and the cross; the number there is only in the tooltip.
- An unfolded task is drawn by the same layout as the selected one. The folder stands above the cluster, thin lines go from it to the top tickets.
- A place is searched for the cluster with the folder as a whole, nearest to the folder's current place. Cards and the folder touched by the owner stay where they lay.
- The view shifts only if the folder is not visible, and exactly until it appears. The same is done on folding, although the ticket speaks only of unfolding: otherwise the folder would go off screen from under the cursor.
- Folding forgets the offsets of this task and returns what was pulled in to the previous places or the nearest free ones. What was pulled in from folded cards stays.
- Chips of tickets of an unfolded task look pressed and do nothing.
- `Reset Layout` repeats pull-ins and unfoldings in the order the owner made them, and leaves tasks unfolded.
- A poll adds a new ticket to the cluster, the folder stays in place meanwhile. If the cluster was dragged whole behind the folder, the new ticket appears together with it. If the grown tree hit an untouched unfolded cluster, that one moves away whole.
- In Storybook stories a foreign task now has four tickets, it can be unfolded.

## FACTS

### Delivered

- Unfolding and folding of foreign tasks in the working copy on top of `d2618ec`.
- Test instance `http://127.0.0.1:5189/`, process 38616, build `BUILD/T0211/dist-final`. The previous process 32452 was stopped.

### Files

In `gray-factory-mcp/board/src/`, all changed:

- `layout/walk.ts` — unfolding, folding, place search, cluster growth, reset and drawing.
- `layout/ticketLayout.ts` — moving a ready layout to another place on the canvas.
- `layout/walk.test.ts` — 12 new tests for unfolding.
- `components/TaskFolder.tsx` — button and number of tickets.
- `components/TicketTreeView.tsx`, `components/TaskDetail.tsx` — presses, view shift, update after a poll.
- `components/treeViewportMath.ts` and `components/treeViewportMath.test.ts` — view shift until the folder appears and its test.
- `components/TicketTreeView.stories.tsx` — tickets of a foreign task.
- `styles.css` — folder with a button.

Evidence in `RUNLOGS/`, created:

- `T0211_red_tests_log.txt` — 13 new tests fail before the code was written.
- `T0211_20261227-0833_CODER_foreign-task-unfold_log.txt` — final run of all checks.
- `T0211_b5180_task25_28_open.png` — `#28` unfolded, large zoom.
- `T0211_b5180_task25_three_open.png`, `T0211_b5180_task25_three_open_fit.png` — three tasks unfolded.
- `T0211_b5180_task25_28_dragged.png` — the folder dragged, lines reach it.
- `T0211_b5180_task25_28_after_drag.png` — unfolding after dragging a ticket and the folder.
- `T0211_b5180_task25_28_folded.png` — the task folded.
- `T0211_b5180_task25_small.png`, `T0211_b5180_small_folder.png` — small zoom and the folder in it close up.
- `T0211_b5180_task7_all_open.png` — the biggest case.

### ChecksRun

- `npm run typecheck`, `git diff --check` — clean. `npm test` — 107 of 107. The Vite build passed.
- 21 intentional code breakages one at a time: the tests noticed each.
- 165 layouts without pulled-in tickets equal `108c3f6`. 981 chip pull-ins from `T0208` pass without discrepancies.
- `BUILD/T0211/unfold.mjs`, snapshots `b5180`, `b5182`, `b5186`, 107 tasks with neighbors: 0 discrepancies. The biggest case — `b5180`, task 7, seven neighboring tasks, 326 cards and folders. The longest computation of one unfolding — 18,4 ms.
- `open28.mjs` on 5189, real mouse and key events: task 25, unfolded `#28` (19 tickets), `#27` (1) and `#30` (2). Checked dragging before and after unfolding, `Shift`, folding, the cross, `Reset Layout`, poll, `Kanban` and back, full screen, small zoom, double click. All checks passed.
- `biggest.mjs` on 5189: seven neighbors of task 7 unfolded in turn, press 31–38 ms, no more than 40 ms until the next frame. In a run on a trial build it was up to 66 ms.
- The `T0208` scenarios (`before.mjs`, `check1.mjs`, `check25.mjs`) passed on the same build, no console errors.
- The screenshots listed above were looked through: the cluster's ownership is visible by the folder and dashed cards, the folder does not get lost.
- Storybook was not run, the stories were checked only by typecheck.

## JUDGMENT

### IssuesAndRisks

- A big cluster may stand far away: the folder goes on average (median) 400 canvas points, in the worst case 4235, when many tasks are already unfolded nearby. The view shows the folder, but the card you started from may go off screen.
- Between your own tree and a foreign cluster there are in places only 24 points, as between neighboring cards.
- If the owner put a card on another himself, unfolding does not move it, and this overlap stays.
- With seven unfolded tasks the whole drawing fits on screen only at 9 %, folder numbers there are almost unreadable.
- Not deleted per the owner's instruction: in `BUILD/T0211/` — `dist`, `mut`, `before-code`, `base`, `vite-cache` (if created), `edge-*` profiles, scripts and text logs; in `RUNLOGS/` — trial screenshots `T0211_look_*.png` and repeated screenshots of the `T0208` scenarios with the prefix `T0211_`. `BUILD/T0211/dist-final` and `stand.mjs` are needed by test instance 5189.
- Before this instruction one of my own files was deleted, a screenshot of a scenario failure `RUNLOGS/T0211_error.png`. The build and breakage check scripts also cleared their `dist` and `mut` folders inside `BUILD/T0211/`. After the instruction deletion was removed from them.

### FollowUp

- `LEAD`: check and commit round 4.
- `TESTER`: go through the tree live on 5189, including a poll after which the grown cluster hits a neighbor.
