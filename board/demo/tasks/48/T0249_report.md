# `T0249` — A narrow review of six places of the board

Role: `REVIEWER`
Task: 
SourceTicket: `MAIL/REVIEWER/IN/T0249_20261228-0700_REVIEWER_board-six-places-review.md`

## Summary

Six places in the computation of cards and arrows were read, the code of commit `e283f0a`. Tests, the build and the browser were not run.

There is no required fix in the code, the commit can be left. The owner's decision is needed on one thing, item 1.

1. The task's own cards move on a poll: the code works as written, but it cannot keep the plan's promise. The tree is laid out again and then moved only as a whole. I recommend changing the promise. If immobility matters to the owner, a new ticket has to be attached to the old picture: 60–100 lines with tests, the price is longer arrows.
2. The moving of foreign tasks: acceptable, places are merged correctly. The check "whether it needs to move" already exists, but it assembles the whole picture again for each folder. A fix of 5–8 lines, on its own it will not cure the long poll with 40 cards.
3. Only foreign tickets or links have changed: acceptable. Nothing moves, a new arrow may lie under a card. A rare case.
4. The search for a place for the tree always ends. Only cards that had no path by links even before the entry can vanish when entering a folder. Acceptable.
5. The horizontals of a side arc pass under cards, and this is the ordinary case. `T0186` allowed this explicitly, so it is acceptable, but on screen the arrow reads as the arrow of the neighbouring card. A fix of 30–50 lines, better together with the rework of the arrows.
6. The loop label is never empty. The `!` sign is superfluous, a fix of one character.

In addition to item 2: a foreign task may also move when its arrow was hidden even before the poll. The plan allows a move only if a new ticket has hidden it. A fix of 10–15 lines.

The sizes of the fixes are an estimate from reading. Running time and frequency of the cases were not measured.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The code of the six places at `e283f0a` can be left. None of the notes corrupts data or stands in the way of acceptance.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- Code from `git show e283f0a:board/src/…`: `layout/regrow.ts`, `walk.ts`, `ticketLayout.ts`, `freePlace.ts`, `openWay.ts`, `edgeHit.ts`, `allLinks.ts`, their tests, `components/TaskDetail.tsx`, parts of `TicketTreeView.tsx` and `App.tsx`; `src/GrayFactory.Board/TicketLinkIndex.cs` — where the links come from.
- `PLANS/tree-folders-walk.md`, reports `T0244`, `T0245`, `T0216`, `T0215`, `T0217`, `T0240`, ticket `T0186`.
- The log `RUNLOGS/T0216_20261227-1132_TESTER_night-board-recheck_log.txt`, the screenshots `RUNLOGS/T0216_s2_plain_1_1.png` and `T0216_s2_plain_2_1.png`. They were made at `589d894`; According to `git diff 589d894 e283f0a`, the card placement and `stayShift` have not changed since then; the measurements themselves were not repeated at `e283f0a` (`UNCHECKED`).

## JUDGMENT

### Answers on the six places

Paths are from `gray-factory-mcp/board/src/`, lines according to `e283f0a`.

#### 1. The task's own cards move on a poll — `layout/regrow.ts:13-26, 45-55, 87-97`

**Answer: the code is acceptable, the plan's promise is wrong.**

**Cause.**
- On any change of its own tickets or links, `layoutTicketGraph` lays out the tree from scratch. It does not know the former places.
- Then `regrowTree` picks one common shift for the whole tree (lines 94–95). Cards in view merely weigh more when it is chosen.
- `keepPlaces` does not hold cards in place. If nothing has been moved, it exits at once (line 55), and otherwise it only takes cards off the moved ones.
- One shift cannot return to place rows that have shifted differently. In the tester's measurement `T0620` stayed exactly in place, `T0609` and `T0614` went 237 px, `T0613` and `T0615` 59, `T0617` and `T0618` 49.

**Why the rows shift differently.**
- A place in a row. The gap between cards is 24 px, and a new one needs 220 plus a second gap: the row spreads by 244 px. The neighbouring rows are centred on it.
- The order in a row is chosen anew. In the screenshots `T0621` and `T0622` swapped places after the appearance of `T0905`, linked with both.
- A change of row (`ticketLayout.ts:519-526`). A card with a distant descendant is lowered towards it; a new close descendant returns it several rows up. This is not visible in the tester's measurement, it is derived from the code.
- A fifth single descendant folds the row into three columns (`ticketLayout.ts:442, 743-745`). Derived from the code.
- A ticket usually changes the tree twice: first it has a number without a file and links, then the file is published and the links appear (`TicketLinkIndex.cs:147-161`).

**Options.**

| Option | What the owner gets | Price | Size |
|---|---|---|---|
| A. Change the promise | Everything as now. According to `T0215` the median shift on three boards is 15 px, but there are jumps of up to 269–320 px | None | 1 line of the plan |
| B. The layout remembers former places: the order and the desired x of old cards are taken from the old picture | Fewer jumps, cards do not swap places. The promise is still not kept: the row spreads by 244 px | A change in the most complex function; the picture after `F5` is different | 60–120 lines with tests |
| C. Do not touch the old picture, attach a new ticket to a free place, like a pulled-in card | The promise is kept as long as the links of old tickets do not change | A new card may stand outside its row or beyond the edge of the screen, arrows are longer, the tree gradually loses its order until `Reset Layout` or `F5`. `Reset Layout` must be enabled in this case too | 60–100 lines with tests |
| D. Pin the old cards through the current shifts | The cards stay | Do not take: arrows between cards with different shifts become simple curves that do not go round cards (`ticketLayout.ts:1220`), and the pinned gets mixed with what the owner moved (a `T0244` finding) | 20–40 lines |

Option C is possible because the numbers grow: a new ticket changes nothing in the arrows between old ones, there is no path through it to an old ticket. If the links of old tickets have changed, an ordinary fresh layout is needed.

**Recommendation: A, change the promise.** The usual shift is small, and immobility costs long arrows and a dishevelled tree. The proposed line of the plan: "On a poll the tree settles so that the cards in view move as little as possible. If a new ticket has spread a row, its cards may shift. What the owner has placed does not move". If the jumps bother the owner, take C as a separate ticket, after the `T0244` fix in the same file.

#### 2. The moving of foreign tasks — `layout/walk.ts:264-307`

**Answer: acceptable; part of the work is superfluous.**

- **How many times the picture is assembled.** Once for each open folder (line 299), even if it does not need to move. Once more for each card pulled in again (line 99 inside `callTicket`) and once for checking the new place, if the task is not covered (line 304). With 5 folders and 40 cards — from 5 to 50 times, plus one assembly for display.
- **Whether it is possible to check first.** The check already stands before the move (line 300). The superfluous part is that the picture is assembled anew for each folder, although before the first move it is one and the same.
- **Fix.** Keep the picture for the current `next` and rebuild only after a move; for a covered task do not count the number of hidden lines. 5–8 lines, the result is the same.
- **What the fix does not give.** A poll of 0.5–1.5 s with 40 cards (`T0240`) it will most likely not cure: `callTicket` also evaluates up to 400 places for each card. The shares of time are not measured, `HYPOTHESIS`.
- **The merging of places is correct.** The order of calls and the owner's moves are taken from the old state, the places from the new one. Moved cards are not pulled in again. If at least something has been moved in a task, its folder remains. A folder without a place cannot come about: when it is removed, all cards of the task are pulled in again, and the first one puts the folder.

**Discrepancy with the plan.** The condition of line 300 is "there is a hidden line", not "the poll has hidden a line". So a task whose arrow was under a card even before searches for a place again on the next change of the tree and moves if it has found a better one. The plan speaks of the case where a new ticket has hidden the arrow. The owner will see a move with no visible reason. What part of the 151 moves in `T0240` this is — `HYPOTHESIS`. Fix: compare with the number of hidden lines before the poll; 10–15 lines with a test, and at the same time fewer wasted searches.

#### 3. Only foreign tickets or links have changed — `components/TaskDetail.tsx:211-218, 240-247`

**Answer: acceptable.**

The layout key takes into account only the task's own tickets and the links between them. If only foreign things have changed, the branch does not fire and everything stays in place. Arrows, chips and the counter on the folder are updated all the same (`TicketTreeView.tsx:131-161, 169-173`).

| What changed | What the owner will see |
|---|---|
| A new foreign ticket | The counter on the folder, with a link — a new chip. Correct |
| A new link between cards on the canvas | The arrow will appear but may pass under a card. The task will move later, on the next change of its own tree. `Reset Layout` is inactive if nothing is moved |
| A link vanished | The arrow and the chip will disappear, the card will stay hanging by the folder. It can be removed with the cross; when another card is closed it will go by itself |

The case is rare: links are taken only from assignment files, and an issued assignment is by the rules not changed. This does not contradict the plan: it promises a move only because of a new ticket in the tree. I do not advise fixing. If needed, 8–12 lines: include in the condition the key of the links of the pulled-in cards.

#### 4. A place for the tree and entry into a folder — `layout/walk.ts:408-423, 430-474`

**Answer: acceptable, both parts.**

- **The search always ends.** The number of cards is finite, and each ring moves the tree another 24 px. When the shift is larger than the total size of the tree and the occupied place, it is free. No limit is needed.
- **Price.** The number of checks grows as the square of the distance: for a shift of 1000 px about 7000 positions. A noticeable delay on very large canvases is a `HYPOTHESIS`.
- **Inaccuracy.** The comment promises the shortest shift, but the search takes the best in the first suitable square ring. The tree may go up to 1.4 times farther than needed. There is no harm; it is enough to correct the comment.
- **Vanishing cards.** Cards that cannot be reached are indeed removed silently (lines 460–470). But before the entry every pulled-in card is linked with the tree, and the entry keeps this chain: from the former task all tickets with a link on the canvas remain, and tickets of one task are considered linked. So only a card whose link vanished earlier on a poll (item 3) can vanish. The same rule applies when closing cards.

#### 5. The horizontals of a side arc — `layout/ticketLayout.ts:255-261, 294-306, 324-326`

**Answer: yes, they pass under cards. Acceptable, because it was decided so in `T0186`, but it looks bad.**

- **Condition.** `lineFits` checks only the vertical. It needs 22 px from its own card and 8 px to the next one, while the gap in a row is 24 px (in a folded row 20). So with a neighbour on the right the vertical always goes past it, and the horizontal goes under it. The same with the lower or upper card of a link if there are others to the right of it in the row.
- **When it does not happen.** There are no cards on the right up to the vertical itself, or a `forward` link joins neighbours: then the arrow is straight.
- **Confirmation.** Task 25 on `b5180`: the arrow `T0615` → `T0614` goes under `T0621`, `T0622` and `T0657`, this can be seen on `RUNLOGS/T0216_s2_plain_1_1.png`.
- **Consequence.** The line comes out from under the last neighbour and reads as its arrow. For pulled-in cards such a look was considered a defect (`T0216`, A).
- **Why it is not a code bug.** The `T0186` ticket records: "the horizontals of an arrow may pass under the cards of its row". I have not found whether the owner confirmed this.
- **Fix.** If a horizontal goes under a card, search for a path with the ready way around from `allLinks.ts` (`routeLink`), for `cycle` choose the label place anew. 30–50 lines with a test, only after the `T0245` fix (search without a free entrance). The way around will also run when dragging cards, the speed has to be measured.

#### 6. The loop label — `layout/ticketLayout.ts:268-290, 317-319`

**Answer: it is never empty; the `!` is superfluous.**

- At the first placement an arc is not put until there is a place for the label (line 308). The last place to the right of everything else always fits.
- On the second pass the former height stays allowed: the later arcs and labels were placed taking this one into account, the checks both ways are the same, and the search over heights is the same. In the worst case the former height comes back.
- If empty were returned after all, the owner would see an arc without the `cycle` caption. There is no crash: `TicketTreeView.tsx:607` skips such a case.
- The `labelY` field allows an empty value anyway, the `!` can be removed. One character.

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| A direct answer for each of the six places | section above | Given | met |
| For bugs the place, condition, consequence, fix and size are named | section above | There are no bugs that require a fix; the same is given for discrepancies and shortcomings | met |
| For item 1 there is a cause, options with price and a recommendation | item 1 | Cause, four options, recommendation A | met |
| The unconfirmed is marked | whole report | `HYPOTHESIS`, `UNCHECKED` or "derived from the code" | met |
| "Cards in view stay in place" | `regrow.ts:87-97`, `T0216` D | The code does not ensure this | not met |
| "A foreign task moves if a new ticket has covered a card or hidden an arrow" | `walk.ts:286-307` | Moves also because of an arrow hidden earlier | not met |
| Behaviour and speed on the live board | — | Running is forbidden by the ticket | not checked |

### Recommendations

In order of benefit:

- `layout/walk.ts:300` — do not move because of an arrow hidden even before the poll. 10–15 lines; fewer moves without reason and fewer wasted searches.
- `layout/walk.ts:293-306` — assemble the picture once until the first move. 5–8 lines; together with the previous fix.
- `layout/ticketLayout.ts:255` — route the arc horizontals around cards. 30–50 lines, together with the rework of the arrows (recommendation 4 from `T0244`).
- `layout/ticketLayout.ts:318` — remove the `!`; `layout/walk.ts:407` — write "a short" instead of "shortest" in the comment. One line each, along the way.

### FollowUp

- The owner: item 1 — change the promise (I recommend it) or order option C.
- The owner: item 5 — whether it is all right that a dashed arrow goes under the cards of a row.
- `LEAD`: after the decision on item 1, correct the plan line about polling.
- `CODER`: both `stepAside` fixes as one ticket, if the owner wants fewer moves. A check is possible in `node --test` through `stepAside`.
