# `T0215` — The tree does not jump on a poll, arrows to foreign tickets do not lie

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0215_20261227-0949_CODER_walk-poll-and-lines.md`

## Summary

- A poll no longer tears the card from under the cursor: your own card, a branch with `Shift`, a foreign card and a folder stay under the hand, even if tickets arrived in the middle of a move.
- A card laid by the owner stands at the same place of the screen after a poll. Of 17 cards in view, one or two shift farther than 30 px (before, all 17 drove away, by 244–360 px).
- A new foreign ticket does not land on other cards, including in the middle of a folder move.
- In the examples of items 3 and 4 the arrow is visible from beginning to end and does not read as someone else's.
- On three boards pull-ins with an arrow under an unrelated card or folder are left in 51 of 1532, was 744. In random chains there are 142 such arrows of 7666, was 1701.
- The remainder is almost all in additional arrows: the pulled-in ticket is linked with one more, distant ticket of the tree. The arrow to the card that pulled it in is hidden in 7 pull-ins, was 431.
- At `DONE` 80% the cards of all columns start at one height.
- All 135 own trees without foreign tickets and without a poll match the base, no card overlaps.
- The price: a pulled-in card now does not always stand at the height of the card that pulled it in. This diverges from line 25 of the plan `PLANS/tree-folders-walk.md`, the owner's decision is needed.
- Limitation: in unfolded foreign tasks 409 of 814 arrows between tasks still go under cards (was 575). The place of a whole tree is chosen without regard to arrows.
- Test instance `http://127.0.0.1:5189/` runs on the new build, PID 8872. No commit.

## FAILED

- The first handover build did not pass acceptance of item 4, although the checks were green: the arrow `T0598 → T0603` went exactly along the top edge of `T0564` and read as coming out of it. I noticed it on a screenshot. A line closer than 6 px to a card now counts as hidden, the browser check was tightened likewise. On the previous build it fails, on the new one it passes.
- This clearance first spoiled item 3: the card went up, and the arrow began to leave from the top of `T0609`, where foreign lines arrive (there were 59 such pull-ins instead of 9). Cause: the place next to the card fell within 2 px of the arc that goes around it. The place offset was increased by 8 px, 6 pull-ins remained.
- The first variant of arrows with a turn merged with your own tree lines: 218 pull-ins against 18. Merging was added to the place score.
- A foreign card on which the owner had put his own jumped out from under it after a poll. The same was found with own cards. Fixed in both cases, there are tests.
- When a moved folder was unfolded, its tickets landed on own cards. An old scenario caught it, fixed, there is a test.
- One pull-in took up to 593 ms to compute. After the change 99% of pull-ins are faster than 48 ms, the worst about 210 ms.
- The icons of compressed columns moved left after the header change. The rule is limited to uncompressed columns.
- The balloon check gave one `FAIL` ("a line between two tasks 0 of 0"): the script did not find a free point on the arrow to point the mouse at. I added two more points to the script closer to the arrow end, did not change the expectation. After that it passes.
- The `marks` icon scenario once on an intermediate build gave two `FAIL` ("full screen kanban", "Esc closes the balloon alone"). I did not establish the cause. Then it passed on three handover builds in a row.
- The speed measurement of the base broke off at the 120 seconds limit. Repeated with a larger limit.
- The mutation check at different times did not notice three breakages. The tests were supplemented, now all 18 are noticed.

## BLOCKED

none

## OUT_OF_SCOPE

- On growth the tree layout itself redistributes rows, so small card shifts remain: over the history of three boards the median is 15 px (was 19). They can be removed only in the layout of your own tree itself.

## IMPLEMENTED

- Poll (items 1, 2, 5). After a poll the tree is placed where the fewest cards shift, and those in view are more important than the rest. What the owner moved stands in place. A new ticket stands next to a moved parent and does not land on someone else's. A move remembers where the card must be under the cursor, not the accumulated offset.
- Arrows (items 3, 4). The place of a foreign card is chosen by distance and by what it does to arrows: a hidden arrow is worst, then an entry from the wrong side of the card, then merging with another line. If the straight path is closed, the arrow can turn once.
- Both parts are needed: only the place without a turn leaves 618 pull-ins, only the turn without the place 653, together 51. Own cards and lines do not move on a pull-in in any of the 1532 pull-ins.
- Header (item 8). The headers of all columns share one grid row. At `DONE` 80% cards start at 313,2 px, before `IN_PROGRESS` stood 22 px lower than the rest.

## FACTS

### Delivered

- The change in the `gray-factory-mcp` working copy on top of `a2d0497`, without commit.
- Test instance 5189 with the new build. The previous process 55460 was stopped after verifying the command line, test instance 5190 was stopped. The live boards 5180, 5182, 5186 answer.
- [Check log](../../../RUNLOGS/T0215_20261227-1129_CODER_walk-poll-and-lines_log.txt): base, the first handover build (only the failed check), the final run.
- [Log of new tests on the base](../../../RUNLOGS/T0215_20261227-1118_CODER_red-tests_log.txt).

### Files

Paths from `gray-factory-mcp/board/src/`:

- `layout/regrow.ts`, `layout/regrow.test.ts` — created: where the tree stands after a poll.
- `layout/openWay.ts`, `layout/openWay.test.ts` — created: the arrow path and its obstacles.
- `layout/freePlace.ts` — created: free place search, partly moved from `walk.ts`.
- `layout/walk.ts`, `layout/walk.test.ts` — changed: the place of a pulled-in ticket, foreign tree growth, giving up a place.
- `layout/ticketLayout.ts`, `layout/ticketLayout.test.ts` — changed: moving cards to a set place.
- `layout/edgeHit.ts` — changed: path points are available to other modules.
- `components/TaskDetail.tsx`, `components/TicketTreeView.tsx` — changed: poll and moving on the canvas.
- `styles.css` — changed: a common row of column headers.

Screenshots after the change, `RUNLOGS/`:

- Item 1: card (T0215_after_own_card_held_1.png), branch (T0215_after_own_branch_held_1.png), foreign card (T0215_after_foreign_card_held_1.png).
- Item 2: before the poll (T0215_after_laid_card_before_poll_1.png), after (T0215_after_laid_card_after_poll_1.png).
- Item 5: folder under the hand (T0215_after_unfolded_folder_held_1.png), new ticket (T0215_after_folder_new_ticket_1.png).
- Item 3: the first pair (T0215_after_item_3.png), the second pair (T0215_after_item_3_second_pair_fit.png).
- Item 4: pull-in from `T0603` (T0215_after_item_4_fit.png), pull-in from `T0564` (T0215_after_item_4_from_the_called_card.png).
- Item 8: 1920 px (T0215_after_item_8_1920_80.png), 1366 px (T0215_after_item_8_1366_80.png).

### ChecksRun

- `npm run typecheck`, build, `git diff --check` — clean. `npm test` — 130 passed, 0 failed.
- New tests on the base behavior: 8 fail, 25 pass. `openWay.test.ts` has no counterpart on the base: there was no such code there. Instead, 18 requirements were violated in turn in a copy of the code, the tests noticed all.
- Headless Edge, real mouse events, test instance 5189, each scenario twice: items 1–5 and 8, a poll during a move of a card, a branch, a foreign card and a folder — 0 `FAIL`. On the base the same scenarios of items 1–5 gave 12 and 12 `FAIL` together with item 8.
- The previous `T0208`, `T0211`, `T0213` scenarios — 0 `FAIL`. Four expectations in them were corrected: a pulled-in card may leave the height of the card that pulled it in or the place right under the first ticket.
- Count on three boards, all single pull-ins and 900 random chains:

| What was counted | Base | Now |
|---|---:|---:|
| Pull-ins with an arrow under an unrelated card or folder, of 1532 | 744 | 51 |
| Board 5180, of 990 | 583 | 44 |
| Board 5182, of 374 | 108 | 7 |
| Board 5186, of 168 | 53 | 0 |
| Of them under a folder | 30 | 7 |
| Arrow to the card that pulled it in hidden | 431 | 7 |
| Arrow along the very edge of a foreign card | 90 | 2 |
| Arrow along a foreign line, pull-ins | 109 | 91 |
| Arrow to the card that pulled it in from the wrong side of the card | 0 | 6 |
| Chains with a hidden arrow, of 900 | 586 | 105 |
| Hidden arrows in chains, of 7666 | 1701 | 142 |
| Unfolded foreign tasks: arrows under a card, of 814 | 575 | 409 |
| Card overlaps | 0 | 0 |

- Own trees: 135 of 135 matched the base.
- Speed with 57 pulled-in tickets: median frame 16,7 ms, as on the base. The script takes about 8 ms per movement during a card move against 4.

## JUDGMENT

### IssuesAndRisks

- The 51 remaining pull-ins are listed by name in the log. A typical case: ticket `T0609` is linked with a distant `T0683`, and on the path of this second arrow stands a row of cards.
- Inside an unfolded foreign folder a new ticket may land on a line of that very tree: on the item 5 screenshot the line `T0619 → T0625` is partly covered. In the same place the arrow `T0615 → T0616` passes under `T0612`.
- Cards that moved away after tree growth also choose a place without regard to arrows.
- At `DONE` 80% the other columns have an empty line of about 22 px under the header: the `IN_PROGRESS` header takes two lines.
- A card that gave up its place itself counts as moved, so `Reset Layout` turns on.
- Nothing was deleted. The extra stayed in `BUILD/T0215/` (builds, code variants, Edge profiles) and in `RUNLOGS/`: screenshots `T0215_try_*`, logs `T0215_red_tests_log.txt` and `T0215_20261227-1104_*`, both outdated.

### FollowUp

- `LEAD` or the owner: decide whether it is acceptable that a pulled-in card leaves the height of the card that pulled it in for the sake of a visible arrow. If yes, fix line 25 of the plan `PLANS/tree-folders-walk.md`.
- `TESTER`: independently repeat items 1–5 and 8 on test instance 5189.
- If unfolded foreign tasks are important, choose the place of a whole tree taking arrows into account by a separate ticket.
