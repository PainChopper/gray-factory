# `T0212` — The task header in full screen in one line

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0212_20261227-0837_CODER_full-screen-header.md`

## Summary

In full screen the task header became one line: at 1366×768 and 1920×1080 its height is 53 px instead of 321 and 297 px, the line legend lies in the lower left corner of the canvas.
The accept and return buttons stand in this line when the window width is from approximately 1260 px; narrower than that — in a second line, and the header is 108 px.
In a narrow window the counters in the line are shown as an icon and a number, the state names are in the tooltip (at a window width from approximately 1560 px the names are visible too).
Outside full screen the look is as before; acceptance and return with an attachment from full screen were checked with an intercepted request, nothing was sent to the server.
Test instance 5189 serves the new build, there are no errors in the console. The changes are not committed.
The Storybook build and three rare acceptance states in full screen were not checked.

## FAILED

- At the end of the work I ran my one-off edit script `BUILD/T0212/edit.py` again with suppressed output. A repeated replacement does not pass its own check and does not write the file; by `git diff` there are no extra changes, `typecheck` and the build were repeated after this.

## BLOCKED

none

## OUT_OF_SCOPE

- none

## IMPLEMENTED

- `TaskDetail.tsx`: in full screen from left to right — the return button, the state icon with a tooltip, number and name (cut with an ellipsis, whole in the tooltip), counters and `cycles`, on the right `Tree` / `Kanban` and `Exit full screen`. Description, dates, client and task links are not drawn. The age border and header color did not change.
- `TaskContent.tsx`: the "description expanded" flag was moved into `TaskDetail`, so the description is not drawn in full screen, and after exit it stays expanded.
- The acceptance line is not remounted on entering and exiting: the draft and attachments are kept. The form and messages open below the line at full width.
- Acceptance confirmation: `Cancel` takes the place of `Accept`, warnings are below the buttons. When the buttons stand in the common line, the caption `Waiting for your review` is hidden: the icon speaks of the state.
- `TicketTreeView.tsx`: in full screen there is no legend strip, the legend lies over the canvas at the bottom left, lets clicks and dragging through; in a narrow window it moves up and does not intersect the zoom panel. `Fit` did not change.
- `TaskDetail.stories.tsx`: the story `FullScreenLongHeader`. Unit tests were not added: only markup and styles changed, and the project tests (`node --test`) check pure functions without DOM; behavior was checked in headless Edge.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/` (by default data `b5180`, `?data=b5182` — there task #69 is in `IN_REVIEW`), process 47520, build `BUILD/T0212/dist` (`index-B8d5z6v4.js`). The former process 38616 was stopped after verifying the command line (LEAD's permission in the ticket).
- Log: `RUNLOGS/T0212_20261227-0845_CODER_full-screen-header_log.txt`.
- Screenshots before and after: `RUNLOGS/T0212_before_*.png` and `RUNLOGS/T0212_after_*.png`. The main pair is `T0212_before_1366_full_tree.png` and `T0212_after_1366_full_tree.png`.

Header height, px:

| Window | Outside full screen, before and after | Full screen before | Full screen after | With return form before and after |
| --- | --- | --- | --- | --- |
| 1920×1080 | 297 | 297 | 53 | 441 → 252 |
| 1366×768 | 321 | 321 | 53 | 465 → 252 |
| 1000×700 | 345 | 336 | 108 | 489 → 252 |

Measurements were made on a copy of the `b5186` snapshot: task #10 was moved to `IN_REVIEW`, a long name and description, two links and all five ticket states were added to it (only the response in the browser changes, files were not touched).

### Files

- `gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskContent.tsx` — changed.
- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed.
- `gray-factory-mcp/board/src/components/TaskDetail.stories.tsx` — changed.
- `gray-factory-mcp/board/src/styles.css` — changed.
- `BUILD/T0212/` — check scripts, builds `dist-before` and `dist`, Edge profiles were created; nothing was deleted.

### ChecksRun

- `typecheck` — exit 0; `npm test` — 107 of 107; build — successful; `git diff --check` — exit 0 (only Git warnings about replacing LF with CRLF).
- `verify.mjs` on test instance 5189, headless Edge, real mouse and key events: `failed 0`, no console errors. Checked:
  - widths 1000–1920 px: name, counters and toggle in one line, nothing overlaps; 900, 700 and 600 px without overlaps;
  - entering and exiting by button and `Esc`; a collapsed and an expanded description come back as they were;
  - a card under the legend opens by double click and drags; in `Kanban` there is no legend;
  - acceptance: `Cancel` under the cursor after `Accept`, `Esc` first closes the confirmation or the form;
  - return with a note and a file: the draft survives exit and entry, the request contains the note and the file;
  - the button to return to the previous task and the `cycles` button;
  - task #69 from `b5182`, which really awaits acceptance.
- `shots.mjs` on builds `c83ce22` and the new one, outside full screen: `page_tree` and `page_kanban` are byte-identical at three sizes; the screenshot after exit at 1920 too, at 1366 and 1000 the difference is no more than 2 of 255 color levels.
- Screenshots 1920, 1366, 1000 and 600 px (tree, columns, form, confirmation, `cycles`) were looked through selectively, not all.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: in full screen the server refusal message, the saved note after a task state change and the "Accepted" line were not reproduced. The first two by the styles take a separate line at full width.
- `UNCHECKED`: Storybook was not launched or built (it writes outside the allowed folders); the story passed only `typecheck`.
- `UNCHECKED`: `Ctrl+V` pasting and dragging a file into the form were not repeated, the file was attached through the selection field.
- Scrolling inside an expanded description after exiting full screen starts from the top: the description block is drawn anew.
- The traversal order with the `Tab` key in full screen does not match the visible one: first `Tree` / `Kanban` and exit, then `cycles` and acceptance. The markup order was left as before so that the acceptance form is not rearranged.
- The legend, like the zoom panel, may cover part of the cards after `Fit`.

### FollowUp

- `LEAD`: show the owner test instance 5189; a commit is on his command.
