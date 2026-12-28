# `T0226` — Switching into a foreign folder: the gray stays, the former task becomes a folder

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0226_20261227-2015_ANALYST_keep-task-on-switch.md`

## Summary

- There is one recommendation, it is checked on a prototype. After a double click on a foreign folder its task becomes active, and everything pulled in stays in its places.
- Of the former task a gray folder remains and those of its tickets that have a link with something on the canvas. This rule covers both a direct link and the chain from the owner's screenshot: `T0122` stays there.
- Only the new cluster moves. It unfolds around its cards, and if the spot is taken, it takes the nearest free one. The gray cards did not move once in 455 random switches on three boards.
- Back — a double click on the folder of the former task. In the case from the screenshot, after going back the picture matched completely.
- Extras can be removed with the close cross on the folder or with a pressed chip, as now. After two switches the canvas was cleared with two close crosses.
- The prototype passed the scenarios in headless Edge without page errors. I did not change the product, the live boards or test instance 5189.
- **Risk:** the gray piles up if you switch many times and close nothing. After four switches in a row on `b5186` there are usually 16 foreign cards, on `b5180` — 39, in the worst case 104.
- **Order of work:** first removal of unfolding (`T0225`), then this edit. But `T0225` says to delete `revealRect`, `ZOOM_BAR_ROOM` and `export` of `stayShift`, and they are needed here.
- No questions to the owner: the fork about third tasks was closed by his addition.

Before and after

## FAILED

- The first variant pulled in the former task's cards anew, at new places, and computed the places too long: the measurement did not fit into 120 s. After the owner's addition it was replaced: the cards stay in place, computing one switch on `b5186` takes up to 18 ms.
- The view shift was computed before the header of the new task got its final height: the cards slid by 20 px. The computation was moved to the next frame, the check was repeated and passed.
- While going through the code a bug of the prototype was found: if a poll removed the last link of the former task, the computation crashed or left an empty folder. Fixed and checked by computation (`lostlink.mjs`): the former task leaves, the pulled-in cards stay. This case is not checked in the browser.
- One check in `cases.mjs` at first gave `FAIL` because of my wrong expectation: I demanded immobility also from the card around which the cluster unfolded. The expectation was fixed.
- One step of `cases.mjs` (headers of different height) did not find the needed chip. The same case was checked in `pair.mjs`.

## BLOCKED

none

## OUT_OF_SCOPE

- none

## CONCLUSIVE

- **Which tickets of the former task to keep.** All that have a link with the new task or with any pulled-in card on the canvas. There are few of them:

| Board | Typically linked with a neighboring task | For 95% of pairs no more than | Worst case |
|---|---|---|---|
| `b5186` | 1 | 3 | 5 of 13 (`#4` with `#1`) |
| `b5182` | 1 | 5 | 11 of 20 |
| `b5180` | 2 | 11 | 19 of 38 |

- **There is no direct link, the folder was pulled in through a third card.** The same rule: the ticket on which the chain holds stays. Without this the former task would disappear in 28% of random switches on `b5186`.
- **Third tasks.** All stay, as the owner decided.
- **Chain A → B → C.** The rule applies on every switch. A and B stand as gray folders, the lines between them are intact. On switches back and forth between two tasks nothing extra is added.
- **Going back.** A double click on the gray folder of the former task. On immediate return the cluster stood exactly in its former place in 150 cases of 154 on `b5186`, 124 of 141 on `b5182`, 130 of 160 on `b5180`. In the rest its place was already taken by gray cards, and it stood nearby.
- **What stands, what shifts.** Gray cards and folders are motionless on screen, zoom as before. The folder that was clicked disappears: its task is now in the header. Its card under the folder turns green. The shift of this card on one switch after one or two pull-ins, in pixels at 100%:

| Board | Stayed in place | Typical shift | For 90% no more than |
|---|---|---|---|
| `b5186` | 119 of 200 | 0 | 366 |
| `b5182` | 98 of 200 | 24 | 573 |
| `b5180` | 62 of 200 | 193 | 775 |

- **View.** If a card of the new task went beyond the edge, the view shifts exactly to it. The header height differs between tasks, so the view is corrected by this difference, and the cards do not jump in the window.
- **Moved with the mouse.** A gray card lies where you put it. A moved card of the former task turns gray in the same spot, and on return its cluster gathers around it.
- **Cleanup.** A chip removes a ticket, with the last one the folder leaves: checked on five tickets of `#4` in a row. The close cross closes the folder entirely. Cards left without lines to the new active task leave together with the closed one (`T0219`). The switch itself removes nothing pulled in.
- **Clean canvas.** A click on a card in the top kanban, a task chip, the "← #N" button and `F5` start with a clean canvas, as now. The top kanban is checked in the browser, the rest follows from the code.
- **`Enter` on a folder** does nothing now: the folder does not receive focus. Leave it so.
- **`Kanban` and `Full screen`.** `Kanban` shows the tickets of the new task, returning to `Tree` keeps all the gray. A switch in full screen does not exit it.
- **`Reset Layout`.** Inactive as long as nothing has been shifted after the switch. After pressing it lays the gray cards out anew from the new task, so they move. There are no overlaps.

Why the cluster moves and not the gray cards. Three ways were compared, 200 switches per board; numbers for `b5186`:

| Way | Gray shifted | Return exactly to place |
|---|---|---|
| **The cluster looks for a place by cards (chosen)** | 0 of 613 | 189 of 200 |
| The cluster looks for a place as one rectangle | 0 of 613 | 138 of 200 |
| The cluster stands, the gray make way | 253 of 613, typically by 386 px | 120 of 200 |

## INCONCLUSIVE

none

## FACTS

### Delivered

#### Instruction for `CODER`

A ready edit as a sample: `DOCS/board-task-switch/prototype.diff`, made on top of `e9c7e33`. Do after `T0225`. Paths from `gray-factory-mcp/board/src/`.

**1. What to keep when removing unfolding**

- `components/treeViewportMath.ts`: `revealRect` and its test.
- `components/TicketTreeView.tsx`: `ZOOM_BAR_ROOM`.
- `layout/regrow.ts`: `export` of `stayShift`.
- `layout/walk.ts`: imports `moveLayout`, `applyCardOffsets`, `NEAREST`, `stayShift`.
- Do not carry over the fields `trees` and `order` from the prototype: the order is kept by the `tickets` array.

**2. `taskLinks.ts`, `App.tsx`**

- `TaskSelection` gets `canvas: number`, the canvas number. `pickTask(selection, taskId)` increases it if the task is different. `followLink` and `goBack` always increase it. The new `enterFolder(selection, taskId)` keeps the former one, clears `back`.
- `App`: the new `enterTask` calls `enterFolder` and increases `picks`. It does not touch `scrollBeforePick`: otherwise the "up" button would remember a place at the tree, not at the cards. `T0222` already changed this code, cross-check.
- `TaskDetail` gets `onEnterTask` instead of `onPickTask`, and `canvas`.

**3. `layout/walk.ts`**

- `enterTask`: selects the tickets of the former task, puts its folder above the ticket nearest to the new task, and assembles a new `Walk`. Places and offsets of gray cards do not change.
- The pull-ins are rewritten from the new task by the links: `Reset Layout` relies on them.
- `clearShift`: the nearest shift of the cluster at which none of its cards lands on a gray one.
- A folder without tickets does not remain: the result goes through `closeWhere`.

**4. `components/TaskDetail.tsx`**

- `SelectedTaskDetail`: `key={canvas}` instead of `key={task.id}`.
- The `tree` state also keeps `taskId`. If it is not equal to `task.id`, call `enterTask` and write the tree, the offsets from `savedOffsets`, `walk`; reset `signalFilter` and `descriptionOpen`. The poll branch goes through `else`.
- `ReviewBar` and `TaskContent` get `key={task.id}`: before, recreating the whole panel reset them.

**5. `components/TicketTreeView.tsx`**

- A new property `taskId`.
- A double click on a folder remembers the top of the tree area in the window and the number of the pulled-in card, then calls `onEnterTask`.
- After `taskId` changes, in `requestAnimationFrame` with `flushSync`: correct `view.y` by the area shift, then `revealRect` to the card.

**6. Tests**

- `walk.test.ts`:
  - direct link: the linked tickets of the former task stay, the rest leave;
  - chain through a third task: the ticket on which it holds stays, and all pulled-in ones;
  - gray cards and offsets in place, no overlaps;
  - switch and return give the same picture;
  - taken place: the cluster moves off, the gray stand;
  - closing after a switch takes away cards without lines to the new task;
  - a link of the former task disappeared in a poll: neither a crash nor an empty folder;
  - `placeAnew` after a switch arranges everything without overlaps.
- `taskLinks.test.ts`: the canvas number for `pickTask`, `enterFolder`, `followLink`, `goBack`.

**7. Check in the browser, `?data=b5186`**

- `#10`: `T0122` → `T0141` → `T0144` → `T0147` → `T0148`, click on `#17`, return.
- `#4`: `T0084` → `T0082`, click on `#1`, cleanup by chips on `T0082`.
- `#24` ↔ `#1`: headers of different height.
- Drag with the mouse before a switch, a poll after it, full screen, `Kanban`, `Reset Layout`, the top kanban.
- A switch when a poll has already removed the link of the former task.

**8. Plan `PLANS/tree-folders-walk.md` (`LEAD` edits)**

- «Round 3», last item: write the new rule instead of "the canvas starts from a clean slate".
- «LEAD clarifications»: keep "Selected another task — the canvas is clean" only for the top kanban, task chips and "← #N".

### ChecksRun

- Prototype in `BUILD/T0226/`, own test instances 5226 (base) and 5227 (prototype). Both stopped.
- `snap.mjs`: the case from the screenshot. On the base only `T0143`, `T0145`, `T0148` remain after the click; `T0148` jumps 166 px left and 612 up. On the prototype nothing shifted, the return gives the same picture.
- `pair.mjs`: the most linked pair, cleanup of five tickets by chips, headers of different height, a poll with a new ticket. No `FAIL`.
- `cases.mjs`: there and back, the chain `#10` → `#16` → `#18` → `#10`, cleanup, drag, `Reset Layout`, `Kanban`, full screen, the top kanban. No `FAIL`. In the chain the cards of the new task shifted by 34 and 151 screen px.
- `measure2.mjs`: 455 random switches, up to four in a row. Overlaps 0, cards without lines and lines without cards 0, the former task disappeared 0 times.
- Unit tests in the copy: 151 of 151, of them none new for `enterTask`. `tsc` without the story files: one error about the `styles.css` import, it comes from my setup without Vite types.
- The screenshots `before-after.png`, `grey_before`, `grey_after`, `pair_before`, `pair_after`, `cases_chain18` and `cases_reset` were viewed.

### EvidenceAndArtifacts

- `DOCS/board-task-switch/before-after.png` — a picture for the owner. The "+" is still visible on the folders, `T0225` removes it.
- `DOCS/board-task-switch/prototype.diff` — the prototype edit on top of `e9c7e33`.
- `RUNLOGS/T0226_20261227-2036_ANALYST_keep-task-on-switch_log.txt` — all runs and numbers.
- `RUNLOGS/T0226_base_*.png`, `T0226_proto_*.png`, `T0226_cases_*.png` — source screenshots.

## JUDGMENT

### LimitsOfAnalysis

- The prototype was made on `e9c7e33`, before `T0222` and `T0225`. It was not built together with them: `UNCHECKED`.
- On `b5182` and `b5180` only the layout was checked by computation, in the browser — only `b5186`.
- The chain from the screenshot was pulled in in the same order, but the cards did not stand exactly as with the owner. This does not affect the rule.
- Random switches do not repeat the owner's habits, so the numbers about pile-up are an estimate.

### IssuesAndRisks

- The gray piles up without cleanup. This is a direct consequence of the rule "everything pulled in stays".
- There are more lines under cards after the first switch: on average 1,0 per picture against 0,3 on `b5186` and 7,7 against 3,6 on `b5180`. The former task's cards stand where they stood, and lines to them can be long.
- If there were two cards of the new task far apart on the canvas, one will stay in place. The second will move to where it stands in the cluster: in the worst case by 5424 px.

### FollowUp

- `LEAD`: issue the edit after `T0225` and pass item 1 of the instruction to its assignee.
- `LEAD`: tell the owner that `Reset Layout` after a switch lays the gray out anew.
- Owner: try it on the test instance and say whether the gray pile-up gets in the way.
