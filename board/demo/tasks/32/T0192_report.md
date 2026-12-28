# `T0192` — Review: the gray BLOCKED icon is really removed

Role: `REVIEWER`
Task: 
SourceTicket: `MAIL/REVIEWER/IN/T0192_20261227-0343_REVIEWER_blocked-mark-removal-review.md`

## Summary

The `BLOCKED` icon on a closed ticket is removed, not hidden: neither icon nor corner nor number is created in the DOM, there are no hidden, transparent or empty elements.
The behavior of the fix can be accepted.
Required fix: two comments in `board/src/` still describe the gray variant (the Storybook example `ClosedTaskMarks` promises "grey marks" and "grey corners", the header of the icon style — "grey in a closed task"); it does not affect the screen.
Important for LEAD: the product `wwwroot` contains the old build with the gray corner, so a board that serves this build will show gray until a rebuild and restart.
Limitations: builds, tests, a browser and boards were not run; the tests do not check the rendering of components.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The behavior of the current fix can be accepted: the rule of item 11 (`#32`) is fulfilled in all rendering places. The note in `CHANGES_REQUIRED` concerns only comment text and does not hinder acceptance of the behavior; it is reasonable to fix it before the commit.

## CHANGES_REQUIRED

- [`TicketTreeView.stories.tsx:116`](../../../../gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx) and [`styles.css:103`](../../../../gray-factory-mcp/board/src/styles.css): remnants of the description of the gray variant. The first: "The same tree in a closed task: grey marks, and after Fit grey corners on the small cards" — after the fix there are no corners at all in a closed task, only `OUT_OF_SCOPE` stays gray. The second: "speech bubbles, OUT_OF_SCOPE pale; grey in a closed task" — for `BLOCKED` this is no longer true. Both comments need to be rewritten following the one fixed in `TicketKanban.stories.tsx:48`. Consequence: Storybook and a reader of the code expect a gray corner that does not exist, and the next assignee may "bring it back" as missing. Connected with the current fix: `T0191` required not to leave the old mechanism alongside.

## FACTS

### Inputs

- `git -C gray-factory-mcp diff` on `3cd44b5`, `main`: 6 files in `board/src/`.
- The `T0191` ticket and report, `DOCS/board/requirements.md` item 11.
- A search over `board/` (without `node_modules`) for `hasBlocked`, `BlockedIcon`, `ReportBadges`, `mini-blocked`, `rep-badge`, `task-blocked`, `blocked`.
- Logs `RUNLOGS/T0191_edge_log.txt`, `T0191_test_log.txt`, `T0191_test-old_log.txt`, script `BUILD/T0191/shots.mjs`; of the shots, `T0191_after_task28_tree.png`, `_task28_mini.png`, `_task25_mini.png` were opened.
- A look at the files in `src/GrayFactory.Board/wwwroot` and `bin/*/net10.0/wwwroot` for the presence of the `.mini-blocked.closed` style.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Where it is decided whether to draw the icon | `board/src/model.ts:93-100` | `showsBlockedMark` = `hasBlocked` and the ticket `NEW`/`IN_PROGRESS` and the task not `DONE`/`CANCELLED`. The icon, corner and number use it; there are no other reads of `hasBlocked` for rendering | met |
| Tree, large zoom: is there an icon on a closed ticket | `components/TicketTreeView.tsx:436`, `components/ReportBadges.tsx:36-45` | No: `{blocked && ...}` does not create a `span`; without `OUT_OF_SCOPE` the component returns `null`, there is no wrapper either | met |
| Tree, small zoom | `components/TicketTreeView.tsx:425`, `styles.css` | No: `svg.mini-blocked` is not created; the rule `.mini-blocked.closed` is removed | met |
| Kanban | `components/KanbanCard.tsx:44`, `components/TicketKanban.tsx:29` | No: the same `ReportBadges`, `taskState={task.state}` | met |
| Open tickets by role | `App.tsx:266`, `components/RoleBox.tsx`, `components/TicketCard.tsx:39` | No: closed tickets are filtered out before the list, and `ReportBadges` would not mark them anyway | met |
| Task card | `components/TaskCard.tsx:50`, `components/TaskLane.tsx:121` | There is no own ticket icon here; the number counts only open tickets, at zero `span.task-blocked` is not created | met |
| Ticket window | `components/TicketDialog.tsx` | No icon: `ReportBadges` and `BlockedIcon` are not used. The `BLOCKED` section in the report text is visible as report text, it is not a mark | met |
| Hidden layers: CSS, `aria`, tooltips | `styles.css:104-108,322`, `ReportBadges.tsx:42` | Icon and corner are not hidden by styles and are not drawn by a pseudo-element; `title` and `aria-label` stand on the `span` itself, which is not created. The small card tooltip (`title` of the node) does not mention `BLOCKED` | met |
| Remnants of functions, types, styles | search over `board/` | `blockedBadgeTone`, `blockedClosed`, `.mini-blocked.closed` are absent. `.rep-badge.closed`, `ReportBadgeTone`, `reportBadgeTone` are used for `OUT_OF_SCOPE` | met |
| Remnants in comments and Storybook | `TicketTreeView.stories.tsx:116`, `styles.css:103` | Two outdated comments | not met |
| The `T0191` check proves the absence of the element | `BUILD/T0191/shots.mjs`, `RUNLOGS/T0191_edge_log.txt` | Yes: the script lists all `.rep-badge` and `.mini-blocked` regardless of visibility and notes an empty wrapper; the same search on the old build found gray icons and corners, on the new one `T0620`, `T0622`, `T0626`, `T0634` have none. Coverage: the five named tickets, the `b5180` snapshot | met |
| The test pins the rule | `model.test.ts:48-54,56-62` | The rule function and the number are pinned; on the old code the test fails (per the log, on the missing export). The tests do not check that `ReportBadges` and `TicketTreeView` call this function | met |
| `OUT_OF_SCOPE` not changed | `ReportBadges.tsx:37-50`, Edge log | Classes and color are the same: bright yellow in an open task, gray in a closed one, opacity 0.65 | met |
| The merge mark and the look of a card without icons | `styles.css:320-322`, diff, shots | The merge dot style did not change, the dots are on the shots; without icons `ReportBadges` returns `null`, no padding remains | met |
| Changes only in `board/src/`, no commit | `git status`, `git log` | 6 changed files in `board/src/`, HEAD `3cd44b5` | met |

### Recommendations

- `components/KanbanCard.tsx:12`, `components/TicketCard.tsx:11`, `model.ts:87` — the comments speak only about the color of the marks; `taskState` now also decides whether there is a `BLOCKED`. A clarification will save from a wrong reading.
- `model.test.ts` — the tests do not check the rendering of components: a return of `ticket.hasBlocked &&` in `ReportBadges.tsx` would pass unnoticed. A component markup test is worth adding only if such a mistake repeats: it needs a new harness for TSX.

### FollowUp

- `LEAD`: after acceptance rebuild the page in `wwwroot` (`npm run build`) and restart the boards. Now `wwwroot` and `bin/Release/net10.0/wwwroot` contain `index-Doaba6xU.js` / `index-BFRokLxs.css` with the style `.mini-blocked.closed`. Which build exactly each of the boards 5180, 5182, 5186 serves is `UNCHECKED`. After the restart the open board tab has to be refreshed.
