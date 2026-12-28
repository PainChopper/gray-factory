# `T0180` — Board: a translucent button for returning to the cards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0180_20261223-1310_CODER_board-back-to-cards-button.md`

## Summary

The `↑ Back to cards?` button is made: the mouse lingers at the top edge, the button fades in translucent, solid when pressed, released on it returns the page to where it was before the click on a card, the mouse moved away puts it out.
`typecheck`, tests (64 of 64), the Vite build and checks with real mouse events in headless Edge at widths 1024, 1920 and 681 passed.
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `54812`, the task with a big tree is `#10`.
Changes are only in `board/src/`, there is no commit.
A limitation at width 681: the button placed in the center covers `Tree` and `Kanban` in the task header; this is how the "otherwise in the center" behavior sets it.
Some runs in Edge gave failures because of the check itself (mouse event delay, script errors); after fixing the script there are no failures.

## FAILED

- First run with nine Edges at once: at 1920 two failures on the appearance time of the button; at 681 the script did not find a card standing beyond the side edge of the row of columns. The script scrolls the row to the card, runs go three at a time. [First logs](../../../BUILD/T0180/first-run/).
- At 681 headless Edge delayed mouse events by 5–10 s: the run did not fit into a minute, "with reduced motion the button is immediate" and once "goes out after 4 s" gave a failure. Trace: [rm-681.log](../../../BUILD/T0180/rm-681.log). With background page throttling disabled in Edge the delay did not repeat, the final runs passed. Why the delay showed at 681 is not established. `HYPOTHESIS`: the single failure "goes out after 4 s" was caused by the same delays; in three repeats and the final run it did not repeat.
- My statement in the check "the button covers none of the header buttons" is stricter than the ticket and at 681 did not hold. The check now looks that the button is visible and does not go out while the mouse is moved to it, and writes the covered buttons to the log.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- A separate component `BackToCards`: showing after 0.4 s in the top 32 px not over a button, link or field, when the cards are above the top of the screen; fade-in 0.4 s, catches clicks only after it.
- Pressing — CSS `:active` and `click`; moving the mouse away, including with the button pressed, puts it out without scrolling.
- Mouse leaving above the page: the button fades in and goes out after 4 s.
- Position under the pointer, and if it would cover task header buttons, in the center of the window.
- Not shown in full screen and with the ticket window; layer 8. Listeners and timers are removed on unmount.
- A put-out button has `visibility:hidden` and does not get focus with the `Tab` key.
- With `prefers-reduced-motion` no fade-in and no smooth scrolling.
- `App.tsx`: `selectTask` remembers the scroll before moving to the task.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/`, PID `54812`, exe `BUILD/T0180/board/GrayFactory.Board.exe`, database `BUILD/T0180/runtime/` (a copy of `BUILD/T0179/runtime/`). Start: [start-stand.ps1](../../../BUILD/T0180/start-stand.ps1); stop: `Stop-Process -Id 54812`.
- Shots on the test instance, viewed: appeared — 1024 (shown-1024.png), 1920 (shown-1920.png), 681 (shown-681.png); pressed — 1024 (pressed-1024.png), 1920 (pressed-1920.png), 681 (pressed-681.png).

### Files

- `gray-factory-mcp/board/src/components/BackToCards.tsx` — created.
- `gray-factory-mcp/board/src/App.tsx`, `board/src/styles.css` — changed.
- `BUILD/T0180/` — board publication (`wwwroot` replaced with a fresh build from `dist/`), databases `runtime/` and `runtime-check/`, the check script, logs, shots.

### ChecksRun

- `npm run typecheck`, `npm test`, `vite build --outDir BUILD/T0180/dist` — code 0: [typecheck](../../../BUILD/T0180/typecheck.log), [test](../../../BUILD/T0180/test.log), [vite](../../../BUILD/T0180/vite.log). `dotnet publish -c Release` of the board — code 0: [publish](../../../BUILD/T0180/publish.log).
- A unit test was not added: the behavior is entirely tied to the DOM, and the project tests check only pure modules in `node --test`.
- [check.mjs](../../../BUILD/T0180/check.mjs), port 5189, copy `runtime-check/` with an added link `#2`–`#10` (for the sake of the `← #2` button), windows 1024×768, 1920×1080 and 681×768, 0 failures:
  - states: [1024](../../../BUILD/T0180/check-states-1024.log), [1920](../../../BUILD/T0180/check-states-1920.log), [681](../../../BUILD/T0180/check-states-681.log) — return to 150 px and to 0, solid color, moving away without scrolling, leaving above the page and 4 s, reduced motion;
  - header: [1024](../../../BUILD/T0180/check-header-1024.log), [1920](../../../BUILD/T0180/check-header-1920.log), [681](../../../BUILD/T0180/check-header-681.log) — on the way to `← #2`, `Tree`, `Kanban`, `Full screen`, `Accept`, `Return with a note` there is no button, the click arrives (for `Accept` and `Return with a note` the click was intercepted, no record was made);
  - not shown: [1024](../../../BUILD/T0180/check-hidden-1024.log), [1920](../../../BUILD/T0180/check-hidden-1920.log), [681](../../../BUILD/T0180/check-hidden-681.log) — cards visible, wheel and dragging over the tree, a quick pass along the edge, below 32 px, full screen (in the header logs), ticket window; two board polls do not put out or shift the button.
- Test instance 5188, serves `index-DpSV66MA.js` from this build: [1024](../../../BUILD/T0180/check-stand-1024.log), [1920](../../../BUILD/T0180/check-stand-1920.log), [681](../../../BUILD/T0180/check-stand-681.log) — 0 failures.
- The files of `BUILD/T0179/runtime/` after the work match by SHA-256.
- The check host 5189 is stopped; 5180, 5182, 5186 are listening.
- `git status --short`: only three files in `board/src/`.

## JUDGMENT

### IssuesAndRisks

- At 681 (the width of the owner's browser pane) stopping the mouse at the edge above the header may bring up the button in the center over `Tree` and `Kanban`. On the way to `Tree` and `Kanban` themselves it does not appear, but while it is visible, a click on the covered spot after the fade-in will go to it and return to the cards. Moving the mouse off the button puts it out.
- `UNCHECKED`: the feel with a live mouse and a real exit of the pointer above the page (imitated in the check), the owner's Browser pane.

### FollowUp

- `LEAD`: give the owner `http://127.0.0.1:5188/`, name the limitation at 681; after the check stop PID `54812`.
