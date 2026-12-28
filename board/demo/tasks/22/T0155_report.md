# `T0155` — Board: icon A4, a counter on the task and small cards B5

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0155_20261222-2203_CODER_badge-a4-and-mini-cards-b5.md`

## Summary

The `A4` icons, gray color in closed tasks, the `BLOCKED` counter on the task card and the small cards `B5` are moved to the board.
`typecheck`, `npm test` (46 of 46) and `build` passed, the new page is on test instances 5190 and 5186.
On 5190 at Fit in task #13 the numbers are readable, 9 gray corners; at 70% the cards are normal.
Limitation: on live data the counter on the task card is not visible: in the lab the open tasks #7 and #22 have no tickets with `BLOCKED`. It is checked by a test and a Storybook story.
A noticeable consequence: on a small card there are no bottom chips, including `+N DONE` of a collapsed branch and links to other tasks.
The 65% threshold did not get in the way on the screenshots.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- A manually collapsed branch is not marked in any way at small scale: the `+N DONE` chip is only on the normal card. If needed, add a mark to the small card.

## IMPLEMENTED

- Items 1 and 2. `ReportBadges` draws a speech bubble with "!" (`BLOCKED`) and an outline one with an ellipsis (`OUT_OF_SCOPE`, opacity 0.65). In an open task the color is `#e9e16a`, in `DONE` and `CANCELLED` — gray `#94a3b8`; the exact gray is not set in `T0153`, I chose it.
- Item 3. On an open task's card a `BLOCKED` icon with the number of tickets; at zero and in a closed task there is none. The state icon, border and card color did not change.
- Item 4. At a displayed scale below 65% the tree draws small cards of the same size and in the same place: number without "T0", `B5` colors, age border, `BLOCKED` corner (yellow or gray), tooltip with full number, state, role and title. There is no `OUT_OF_SCOPE` on them.
- View decisions that `B5` does not have:
  - the merge point on a small card is enlarged to 22 canvas pixels and moved to the upper left corner, because the right one is taken by the `BLOCKED` corner;
  - the red outline of a mutual dependency is an `outline` of 10 pixels outside the age border;
  - the corner radius is fitted to the card rounding.
- Number `T0050` is shown as `050`: only "T0" is dropped.
- Tests: short number, scale threshold, color by task state, number of `BLOCKED`.
- Stories: counter on the task card, gray icons in the kanban, `REVIEWER` with two icons of width 130, a closed task tree; in `MergesAndCycle` both icons are added to `T0056` (`REVIEWER`).

## FACTS

### Delivered

- Changes in the `gray-factory-mcp` working copy on top of the `T0152` work, without commit.
- The new page on test instances `127.0.0.1:5190` and `127.0.0.1:5186`; processes were not restarted.
- Screenshots 1024×768: tree #13, Fit (5190-13-tree-fit.png), tree #13, 70% (5190-13-tree-70.png), kanban #13 (5190-13-kanban.png), lab board (5186-board.png), tree #22 (5186-22-tree.png), kanban #22 (5186-22-kanban.png).
- Story screenshots: `REVIEWER`, 130 (story-reviewer-130.png), counter on the task (story-task-blocked.png), open task, normal (story-tree-open-full.png) and small (story-tree-open-mini.png), closed, normal (story-tree-closed-full.png) and small (story-tree-closed-mini.png).

### Files

- `gray-factory-mcp/board/src/`: changed `App.tsx`, `model.ts`, `model.test.ts`, `styles.css`, in `components/` — `ReportBadges.tsx`, `KanbanCard.tsx`, `TicketCard.tsx`, `RoleBox.tsx`, `TicketKanban.tsx`, `TaskDetail.tsx`, `TaskLane.tsx`, `TaskCard.tsx`, `TicketTreeView.tsx`, `treeViewportMath.ts` and its test, the stories `TaskCard`, `TicketKanban`, `TicketTreeView`.
- `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` rebuilt.
- `BUILD/T0152/board/wwwroot/`, `BUILD/T0152-stand/wwwroot/`: new `assets` added, `index.html` and its compressed copies replaced. Old `assets` kept.
- `BUILD/T0155/`: screenshots, scripts `deploy.mjs`, `shots.mjs`, `serve.mjs`, the Storybook build and its log.

### ChecksRun

- The new tests failed before the code edit: there were no exports `isMiniScale` and `reportBadgeTone`. After the edit `npm test` — 46 of 46.
- `npm run typecheck`, `npm run build` in `board/`: code 0.
- `storybook build -o BUILD/T0155/storybook`: code 0.
- Headless Edge 1024×768 over DevTools Protocol (`BUILD/T0155/shots.mjs`), no JavaScript errors:
  - 5190, #13: at 70% 59 normal cards, 0 small; at Fit (11%) 59 small, 9 corners, all gray; a small card is about 25×15 pixels.
  - A click on a small card and `Enter` on it open the ticket window; the tooltip `T0421 · DONE · ANALYST · group-readiness`; the `merges` filter mutes 31 small cards.
  - Kanban #13: all 21 icon sets are gray, nothing goes beyond the edge of the cards. There are no icons on task cards.
  - 5186, #22: only `OUT_OF_SCOPE` icons, colored; there are no icons on task cards, which matches zero tickets with `BLOCKED` in open tasks.
  - The story of width 130 and the normal tree cards in `MergesAndCycle`: nothing goes beyond the edge.
- The board on 5180 (PID 50604) is not touched. My story server and Edge are stopped. I did not open the Browser panel.

## JUDGMENT

### IssuesAndRisks

- The age border of a small card is 14 pixels outward, as in `B5`, while the gap between cards is 20–24. For two neighboring open cards the borders will overlap by 4–8 canvas pixels. `UNCHECKED` on a screenshot.
- Exactly 65% was not set in the browser: the boundary is checked by a test, on screenshots — 49% and 70%.
- Icons in open tickets by role and full screen mode were not checked by eye.

### FollowUp

- `LEAD`: acceptance on 5190 and 5186.
