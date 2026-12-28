# `T0232` — There is always an arrow from a pressed chip, a lit chip of our ticket removes the gray card

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0232_20261227-2200_CODER_pressed-chip-links.md`

## Summary

- Between the card with the pressed chip and the pulled-in ticket an arrow is now always drawn. The detour path stays, the other redundant arrows are hidden.
- A click on a lit chip of a ticket of the open task removes the foreign card it is on, together with what held only on it.
- Both of the owner's cases were gone through in headless Edge on `b5186`: both edits hold after a switch, `Reset Layout`, a poll and `Kanban`. A switch adds no new straight arrows.
- `tsc` with unused names forbidden, 153 tests, build, Storybook build and `git diff --check` passed.
- Test instance `http://127.0.0.1:5190/`, PID `29008`. Test instance 5189 (PID `23032`) is untouched. No commit.
- On a canvas with ten pulled-in tickets there are noticeably more arrows: on average 2,2–4,9 are added (up to 8), and part of them go under cards. Numbers below.
- Not checked by a live hand; `b5182` and `b5180` are computed on the model, not opened in the browser; Storybook was only built.

## FAILED

- The first variant of the poll scenario added an object into `ticketsByTask` instead of a ticket number, and the new ticket did not appear on the canvas: the item "after a poll" passed idly. The scenario was fixed, a check that `T9999` appears was added, the repeat run is clean.
- A replacement in the tests with `sed` turned `walk.test.ts` from CRLF into LF. The line endings were restored, after that the tests, `tsc` and `git diff --check` were repeated.

## BLOCKED

none

## OUT_OF_SCOPE

- After switching into `#18` from `#16` the folder of the former task `#16` stands to the side of `T0144`, not above it, and the folder line goes to the card sideways (screenshot (T0232_chip_after_1_before.png)). This place is chosen by `enterTask`, this edit did not change it; the same frame was not captured on the `T0230` build.

## IMPLEMENTED

- `walk.ts`: `Walk` got a field `pressed` — pairs "card of the pressed chip, pulled-in ticket", separate from `callerId`, which a switch rewrites. `walkLinks` does not hide the link of such a pair. Choosing the place of a pulled-in card takes this arrow into account with the same score as the others.
- The pair is forgotten when one of the cards leaves the canvas (closing by chip or cross, cleanup of what was left without lines, a switch). `Reset Layout`, re-placement after a poll and a switch keep the pairs and add no new ones.
- `walk.ts`, `pressChip`: all the logic of a click on a chip. A ticket of the open task — the card of the chip is closed; already pulled in — it is closed; otherwise it is pulled in and the pair is remembered. `TicketTreeView.tsx` only calls this function. What is left without lines is removed by the former `withoutStrays`.
- `walk.test.ts`: five new tests (arrow on pressing from both ends, `Reset Layout` and closing, switch, lit chip). Before the code the file failed on the missing `pressChip`. The tests caught five temporary corruptions of `walk.ts`.

## FACTS

### Delivered

- Trial test instance `http://127.0.0.1:5190/`, PID `29008`, build `BUILD/T0232/dist`; without `data` it opens `b5186`. The temporary "before" test instance on 5191 (the `T0230` build) is stopped.
- [Log](../../../RUNLOGS/T0232_20261227-2209_CODER_pressed-chip-links_log.txt).
- The arrow case: before (T0232_arrow_before.png), after (T0232_arrow_after.png).
- Lit chip after switching into `#18`: before the click (T0232_chip_after_1_before.png), after (T0232_chip_after_2_clicked.png).
- Lit chip with `#18` open: `T0230` build — before (T0232_chip_plain_before_1.png) and after the click (T0232_chip_plain_before_2.png) (nothing changes); new one — before (T0232_chip_plain_after_1.png) and after (T0232_chip_plain_after_2.png).
- Ten pulled-in tickets at `#26`: before (T0232_ten_before.png), after (T0232_ten_after.png). There were 13 arrows between cards, now 19. From the screenshot the canvas became denser: long detour lines appeared, in places running side by side.

Step 4. Computation on the layout model: for each task chips were pressed up to 4 or 10 pulled-in tickets. "Wide" — first the chips of the task's own tree, "chain" — always from the last pulled-in card. Tasks where there are not that many to pull in were not counted. "Under cards: was → now" — over all arrows of foreign cards, "was" is the behavior of the `T0230` build with the same presses.

| Board | Tickets | Order | Canvases | Added per canvas: average / max | Added in total / of them under cards | Arrows: was → now | Under cards: was → now |
|---|---|---|---|---|---|---|---|
| `b5186` | 4 | wide | 25 | 0,80 / 2 | 20 / 1 | 117 → 137 | 2 → 3 |
| `b5186` | 4 | chain | 25 | 0,40 / 1 | 10 / 1 | 109 → 119 | 0 → 1 |
| `b5186` | 10 | wide | 24 | 3,00 / 7 | 72 / 4 | 281 → 353 | 9 → 13 |
| `b5186` | 10 | chain | 24 | 2,21 / 5 | 53 / 2 | 254 → 307 | 5 → 8 |
| `b5182` | 4 | wide | 33 | 1,33 / 3 | 44 / 4 | 159 → 203 | 3 → 8 |
| `b5182` | 4 | chain | 33 | 1,09 / 3 | 36 / 1 | 163 → 199 | 4 → 5 |
| `b5182` | 10 | wide | 27 | 4,85 / 8 | 131 / 19 | 322 → 453 | 23 → 41 |
| `b5182` | 10 | chain | 27 | 3,78 / 8 | 102 / 9 | 322 → 424 | 12 → 21 |
| `b5180` | 4 | wide | 36 | 1,56 / 4 | 56 / 3 | 193 → 249 | 6 → 10 |
| `b5180` | 4 | chain | 36 | 0,67 / 3 | 24 / 2 | 177 → 201 | 7 → 10 |
| `b5180` | 10 | wide | 36 | 4,47 / 7 | 161 / 20 | 471 → 632 | 21 → 43 |
| `b5180` | 10 | chain | 36 | 2,67 / 8 | 96 / 6 | 433 → 529 | 26 → 32 |

### Files

Paths from `gray-factory-mcp/board/src/`, changed, no commit:

- `layout/walk.ts`
- `layout/walk.test.ts`
- `components/TicketTreeView.tsx`

`TaskDetail.tsx` and the stories did not need changing. Builds and scripts (`owner.mjs`, `ten.mjs`, `count.mjs`) are in `BUILD/T0232/`.

### ChecksRun

- `npm --prefix board test` — 153 of 153.
- `npm --prefix board run typecheck -- --noUnusedLocals --noUnusedParameters` — clean.
- `node BUILD/T0232/build.mjs dist` — passed, a Vite warning about chunk size. `build-storybook` — passed.
- `git diff --check` — exit code 0; before the line endings were restored there was a warning about LF in `walk.test.ts`.
- `owner.mjs`, headless Edge 1920×1080, `?data=b5186`, test instances 5190 and 5191, page errors and refusals 0:
  - `#10`: `T0122` → `T0141` → `T0144` → `T0147`, double click on `#16`, chip `T0148` on `T0141`: compared with the `T0230` build only `T0141`–`T0148` is added, the path through `T0144` and `T0147` is in place. The same after switching into `#18`, `Reset Layout`, `Kanban` and a poll with a new ticket;
  - click on `#18: T0147` on `T0148`: `T0148` and `#17` leave — right after the switch, after one more switch, `Reset Layout`, a poll and `Kanban`;
  - the ticket `T0149` with the `#19` folder pulled in from `T0148` leaves together with it.

## JUDGMENT

### IssuesAndRisks

- With many pulled-in tickets, especially if pressing "wide", the new arrows thicken the canvas, and the share going under cards grows (on `b5182` and `b5180` with ten tickets "under cards" is almost twice as many). Whether the canvas got cluttered enough to get in the way is for the owner to decide.
- Taking the new arrow into account when choosing a place changes the places of part of the pulled-in cards compared with the `T0230` build (visible in the ten-ticket screenshots).

### FollowUp

- `TESTER` / owner: click around on 5190.
- `LEAD`: acceptance; commit by the owner's decision. The plan `PLANS/tree-folders-walk.md` («LEAD clarifications»: a click on such a chip does nothing) is outdated and needs an edit.
