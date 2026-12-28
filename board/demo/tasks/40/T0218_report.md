# `T0218` — Foreign cards after a poll: final check

Role: `TESTER`
Task:
SourceTicket: `MAIL/TESTER/IN/T0218_20261227-1307_TESTER_called-cards-final-check.md`
TestedVersion: `280d42c` (working copy clean), build `BUILD/T0217/dist-final3` — the same one test instance 5189 serves (PID 43384). I tested on my own copy of the test instance, port 5190.

## Summary

- A, the arrow to a foreign ticket under a neighboring card after a poll: gone.
- B, a foreign card lands under one of the task's own: gone.
- C, a task's own card jumps above its placed parent: gone.
- Freeze on a poll with a new ticket: with 5 pulled-in cards there are no tasks longer than 50 ms, with 10 — up to 111 ms, with 20 — 175–307 ms, additionally with 40 — 0,75–1,1 s.
- `b5182` with a moved foreign card and the pass through nearby things: no new deviations.
- Notes on looks: in A the arrow leaves from the top of `T0609`, where foreign arrows arrive; in C two of the task's own lines go under cards after the drag.
- One new card in the tree with 20 pulled in rearranges from 5 to 13 foreign ones.
- A `LEAD` look at the arrow in A is needed; a separate ticket for speed if 20 or more pulled-in cards is a normal case.

## FAILED

- One step of check C failed on my mistake: I did not define the preparation function in the new helper. Added it and ran again.
- My copy of the test instance, after being stopped by PID, was reported by the background task as failed with exit code 127; this is a consequence of stopping it.

## BLOCKED

none

## OUT_OF_SCOPE

none

## PASS

Everywhere 100%, new tickets added to the data of my copy of the test instance; conclusions about looks are drawn from opened screenshots.

- A, gone. `b5180` 25: pull in `T0619` from `T0609`, add `T0903`, `T0904`, `T0905`. Expected: the arrow is visible in full. Got: the foreign card with its folder moved higher, the arrow `T0609` → `T0619` does not go under any card, 3 of 3. Screenshot (T0218_A_after_1.png), Fit (T0218_A_fit_1.png). Note: the arrow starts at the top point of `T0609`, where the arrows from `T0602` and `T0603` end; at first glance it can be read as coming from them.
- B, gone. Pull in `T0564` from `T0603`, add `T0901`, `T0902`. Got: `T0564` stands under its folder `#23` between `T0602` and `T0603`, lines do not go under cards they do not belong to, 3 of 3. Screenshot (T0218_B_after_1.png).
- C, gone. Drag `T0620` by (+60, +200), add `T0901`–`T0905`. Got: `T0620` at the same screen point (812, 547), `T0629` stood below the parent, no overlaps; 2 of 2 without foreign tickets and 2 of 2 with `T0619` and `T0564` pulled in. Screenshot (T0218_C_1.png), with pulled-in cards (T0218_C_called_1.png), Fit (T0218_C_fit_called_1.png).
- `b5182`, task 10: pull in `T0061` (`#8`), `T0068` (`#9`), `T0080` (`#11`) from `T0071`, move `T0068`, add two tickets after `T0071`. The moved one stands at the same screen point, the others moved and are readable, no overlaps or hidden arrows, 2 of 2. Screenshots before (T0218_s2_b5182_before_1.png), after (T0218_s2_b5182_after_1.png), Fit (T0218_s2_b5182_fit_1.png). Minor: the arrows `T0061` → `T0068` and `T0068` → `T0071` meet at one point on the side of `T0068`.
- Dragging the `T0614` branch with `Shift` and `Reset Layout`: the branch moves, the reset returns everything to the former places, 2 of 2.
- Unfolding and folding `#28` after a poll: the task's own cards do not move, `T0619` returns to its place, no overlaps, 2 of 2 (screenshot (T0218_s4_unfold_1.png)). The arrows from under `T0614` on unfolding are the former deviation G, not part of this check.
- The close cross on `#28`: the folder and the ticket are removed, `Reset Layout` is inactive, 2 of 2.
- The moved foreign `T0619` stayed in place after a poll; `Reset Layout` placed it anew with a visible arrow, 2 of 2 (screenshot (T0218_s4_reset_1.png)).
- No console or page errors over the whole run.

## FAIL

none

## FACTS

### Delivered

- Helpers and shared functions for repetition: `BUILD/T0218/`; request texts are in the log.

### ChecksRun

- `node BUILD/T0218/stand.mjs 5190 BUILD/T0217/dist-final3`, paths from `RUNTIME_ROOT`; stopped by PID 18180.
- `node BUILD/T0218/driver.mjs 9320 9987` — headless Edge with mouse events via CDP; finished normally, exit code 0.
- Measurement: `b5180` 25, pull in N foreign tickets with chips (programmatic click), add one ticket each after `T0602`, `T0609`, `T0655`, each in its own poll; recorded `longtask` (`PerformanceObserver`, sees tasks from 50 ms) and the longest gap between frames. Two runs for each N.

| Pulled in | Longest task, ms (after `T0602` / `T0609` / `T0655`), runs 1 and 2 | Longest frame, ms |
|---|---|---|
| 0 | none / none / none; none / none / none | 17 |
| 5 | none / none / none; none / none / none | up to 33 |
| 10 | 111 / 64 / none; 83 / none / none | up to 100 |
| 20 | 236 / 175 / 188; 307 / 242 / 274 | 167–300 |
| 40 | 1111 / 752 / 835; 941 / 754 / 1020 | 750–1100 |

- "none" — there were no tasks from 50 ms. A poll without data changes produces no long tasks at any N.
- Processor AMD Ryzen 5 5625U; headless, without a visible window.

### EvidenceAndArtifacts

- [Log: requests and their output, measurements](../../../RUNLOGS/T0218_20261227-1310_TESTER_called-cards-final-check_log.txt).
- Screenshots `RUNLOGS/T0218_*.png`, the confirming ones are named in `PASS`.

## JUDGMENT

### ResultBasis

- A, B, C are gone: the former steps gave the expected result in all runs, the conclusions were cross-checked against the screenshots.
- The freeze is noticeable to the eye from 20 cards (a quarter of a second), with 10 barely noticeable (`HYPOTHESIS` about perception, I did not look on a live window). The times are smaller than the computed ones from `T0217` (0,5 s with 20); why, I did not find out.

### ScopeCompliance

- I did not change code, test instance 5189, live boards or `state.db`; `git status` of the product is clean, 5180, 5182, 5186, 5189 respond 200. I did not use the Browser pane or `cd`, I deleted nothing on disk. No processes of mine and no Edge with the `T0218` profile are left. The data of my copy of the test instance was restored to the original.
- I did not check D–G, the `T0214` notes or unit tests.

### IssuesAndRisks

- In C, after the drag the line `T0622` → `T0629` passes under `T0620` and merges with `T0620` → `T0629`, `T0609` → `T0620` goes under `T0622`. These are lines of the task's own tree, not foreign cards.
- Foreign cards move after the tree grows: the owner may not find the one he was just looking at. With 5 pulled in up to 3 moved, with 20 — up to 13.
- I did not check with a real mouse.

### FollowUp

- `LEAD`: accept or return the look of the arrow in A.
- `LEAD`: decide whether a ticket is needed for poll speed with 20 or more pulled-in cards.
