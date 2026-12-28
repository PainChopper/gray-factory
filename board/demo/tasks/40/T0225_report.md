# `T0225` — A foreign folder without unfolding: the "there are more tickets" sign and the deletion list

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0225_20261227-2013_ANALYST_folder-without-unfold.md`

## Summary

- I recommend variant **A**: next to the folder number a gray label `1 of 65 tickets`, without a button. At small zoom `1 of 65` under the number.
- When all the task's tickets are already on the canvas, there is no label: there is nothing more to show.
- Variants A, B and C are in one picture: `DOCS/board-folder-more/compare.png`. Choosing the letter is up to the owner.
- Unfolding is deleted entirely and separately from the rest. `growTree` and `taskTree` go away, `stepAside` stays and gets simpler, `regrow.ts` remains for the task's own tree.
- Checked on a copy of the code in `BUILD/T0225/`: without unfolding, 7317 random actions with pulled-in cards gave the same layout as `e9c7e33`.
- The label fits on the folder with the largest number and the longest title in `b5186` at both zooms. The long title itself is cut off on the second line, as it is now.
- Limitation: at a zoom around 25 % the label is unreadable, the letters there are about 7 px.
- The code can be edited after `T0222` and the other current edits are accepted: they are now changing `styles.css`, `walk.test.ts`, `regrow.test.ts` and the stories. `T0226` should be done after the deletion.
- Product, live boards and test instance 5189 are not changed.

## FAILED

- The first layout of the label at small zoom stuck out of the folder by 3 points. Sizes reduced, the repeat measurement is clean.
- The first capture of `compare.png` was cut off at the bottom. Recaptured, the final one was viewed.

## BLOCKED

none

## OUT_OF_SCOPE

- There is no `AGENTS.md` in the root of `gray-factory-lab`. Profiles were taken from `gray-factory-mcp/AGENTS.md` of commit `e9c7e33`; there are no separate ones for `ANALYST` there.

## CONCLUSIVE

- **Which sign.** A. It says directly that not everything is shown, and nothing has to be learned. B (`64 more tickets`) looks like the button the owner has just removed. C (sheets sticking out of the folder) is visible at any zoom, but its meaning has to be remembered, and it needs a separate drawing.
- **All tickets on the canvas.** The sign disappears. Otherwise tasks with one ticket would carry `1 of 1 tickets`.
- **What of the shared code is needed without unfolding.**
  - `growTree`, `taskTree` are not needed: only unfolding, the poll of an unfolded task and unfolding tests call them.
  - `stepAside` is needed: by it a foreign task moves when the task's own tree grows. Only the unfolded-tasks branch goes away.
  - `regrowTree`, `stayShift`, `keepDragged`, `keepPlaces` are needed by the task's own tree. The last three remain internal functions of `regrow.ts`.
  - `moveLayout` is needed by `regrowTree`.
- **Deletion is safe.** After it there are no unused names in the copy, the remaining tests pass, the layout of pulled-in cards did not change.

## INCONCLUSIVE

none

## FACTS

### Delivered

#### Instruction for `CODER` (variant A)

Names are given per `e9c7e33`; line numbers will shift after `T0222`. Paths are from `gray-factory-mcp/board/src/`.

**1. `layout/walk.ts`: delete**

| What | Where it is used now |
|---|---|
| `TaskTree`, `StandingTree`, field `Walk.trees` | unfolding; reading of the field in `walk.ts`, `TaskDetail.tsx`, `TicketTreeView.tsx` goes away with it |
| `taskTree` | `TaskDetail` (growth), `TicketTreeView.toggleTask`, tests |
| `unfoldTask` | `toggleTask`, `placeAnew`, tests |
| `foldTask` | `toggleTask`, tests |
| `growTree` | `TaskDetail` (growth), tests |
| `seatTree` | `unfoldTask`, the `trees` branch in `stepAside` |
| `folderSlot` | `folderPlace`, `seatTree` |
| `folderPlace` | `shownFolder` |
| `shownFolder` | `toggleTask`, `taskNodes` (replace there with a node by `folders.get(taskId)`) |
| `treeCards` | `taskNodes` |
| `treeNodes` | `growTree` |
| `CalledTicket.order`, `nextOrder` | shared order of pull-ins and unfoldings; the pull-in order is already kept by the `tickets` array |
| imports `applyCardOffsets`, `ARC_LABEL_W`, `computeLayoutStructuralKey`, `layoutTicketGraph`, `moveLayout`, `NEAREST`, `keepDragged`, `keepPlaces`, `stayShift`, `TicketLink` | only in what is listed above |

**2. `layout/walk.ts`: simplify**

- `NO_WALK`, `taskNodes`, `closeWhere`, `closeStrays` — without `trees`.
- `callTicket` — without `order`; "the caller's tree" is `own.nodes` if the task's own ticket called, otherwise empty.
- `withoutStrays` — the only condition: there are fewer tickets.
- `placeAnew` — call `callTicket` for `walk.tickets` in order, starting with `NO_WALK`.
- `settle` — one case remains: reposition one folder whose ticket the owner moved. Replace with a function for one folder with the same `findPlace(..., beside(side))`.
- `callAgain` — without `order`.
- `stepAside` — without the loop over `walk.trees`; `standing` is `own`.
- `walkLinks` — takes `tickets` instead of `{ tickets, trees }`; a new link is one with at least one end pulled in.
- `addWalk` — without `trees`, `inTree`, `standing`, `drawn`; the folder line always goes through `openWay`, canvas bounds are computed from `own` and the pulled-in ones.
- Remove comments about unfolded tasks.

**3. The rest of the code**

- `layout/regrow.ts`: remove `export` from `stayShift`, `keepDragged`, `keepPlaces`; remove the default value of `stays` in `keepPlaces`. Do not change the logic.
- `layout/ticketLayout.ts`: remove `export` from `ARC_LABEL_W`. Keep `moveLayout` and `laneX`.
- `components/treeViewportMath.ts`: delete `revealRect`, only `toggleTask` calls it.
- `components/TaskDetail.tsx`: delete `ticketIdsByTask`, `ticketIdsOf`, `grown` and the passing of `ticketIdsOf`. Run the poll block only when `tree.auto !== layout`: `regrowTree`, then `stepAside(walk, …, before)`. `isSeenRef`, `computeLayoutStructuralKey` and `changeWalk` stay.
- `components/TicketTreeView.tsx`: delete `toggleTask`, `ZOOM_BAR_ROOM`, the `ticketIdsOf` property, the `walk.trees` check in `pressRef`, `trees` in `ticketById` and `calledLinks`. `isStrayPress` and `clicksRef` stay: chips, the "+" on a ticket card and the close cross need them.
- `components/TaskFolder.tsx`: delete the button, `unfolded`, `onToggle`, `toggleLabel` and the `MouseEvent` import.
- `styles.css`: delete `.folder-count` and `.node-folder.mini .chip.more`. Keep the general `.chip.more` rules, they belong to the ticket card.

**4. Add the label**

- `TicketTreeView`: compute the number of tickets of each task through `useMemo` over `allTicketsById`. On the canvas — `walk.tickets` with this `taskId`. Pass `shownCount` and `ticketCount` to the folder.
- `TaskFolder`: when `shownCount < ticketCount` show `<span className="folder-more">`. Normal zoom: `1 of 65 tickets` after the number in `.folder-top`. Small: `1 of 65` inside `.folder-num`, under the number. No singular/plural handling is needed: the label occurs only with two tickets or more.
- It is not a button: no `title`, no press, a double click on it opens the task.

```css
.folder-more{font:600 .92em var(--font);color:#8b979a;white-space:nowrap}
.node-folder.mini .folder-num:has(> .folder-more){font-size:44px;line-height:.9}
.node-folder.mini .folder-more{display:block;margin-top:3px;font-size:27px;line-height:1;letter-spacing:0}
```

**5. Tests and stories**

- `walk.test.ts`, delete the helpers `SEVEN`, `SEVEN_LINKS`, `seven`, `EIGHT`, `eight`, `unfold`, `others`, `shiftsFrom` and 13 tests in a row: from `an unfolded task is the tree it has when it is selected…` to `Shift on the folder of an unfolded task…`.
- `walk.test.ts`, in `the lines of a folder tie the tickets of its task…` keep the first half, remove the part about an unfolded task, from the name too.
- `walk.test.ts`, replace `a folded task takes along the cards…` with a short `withoutStrays` test: closing takes away those left without lines, other changes return the same object.
- `walk.test.ts`: bring the `walkLinks` calls to the new signature, remove unneeded imports (including `folderIdOf`).
- `treeViewportMath.test.ts`: delete the test `a card outside the view moves the view…`.
- `regrow.test.ts`: do not change.
- `TicketTreeView.stories.tsx`: fix two comments, at `externalTickets` and at `LinksAndCycle`. Keep the four tickets of task `#3`, the label is visible on them.

**6. Plan `PLANS/tree-folders-walk.md` (`LEAD` edits)**

- «Round 4»: remove both items, keep the cancellation and the chosen look.
- «Round 3»: in «Closed or folded a foreign task» remove «or folded».
- «LEAD clarifications»: remove the items «While a foreign task is unfolded…», «If the folder went beyond the edge after unfolding…», «Folded a task that has no … left».

**7. Recheck in the browser, `?data=b5186`**

- Pull-in by chip and closing by a repeat one; the label changes, with all tickets shown it disappears and comes back.
- Closing the middle of a chain: cards without lines leave (`T0219`).
- Poll with a new own ticket: a covered foreign task moves with its folder, what was moved with the mouse stays, cards in view do not jump (`T0217`).
- Poll with a new ticket of a foreign task: only the number changes.
- `Reset Layout`, dragging a folder alone and with `Shift`, the close cross, double click on the folder and on the label.
- Both zooms, full screen, `Kanban` and back.
- Search over `board/src`: no `unfold`, `foldTask`, `growTree`, `taskTree`, `walk.trees`, `revealRect`. The word `unfolded` about the description text in `TaskDetail.tsx` stays.

### ChecksRun

- The deletion per the list was done in a copy of `e9c7e33`, `BUILD/T0225/cut/`. `tsc` with unused names forbidden is clean (Storybook stories were not included). Tests: 137 of 137, on the base 151 of 151; the difference equals the 14 deleted.
- Comparison with the base: 642 random chains, 7317 actions on three data snapshots. Pull-in, closing by chip and by close cross, dragging a card and a branch, `Reset Layout`, poll with a new own ticket. Differences: 0.
- Headless Edge, real mouse events, `b5186`: nine checks of the label, closing, poll, dragging with `Shift`, `Reset Layout` and double click passed, no page errors.
- Room for label A, in canvas points at folder width 220:

| Folder | Label | To the close cross, normal | To the close cross, small |
|---|---|---|---|
| `#15`, the most tickets | `1 of 65 tickets` | 59 | 38 |
| `#13`, the longest title among tasks with tickets | `1 of 4 tickets` | 66 | 45 |
| `#15`, substituted number | `12 of 120 tickets` | 48 | 25 |

- The picture `compare.png` was viewed: at 1200 px width, labels and letters are readable.
- My test instances on ports 5225 and 5226 are stopped. 5180, 5182, 5186 and 5189 still listen on their ports.

### EvidenceAndArtifacts

- Variants A, B, C (compare.png) — folders of the real board `b5186`, both zooms, the "all on the canvas" case.
- [Check log](../../../RUNLOGS/T0225_20261227-2025_ANALYST_folder-without-unfold_log.txt) — `tsc`, tests, comparison with the base, label measurements, browser check.
- `gray-factory-mcp`, `e9c7e33`: `board/src/layout/walk.ts`, `layout/regrow.ts`, `components/TaskDetail.tsx`, `components/TicketTreeView.tsx`, `components/TaskFolder.tsx` — the places of use from the table.

## JUDGMENT

### LimitsOfAnalysis

- The comparison with the base checks the layout calculation, not the drawing. In the browser on the copy a short scenario passed, not the whole list from item 7.
- Moving of a foreign task on growth of the task's own tree and removal of cards along a chain were not repeated in the browser on the copy: `UNCHECKED`. In the layout calculation they matched the base.
- The copy was made from `e9c7e33`. The `T0222` edits are not taken into account in it.
- Full screen, `Kanban` and the Storybook build were not checked: `UNCHECKED`.

### IssuesAndRisks

- Below about 40 % zoom the label is smaller than 11 px. Sign C is more visible there, but without numbers.
- If `T0226` is started before the deletion, the new code will have to be reconciled with `walk.trees`, which will later disappear.
- All of mine stayed in `BUILD/T0225/`: code copies, builds, Edge profiles, scripts and screenshots. Nothing was deleted.

### FollowUp

- Owner: choose a letter from the picture. With B or C only item 4 changes, the deletion list is the same.
- `LEAD`: issue a `CODER` ticket after `T0222`, before the `T0226` edits; fix the plan per item 6.
