# `T0231` — Walk over foreign tickets and switches between folders: both of the owner's cases reproduced

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0231_20261227-2147_TESTER_walk-clicks.md`
TestedVersion: `cc67015` (build `BUILD/T0230/dist-final`, test instance 5189, PID `23032`; `4ab53eb` on top changes only `docs/board.png`)

## Summary

- Both of the owner's cases are reproduced exactly. Cards as in `switch-2-at16` come from this order: in `#10` chips `T0122` → `T0141` → `T0144` → `T0147`, then double clicks on the folders `#16` → `#14` → `#16`. Cards are not dragged with the mouse, the board itself moves them.
- Arrow: of 914 chip presses (1–3 steps, all tasks of `b5186`) there is an arrow between the clicked and the pulled-in card in 818, hidden because of a detour in 96 (10,5%), there are no cases without a path.
- Shift: of 350 routes with a return to the first task at least one card shifted in 305 (87%); for a "there and back" pair — 49 of 80 (61%). Median shift 216 px at 100%, 90% no more than 301, maximum 1237.
- Untouched gray cards (their task was not opened in the route) do not drift apart from each other: 0 cases of 224. The cards of tasks that were entered shift, and less often the tree of the first task.
- Diverges from the plan: the "+" button on a pulled-in card puts it on top of the card below; after a switch an arrow passes under a foreign folder and reads as an arrow from it.
- By the plan, but may seem odd: there is no arrow from the pressed chip; after a return cards are not in place and new ones appear; a double click on a chip gives nothing; the cross on the first folder of a chain removes all.
- No console or page errors in the runs.
- Not checked: by a live hand, `b5182` and `b5180`, a poll with data changes. The numbers for arrows and shifts were obtained by clicks from a script in the page, not by the mouse.

## FAILED

- The first search for the click order (one script for all chains) did not fit into its limit of 100 s and printed nothing. Split into four parallel ones; the variant with `T0148` was stopped by time on the fourth switch (161 sequences), the needed orders had been found by then.
- The first count of shifts took the majority of cards as motionless and attributed a shift to the untouched ones. The routes were run again with the reference taken from the cards of tasks that were not entered; the report has the numbers of the second run.

## BLOCKED

none

## OUT_OF_SCOPE

- none

## PASS

- The arrow case: `#16`, chip `T0148` on `T0141`. Expected by the board rule: no straight arrow, there is a path `T0141` → `T0144` → `T0147` → `T0148`. So it was, 2 runs of 2. Screenshot (T0231_owner_5_chip0148.png).
- The shift case: relative to `T0122` the card `T0141` went 216 right and 144 up, `T0144` 48 down, `T0147` in place; 2 runs of 2. `#10` (T0231_owner_1_at10.png), `#16` (T0231_owner_2_at16.png), `#14` (T0231_owner_3_at14.png), `#16` again (T0231_owner_4_at16.png).
- Removing and pulling in the same chip: card places matched in 914 cases of 914.
- The cross in the middle of a chain (`#16`): only `#16` leaves, the previously hidden arrow `T0141` → `T0147` appears, pulling in `T0144` again gives no overlaps. Screenshot (T0231_clean_mid_cross.png).
- The cross and the chip on the former task after a switch remove it; pulling in again brings back `#10` with `T0122`. Screenshot (T0231_clean_recall_former.png).
- A double click on the cross closes one task, the ticket window does not open. Two different chips in a row pull in both cards.
- Dragging a card and a folder, with `Shift` and without: `Shift` on a folder takes its ticket, without `Shift` only the folder. A switch, `Fit`, zoom, `Kanban`, full screen and exiting it do not move foreign cards; `Reset Layout` lays the gray out anew, as named in the plan. After drags (T0231_mix_dragged.png), after `Reset Layout` (T0231_mix_reset.png), full screen (T0231_mix_full.png).
- `F5`: no foreign cards, no task selected.
- Look: at 70–100% arrows and direction are readable, gray cards are distinguishable from the task's own, at small zoom numbers and the dashed line are distinguishable. Exceptions are in `FAIL`.

## FAIL

**Diverges from the plan**

1. "+" on a pulled-in card covers the card under it.
   - Steps: task `#6`, chips `T0098` → `T0111`, `T0111` → `T0082`, then "+" on `T0082`. Second case: `#4`, `T0084` → `T0143`, `T0143` → `T0082`, "+" on `T0082`.
   - Expected: cards do not overlap. Actual: `T0082` grows from 132 to 177 and lies on its own `T0098` (in the second case on `T0097`). Before "+" there is no overlap. 2 runs of 2 on each case.
   - In the chip sweep (there "+" was always expanded) there were overlaps after 24 presses of 914. `HYPOTHESIS`: the cause is the same everywhere; only these two cases were opened.
   - Screenshots: `#6` (T0231_ov6_2.png), `#4` (T0231_ov4_2.png).
2. After a switch an arrow goes under a foreign folder.
   - Steps: `#10`, chain up to `T0147` (or `T0148`), double click on `#14`; then on `#10`.
   - Expected by the design of `T0214`/`T0215`: the arrow does not hide under a foreign card. Actual: `T0141` → `T0144` goes 116 px under the `#16` folder, merges with its line and reads as an arrow from `#16`. Before the switches the picture is clean. 2 runs of 2.
   - Caveat: the plan rule is stated for pulling in by chip; for a switch the plan does require motionless gray cards, but says nothing about lines under them (`T0226` named this as a leftover).
   - Screenshots: before (T0231_dev_return_1_before.png), in `#14` (T0231_dev_under_folder.png), after the return (T0231_dev_return_2_after.png).

**By the plan, but may seem odd**

3. Pressed a chip, but there is no arrow from that card: there is a detour.
   - 96 presses of 914: at 1 step 20 of 168, at 2 steps 27 of 268, at 3 steps 49 of 478. Distinct "caller — pulled-in" pairs inside a task 72 of 629, in 19 tasks.
   - A detour of length 2 arrows in 60 cases, 3 — in 31, 4 and more — in 5. The worst: `#15`, `T0001` → `T0109`, a detour of 17 arrows.
   - The example and screenshot are the owner's case above.
4. After a return cards do not stand where they were.
   - `#10`, chain up to `T0147`, double clicks on `#14` and `#10`: `#14` and `T0141` are 192 higher and the whole `#10` tree is 216 to the right of the untouched gray ones. Through `#16` and back: `#16` and `T0144` are 48 lower. 2 runs.
   - By routes: of two switches a shift in 49 of 80, of three in 92 of 98, of four in 164 of 172. The tree of the very first task moved in 54 routes of 350.
   - By the plan only the cluster of the task that became active moves, so after entering it stays where it unfolded.
   - Screenshots: before (T0231_dev_return_1_before.png), after (T0231_dev_return_2_after.png).
5. After "there and back" cards appear on the canvas that were not there.
   - `#1`, chips `T0078` → `T0084` → `T0143` → `T0152`, double clicks on `#4` and `#1`: `T0083`, `T0085`, `T0086`, `T0087` were added. 2 runs of 2. These are tickets of the once active `#4` with links on the canvas.
   - In the first run of routes something was added in 226 of 327, nothing disappeared.
   - Screenshots: before (T0231_came_1_before.png), after (T0231_came_2_after.png).
6. A double click on a chip gives nothing: the first click pulls the card in, the second removes it.
   - `#10`, `T0122` → `T0141`, double click on `T0144` on `T0141`. 3 runs of 3. Easy to take for a chip that does not work, because tickets themselves open by a double click.
   - Screenshots: before (T0231_dbl_1_before.png), after (T0231_dbl_2_after.png).
7. The cross on a folder at the start of a chain removes the whole chain: `#10`, chain up to `T0148`, cross on `#14` — `#14`, `#16`, `#18`, `#17` leave. This is the `T0219` rule. 1 run, not checked again. Screenshot (T0231_clean_first_cross.png).

## FACTS

### Delivered

- The click order for the owner's case and a list of deviations split into two groups, for deciding what to fix.
- Scenarios in `BUILD/T0231/`, to repeat after a fix: `find`, `owner`, `arrows` and `sum`, `routes` and `rsum2`, `clean`, `mix`, `again`, `over`, `last`.

### ChecksRun

- `node BUILD/T0231/<name>.mjs <debug port> …`, test instance `http://127.0.0.1:5189/?data=b5186`, headless Edge 1920×1080; exit codes 0, except the first variant of `find` (2, time limit).
- Order search: sequences of up to four double clicks after four variants of the chain. Besides the found one, for example `#16` → `#14` → `#18` → `#16` and `#16` → `#10` → `#14` → `#16` also fit; there is no match shorter than three switches.
- Arrows: all chips of own cards of all 33 tasks (28 have chips), further up to three steps; line ends were read from the rendered page.
- Routes: 45 initial states, 350 routes of two to four double clicks with a return; shift in px at 100%, threshold 2 px.
- Cleanup and mixed actions: real mouse events.
- My own Edge processes closed with the scripts (checked: none left). Test instance 5189 was not stopped, after the runs it responds 200.

### EvidenceAndArtifacts

- [Summary log](../../../RUNLOGS/T0231_20261227-2202_TESTER_walk-clicks_log.txt) — output of all scenarios and numbers.
- `RUNLOGS/T0231_*.png` — screenshots of states; raw sweep data — `RUNLOGS/T0231_arrows_*.jsonl`, `T0231_routes2_*.jsonl`.

## JUDGMENT

### ResultBasis

- The order `#16` → `#14` → `#16` is considered the owner's case: the relative places of `T0141`, `T0144`, `T0147` and the canvas view matched the screenshot. The owner's exact clicks are unknown, other orders give the same.
- The owner probably did not move cards with the mouse: the same results without a drag, and in his `link-2` screenshot the `Reset Layout` button is inactive.

### ScopeCompliance

- Code, tests, live boards and `state.db` files were not changed or opened for writing. At 22:02 the product `git status` was clean; at 22:03, after the runs, uncommitted edits of `TicketTreeView.tsx`, `walk.ts`, `walk.test.ts` appeared in the working copy — not mine. The test instance serves the former built build, checked by the process command line. I wrote only to `BUILD/T0231/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`; I deleted nothing on disk, some of my own screenshots were overwritten by a repeat run.
- The Browser pane was not used.

### IssuesAndRisks

- The numbers depend on the set: the chip sweep counts paths, not the owner's habits; the routes start from one or two states chosen per task, at the initial view position. The share of shifts with panning may differ: `UNCHECKED`.
- How often lines pass under foreign cards after switches was not measured; `T0226` gave on average 1,0 per picture on `b5186`.
- Not checked: `b5182`, `b5180`, a live mouse, a poll with new data during the walk, `Enter` and `Shift` on a folder, chip chains longer than three in the sweep.

### FollowUp

- `LEAD` and the owner: decide on items 3 and 4 — whether an arrow from the clicked card is needed and whether cards should return to their former places after a return.
- `LEAD`: pass items 1 and 2 to `CODER` if they are to be fixed; after the edit repeat `over.mjs`, `again.mjs`, `arrows.mjs`, `routes.mjs`.
