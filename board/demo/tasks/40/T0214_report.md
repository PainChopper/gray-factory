# `T0214` — A run of the board after the night changes: what works and what does not

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0214_20261227-0932_TESTER_night-board-check.md`
TestedVersion: `a2d0497` (build `BUILD/T0213/dist-final2`; test instance 5189 and my own copy on 5190)

## Summary

All seven steps were passed in headless Edge with mouse and keyboard events.
Working: clicks, chips, "+" / "−", moving, `Fit`, `Reset Layout`, `F5`, pulling in, closing and unfolding foreign tasks, acceptance and return, balloons.
Error 1: if during a drag a poll brings new tickets, the card jumps 265 px away from the cursor.
Error 2: after such a poll your whole own tree moves sideways, including a card laid by the owner.
Error 3: an arrow to a foreign ticket goes under a neighboring own card and reads as an arrow from it.
Error 4: an arrow between foreign tickets passes through a folder and merges with its line.
Error 5: a new foreign ticket that arrived during a folder move lands on top of cards.
Notes on the look: a foreign card pulled in from an expanded card stays beyond the screen edge, the full screen header at 1000 px is in two lines, the header of a neighboring column wraps at `DONE` 80%.
No page or console errors except three expected ones from faked acceptance refusals.
Not checked with a real mouse and on live boards: poll changes and acceptance were done with faked data.

## FAILED

- The first stop of my helper did not work: Git Bash turned `//quit` into `/quit`, the second helper could not take the port and exited. I passed the command differently, the run continued.
- The first attempts to drag a card far up did not move it: the first synthetic movement went beyond the canvas edge at once (about 87 px per step). After adding a small first movement the move passed. Whether this happens with a sharp jerk of a real mouse is `UNCHECKED`.
- Several scenario steps failed with `nothing to click` or on a missing node (an element outside the visible part or a different set of folders after reload). Repeated with a corrected scenario or replaced with another check.

## BLOCKED

none

## OUT_OF_SCOPE

- At a width of 1366 px and less the task columns do not fit: a horizontal scroll appears, `CANCELLED` is cut off (screenshot (T0214_35_main_1366x768_100.png)). Whether this is connected with the night changes is `UNCHECKED`.

## PASS

- Step 1, own task (`b5180` 25, `b5186` 1). A single click opened nothing, a double one and `Enter` opened the ticket window, a double one with `Shift` did not open. "+" expanded 58 chips, "−" stands last and is visible; a repeated click collapsed. A move far left-up and right-down, `Shift`, `Fit`, wheel, `Reset Layout` and `F5` worked. Screenshots `02`, `05`–`09`.
- Step 2, foreign tickets. Pulling in with ↙ and ↗ chips puts a ticket and a folder, own cards do not move, no overlaps. Going further from a foreign card, a repeated click and the cross work. Three tasks unfolded in a row (up to 92 nodes) without overlaps. Foreign cards and folders are dragged, `Shift` on a folder drags its ticket. A double click on a folder opens the task with a clean canvas. Foreign ones differ by dashed line and muted text. Screenshots `10`–`20`.
- Step 3, poll. A state change updates an open balloon in place. Growth of two neighboring unfolded tasks by 8 tickets each and the reverse removal gave no overlaps (screenshot (T0214_29_neighbour_growth.png)). Deviations on growth of your own task and during a move are put into `FAIL`.
- Step 4, task and ticket kanban. The long `DONE` scrolls, an expanded column lays out as a grid, tabs are not covered, gaps between cards 17–19 px. The selected card is noticeable at once. Checked 1920×1080, 1366×768, 1000×700 and zoom 80%, 100%, 125%. The ticket kanban of task 6 (53 tickets) is readable. Screenshots `30`–`35`, `39`.
- Step 5, full screen (own copy of the test instance). A long title is cut with an ellipsis, at 1920 and 1366 the header is in one line, the legend bottom left. Exit by button and `Esc` works, the first `Esc` closes only the confirmation or form. Acceptance, the "Accepted" line, refusals 500 and 409, a cut-off response, a note after a state change are shown in clear words, the note is not lost. Screenshots `42`–`54`.
- Step 6, balloons. They appear at arrows in your own cluster, chips, icons in the tree, kanban and "Open tickets by role", on the `BLOCKED` corner in a small tree. The cursor can be moved onto a balloon, long text scrolls without scrolling the canvas and page, gets selected. `Esc` in full screen first closes the balloon. No balloon during dragging. It fits at window edges. Fast mouse movement over the tree (100 ms step) opened one balloon. Screenshots `12`, `37`–`41`, `55`–`64`.
- Step 7, free part on `b5180`. Pulled-in foreign cards hold through `Tree` / `Kanban` and `Full screen`, `F5` removes them. A double click on a foreign card opens the window, a single one and one with `Shift` do not. Screenshots `65`–`71`.

## FAIL

Errors, in decreasing order of importance.

- **1. A card jumps away from the cursor during a move** (own copy of the test instance, `b5180` 25, 100%). Start dragging `T0620`, without releasing wait for a poll in which `T0998` (after `T0602`) and `T0999` are added to the task. Expected: the card stays under the cursor. Got: the cursor is shifted by 60×30, the card stood at (812, 377) and moved to (1077, 377). Repeated 2 of 2. Screenshot (T0214_25_drag_jump_2.png).
- **2. A card laid by the owner drives away after a poll.** Drag `T0620`, release, wait for the same addition of two tickets. Expected per the plan: "what the owner touched lies where he put it". Got: the card on screen moved from x=812 to x=1077 together with its whole tree; the view does not follow the tree. Repeated 4 of 4. Side effect: touched foreign cards stay meanwhile, and your own tree runs into them anew. Screenshots before (T0214_72_touched_card_before_poll_3.png) and after (T0214_73_touched_card_after_poll_3.png).
- **3. An arrow to a foreign ticket reads as an arrow from a neighboring card.** `b5180` 25, press the `#28: T0619` chip on `T0609`. The foreign card stands at the height of `T0609` behind `T0614`, the straight arrow goes under `T0614` and comes out from behind it. Expected: it is visible that the arrow goes from `T0609`. Got: it looks like `T0614` → `T0619`, there is no such link. The same with `#23: T0564` on `T0603` (the arrow goes under `T0602`) and with `T0612`. Reproduced on three pairs. The balloon on the visible piece names `T0609` and `T0619`. Screenshots with the balloon (T0214_12_line_through_card.png), the second pair (T0214_71_line_through_card_again.png).
- **4. An arrow passes through a foreign folder.** On `T0603` press `#23: T0564`, then `#24: T0598`. The arrow `T0564` → `T0598` goes up under folder `#23` and coincides with its line: it reads "folder `#23` → `T0598`", that is, the foreign ticket is attributed to the wrong task. Repeated 2 of 2. Screenshot (T0214_18_folder_stack.png).
- **5. Overlap on a poll during a folder move** (own copy). Pull in `T0619`, unfold `#28`, drag folder `#28` with `Shift`, meanwhile `T0989` (after `T0619`) is added to `#28`, release. Expected: nothing overlaps. Got: `T0989` lies on top of `T0612` and `T0619`. Repeated 2 of 2; without a move and with an addition after the move there is no overlap. Screenshot (T0214_28_folder_drag_poll_b.png).

Ugly or unclear.

- **6. A pull-in from an expanded card shows nothing.** Expand "+" on `T0609`, scroll down the chips, press `#32: T0700` or `T0696`. The foreign card stands at the height of the top of `T0609`, beyond the canvas edge (bottom 297 px above its top); only the pressed chip is visible. Repeated 2 of 2. The place matches the plan, but the view does not follow the card. Screenshot (T0214_67_call_from_deep_chip.png).
- **7. Full screen header in two lines at 1000×700** with a task in review: buttons go down together with "Waiting for your review". Requirement 20 speaks of one line. Repeated 2 of 2. Screenshot (T0214_44_full_entered_1000.png).
- **8. At `DONE` 80% the `IN_PROGRESS` header wraps to two lines**, and its cards start 22 px lower than the neighboring ones. Repeated 2 of 2. Screenshot (T0214_32_done_80_selected_hover.png).
- **9. A balloon at a fork covers the highlighted arrow itself.** Hover under `T0609`, where lines diverge: the balloon stands downward and hides the path of the arrow, where it leads is visible only from the balloon text. On 12 lines at other points no more than 20% of the length is hidden. Repeated 2 of 2; in the second measurement 67% of the arrow length was hidden. Screenshot (T0214_56_balloon_fork.png).
- **10. An open return form in full screen cuts off the bottom of the tree:** the header grows to 250 px, the tree is not fitted anew. Repeated 2 of 2: the bottom card goes from 1030 px to 1229 px with the canvas up to 1066 px. After resizing the window the tree is not fitted anew either (one run). Screenshot (T0214_46_return_form.png).
- **11. A foreign card stays without lines:** pull in `T0564`, from it `T0534`, remove `T0564`. `T0534` with folder `#17` hangs separately, it is unclear where from. This is LEAD's clarification in the plan, by sight it looks like junk. Repeated 2 of 2. Screenshot (T0214_14_after_close_orphan.png).
- **12. `Shift` on `T0613` takes only it,** although `T0617` and `T0618` are visible under it (they are listed in the branch of `T0615`). Repeated 2 of 2. Screenshot (T0214_08_shift_hover_613.png).
- **13. In small zoom the cross and "−" on folders are very small:** at 21% the cross is 10×11 px, at 15% even smaller. Noticed in two runs. Screenshot (T0214_17_three_unfolded.png).
- **14. After a double click on a foreign folder there is no button to return** to the original task, the walk is reset. Matches the plan ("like a click on a card"), but the starting card is lost. Repeated 2 of 2. Screenshot (T0214_20_after_folder_dblclick.png).

## FACTS

### Delivered

- The list of deviations above, screenshots and a command log for reproduction; run helpers in `BUILD/T0214/`.

### ChecksRun

- `node BUILD/T0214/driver.mjs` — headless Edge, scenarios were fed in pieces; each piece and its output are written to the log.
- `node BUILD/T0214/stand.mjs 5190 BUILD/T0213/dist-final2` — own copy of the test instance: data from `BUILD/T0214/data`, answers the acceptance `POST` itself, reads ticket texts through `GET` from the boards.
- Page zoom was emulated through `Emulation.setDeviceMetricsOverride`, not by the browser setting.

### EvidenceAndArtifacts

- [Command and output log](../../../RUNLOGS/T0214_20261227-0933_TESTER_night-board-check_log.txt) — coordinates and numbers from `FAIL`.
- `RUNLOGS/T0214_*.png` — screenshots; numbers in `PASS` and links in `FAIL`.

## JUDGMENT

### ResultBasis

- The main scenarios of the night rounds work, errors show at the joints: a poll together with a move and a walk on an already occupied row. Conclusions about the look were made from opened screenshots.
- Items 3 and 4 are classed as errors because the screen shows a link that does not exist. I found no direct requirement to go around cards for solid lines: the detour in requirement 11 (`#35`) is written for dashed ones.

### ScopeCompliance

- Code did not change, the product's `git status` is clean. Test instance 5189 was read only, it is still listening.
- Live boards received only `GET` of ticket texts through the test instance; `state.db` files were not opened; acceptance was answered by my own copy.
- I stopped my own copy of the test instance and Edge, ports 5190 and 9320 are free. I deleted nothing on disk. I did not use the Browser panel, did not evaluate the "Back to cards?" button.

### IssuesAndRisks

- Errors 1, 2 and 5 were reproduced with faked data: two tickets were added to your own task or one to a foreign one. How often this happens on a live board depends on whether the team is working during viewing.
- A balloon that popped up under a motionless mouse right after "+" was seen 1 time of 4: a new chip turned out under the cursor (screenshot (T0214_02_plus_open.png)). Not reproduced.
- Switching `Tree` / `Kanban` collapses an expanded "+" card, while pulled-in foreign ones remain (one run, log only). The requirement does not specify this.

### FollowUp

- Fix or accept items 1–5, then repeat their scenarios.
- The owner to decide on items 6, 11 and 14: behavior per the plan, but unclear by sight.
