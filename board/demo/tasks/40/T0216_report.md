# `T0216` — Repeat check of the board after `T0215`

Role: `TESTER`
Task:
SourceTicket: `MAIL/TESTER/IN/T0216_20261227-1130_TESTER_night-board-recheck.md`
TestedVersion: `589d894` (working copy clean), build `BUILD/T0215/dist-final4` — the same one test instance 5189 serves (PID 8872). I tested on my own copy of the test instance, port 5190, data `b5180`.

## Summary

The `T0214` items on my scenarios:

- 1, a card bounces away from the cursor: gone.
- 2, a placed card moves away after a poll: gone.
- 3, an arrow reads as an arrow from the neighboring card: gone at the moment of pulling in, but after a poll the same look comes back.
- 4, an arrow through a foreign folder: gone.
- 5, overlap on a poll while dragging a folder: gone.
- 8, `IN_PROGRESS` lower than the neighboring columns at `DONE` 80%: gone.

New deviations:

- After a poll, the task's own cards land on the arrow of a pulled-in ticket: `T0609` → `T0619` goes under `T0614`. `Reset Layout` is inactive at that point; removing the ticket and pulling it in again helps.
- After a poll, the pulled-in card `T0564` moves under its own `T0602`, breaks away from the folder, the folder line goes through `T0602`, and the arrow `T0602` → `T0615` goes under `T0564`.
- After a poll, the task's own card `T0629` jumps above its placed parent `T0620`, and the arrow between them loops.
- After a poll with new neighbors, the cards in view still shift (up to 15 of 20, up to 320 px at 100%). This is better than on the previous build.
- In a chain of pull-ins two arrows lie under foreign cards, including the arrow to the caller `T0615`.
- Two of the ten pulled-in tickets appeared entirely beyond the edge of the canvas, and the view did not follow them.
- In an unfolded folder the arrows from `T0609` go under `T0614` (a limitation named in `T0215`).

Check limitations: headless Edge with a synthetic mouse, not tested with a real mouse; I did not open `b5182` or `b5186`, the ticket steps run on `b5180`.
Outside the assignment: a card placed on top of its neighbors ends up under them; switching `Kanban` → `Tree` sets the view anew.
A `LEAD` decision is needed: whether to send the post-poll deviations back to work.

## FAILED

- The first measurement on the previous build lost its output: my script printed into the response of the previous request. Repeated with a fix.
- One step failed on my mistake in a helper call, two with `nothing to click` and an empty list of points (a column beyond the edge of a 1000 px window; wrong selection of points on an arrow). The scripts were fixed and run again.
- Two of my copies of the test instance, after being stopped by PID, were reported in background tasks as failed with exit code 127; this is a consequence of stopping them.

## BLOCKED

none

## OUT_OF_SCOPE

- A card placed on top of its neighbors is drawn under them: the moved `T0620` is covered by `T0624` (screenshot (T0216_p2z_before.png)). A poll does not change the order. Whether it was like this before is `UNCHECKED`.
- Switching `Kanban` → `Tree` sets the view anew (100% → 70%), even without any poll (2 of 2). The card positions on the canvas are preserved.

## PASS

- Item 1, gone. `b5180` 25, 100%: I dragged the task's own card `T0620`, the `T0623` branch with `Shift`, the foreign `T0619` and the `#28` folder; two polls with new tickets happened during the drag. The card stayed under the cursor (deviation up to 1 px), also after release. 2 of 2 for each of the four objects. Screenshots card (T0216_p1_card_1.png), branch (T0216_p1_branch_1.png), foreign (T0216_p1_foreign_1.png), folder (T0216_p1_folder_1.png).
- Item 2, gone. The placed `T0620` after a poll is at the same screen point (812, 547), 2 of 2; of 17 visible cards none moved more than 30 px. The same at 144% zoom and in full screen through four polls in a row. Screenshots before (T0216_p2_before_1.png), after (T0216_p2_after_1.png).
- Item 3, pull-in: three pairs (`T0609` → `T0619`, `T0603` ← `T0564`, `T0609` → `T0612`) are visible from start to end, 2 of 2. The foreign card does not stand at the height of the caller, the arrow turns once; where it comes from and goes to is clear. Screenshots first (T0216_p3a_1.png), second (T0216_p3b_fit_1.png), third (T0216_p3c_1.png). For after a poll, see `FAIL`.
- Item 4, gone. `#23: T0564`, then `#24: T0598`: the arrows do not go under folders and do not merge with their lines, 2 of 2 (screenshot (T0216_p4_1.png)). A note on looks: the arrow coming into `T0598` and the one going out of it to `T0603` meet at one point, and they can be read as a single line. The straight `T0564` → `T0603` is hidden for that time as repeating a path and comes back after `T0598` is removed.
- Item 5, gone. The `#28` folder with `Shift`, while `T0989` was added to `#28`: no overlaps, 2 of 2 (screenshot (T0216_p5_1.png)). The internal line of the unfolded folder, `T0619` → `T0625`, goes under the new `T0989` in this case.
- Item 8, gone. 1920, 1366, 1000 px; `DONE` 80% and 50%, `IN_PROGRESS` 80%, `NEW` 50%, with neighboring collapsed columns: the first cards of the expanded columns are always at the same height, the icons do not leave the headers, 2 of 2. The headers are sometimes two lines, and the other columns then have an empty line under the header. Screenshots 1920 (T0216_p8_1920_DONE_80.png), 1000 (T0216_p8_1000_DONE_80.png).
- Poll at `Fit` and in full screen: zoom and view do not change, pulled-in tickets stay, the placed card is where it was. At `Fit` the canvas is not fitted again: a new ticket below the tree ends up beyond the edge — as I expected, `Fit` is a one-shot button. Screenshots Fit (T0216_s2_fit_4_1.png), full screen (T0216_s2_full_4_1.png).
- Poll with `Kanban` open: after returning to `Tree` the pulled-in tickets are on the canvas, the placed card is in its spot on the canvas, there are no overlaps except the one the owner placed.
- Drag and `Shift` branch without a poll, `Reset Layout`, unfolding and folding a folder, the close cross: work, the task's own cards do not move on unfolding, no overlaps, 2 of 2.
- Switching task 25 → 28 → 25: the placed cards of the task stayed where they were, 2 of 2. Foreign tickets are reset — per the `LEAD` clarification.
- The balloon on an arrow with a turn: at five points it names `T0609` and `T0619` and highlights the whole arrow (screenshot (T0216_p4n_bend_759.png)).
- Ten pull-ins in a row on `b5180` 25, including chains: the task's own cards and those already standing do not move, no overlaps, 2 of 2 (everything in Fit (T0216_p3x_fit_1.png)).
- No console or page errors over the whole run.

## FAIL

In descending order of importance. Everywhere `b5180`, task 25, 100%; new tickets were added to the data of my copy of the test instance.

- **A. After a poll the arrow to a foreign ticket goes under a neighboring card.** Pull in `#28: T0619` from `T0609`, then add `T0903`, `T0904` (after `T0609`) and `T0905` (after `T0621`, `T0622`). Expected: the arrow is visible, as at pull-in. Got: `T0619` stayed on the right, the task's own cards moved, the arrow `T0609` → `T0619` goes under `T0614` and reads as `T0614` → `T0619` (item 3). 3 of 3, plus 2 of 2 with a switch to `Kanban`. `Reset Layout` is inactive; a click on the pressed chip (remove) and the next one (pull in again) bring back a visible arrow (2 of 2). Screenshot (T0216_p7_after_1.png).
- **B. After a poll a foreign card lands under one of the task's own.** Pull in `#23: T0564` from `T0603`, then add `T0901` (after `T0602`) and `T0902` (after `T0901`). Expected: the card stays by its folder, lines do not pass under cards they do not belong to. Got: `T0564` moved 264 px down, `T0602` 265 px left, the `#23` folder stayed in place; the folder line goes through `T0602`, the arrow `T0602` → `T0615` passes under `T0564` and reads as `T0564` → `T0615`. 3 of 3, also in `Fit` and full screen. Screenshots before (T0216_p6_before_1.png), after (T0216_p6_after_1.png). On the previous build, after the same poll an arrow also passes under `T0602` (`T0564` → `T0603`), but `T0564` itself does not move (2 of 2).
- **C. The task's own card jumps above its parent.** Drag `T0620` by (+60, +200), add tickets as in A and B together (`T0901`–`T0905`). Expected: the child `T0629` stays in its row. Got: `T0629` moved to a position between rows, 154 px above the row and above its parent `T0620`; the arrow goes from the bottom of `T0620` down, loops and goes up. 6 of 6; without the drag `T0629` stays in its row (4 of 4). Screenshot (T0216_s2_var_d1c0_1.png).
- **D. Cards in view still shift after a poll.** The same additions under `T0609`. Expected per the `LEAD` clarification: cards in view stay in place. Got: 14 of 17 moved more than 30 px (up to 269 px) without a drag or foreign tickets, and up to 15 of 20 (up to 320 px) with them, 2 of 2. On the previous build all 17 moved, up to 571 px. The addition from the item 2 scenario shifts no more than 22 px. Screenshot (T0216_s2_plain_2_1.png).
- **E. Arrows under foreign cards in a chain.** Ten pull-ins: `T0619`, `T0612` from `T0609`; `T0625`, `T0650` from `T0614`; `T0564` from `T0603`; `T0567` from `T0564`; `T0600` from `T0602`; `T0680` from `T0657`; `T0616` from `T0615`; `T0638` from `T0609`. Got: `T0564` → `T0600` goes under `T0567` and reads as `T0567` → `T0600`; the arrow to the caller `T0615` → `T0616` goes under `T0612`; the task's own `T0647` → `T0650` goes under `T0657`. 2 of 2. A leftover of this kind was named in `T0215`. Screenshots `T0600` (T0216_p3x_07_T0600_1.png), everything (T0216_p3x_fit_1.png).
- **F. A pulled-in ticket cannot be found.** In the same chain `T0616` (from `T0615`) and `T0638` (from `T0609`) appeared entirely beyond the edge of the canvas (`T0616` 1800 px to the right of the clicked card), the view did not move; `T0619`, `T0612`, `T0625` are 71% visible. 2 of 2. Only the pressed chip is visible. Screenshot (T0216_p3x_09_T0616_1.png). There is no comparison with the previous build, `UNCHECKED`.
- **G. Unfolded folder: arrows come out from under a neighboring card.** Pull in `T0619`, unfold `#28`: the arrows from `T0609` to `T0612`, `T0619`, `T0671`, `T0693` go under `T0614`. 2 of 2. The limitation was named in `T0215`. Screenshot (T0216_p4n_unfold_1.png).

## FACTS

### Delivered

- Repetition scripts: `BUILD/T0216/` (helper `edge.mjs`, test instance `stand.mjs`, `driver.mjs`, shared functions `init.js`); the texts of all executed requests are in the log.

### ChecksRun

- `node BUILD/T0216/stand.mjs 5190 BUILD/T0215/dist-final4` — my copy of the test instance, paths from `RUNTIME_ROOT`; stopped by PID 39804.
- `node BUILD/T0216/stand.mjs 5191 BUILD/T0213/dist-final2` — comparison with the previous build in B and D (I take it to be the `a2d0497` build, not cross-checked by hash); stopped by PID 53936.
- `node BUILD/T0216/driver.mjs 9320 9986` — headless Edge with real mouse events via CDP; finished normally, exit code 0.
- Poll: wait 6.5 s after adding tickets to `BUILD/T0216/data/b5180.json`; after the check the file was restored to the original.
- Arrow paths were additionally measured by `SVG` points; conclusions about looks are drawn from opened screenshots.
- I did not rerun unit tests or the build.

### EvidenceAndArtifacts

- [Log: requests and their output](../../../RUNLOGS/T0216_20261227-1132_TESTER_night-board-recheck_log.txt).
- Screenshots `RUNLOGS/T0216_*.png`; the confirming ones are named in `PASS` and `FAIL`.

## JUDGMENT

### ResultBasis

- Items 1, 2, 4, 5, 8 are gone: the former steps and my variants gave the expected result at least twice.
- Item 3 is fixed only for the layout at the moment of pulling in. The place of a foreign card is not re-chosen by arrows after a poll (`HYPOTHESIS`, from A and B; I did not take the code apart for this conclusion), so growth of the task's own tree hides arrows again.
- The new place of a foreign card on a single pull-in is clear. In a chain, long horizontal lines run across the whole width of the tree and are hard to trace.

### ScopeCompliance

- I did not change code, test instance 5189, live boards or `state.db`; `git status` of the product is clean, 5180, 5182, 5186, 5189 respond 200. I did not use the Browser pane or `cd`. I deleted nothing on disk. No processes of mine and no Edge with the `T0216` profile are left, ports 5190, 5191, 9320 are free.
- I did not separately repeat notes 6, 7, 9–14 from `T0214`; F is close in meaning to note 6 but showed up on cards that were not unfolded.

### IssuesAndRisks

- A and B occur on an ordinary working board while agents are creating tickets and pulled-in foreign tickets are open.
- A real mouse and the other boards are not tested.

### FollowUp

- `LEAD`: decide on A, B, C (poll with pulled-in and placed cards) and D.
- `LEAD` or the owner: whether the view needs to follow a pulled-in card (F).
