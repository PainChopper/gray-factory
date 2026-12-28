# `T0196` — Estimate: dragging ticket cards around the tree canvas

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0196_20261227-0359_ANALYST_drag-ticket-cards-estimate.md`

## Summary

Yes, it is easy: cards can be dragged with the mouse, and arrows will redraw right during the movement.
The simplest variant: do not change the layout, keep the offsets of dragged cards on top of it and redraw only the affected arrows.
No new packages, server or database schema are needed.
Size: one coder ticket, only `board/`, about 240 new lines (about 90 of them tests) and about 115 lines moved inside `ticketLayout.ts`.
The riskiest place is the side arrows (`forward`, `cycle`): when a card moves they may jump to another lane.
A limitation in looks: on a moved card the "comb" and detours are replaced by a smooth curve, and the line may pass under someone else's card.
Spreading cards or a branch apart and stretching the canvas come for free or almost free; resizing a card itself is separate work.
The coder should start after `T0195` is accepted: it changes the same places.
The owner needs to answer four questions (section `FollowUp`), including whether to keep the places after a page reload (recommendation: not yet).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Is it easy.** Yes. Cards are ordinary blocks with `left`/`top` (`TicketTreeView.tsx:405-410`), arrows are SVG paths computed in TypeScript (`ticketLayout.ts:889-1088`). The zoom is known (`view.scale`), so a mouse shift turns into a canvas shift by division.
- **What depends on a card's place.**

  | What | Where (`86cbc36`) | What happens on a move |
  |---|---|---|
  | Ordinary, cross and transitive arrows | `ticketLayout.ts:889-980` | They rest on the service points of long edges and on fan geometry (`layerY`, `gutterX`, bypass lanes, lines 896-948). After a card is moved this geometry does not fit it — a simple curve is needed |
  | Side arrows `forward` and `cycle` | `ticketLayout.ts:982-1088` | Depend only on card rectangles and on each other — recomputed for any places |
  | Canvas size | `ticketLayout.ts` (end of the function: `width`, `height`); `TicketTreeView.tsx:92, 315-323` | Recompute from the new places |
  | `Fit`, `100%`, first fitting | `TicketTreeView.tsx:101-121, 140-144, 550`; `treeViewportMath.ts:26-45` | Take the canvas size; with a recomputed size they work without changes. The calculation assumes the canvas starts at (0, 0), so a card cannot be taken left of or above zero |
  | Highlighting on hover and by header buttons | `TicketTreeView.tsx:200-260` | By card and arrow `id`, does not depend on places |
  | Small cards | `TicketTreeView.tsx:99, 390, 422-430` | The same block and the same size 220×132, dragged the same way |

- **Can only the arrows be recomputed.** Yes. The layout itself (steps 1–9, lines 251-886) does not need to be touched. The side arrows (lines 982-1088) need to be moved out into a function of "list of side links + card rectangles", and a pure function added that takes a ready `TicketLayoutResult` and offsets. Everything needed is already in the result: side arrows are told apart by `laneX`, the order of cards and arrows is the same.
- **Will it keep up with every mouse move.** Yes for recomputing arrows, no for a full layout on the heaviest tree. Measurement on the biggest trees of the three snapshots (Node `v24.21.0`, Ryzen 5 5625U):

  | What was computed | Median, ms | Maximum, ms |
  |---|---|---|
  | Full layout, transitive links hidden | up to 5,9 | 11,8 |
  | Full layout, transitive links shown | up to 40,0 (`b5186`, task 15, 65 tickets) | 62,6 |
  | Arrow routes only (step 10) | up to 0,41 | 9,2 (a single outlier, p95 no higher than 0,67) |
  | Structural layout key | up to 0,17 | 0,72 |

  A frame at 60 Hz is 16,7 ms. A full recompute on every move does not fit in the heavy case; recomputing arrows alone fits with room to spare. 5600 trials with one card moved to a random place gave not a single path or label with `NaN`/`Infinity`.
- **Variants.**

  | Variant | Essence | Pros | Cons |
  |---|---|---|---|
  | **1. Offsets on top of the layout (recommended)** | Layout as is; offsets `{dx, dy}` are applied to the result; arrows of dragged cards are simple curves, side ones are recomputed | Without offsets the picture is exactly the same as before; cheap in time; one ticket | Side arrows have to be moved out into a function |
  | 2. Offsets inside `layoutTicketGraph` | Places are substituted before step 10, the whole layout is computed on every move | No need to move side arrows out | Up to 63 ms per move; a simple curve for dragged cards is still needed — the comb and service points are built for the old places |
  | 3. Canvas library (`@xyflow/react`) | Ready-made dragging | Dragging out of the box | A new package; the tree has to be rewritten; the comb and side lanes have to be redone as our own edges; the owner approved the layout without it on 15.12 (`requirements.md`, item 6) |

- **"Stretch" and "move".**

  | Meaning | Cost |
  |---|---|
  | Spread cards apart or move individual ones | Free: that is what dragging is |
  | Move a whole branch | Almost free, about 20 lines (`Shift` + drag) |
  | Stretch or shift the whole canvas | Already there: background drag, wheel, `Fit`, `Full screen` |
  | A "distance between cards" slider | Small separate work: `gapX` and `rankGap` already exist (`ticketLayout.ts:218-219`), a control is needed and their inclusion in the layout key |
  | Resize a card | Separate work: the size 220×132 is set in the layout (`ticketLayout.ts:164-165, 386-387`), handles and rules for text and small cards are needed |

- **Collisions in variant 1.**

  | Case | What happens now | What will happen |
  |---|---|---|
  | A click opens a ticket | `onClick` on the card, line 413 | Dragging starts after the mouse shifts more than 4 px; the click after it is suppressed. Without a shift the ticket opens as before. Buttons on the card (collapsing, external tickets) do not drag |
  | Canvas dragging | Starts only outside `.tree-node` (line 160) | They do not overlap: the background moves the canvas, a card moves itself |
  | Auto-refresh every 5 s | `App.tsx:88`; with the same structure the layout is taken from cache (`TaskDetail.tsx:191-198`) | Offsets are bound to `TicketId` and survive a refresh, including during a drag |
  | A new ticket or link appears | The key changes, the layout is built anew (`ticketLayout.ts:190-207`) | The offset is counted from the new automatic place: a moved card follows its neighbors but may overlap someone |
  | A ticket goes to `DONE` | Also changes the key (line 198) | Same as above; places usually do not change |
  | Branch collapsing, `Transitive links` | A new layout | Offsets of visible cards are kept; offsets of hidden ones come back on expanding |
  | `Fit` | Fits by canvas size | Fits taking moved cards into account; does not reset offsets |
  | `Tree` ↔ `Kanban`, another task and back | `TicketTreeView` is recreated; `SelectedTaskDetail` by `key={task.id}` (`TaskDetail.tsx:121`) | Offsets are stored above this key, by task number, and are kept |
  | Page reload | Tree state is not saved | Offsets are lost (question 1) |

## INCONCLUSIVE

none

## FACTS

### Delivered

#### Draft instructions for the coder (variant 1)

The draft assumes the recommended answers to questions 1–4; with other answers `LEAD` changes the corresponding items.

**Boundaries**

- Only `board/src/`: `layout/ticketLayout.ts` and its tests, `components/TicketTreeView.tsx`, `components/TaskDetail.tsx`, `styles.css`, if needed an example in `TicketTreeView.stories.tsx`.
- No new npm packages, no host, server or database schema changes, and no saving of places between page loads.
- Excluded: kanban, moving tasks between columns, resizing cards, snapping to a grid, arrows going around cards, undo of the last move.
- Start after `T0195` is accepted; line numbers below are given for `86cbc36`.

**Steps**

1. In `ticketLayout.ts` move the building of side arrows (lines 982-1088) into a function of the list of side links and card rectangles. Behavior does not change.
2. Add a pure function `applyCardOffsets(layout, offsets)` returning `TicketLayoutResult`:
   - without offsets it returns the same object;
   - a card's place is the automatic one plus `{dx, dy}`, not less than 0 on `x` and `y`;
   - an arrow with at least one end moved is a curve from the bottom of the parent to the top of the child; if the child is higher, the control points are pushed away by at least 40 px so that the line leaves downward and enters from above;
   - other branch arrows keep their previous path;
   - side arrows are built anew by the function from step 1;
   - `width` and `height` are computed from cards and side arrows; `id`, `kind` and `stats` do not change.
3. In `TaskDetail.tsx` keep offsets in the outer `TaskDetail` (above `key={task.id}`): task number → `TicketId` → `{dx, dy}`. Apply `applyCardOffsets` to the cached layout; do not change the layout key. Add a `Reset positions` button next to `Expand all`, visible only when there are offsets.
4. In `TicketTreeView.tsx` add card dragging on pointer events:
   - left button only; do not start on `button, a, input, label` inside a card;
   - threshold of 4 screen px; canvas shift is mouse shift divided by `view.scale`;
   - pointer capture; during the move the highlight stays on the card being moved;
   - after a move the click does not open the ticket; the next ordinary click does;
   - with `Shift` held, the card and all its descendants by `primaryParentId` are moved; the shift of the whole group is limited so that nobody goes left of or above zero;
   - `pointercancel` ends the move.
5. In `styles.css` — a `grabbing` cursor during the move.
6. Tests for `applyCardOffsets` and the extracted function.

**Checks**

- `npm run typecheck`, `npm test`, Vite build with `--outDir` into the task's `BUILD/` → code 0.
- Test: empty offsets give the same object; all paths and canvas sizes on snapshots before and after step 1 match.
- Test: after a move the arrows of the dragged card start and end at its new edges, arrows of other cards did not change; a side arrow stays to the right of both its cards.
- Test: all tasks of the three snapshots, moves in different directions — no `NaN` or negative places.
- Headless Edge on the test instance, the biggest trees (`b5180` 11 and 13, `b5186` 15) with and without `Transitive links`: moving at zoom 100%, about 40% (small cards) and in `Full screen`; screenshots.
- Same place: a click opens a ticket; a move does not; the background moves the canvas; `Fit` captures a card taken far away; `Tree` → `Kanban` → `Tree` and switching tasks keep places; data refresh every 5 s does not reset places; collapse and expand a branch; `Reset positions` brings back the previous picture.

**Acceptance conditions**

- The card follows the pointer, arrows redraw during the movement.
- While nothing has been moved, the tree looks exactly as before the change.
- Click, canvas dragging, wheel, `Fit`, highlighting and collapsing work as before.
- Changes only in `board/src/`; deviations are named in the report.

#### Size

| File | Roughly lines |
|---|---|
| `layout/ticketLayout.ts` | about 115 to move, 60–70 to add |
| `components/TicketTreeView.tsx` | 60–70 |
| `components/TaskDetail.tsx` | 20–25 |
| `styles.css` | 3–5 |
| `layout/ticketLayout.test.ts` | 80–100 |

The numbers are an estimate from the code read, not the result of a trial implementation. One implementation ticket; review and release `LEAD` arranges in the usual order.

### ChecksRun

- The code was read from commit `86cbc36` with the commands `git -C … show` and `git -C … grep`: `ticketLayout.ts`, `TicketTreeView.tsx`, `TaskDetail.tsx`, `treeViewportMath.ts`, `styles.css`, `package.json`.
- `node BUILD/T0196/measure.mjs` — code 0. A copy of the layout from `86cbc36` with places substituted before step 10; the snapshots `BUILD/T0195/data/b5180.json`, `b5182.json`, `b5186.json` were only read.
- Product code did not change; boards, test instance 5188, build and browser were not started, `state.db` was not opened.

### EvidenceAndArtifacts

- [Measurement log](../../../RUNLOGS/T0196_20261227-0400_ANALYST_drag-ticket-cards-estimate_log.txt) — timings by task and the result of 5600 trials.
- [Measurement script](../../../BUILD/T0196/measure.mjs).

## JUDGMENT

### LimitsOfAnalysis

- `UNCHECKED`: the look and smoothness of dragging in a browser. Only the computation in Node was measured; React and SVG repainting, as well as re-rendering the task header on every move, were not measured.
- `UNCHECKED`: the time of side arrows was measured inside the current step 10, not in the future extracted function.
- The measurement covers several of the largest and most "arrowy" tasks of each snapshot, not all; there are no mutual dependencies (`cycle`) in the snapshots.
- `UNCHECKED`: the `T0195` changes were not read, only its task statement.
- `HYPOTHESIS`: with pointer capture neighboring cards do not intercept hover during a move.

### IssuesAndRisks

- Side arrows are all recomputed at once, so moving one card may rearrange the lanes of others — to the eye it is a jump. If it gets in the way, the next step is not to recompute them until the button is released.
- A simple curve does not go around cards: with heavy mixing lines will go under other people's cards and the tree will get harder to read. `Reset positions` brings back the automatic view.
- After a new ticket appears, a moved card may overlap another.
- If on a heavy tree the move turns out jerky because of panel re-rendering, the live offset should be kept inside `TicketTreeView` and passed up on release.

### FollowUp

`LEAD` asks the owner four questions:

1. Keep card places after a page reload? Recommendation: not in the first version — places hold while the page is open, including when switching task and view. If needed, add storage in the browser (`localStorage`) — a small addition without server or database.
2. When dragging, move one card or the whole branch? Recommendation: one, and with `Shift` together with the branch.
3. What does "stretch" mean? Recommendation: spread cards apart by dragging; do not resize the cards themselves, do not make a distance slider until it is needed.
4. Is it acceptable that lines of a moved card become simple smooth ones and may pass under other cards? Recommendation: yes, this is "take a look", and `Reset positions` brings back the original view.
