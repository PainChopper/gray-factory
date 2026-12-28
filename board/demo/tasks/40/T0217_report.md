# `T0217` — Foreign cards after the tree grows

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0217_20261227-1201_CODER_called-cards-after-poll.md`

## Summary

- The tester's scenarios A, B and C no longer reproduce: each passed in the browser twice, C also with pulled-in cards and a single common poll.
- If the tree covered an untouched foreign card or hid its arrow, the task is pulled in anew together with its folder, using the same place search as at pull-in.
- A touched foreign card stays in place after a poll.
- A task's own card that was not allowed to stand in its place moves sideways or down, but not above its parent.
- Tree growth on three boards with one pulled-in card, 18089 steps: the arrow to the caller was hidden 53 times, was 2095. The folder was torn from its ticket 0 times, was 2528.
- The same with pull-ins of up to five cards, 4164 steps: the arrow was hidden 421 times, was 1930. The folder was torn off 1 time, was 1396.
- The price for this: foreign cards move more often (2499 times against 1407) and farther (333 px on average against 154).
- The numbers for single pull-ins and chains are the same as in `T0215`: 51 of 1532 and 142 of 7666. The task's own trees match the base, 135 of 135, no overlaps.
- **Risk: a poll with a new ticket, when many cards are pulled in, hangs the board.** Computing the places: 20 cards — 0,5 s, 40 — 1,7 s, 57 — 3,3 s. On the base it was up to 2 ms.
- **A LEAD look is needed:** in A the arrow `T0609 → T0619` is visible in full, but it leaves from the top of `T0609`, where other lines also arrive. The variant leaving from the bottom took the card off the screen, so I did not take it.
- Test instance `http://127.0.0.1:5189/` runs on the new build, PID 43384. No commit.

## FAILED

- At first I limited the allowance "a card stays under one placed on top of it" to 50 px. The browser checks were green, but the layout calculation showed a leftover of C: `T0629` crept under `T0620` by 62 px and stood 14 px above it. The allowance was narrowed to 20 px, the leftover disappeared in all 12 variants. The build, the test instance and the whole run were repeated.
- I tried raising the price of a hidden arrow so that in A it would leave from the bottom. The numbers got slightly better, but `T0619` moved off the screen, and the arrow fell into the bundle under `T0609`. The edit was reverted, the single pull-in rule is unchanged.
- A sweep showed that the tests do not notice five violations. The tests were supplemented with examples from real boards, now all 29 are noticed.
- A new test found a bug in my code: a repeat pull-in crashed when a folder without tickets was left on the canvas. Fixed.
- My growth measure first counted 93 and 112 moves "without a reason". Almost all turned out to be imprecision of the measure: it did not see lines right along the edge. By the board's own measure, 0 and 2 remained.
- The first full run belongs to an intermediate build, and its speed measurement broke off on a timeout: it ran at the same time as the second run and the test instance replacement. In the final run the measurement passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- A, B: `stepAside` checks every folded foreign task. If it is covered, it is pulled in anew. If a line runs under a card, the task moves only when the new place has fewer hidden lines. The place search is the same, `callTicket`.
- Touched: a moved ticket or folder stays. If anything at all was moved in the task, the folder stays too, except when the folder itself, untouched, got covered. The other tickets of this task are pulled in anew.
- Something the owner placed on top of a foreign card does not chase it away.
- C: `keepPlaces` lays cards out from top to bottom and looks for a place no higher than the bottom edge of the parents, moved ones included.
- **A rule from `T0215` is changed:** a task's own card stays under one placed on top of it only if it goes under it no more than 20 px deeper. Otherwise it moves away. I changed the old test of this rule: its former example now expects the card to move away. Without this C could not be closed.

## FACTS

### Delivered

- The edit is in the working copy on top of `589d894`, five files, no commit.
- Test instance `http://127.0.0.1:5189/`. The command line of PID 8872 matched the expected one before replacement. My spare test instance 5190 is stopped. The live boards 5180, 5182 and 5186 are untouched.

### Files

- `gray-factory-mcp/board/src/layout/walk.ts` — changed: repeat pull-in of a task, counting of hidden lines
- `gray-factory-mcp/board/src/layout/regrow.ts` — changed: place no higher than the parents, 20 px allowance
- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed: the `stepAside` call receives the layout and the links
- `gray-factory-mcp/board/src/layout/walk.test.ts`, `gray-factory-mcp/board/src/layout/regrow.test.ts` — changed: new tests, old ones adapted to the new signature
- `RUNLOGS/T0217_20261227-1249_CODER_called-cards-after-poll_log.txt` — created: A, B, C on the base and the full run of the final build
- `RUNLOGS/T0217_20261227-1230_CODER_called-cards-after-poll_red-tests_log.txt` — created: the new tests fail on the base
- `RUNLOGS/T0217_20261227-1305_CODER_called-cards-after-poll_many-called_log.txt` — created: poll time with 5–57 pulled-in cards
- `RUNLOGS/T0217_base_A_1.png`, `RUNLOGS/T0217_after_A_1.png`, `RUNLOGS/T0217_after_A_fit_1.png` — A before and after
- `RUNLOGS/T0217_base_B_1.png`, `RUNLOGS/T0217_after_B_1.png`, `RUNLOGS/T0217_after_B_fit_1.png` — B before and after
- `RUNLOGS/T0217_base_C_1.png`, `RUNLOGS/T0217_after_C_1.png`, `RUNLOGS/T0217_after_C_one_poll_1.png`, `RUNLOGS/T0217_after_C_with_called_cards_1.png` — C before and after
- `RUNLOGS/T0217_20261227-1233_CODER_called-cards-after-poll_log.txt` and screenshots `RUNLOGS/T0217_try_*` — surplus from intermediate builds. Not deleted because of the ticket condition, same as the contents of `BUILD/T0217/`.

### ChecksRun

- Base on test instance 5189: A, B and C reproduced, 2 of 2 each.
- `npm run typecheck`, `npm test`, build, `git diff --check`: clean, 133 tests of 133.
- New tests on the base layout (only the `stepAside` signature adapted): 5 fail, 31 pass.
- Headless Edge with real mouse events, final build on 5189: A, B, C, items 1–5 and 8 from `T0214`, a poll during a drag, old scenarios `T0208`, `T0211`, `T0213`. Not a single `FAIL`, no page errors.
- A harmless poll in scenarios A and B moves neither the card nor the folder.
- I looked at the screenshots of A, B and C after the fix with my own eyes.
- Growth ticket by ticket, before → after:

| What was counted | One card, 18089 steps | Up to five cards, 4164 steps |
|---|---|---|
| Arrow to the caller hidden | 2095 → 53 | 1930 → 421 |
| Any arrow of a pulled-in card hidden | 4813 → 404 | 3761 → 670 |
| A line of the task's own tree under a foreign card | 1324 → 0 | 700 → 2 |
| Folder torn from its ticket | 2528 → 0 | 1396 → 1 |
| Foreign card moved | 1407 → 2499 | 690 → 1573 |
| Move without a reason | 0 → 0 | 0 → 2 |
| Overlaps | 0 → 0 | 0 → 0 |

- Single pull-ins, the same before and after: hidden 51 of 1532, in chains 142 links of 7666, wrong side 6, along the edge 2, merges 91.
- Smoothness with 57 pulled-in cards: 60 frames per second while dragging, as in `T0215`.

## JUDGMENT

### IssuesAndRisks

- The hang with many pulled-in cards happens only when a poll changes the tickets or links of the selected or an unfolded task. The time is computed on the layout, it was not measured in the browser for such a case: `UNCHECKED`.
- An arrow from the top of a card reads worse than from the bottom. In `T0215` a similar case was considered a flaw. With single pull-ins there are 6 such places of 1532, how many there are during tree growth I did not count.
- Leftover of hidden arrows: the rule does not find a place where less is hidden and leaves the card. In the examples shown in the log the arrow was almost always hidden already before the poll.
- Two moves without a reason happened with three and five pulled-in tasks. `HYPOTHESIS`: they were moved by a neighboring task that relocated in the same poll.
- A task's own card more often moves out from under one placed on top of it: 2496 cases of 15750 against 1341 on the base. With a zero allowance it would be 4740.
- If the owner himself placed a parent on a child, the child may remain slightly above it. That is how `T0624` stands under `T0620` in the screenshot `RUNLOGS/T0217_after_laid_card_after_poll_1.png`.

### FollowUp

- `LEAD`: decide whether a separate ticket is needed for poll speed with 20 or more pulled-in cards.
- `LEAD`: look at `RUNLOGS/T0217_after_A_1.png` and decide whether the arrow leaving from the top of a card is acceptable if from the bottom it takes the card off screen.
- `TESTER`: independently repeat A, B and C on test instance 5189.
