# `T0233` — Trial build of the walk: there is always an arrow from a chip, the layout of six cards in `#14` got worse

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0233_20261228-0119_TESTER_walk-trial-build.md`
TestedVersion: `4ab53eb` + uncommitted edits ([diff](../../../RUNLOGS/T0233_trial_4ab53eb.diff), there are no new files), build `BUILD/T0232/dist`, test instance 5190. Comparison — test instance 5189 (the `T0230` build).

## Summary

There is always an arrow between the clicked and the pulled-in card in the trial build: 914 presses of 914 (on 5189 it is missing in 96).
No gray cards without lines, empty folders, arrows to nowhere or jumps of standing cards were found.
A lit chip removes the whole gray cluster in 834 clicks of 2529 (33%); a chip of a ticket of the open task — in 434 of 803 (54%).
A deviation of the trial build: the owner's six tickets in `#14` are laid out noticeably taller than on 5189 (1156 px against 752, zoom after `Fit` 70% against 100%, arrow crossings 9 against 1).
Over all tasks the trial build added arrows under cards (69 → 85) and crossings (371 → 623 pairs); canvas sizes are on average almost the same.
The empty bottom was there before too: in 133 canvases of 194 there is not a single pulled-in card below the tree, the same on both test instances.
The owner's layout by hand is not better than the board's by every measure: 4 cards below the tree instead of 2, but 5 arrows under cards instead of 0, 1 crossing instead of 9.
Limitations: the chip sweep was done by clicks from a script in the page; the real mouse is in mixed actions, drags and arranging; `b5182`, `b5180` and a live hand were not checked.

## FAILED

- The first runs of `mix.mjs` for `#10` crashed twice with `nothing to click` (exit code 1): after `Fit` the board stood at small zoom, where there are no chips. The second time a failed `sed` replacement (not applied) also let me down. The scenario was fixed, repeat runs passed; nothing was left unchecked because of the first crash.

## BLOCKED

none

## OUT_OF_SCOPE

- none

## PASS

- Arrow of the pressed chip. All tasks of `b5186`, chains of 1, 2 and 3 steps: 168 + 268 + 478 = 914 presses. Expected an arrow at the pressed one and at all former pairs of the chain; misses 0. A control with the same scenario on 5189: 96 presses of 914 without an arrow, so the scenario does see a miss.
- Releasing the same chip (914 times): the pulled-in ticket and its arrows disappear, the set of cards equals the set before the press.
- Survives switches and other things: 8 chains of 2–3 steps — three switches by double click, `Reset Layout`, `Kanban`, a poll with a new ticket and a reverse poll, releasing and pulling in again; 221 checks, misses 0.
- Random actions (chips, crosses, switches, drag with `Reset Layout`, `Kanban`), about 490 walks: lost arrows from pressed chips 0, gray cards without a path along lines 0, empty folders 0, arrows without a card at the end 0. In a series of 206 walks 1719 presses, crosses and `Kanban` toggles did not shift a single standing card.
- Lit chips: clicks after which nothing happens, 0 of 2529; after a click there are no cards without lines and no empty folders.
- `Reset Layout` right after pull-ins gives the same picture as the pull-ins themselves: 196 canvases of 196 on both test instances. While nothing has been moved, the button is inactive.
- Real mouse (`#10`, `#14`): dragging a card and a folder with `Shift` and without takes exactly what it should; pulling in after a drag, releasing, zoom, full screen, windows 1280×720 and 1920×1080, the close cross lose no cards. Overlaps in these runs are where the script itself put a card.
- Console and page errors in all runs: 0.

## FAIL

**Appeared in the trial build (not on 5189)**

1. The owner's six cards in `#14` stand taller and denser, the canvas gets smaller.
   - Steps: `?data=b5186`, task `#14`, expand "+" on `T0141` and press in order `T0122`, `T0148`, `T0144`, `T0165`, `T0158`, `T0147` (this order gives `layout-4-reset`), `Fit`. Move any gray card and press `Reset Layout` — the same.
   - Expected: no worse than the former build. Actual: canvas 1300×1156 instead of 1300×752, zoom 0,70 instead of 1,00, 13 arrows instead of 9, 9 crossing pairs instead of 1; on the right three cards one under another, long vertical lines run along them. With the order from the ticket (`T0122, T0144, T0147, T0148, T0158, T0165`) — 1552×1060 instead of 1552×611.
   - Repeated: the same result in two runs of `layout.mjs` on 5190.
   - Screenshots: 5190 (T0233_layout_5190_owner-shot.png), 5189 (T0233_layout_5189_owner-shot.png); the order from the ticket: 5190 (T0233_layout_5190_owner-listed.png), 5189 (T0233_layout_5189_owner-listed.png).
   - `HYPOTHESIS`: the cause is the added straight arrows, for which the board chooses places; this was not checked separately.
2. With many tickets there are more arrows, crossings and passes under cards.
   - Steps: `node BUILD/T0233/layout.mjs 5190` and `… 5189`.
   - Over 196 canvases: 2949 arrows against 2658, 85 under cards against 69, 623 crossing pairs against 371 (without the two `#14` rows of the bottom table).
   - The canvas size changed in 46 canvases of 196: in 9 the area grew by more than 10%, in 6 it shrank by more than 10%; the largest growth is item 1.
   - By eye with ten tickets: parallel lines fan out from one card, it is harder to trace the end (screenshot sheet (T0233_sheet_ten.png)).

**Was there before**

3. The bottom of the canvas is empty (the owner's note). Any task, 3–10 tickets: in 133 canvases of 194 there is not a single pulled-in card below the tree; of 1254 pulled-in cards 150 are below the tree. The same on 5189.
4. The "+" of an expanded card lies on the neighboring one: all overlaps in random runs are this (the expanded `T0082` of height 177). Left as is per the ticket.

**Matches the design, but may seem odd**

5. A lit chip removes the whole gray cluster together with the card that was clicked.

   | What disappeared | Chip of a ticket of the open task | Chip of a pulled-in ticket |
   |---|---|---|
   | only the pulled-in ticket | — | 910 |
   | the pulled-in one and someone else, the card stays | — | 208 |
   | the pulled-in one and the card that was clicked (and possibly others) | — | 208 |
   | all gray, and there were two cards (the target and its own) | — | 156 |
   | only the card that was clicked | 295 | — |
   | it and someone else | 74 | — |
   | the whole gray cluster | 434 | 244 |
   | nothing | 0 | 0 |
   | total clicks | 803 | 1726 |

   - Count: chains of 2 and 3 steps (746 chains, 507 distinct sets of cards), each lit chip on each gray card once per set.
   - Chips of tickets of the open task did nothing on 5189; the whole cluster from them is new behavior from `T0232`. Example: `#16`, `T0144` → `T0147` → `T0148`, a click on `T0144` on `T0147` removes both gray ones (sheet (T0233_sheet_lit.png), top row; on 5189 nothing changes (T0233_lit16_2_5189.png)). The owner's case with `T0141` is the same on both test instances.
6. A moved card of the task that became active shifts on a switch: `#14`, move `T0144` onto `T0141`, double click on the `#16` folder — `T0144` moves 116 px down. The cluster of the new task moves (so the plan says); on 5189 the cluster moves on a switch too. Repeated in two runs.

## FACTS

### Delivered

- `node BUILD/T0233/layout.mjs <port>` — layout measurement with one command, about a minute, four Edge in parallel; a repeat run on 5190 gave a byte-for-byte identical result. Needed for comparison with the fix.
- `BUILD/T0233/byhand.mjs <port>` — arranging as in `layout-3-by-hand` with the same measures.
- `dfs.mjs`, `lit.mjs`, `rand.mjs`, `persist.mjs`, `mix.mjs` — repeat steps 1–3 and 6.

### Layout: averages per canvas over all tasks where that many tickets can be pulled in

Order "wide" — first the chips of the task's own tree, "chain" — from the last pulled-in card. "Right/left/above/below" — relative to the rectangle of the task's own tree, a card can fall into two columns. Values 5190 / 5189.

| Order, tickets (canvases) | Right | Left | Above | Below | Width × height | Zoom | Arrows | Under cards | Crossings | Arrow length |
|---|---|---|---|---|---|---|---|---|---|---|
| wide 3 (25) | 0,72 | 1,76 | 0,36/0,40 | 0,08 | 1247×969 / 1246×967 | 0,84/0,84 | 10,3/9,8 | 0,28/0,24 | 1,3/0,8 | 3098/2689 |
| wide 5 (24) | 1,38 | 2,63 | 0,83 | 0,25 | 1470×1137 / 1464×1134 | 0,78/0,78 | 13,6/12,3 | 0,38/0,29 | 2,3/1,4 | 4567/3784 |
| wide 8 (24) | 2,29 | 3,88 | 1,33 | 1,08 | 1736×1316 / 1739×1303 | 0,68/0,69 | 18,3/15,9 | 0,50/0,42 | 6,1/3,6 | 6876/5588 |
| wide 10 (24) | 3,04/3,13 | 4,71 | 1,79/1,83 | 1,50/1,54 | 1910×1412 / 1921×1399 | 0,64/0,64 | 21,3/18,3 | 0,75/0,58 | 8,5/5,0 | 8431/6400 |
| chain 3 (25) | 0,40 | 1,92 | 0,68 | 0,04 | 1307×981 / 1307×981 | 0,83/0,83 | 9,8/9,6 | 0,28/0,24 | 0,6/0,4 | 2273/2207 |
| chain 5 (24) | 0,83 | 3,08 | 1,42 | 0,33/0,38 | 1522×1125 / 1522×1128 | 0,78/0,78 | 12,5/11,9 | 0,29/0,25 | 1,0/0,8 | 2951/2749 |
| chain 8 (24) | 1,63 | 4,54/4,50 | 2,54 | 1,08/1,13 | 1833×1323 / 1835×1321 | 0,68/0,68 | 16,8/15,0 | 0,46/0,38 | 2,5/1,3 | 4588/3751 |
| chain 10 (24) | 2,25/2,29 | 5,58/5,54 | 3,04 | 1,88/1,75 | 2072×1412 / 2071×1399 | 0,60/0,61 | 19,3/17,1 | 0,58/0,46 | 3,7/2,2 | 5488/4361 |

### Layout of `#14`: the board and the owner's hand

| Variant | Test instance | Right | Left | Above | Below | Width × height | Zoom | Arrows | Under cards | Crossings | Arrow length |
|---|---|---|---|---|---|---|---|---|---|---|---|
| board, `layout-4-reset` order | 5190 | 5 | 1 | 0 | 2 | 1300×1156 | 0,70 | 13 | 0 | 9 | 5111 |
| hand, as `layout-3-by-hand` | 5190 | 2 | 2 | 0 | 4 | 1295×1347 | 0,60 | 13 | 5 | 1 | 5663 |
| board, `layout-4-reset` order | 5189 | 5 | 1 | 0 | 1 | 1300×752 | 1,00 | 9 | 0 | 1 | 1657 |
| hand | 5189 | 2 | 2 | 0 | 4 | 1295×1347 | 0,60 | 9 | 2 | 1 | 3376 |
| board, order from the ticket | 5190 | 5 | 1 | 0 | 2 | 1552×1060 | 0,76 | 13 | 0 | 3 | 5834 |
| board, order from the ticket | 5189 | 5 | 1 | 0 | 0 | 1552×611 | 1,00 | 9 | 0 | 1 | 1740 |

Window 1920×1080, canvas 1807×888, zoom after `Fit`. The arrangement by hand was repeated with a real mouse with a miss of 0 px from the places taken from the owner's screenshot (screenshot (T0233_byhand_5190.png)).

### ChecksRun

- All commands, numbers and exit codes are in the log; test instances `http://127.0.0.1:5190` and `:5189` with `?data=b5186`, headless Edge 1920×1080.
- An arrow is a line between two cards, without folder lines; "under cards" — passes inside a foreign card or folder; crossings at a shared card (closer than 40 px) and lines lying along each other are not counted.

### EvidenceAndArtifacts

- [Log](../../../RUNLOGS/T0233_20261228-0119_TESTER_walk-trial-build_log.txt) — commands, numbers, output of the mixed actions.
- [Layout data 5190](../../../RUNLOGS/T0233_layout_5190.json), [5189](../../../RUNLOGS/T0233_layout_5189.json) — measures for each canvas.
- Mixed actions (T0233_sheet_mix.png), ten tickets (T0233_sheet_ten.png), lit chips (T0233_sheet_lit.png), by hand (T0233_byhand_5190.png).

## JUDGMENT

### ResultBasis

- The criteria "there is always an arrow" and "no cards without lines and no empty folders" are met within the sweep and random walks.
- That item 1 was introduced by the trial build follows from identical steps on two test instances.
- From the opened screenshots: with 3–6 tickets on 5189 the canvas reads as a grid of cards, on 5190 in `#14` — as a column with a bundle of long lines; the owner's arrangement reads better than the board's, although one line `T0148` → `T0141` passes under `T0140`.

### ScopeCompliance

- Code, tests, test instances and live boards were not changed: I wrote only to `BUILD/T0233/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`; test instances 5189 (PID 23032) and 5190 (PID 29008) listen after the runs; no Edge processes of mine are left. The uncommitted edits in the product are from `T0232`. The Browser pane was not used, nothing was deleted on disk.

### IssuesAndRisks

- The arrow of a pressed chip is forgotten when one of the cards left the canvas; if a switch then brought it back by itself, the chip is lit but there may be no straight arrow (designed so in `T0232`, such cases were not part of the check).
- On which side a card stands, right or left, is set by the direction of the link (plan, round 3); `T0141` has five of six links in one direction. The owner's wish to fill the bottom and the left side diverges from this rule.
- The screenshots are selective: kinds of states were opened, not all canvases.

### FollowUp

- `LEAD` and the owner: decide whether to fix the layout before committing the trial build (items 1 and 2), and whether the whole cluster from the chip of an own ticket is needed (item 5).
- After the fix: `layout.mjs <port>` and `byhand.mjs <port>`, compare with the tables above.
