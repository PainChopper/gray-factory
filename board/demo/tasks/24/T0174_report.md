# `T0174` — Board: scroll to the task after a click on a card

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0174_20261223-0412_CODER_board-scroll-to-task.md`

## Summary

A click on a card, a repeated click, `Enter` and space now scroll the page so that the task header stands at the top of the window; a poll, a link jump and `← #N` do not move the page.

Scrolling alone was not enough: for a task with little content the page is too short (1024×768: the top of the header stayed at 536 px, the form's send button — at 956 px). One CSS rule was added: the panel of the selected task is not lower than the window. A visible consequence is empty space inside the panel under a short task.

At 1024×768 and 1920×1080 the form with two attachments fits together with the send button (420 px from the top of the window).

The test instance `http://127.0.0.1:5188/` serves the new page, PID `6180` is the same. The owner needs to refresh the tab. There is no commit.

The test instance database changed during the ticket not by me: the owner returned task #5 from the board with a screenshot. It is in `IN_PROGRESS`, the file is in `BUILD/T0172/runtime/MAIL/LEAD/IN/`.

## FAILED

- The first "before the fix" build through `npm exec -c` did not find `vite` (code 1), the check script failed on a missing folder. Built by running `vite.js` from `node_modules` directly.
- Two runs of the check script broke off on errors of the script itself: card #4 was hidden by the lane scroll; on the old page the form button lay beyond the window edge, and the form did not open. The first is fixed. The second does not arise on the new page, so the "before the fix" run breaks off at the form and contains no 1920×1080 measurements.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `board/src/App.tsx`: `selectTask` counts clicks on cards, after each `.d-head` is scrolled to the top of the window (`scrollIntoView`, without smoothness, so `prefers-reduced-motion` is not needed). Link jumps do not touch this counter.
- `board/src/styles.css`: `.under:not(.full):has(>.d-head){min-height:100vh}` — so that the header of a short task can be brought up to the top.

## FACTS

### Delivered

- The new page in `BUILD/T0172/board/wwwroot/`: `assets/index-BYWn83D8.js` and `assets/index-Dq1bCWAE.css` added, `index.html` replaced last, the old `assets/` in place.

### Files

- `gray-factory-mcp/board/src/App.tsx`, `gray-factory-mcp/board/src/styles.css` — changed (both already had uncommitted edits of earlier tickets, they are not touched).
- [scroll.mjs](../../../BUILD/T0174/scroll.mjs) — the scroll check; [before the fix](../../../BUILD/T0174/scroll-before.log), [scroll only, without the CSS rule](../../../BUILD/T0174/scroll-no-minheight.log), [after](../../../BUILD/T0174/scroll-after.log).
- form-1024.png (form-1024.png), card-1920.png (card-1920.png) — the look after a click.

### ChecksRun

- Before the fix, window 1024×768: after a click the top of the header is at 864 px, the buttons at 1000 px, the page is not scrolled.
- `npm run typecheck`, `npm test` (61 of 61), Vite build with `--outDir BUILD/T0174/dist` — code 0: [typecheck](../../../BUILD/T0174/typecheck.log), [test](../../../BUILD/T0174/test.log), [vite](../../../BUILD/T0174/vite.log).
- `scroll.mjs` on the new page, port 5189, a trial database, 1024×768 and 1920×1080 — 0 failures: the header at 0 px after a click and a repeated click (tasks 1–4, 7, 9) and after `Enter` and space; for tasks in `IN_REVIEW` both buttons are visible; after a manual scroll two or more polls did not move the page; a link jump and `← #N` did not change the position.
- A copy of `T0173/check.mjs` on the new page — 0 failures: [log](../../../BUILD/T0174/check.log).
- The test instance serves `index.html` and the new `assets/`, byte for byte equal to the build; PID `6180` listens.
- Hashes of the test instance `runtime/`: `state.db` changed and a return file of task #5 appeared (`lastMovedByClient` = `owner`). My own checks went only on 5189 with a database in `BUILD/T0174/`.
- `git status --short` by the list of files is the same as before the fix. My host and Edge are stopped, ports 5189 and 9372 are free.

## JUDGMENT

### IssuesAndRisks

- The ticket did not name the CSS rule directly: if the empty space under a short task bothers, it can be removed, then for short tasks the header will stay below the top of the window.
- Storybook was not rebuilt and not looked at; the rule applies to stories with the task panel too.
- Full screen after the fix was not checked separately; the rule excludes it by the selector.

### FollowUp

- `LEAD`: sort out the return of task #5 on the test instance and ask the owner to refresh the tab.
