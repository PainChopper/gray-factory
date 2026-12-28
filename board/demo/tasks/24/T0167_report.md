# `T0167` — Acceptance from the board: buttons and the note form in pictures

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0167_20261223-0131_ANALYST_board-acceptance-page.md`

## Summary

Three variants are drawn, for the recommended one all states from `Steps` are shown: [the page](../../../DOCS/board-acceptance/variants/index.html) and PNG next to it.

The recommendation is variant A: a separate decision row in the header of the open task, only in `IN_REVIEW`. It is the simplest variant: no windows, the tree is not covered, at 1024 the place of the title does not shrink.

Against accidental acceptance — a second press in the same row; `Cancel` appears in the place of `Accept`, so a double click accepts nothing.

It is recommended to make the note on return mandatory and to show it in the header of the open task while it is not closed.

Limitation: these are static mockups, the behavior (focus, `Esc`, draft, sending) was not run; how the server answers acceptance with open tickets was not checked.

The owner's decisions are needed — five items in `FollowUp`.

Product code and live boards were not changed.

## FAILED

- On the first screenshots the buttons `Cancel`, `Discard`, `Close` looked disabled, and the ticket counter (3) did not match the tree (2 cards). Both mockup defects are fixed, the screenshots redone and looked through.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **What is now in the header of an open task.** On the left the title with the number and a row: state chip, external number, "in state … · created …", chain of clients ([TaskDetail.tsx:198-216](../../../../gray-factory-mcp/board/src/components/TaskDetail.tsx)). On the right `Tree | Kanban` and `Full screen` (there too, from 217). Below across the full width the ticket counters (from 246), then the links and the description collapsed to three lines (line 293; [TaskContent.tsx](../../../../gray-factory-mcp/board/src/components/TaskContent.tsx); [styles.css:161](../../../../gray-factory-mcp/board/src/styles.css)). There are no decision buttons. The header border is age, `DONE` has another background (`styles.css:131-132`).
- **Where there is room.** At 1024 the header takes about 920 px (now-1024-tree.png (now-1024-tree.png), there still without a description). There is free space to the right of the counters, but the row with them wraps with a large number of icons, so the buttons need their own row between `d-stats` and the description: its position does not depend on the description length. In the mockup it adds about 52 px to the header height, the open form — about 85 px more (a-1024.png (a-1024.png)). In full screen (now-1920-full-tree.png (now-1920-full-tree.png), wide-1920.png (wide-1920.png)) the place is the same; the header there is limited to half the height with scrolling (`styles.css:178`).
- **Variants.**

| Variant | What it is | For | Against | Screenshots |
|---|---|---|---|---|
| A (I recommend) | a row in the header, confirmation and form in place | no windows; visible in full screen too; accepting — 2 presses | the header is taller | 1024 (a-1024.png), 1920 (a-1920.png) |
| B | buttons next to `Full screen`, windows | the header does not grow | at 1024 they take room from a long title, stand next to the view switches; two windows | 1024 (b-1024.png), 1920 (b-1920.png) |
| C | one `Review…` button and a window | the hardest to accept by accident | an extra step always; the window covers the ticket tree | 1024 (c-1024.png), 1920 (c-1920.png) |

- **States of variant A** (all at 1024):

| State | Behavior | Screenshot |
|---|---|---|
| `IN_REVIEW` | `Accept` and `Return with a note` | s-review (s-review-1024.png) |
| Confirmation | `Cancel` in the place of `Accept`, next to it `Yes, accept #24`; focus on `Cancel` | s-confirm (s-confirm-1024.png) |
| Empty form | sending disabled, the reason in words | s-empty (s-empty-1024.png) |
| Filled form | `Return to the lead`, `Cancel` | s-filled (s-filled-1024.png) |
| Sending | everything locked | s-sending (s-sending-1024.png) |
| Refusal: the lead changed the state; no response from the host | a message; the note is kept, it can be copied | s-refused (s-refused-1024.png) |
| Accepted | the `DONE` look, a row "Accepted" | s-accepted (s-accepted-1024.png) |
| Returned, then under review again | a block with the note | s-returned (s-returned-1024.png) |
| Open tickets | `Accept` disabled and the tickets named, return is possible | s-open (s-open-1024.png) |
| Not `IN_REVIEW` | no buttons, the header as today | s-other (s-other-1024.png) |

- **Protection from an accidental press** (table (protect-1024.png)). A second press — without a new layer. A window is more noticeable, but covers the board and needs its own focus and `Esc`. A deferred undo does not fit: while the write is postponed, a closed tab loses it (or there is no undo any more), and the lead may change the state. The finality of `DONE` is taken from the ticket statement.
- **Difference not only by color, taken colors.** `Accept` — fill and a tick, `Return with a note` — outline and a back arrow, the captions differ. Only the turquoise accent of the board and neutral colors are used; there is no red, yellow or new borders on cards (`styles.css:6`, `102-108`, `191-194`).
- **Draft under polling.** A poll every 5 seconds ([App.tsx:55](../../../../gray-factory-mcp/board/src/App.tsx)) does not recreate the header, but switching to another task does: `key={task.id}` ([TaskDetail.tsx:111](../../../../gray-factory-mcp/board/src/components/TaskDetail.tsx)). So the draft has to be kept higher, by task number, and the form not hidden when the state has left `IN_REVIEW` (a conclusion from reading the code).
- **Components variant A will touch** (in `board/src/`):
  - `components/TaskDetail.tsx` — inserting the decision row; `Esc` first closes the confirmation or form and only then leaves full screen (now the handler is in lines 71-78).
  - a new `components/ReviewBar.tsx` — buttons, confirmation, form, messages, note block.
  - `App.tsx` — drafts per task, the write call, immediate rereading of the board after the response.
  - `api.ts` — the write request; the comment "the host answers `GET /api/board` and nothing else" (line 3) has to be fixed.
  - `model.ts` — the note field and the refusal response; `T0166` determines their composition.
  - `styles.css` — styles of the decision row.

## INCONCLUSIVE

- **Acceptance with open tickets.** Whether the server will reject it was not checked (the core is outside `ReadAllowlist`). A disabled `Accept` is a proposal for the page; `T0166` should determine the rule on the server.
- **How to caption the owner's action in the chain of clients.** Depends on what `T0166` marks the record with; `ClientTrail` will show what comes in `lastMovedByClient`.

## FACTS

### Delivered

[The variants page](../../../DOCS/board-acceptance/variants/index.html) and 19 PNG: three variants and full screen at 1024 and 1920, protection and states at 1024. The explanations on the page are in Russian, the interface captions in English.

### ChecksRun

- Read the requirements, `App.tsx`, `TaskDetail.tsx`, `TaskContent.tsx`, `TaskCard.tsx`, `api.ts`, `model.ts`, `styles.css`; the header was checked against the code at `0a30a7f`, the `now-*.png` screenshots — for width and layout.
- Screenshots were made by headless Edge with its own profile by the script `BUILD/T0167/shots.mjs`; at 1024 and 1920 horizontal page overflow 0, headers, rows, windows and buttons cut off by width 0.
- The PNGs were opened and looked through: the text is readable, nothing cut off found.
- `git status --short` in `gray-factory-mcp` is empty, `HEAD` — `0a30a7f`; Edge processes with profile `BUILD/T0167` after the shooting 0.
- Live boards and `state.db` were not opened.

### EvidenceAndArtifacts

- [index.html](../../../DOCS/board-acceptance/variants/index.html) — all variants and states; the styles are taken from the current `styles.css`, the added ones are marked with a comment.
- The screenshots are listed in the tables of `CONCLUSIVE`.

## JUDGMENT

### LimitsOfAnalysis

- The mockup is static: React components were not built, the ticket tree in it is simplified. Heights are measured on the mockup, not on the real board.
- Full screen is depicted by a block of fixed height. Whether the header with a previous note, the form and an expanded description fits into half the height without scrolling on a low window is `UNCHECKED`.

### IssuesAndRisks

- If between polls the lead takes the task out of `IN_REVIEW` and returns it, checking the state alone will let through acceptance of an unseen version. The page can pass the task's `updatedAt` and reset the confirmation when it changes; `T0166` decides the check on the server.
- A draft in page memory is lost on reload or closing the tab.
- A second press does not protect from someone who presses both buttons without reading.

### FollowUp

The owner's decisions:

1. **Variant.** Recommendation: A.
2. **Protection of `Accept`.** Recommendation: a second press in place, without a window and without a deferred undo.
3. **Whether a note is mandatory on return.** Recommendation: yes — without text the lead will not learn what to fix. Also confirm that this replaces the decision of 14.12 "return without a reason" (the discrepancy is recorded in the [requirements](../../../DOCS/board-acceptance/requirements.md)).
4. **Where the note is visible after sending.** Recommendation: in the header of the open task, only the last one, while the task is not `DONE` and not `CANCELLED`; nothing on the task card.
5. **A task with open tickets.** Recommendation: disable `Accept`, allow return.
