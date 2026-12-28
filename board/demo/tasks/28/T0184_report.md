# `T0184` — Board: three bugs of client indicators are fixed

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0184_20261224-0922_CODER_client-indicator-bugs.md`

## Summary

All three bugs are fixed: the false session change mark, `Esc` with a tooltip opened with the mouse, and the tooltip beyond the left edge of a narrow window.
Before the fix all three were reproduced in headless Edge (bug 2 — in full screen), after the fix they do not reproduce; `typecheck`, tests (65 of 65) and the Vite build passed.
In the ticket window it was not possible to get to bug 2 with the mouse: the window covers the icons, and the tooltip closes by itself; `Esc` was checked there only with an artificial mouse event.
In a 240 px window the tooltip after the fix protrudes beyond the right edge by 2 px.
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `60964`. No commit.

## FAILED

- Opening the ticket window with a tooltip opened by the mouse: cursor on the icon, `Enter` on a focused card. The window opened, but the tooltip closed by itself (the same before and after the fix). So hovering over an icon under the window was performed with a `mouseover` event from a script. With it, on the old page the first `Esc` closed the window while the tooltip stayed; on the new one the first `Esc` closes the tooltip, the second — the window.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/components/ClientIndicator.tsx`, `updatePosition`: in a window narrower than the tooltip with two margins it does not fit — at 240 px the right edge is at 242 px. The ticket required only the left margin. If needed, limit the width of `.cli-tooltip` in `styles.css`.

## IMPLEMENTED

- `clientActivity.ts`: only points with a known client go into the session count. An old task no longer gets the dot and the `Different sessions of …` line; a task with two sessions of one client gets them, as before.
- `ClientIndicator.tsx`: while the tooltip is open, `keydown` is intercepted on `window` in the capture phase: the first `Esc` closes only it. The old `onKeyDown` on the icon is removed.
- `ClientIndicator.tsx`: the left margin is not less than 12 px (240 px: was −27, became 12; 1024 px: 385 before and after).
- `ClientIndicator.tsx`: the effect depends on `activity.leadClient`, not on `leadMeta`, which is created on every render.
- `clientActivity.test.ts`: a test for bug 1.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/`, PID `60964`, exe `BUILD/T0184/board/GrayFactory.Board.exe`, database `BUILD/T0184/runtime/` (a copy of `BUILD/T0182/runtime/`, the original did not change by SHA-256). Start: [start.ps1](../../../BUILD/T0184/start.ps1); stop: `Stop-Process -Id 60964`.
- Before the start nobody was listening on 5188 (the `T0182` test instance was no longer running), nothing had to be stopped.
- The board in `BUILD/T0184/board/` is a copy of the `BUILD/T0182/board/` publication with a new `wwwroot`, without a repeated `dotnet publish`: `git log` shows no changes in `src/` after that publication.

### Files

- `gray-factory-mcp/board/src/clientActivity.ts` — changed.
- `gray-factory-mcp/board/src/clientActivity.test.ts` — changed.
- `gray-factory-mcp/board/src/components/ClientIndicator.tsx` — changed.
- `BUILD/T0184/` — builds `dist-old/` (before the fix) and `dist/`, the board, databases `runtime/` and `runtime-check/`, scripts, logs.

### ChecksRun

- The new test on the old code fails (`true !== false`): [test-old](../../../BUILD/T0184/test-old.log).
- `npm run typecheck`, `npm test`, `vite build --outDir BUILD/T0184/dist` — code 0: [typecheck](../../../BUILD/T0184/typecheck.log), [test](../../../BUILD/T0184/test.log), [vite](../../../BUILD/T0184/vite.log).
- [check.mjs](../../../BUILD/T0184/check.mjs), headless Edge, port 5189, copy `runtime-check/` with added tasks `#901` (old, the client only in the journal) and `#902` (two sessions of one client): [before](../../../BUILD/T0184/check-before.log) — failures on the three bugs; [after](../../../BUILD/T0184/check-after.log) — 0 failures. A tooltip opened by focus closes on `Esc` before and after; the next `Esc` collapses the panel.
- Test instance 5188 serves `index-BqtdLJB5.js`: [check-stand](../../../BUILD/T0184/check-stand.log).
- The process on 5189 (PID `28136`) is stopped; 5180, 5182, 5186 are listening.

## JUDGMENT

### IssuesAndRisks

- The acceptance form (`Esc` with an open tooltip) was not checked separately: it listens to `window` with the same `TaskDetail` handler as full screen.

### FollowUp

- none
