# `T0159` — Task description and links: the board and the lead's rules

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0159_20261222-2245_ANALYST_task-description-links-board.md`

## Summary

- Placement recommendation: variant A, a block inside the header of the open task (links, then the description, collapsed to 3 lines). Without a description and links there is no block.
- On the task card: only a lock with the blocking task's number while the block is in effect. This is a proposal, the owner has not decided about the card.
- Show task links as chips in the header, without lines; do not add them to the ticket tree.
- The text of the `lead.md` fixes is ready, the tool names are left as placeholders (`T0158` decides them).
- The current rule "create a task only at the owner's request" (`lead.md:54`) contradicts the server, which requires a task for every ticket. This does not hinder filling in descriptions if the rule about the description is tied to creating a task.
- The owner's decisions are needed: six items in `FollowUp`.
- Product code, rules and the owner's board were not changed. The conclusions are based on the page code, `lead.md`, screenshots of board `5180` and a mockup.

## FAILED

- The first command reading `BUILD/T0155/shots.mjs` gave the path from the lab root, not from `RUNTIME_ROOT`: the file was not found. The file was read by the correct path, it did not affect the result.

## BLOCKED

none

## OUT_OF_SCOPE

- `lead.md:55` speaks of ticket names "among the tickets without a task", although since migration `0004` there are no tickets without a task (`gray-factory-mcp/README.md:268`). Proposal: remove these words at the next rule fix.

## CONCLUSIVE

### 1. What currently takes up the open task

The task panel stands below the task lanes and consists of a header and a view (`board/src/components/TaskDetail.tsx:166-283`). In the header: number and title; state, external number, age, chain of clients; the `Tree | Kanban` switch and `Full screen`; a row of counters and highlight buttons. There is no place for a description and links. Measurement on task `#22` of board `5180`, height in px:

| Window | View | Header | Tree legend | Canvas / kanban |
|---|---|---|---|---|
| 1024×768, page | `Tree` | 93 | 42 | 560 |
| 1024×768, page | `Kanban` | 93 | — | 484 |
| 1024×768, `Full screen` | `Tree` | 93 | 42 | 584 |
| 1024×768, `Full screen` | `Kanban` | 93 | — | 637 |
| 1920×1080, page | `Tree` | 93 | 42 | 560 |
| 1920×1080, page | `Kanban` | 93 | — | 484 |
| 1920×1080, `Full screen` | `Tree` | 93 | 42 | 896 |
| 1920×1080, `Full screen` | `Kanban` | 93 | — | 949 |

The panel width is 968 at a 1024 window and 1864 at 1920. On the page the canvas has a constant height of 560 (`board/src/styles.css:208-209`), so a block in the header makes the page longer and does not squeeze the canvas. In full screen the canvas takes the remainder (`styles.css:148-152`), and the header is limited to half the height and scrolls (`styles.css:150`). Screenshots: `DOCS/task-content/board-variants/now-<width>[-full]-{tree,kanban}.png`.

### 2. Where to show: variant A (recommended)

Pictures: `DOCS/task-content/board-variants/index.html`.

| Variant | Picture | Pros and cons |
|---|---|---|
| **A. A block inside the header** | `a.png`, `a-open.png`, `a-empty.png`, `a-canc.png` | Visible at once, the same in `Tree` and `Kanban`, the tree width is intact, an empty block takes 0. Con: in full screen at 1024 with five links and three lines the canvas loses about 183 px of height (mockup measurement: header 92 → 275) |
| B. A column on the right | `b.png` | The whole description. Con: at 1024 the tree is left with 614 of 926 px, titles in the links are cut off |
| C. A third tab `About` | `c.png` | The tree does not move. Con: the description is hidden behind a switch, and the links are shown twice or cut down |

Reason for the choice: the requirement "the description is visible in an open task" is met without a click, and nothing changes for tasks without a description, which are the majority.

Details of A: the order "waits for", "holds", "related", then the description; links first, because a block is more important than the text. The description is plain text with line breaks, without Markdown, collapsed to 3 lines; `Show more` expands to 12 lines, beyond that its own scroll. If the text fits in 3 lines, there is no button.

### 3. Links: both sides, colors, tooltips

A "blocks" link is shown on the waiting task as `waits for #12`, on the blocking one as `holds #15`. "Related" is shown on both as `related #7`. A chip: icon, number, title (cut off with an ellipsis), state of the task at the other end. Picture: `kinds.png`.

| Case | Look (color and not only) | Tooltip (`title`) |
|---|---|---|
| Blocking task not closed, `waits for` | red thick border and background, closed lock, `IN_PROGRESS` | `#12 <title> — IN_PROGRESS. #15 cannot be started until it is closed.` |
| Blocking task not closed, `holds` | also red, state of the waiting one | `#15 <title> — NEW. It cannot be started until #12 is closed.` |
| Blocking task `DONE` | gray, thin border, open lock with a tick, `done` | `#12 <title> — done. It no longer blocks.` |
| Blocking task `CANCELLED` | gray dashed, open lock with a cross, number struck through, `cancelled, not done` | `#12 <title> — cancelled, not done. It no longer blocks.` |
| `related` | neutral (light text, thin border), chain links | `#7 <title> — <STATE>. For context only.` |

"Closed" means `DONE` or `CANCELLED`; `IN_REVIEW` is not closed yet, the block is red.

The jump: a click (or `Enter`) on a chip selects the other task in the same panel. The `Tree | Kanban` mode and `Full screen` are kept: they live above the component of the selected task (`TaskDetail.tsx:42-43, 93-110`). The ticket window does not open.

The return: in the header before the title a button `← #24`; a stack of task numbers, modeled on the history of the ticket window (`App.tsx:80-97`). Selecting a card with the mouse clears the stack. `Esc` still only leaves `Full screen`; do not touch the browser history.

A task hidden in a column: a lane scrolls inside itself (`styles.css:79`), and the row of lanes at 1024 — horizontally (`styles.css:59`). After the jump, scroll the lane and the row so that the selected card is visible, without moving the page (change `scrollTop` / `scrollLeft` of the containers rather than call `scrollIntoView`). Only empty lanes get squeezed (`TaskLane.tsx:43`), they do not hide a task.

### 4. Task card

Recommendation: a lock and number `#12` in the top right corner (`cards.png`), only if the task is not closed and the blocking one is not closed. With several: the lock, the first number and `+N`. Tooltip: `Waits for #12, #14`. The client icon stands there too and shifts right after the marker.

Reason: "cannot be started" must be visible from the lanes, without opening each task. Do not show `holds`, `related`, lifted blocks or the description on the card. Red on a card already means an old task (`styles.css`, scale `data-age`), the yellow balloon is the `BLOCKED` section of a report (`ReportBadges.tsx`): the marker differs by the lock shape and the number.

### 5. Differences from ticket links

| Attribute | Ticket links | Task links |
|---|---|---|
| Place | the tree canvas and the bottom of a ticket card; the ticket window | only the task header and the marker on the task card |
| Look | lines (gray, yellow, blue, red dashed) and turquoise chips (`TicketTreeView.tsx:492-500`) | rectangular chips with a lock or chain links, no lines; turquoise is not used |
| Number | `T0143`, for a foreign task `#17: T0143` | only `#17`, without `T` |
| Words | `Tree branch`, `Cross-link`, `Forward link`, `cycle`, `↗ ↙` | `waits for`, `holds`, `related`; no words `link`, `cycle` and no arrows |
| Click | opens the ticket window | switches the panel to the task |
| Source | from the text of task statements | from the database, written by the lead |

Only red coincides (a ticket cycle and an open block); place, icon and words tell them apart.

### 6. `lead.md` fixes

Placeholders: `<CREATE_DESCRIPTION_PARAM>`, `<UPDATE_DESCRIPTION_TOOL>`, `<LINK_TOOL>`, `<UNLINK_TOOL>`. An assumption that `T0158` must confirm or replace: `show_task` returns links and the states of linked tasks, and the types are called `blocks` and `related`.

Insert as three items after `lead.md:54`, before the item "To issue a ticket":

```markdown
- When you create a task, write its description with `<CREATE_DESCRIPTION_PARAM>`: a few lines on why the task exists, when it is done and what must not be touched, taken from the owner's words. Leave out what the owner did not say. When the owner adds or changes any of this, or the task you got already existed, use `<UPDATE_DESCRIPTION_TOOL>` and keep the rest of the text. Never reconstruct a missing description of an older task from memory or history.
- Link tasks with `<LINK_TOOL>`: `blocks` only when one task cannot be started until another is closed, `related` only for context the owner would want to follow. Remove a link with `<UNLINK_TOOL>` only when the owner says it no longer applies.
- Before you take a task into work, check its blocking tasks with `show_task`. While one is not closed, do not take the task into work: tell the owner which task blocks it. An open blocking task is not a reason to move the task to `BLOCKED`. A cancelled one no longer blocks, but its work was not done: tell the owner and ask before you start. If a blocking task appears for a task already in work, tell the owner and ask whether to continue.
```

Contradiction with the current rule: `lead.md:54` begins with the words "Keep an assignment as a task in the database only when the owner asks for it", while `get_or_create_ticket` requires an existing task (`gray-factory-mcp/README.md:243`, `src/GrayFactory.Mcp.Server/TrackingLeadTools.cs:54`). The lead is forced to create tasks without a request. The new items do not conflict with this. The recommended replacement of the first sentence, as a separate decision of the owner:

```markdown
Every ticket belongs to a task: before the first ticket of an assignment, use an open task that covers it (`list_tasks`) or, if there is none, create one.
```

### 7. `/api/board` fields

At present a task has no description (`board/src/model.ts:25-38`), and `links` are ticket links (`src/GrayFactory.Board/BoardSnapshot.cs:9,16`). To be added (the names are finally up to `T0158`):

- to a task: `description: string | null`, line breaks preserved;
- to the snapshot: a separate array `taskLinks: [{ kind: "blocks" | "related", fromTaskId, toTaskId }]`, for `blocks` `from` is the blocking one; `related` is one record per pair. Do not mix with `links`.

The page takes the color, title and state of the other end from `tasks`: all seven states are there, including `CANCELLED`. A separate "blocked" attribute is not needed.

## INCONCLUSIVE

- The names of tools, parameters and fields, as well as whether the server rejects taking a blocked task, are decided by `T0158`; its report did not exist at the time of this work. If the server rejects, the refusal code should be added to the third item of the rule.

## FACTS

### Delivered

- The page of variants and PNG: `DOCS/task-content/board-variants/`.
- Answers to the "board" and "rules" parts — in `CONCLUSIVE`.

### ChecksRun

- Headless Edge, debug port `9359`, board `http://127.0.0.1:5180/`, task `#22`, windows 1024×768 and 1920×1080, `Tree` and `Kanban`, from the page and full screen: 8 screenshots and the measurements of the table were taken. The Edge I launched is closed, port `9359` is free, the board on `5180` keeps listening.
- The mockup was rendered in the same Edge at width 1024; elements going past the right edge of the panel (not counting titles cut off on purpose and scrollable areas), 0. All 8 mockup PNGs and 8 board screenshots were looked through, the text is readable. The cut-off at the edge of scrollable lanes and canvas on the board screenshots is its usual behavior.
- `git -C gray-factory-mcp status --short` — empty. The `gray-factory-core` folder is not a Git repository; I did not write to it.

### EvidenceAndArtifacts

- `DOCS/task-content/board-variants/index.html` — variants A, B, C, four kinds of link, cards. The data in the mockup is made up.
- `DOCS/task-content/board-variants/{a,a-empty,a-canc,a-open,b,c,kinds,cards}.png` — mockup pictures.
- `DOCS/task-content/board-variants/now-*.png` — the current board; the screenshots show titles of tasks and tickets of project `cryptan-one`.
- `BUILD/T0159/{cdp,current,build,render}.mjs` — screenshot and mockup build scripts.

## JUDGMENT

### LimitsOfAnalysis

- The mockup is a static page with a copy of `styles.css`: the jump, the return, the lane scroll and the `Show more` button are described but not checked in operation. The mockup header has no chain of clients and state icons, so the real header may be a little taller.
- The text of the rules was not checked by lead runs.

### IssuesAndRisks

- `lead.md` takes effect for all projects at once: if the items are published before the new server tools, leads will look for what does not exist. Publish after the server rollout.
- `get_or_create_task` returns the old task when the title matches (`README.md`, tools section): a description passed on "creation" may silently not be written. `T0158` should report this in the response, and the rule then says to call the update.
- If the update tool replaces the whole text, an addition may erase previous lines; better to solve this in the server.

### FollowUp

The owner's decisions:

1. Place: A (I recommend), B or C.
2. Task card: a lock with the number while a block is in effect (I recommend) or nothing.
3. The waiting task is already closed and the blocking one is not. Literally by the requirement the link is red; I recommend gray: a closed task has nothing to wait for. The mockup does not show this case.
4. Captions in English `waits for / holds / related` (I recommend: the whole board interface is English) or the same three words in Russian.
5. Whether to replace the first sentence of `lead.md:54` (I recommend replacing).
6. A cancelled blocking task: the lead asks before starting the waiting task (I recommend) or starts and only reports.
