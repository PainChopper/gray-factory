# `T0240` — The new layout and tooltips hold; on a poll cards move more often than before

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0240_20261228-0452_TESTER_layout-b-walk.md`
TestedVersion: `eea4435` (build `BUILD/T0238/dist`, test instance 5190; that the build matches the commit is taken from the ticket). Comparison is `cc67015` (test instance 5189). Poll and speed were on my own copies of the same builds, ports 5193 and 5194.

## Summary

I clicked through closing, switching via a folder, poll, speed, tooltips and mixed mouse actions on both builds.
On the new build, after closings, transitions and polls there are no cards without lines, no empty folders and no overlaps, and what was moved by hand has not shifted.
The tooltips on the 118 checked arrows match the plan, 0 discrepancies.
New: on a poll pulled-in cards move more often (151 moves against 111 with ten cards) and go to the other side more often, a card may end up far from its folder.
New: on `b5186` `#23` with 40 pulled-in cards a poll freezes the page for 0.5–0.8 s against 0.3 s; on `b5180` `#25` the new build is faster than the previous one.
Was there before: after closing or switching an arrow may pass under another card, and `Reset Layout` is inactive after closing; in one example the arrow `T0141` → `T0148` reads as coming from `T0144`.
The samples are incomplete (closing 124 canvases of 196, switching and poll a third), not checked with a live hand.
Before the instruction to reduce the load I had 16 browsers running at once for about eight minutes, and the computer was lagging.

## FAILED

- I started closing in 16 headless Edge at the same time (8 per build), for about eight minutes. The computer was lagging. After the instruction no more than two scenarios with a browser were running, priority was lowered, speed measurements went one at a time.
- Inheriting the lowered priority alone was not enough: Edge itself raises the priority of some of its processes. `edge.mjs` lowers them by PID after each page load; in a verification run all 7 Edge processes were `BelowNormal`.
- Four of the 16 closing runs crashed on `T.open` (the task card was not found in the kanban). The cause is not established; `HYPOTHESIS`: the load. I counted only parts 0–4, done on both builds (124 canvases); parts 5–7 I did not repeat. After adding a wait for the card there were no crashes.
- The first time the mixed pass crashed on the `Kanban` step (a scenario error); I fixed it and repeated all eight runs.
- In the mixed pass of `#7` on 5190 the switch back was not performed (`no grip`, the folder is off screen), further on the run went in `#4`, so the tail of this run is not comparable with 5189.
- The search for shared arrow segments on 5189 broke off on its own time limit; on 5190 it went through in full.

## BLOCKED

none

## OUT_OF_SCOPE

- none

## PASS

- Closing, 124 canvases and 2668 closings on each build (the chip of the calling card 798, the close cross 544, the lit chip 1326). On 5190: cards without lines 0, empty folders 0, arrows without an end 0, overlaps 0, standing cards shifted 0. On 5189 the same, except 20 overlaps (an expanded `T0082`); the lit chip there does nothing in 585 cases.
- Switching via a folder there and back, 66 canvases, 285 transitions, two runs with the same result. All transitions and returns succeeded. Pulled-in cards and folders of third tasks never shifted. Cards without lines and empty folders 0; overlaps 0 (on 5189 — 1: `#7` → `#15`, `T0003`/`T0082`).
- Poll, 42 canvases with six new tickets each (252 steps, two runs identical) and 17 canvases with a card and a folder moved by mouse (102 steps, 34 moves). All tickets arrived, new overlaps 0, missing cards 0, cards without lines and empty folders 0, what was moved never shifted.
- Tooltips by mouse, 10 canvases, 118 arrows on each build, including 4 dashed ones. On 5190 the direct link stands first, below are listed exactly the hidden links, counted separately from the board code. Discrepancies 0. The direct links on the 118 arrows are the same as on 5189.
- A mutual arrow (`example-cycle`, `#23`, `T0163` → `T0162`): the words of both sides, the same on both builds.
- The shared segment of two arrows: on 5190 there is one in 37 canvases of 146, hovered on 5; the tooltip speaks of one highlighted arrow.
- Chips (35) and report icons (23): the texts on 5190 and 5189 coincide, all tooltips are within the window.
- The long balloon `T0090` → `T0093`: the mouse can be moved into it, the wheel scrolls the text to the end, the canvas and the page do not move, after the mouse leaves it closes. Checked in a 1920 window, in full screen and in a 1280 window. Small zoom: 4 arrows, tooltips are there and within the window.
- A mixed pass with a real mouse (`#10`, `#14`, `#26`, `#7`): drags with `Shift` and without take what they should; call, unpress, repeated call, close cross, `Kanban`, switch, zoom, full screen, windows 1280 and 1920 lose no cards; errors 0. Overlaps appeared only where the scenario had dragged a card, `Reset Layout` removed them.
- Console and page errors: 0 in all runs that recorded a result.

## FAIL

Conditions everywhere: `?data=b5186`, window 1920×1080.

**New (not so on 5189)**

1. A poll moves pulled-in cards more often. The same set of new tickets:

   | Called | Steps | Steps with a move, 5193 / 5194 | Moves | Median, px | Largest, px |
   |---|---|---|---|---|---|
   | 1 | 60 | 7 / 6 | 7 / 6 | 189 / 246 | 487 / 528 |
   | 3 | 96 | 24 / 18 | 40 / 22 | 202 / 122 | 833 / 768 |
   | 10 | 96 | 62 / 42 | 151 / 111 | 383 / 384 | 2447 / 1766 |

   To the other side of the tree: 9 moves against 4, with ones moved by mouse — 3 against 5.
   - Example, twice with the same numbers: `#4`, ten cards in the "wider" order, five new tickets (`rep.mjs`, `pollside4`). `T0065` goes 2447 px, `T0074` 2024 px and ends up on the right behind the tree, far from its folder `#1`; the other cards of `#1` stay on the left (sheet (T0240_sheet_poll.png), top row). On 5189 the cards of `#1` stay by the folder (middle row).
2. A poll with many cards on `b5186` `#23` is noticeably longer: the longest page task during a poll with 40 cards is 797 and 477 ms (two series) against 317 and 293 ms; with 20 — 122 and 75 against 51 and 52 ms.

   | Canvas, called | Poll until the ticket appears, ms, 5193 | 5194 |
   |---|---|---|
   | `b5186` `#23`, 10 / 20 / 40 | 80 / 163 / 830; 54 / 89 / 501 | 96 / 66 / 335; 44 / 68 / 309 |
   | `b5186` `#6`, 10 / 20 / 40 | 65 / 51 / 267; 64 / 51 / 276 | 52 / 27 / 246; 55 / 33 / 236 |
   | `b5180` `#25`, 10 / 20 / 40 | 208 / 358 / 1549; 170 / 319 / 1419 | 227 / 495 / 1919; 235 / 462 / 1663 |

   The longest call of a single card, two series: `b5186` — up to 39 ms against 59, `b5180` `#25` — 129 and 98 against 138 and 119. There is no degradation here.

**Was there before**

3. After closing, an arrow stays under another card, `Reset Layout` is inactive. New such passes appeared: from the chip and the close cross — in 49 closings out of 1342 (on 5189 in 51), from the lit chip — in 96 out of 1326 (on 5189 in 67 of the 741 that fired). The specific canvases differ between the builds:
   - `#10`: call `T0122`>`T0141`, `T0141`>`T0144`, `T0144`>`T0147`, `T0147`>`T0148`, `T0148`>`T0149`, press the `T0147` chip on `T0144`. The arrow `T0141` → `T0148` runs under the card `T0144` and reads as an arrow from `T0144` (sheet (T0240_sheet_close.png), middle row). Twice out of two; on 5189 there is no pass with the same call; after moving the card and `Reset Layout` it is gone.
   - `#23`, five cards "wider", press the `T0149` chip on `T0158`: the arrow `T0148` → `T0158` under `T0159`. Twice out of two; not on 5189.
   - `#1`, five cards "wider", press the `T0077` chip on `T0074`: on 5189 the arrow `T0076` → `T0078` is under `T0081`, on 5190 it is not.
   - Passes under another folder are not a defect by the owner's decision. For reference: after closing they appeared in 99 cases on 5190 and in 29 on 5189.
4. After switching via a folder there are more arrows under cards and folders (counted together) than before it: in total 96 before, 527 inside and 426 after return; on 5189 — 111, 560 and 434. There is an increase in 173 transitions of 285 (on 5189 in 141), while the sum of pairs is no greater. Two runs are identical.
5. `Kanban` and back resets the view to the initial one (zoom and canvas shift), cards and moves are kept. `#10`: it was 0.63, became 0.70. The same on both builds.
6. Window 1280×720, full screen, `#4`: on the first hover over `T0090` → `T0093` the balloon disappeared while the mouse was being moved into it. Reproduced in two runs of two on both builds, the second and third attempts passed. The cause is not established; with a live hand `UNCHECKED`.
7. In the tree of `#4` without pulled-in cards the arrow `T0089` → `T0090` runs under `T0088`. The same on both builds.

**By the plan, but may look strange to the owner**

8. Moving to the other side of the tree on a poll (item 1): the plan allows rearranging another task if a new ticket covered a card or hid an arrow.
9. The longest balloon got longer: 1098 px of text with 378 visible (on 5189 — 546); scrolling is needed on 8 arrows out of 118 (on 5189 on 3).
10. Switching via a folder: the cards of the new task are rearranged, median 323 px, largest 5731 px (`#17` → `#15`, 65 tickets); on 5189 — 320 and 5621. After return the former tree is shifted in 21 cases out of 285 (median 192, up to 357 px; on 5189 in 17, up to 354), and in 102 cases there are more cards on the canvas than before the switch.
11. With ten cards on `#10`, `T0165` stands apart from its folder `#23` (sheet (T0240_sheet_ten.png)); this is already noted in `T0235`.

## FACTS

### Delivered

- Scenarios in `BUILD/T0240/`: `close.mjs`, `enter.mjs`, `poll.mjs`, `speed.mjs`, `tips.mjs`, `tips2.mjs`–`tips4.mjs`, `mix.mjs`, `rep.mjs` (examples from the report, each twice). `edge.mjs` in them is started with lowered priority.

### ChecksRun

- `close.mjs <port> <part> 8 <debugging port>` on 5190 and 5189, parts 0–4; clicks from the page script.
- `enter.mjs <port> 0 3 …` on 5190 and 5189, twice; double click from the page script.
- `poll.mjs <port> 0 3 … [touched]` on 5193 and 5194; drags with a real mouse; the poll was triggered by the `visibilitychange` event, the data was swapped in the browser.
- `speed.mjs <port> <data> <task> 9962`: `b5186` `#23` and `#6`, `b5180` `#25`, two series each, one run each.
- `tips*.mjs`, `mix.mjs <port> <task> …` — real mouse, headless Edge.
- Samples: closing 124 canvases of 196, switching 66 of 196, poll 42 canvases (a third), with drags 17 (a third), tooltips 10 canvases.

### EvidenceAndArtifacts

- [Log with the numbers of all runs](../../../RUNLOGS/T0240_20261228-0540_TESTER_layout-b-walk_log.txt); per-canvas records — `RUNLOGS/T0240_{close,enter,poll,speed,tips}_*.json`.
- Opened and looked at: ten cards, `#10`, `#14`, `#26` (T0240_sheet_ten.png), the same by chain (T0240_sheet_chain.png), the owner's six cards (T0240_sheet_six.png), closings (T0240_sheet_close.png), poll (T0240_sheet_poll.png); the states are captioned in the sheets themselves, 5193 is the new build, 5194 the previous one.
- Balloons: the long one after scrolling (T0240_tips_longest_end.png), the shared segment (T0240_tips_shared_5190_1.png), the mutual one (T0240_tips_mutual_5190.png), the one that disappeared in the 1280 window (T0240_tips_full1280_into0.png).

## JUDGMENT

### ResultBasis

- "No overlaps, cards without lines, empty folders or shifted placements made by hand": met on 5190 in the checked samples; the overlaps were only from drags by the scenario itself.
- "The tooltip matches the plan": met on 118 arrows and one mutual one.
- From the opened screenshots: with ten cards the new build on `#14` and `#26` reads larger and closer to a grid than the previous one (zoom 89% against 63%, 79% against 64%); on `#10` the difference is small. On `#26` there are many thin parallel lines, tracing the end is harder. The owner's example of six cards in the screenshot order fills the bottom and the left side (94%), in ticket order five cards stand to the right of the tree.

### ScopeCompliance

- I did not change code, tests or test instances; I wrote into `BUILD/T0240/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`. `git status` of the product is clean (`HEAD` during the check is `f943e68`, not mine). From the working copy `board/src` I only read, to write scenarios; ready builds were checked.
- Test instances 5189 (PID 23032), 5190 (29868), 5192 (29760) and live boards 5180, 5182, 5186 are listening. From the live boards the test instances took only ticket texts (GET). I did not open `state.db`, did not use the Browser pane, deleted nothing on disk.
- My own test instances 5193 (PID 59772) and 5194 (PID 61244) I stopped by PID; no `T0240` processes remain. Exit code 127 of their background commands is from this stop.

### IssuesAndRisks

- Not checked: with a live hand; the remaining 72 closing canvases and two thirds of switching and poll; `b5182` and `b5180` except speed on `#25`; `Reset Layout` after closing — only on four examples.
- Moves with cards dragged by mouse are less comparable between the builds: the drags land on different places.
- Speed was measured on one machine; before my runs the processor was about 22% busy with other processes.

### FollowUp

- Owner: look at 5190 and decide whether the card moves on a poll (items 1 and 8) and the scrolling of the long balloon (item 9) are acceptable.
- `LEAD`: decide whether separate tickets are needed for poll speed with 40 cards and for arrow passes under cards after closing.
