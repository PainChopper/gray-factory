# `T0097` — Task panel in full screen

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0097_20261215-1552_CODER_board-task-fullscreen.md`

## Summary

Next to `Tree | Kanban` the `Full screen` / `Exit full screen` button was added. It expands the panel of the selected task to the whole browser window and returns it back, in both views.
The tree fits entirely on expansion (like `Fit`), on return the view is computed as on opening a task (`computeInitialView`).
`Esc` collapses the panel; with the ticket window open it closes only the window.
Checks passed: `npm test` (29 of 29), `npm run build`, `dotnet publish` (code 0), `git status` — only paths from the `WriteAllowlist`.
Rework after the return: in the first version the page scroll position was lost (the report's claim "the position is kept" was wrong). Now the position is remembered on expansion and restored on collapse, both by the button and by `Esc`; checked in Storybook on a page taller than the window (with the restore disabled the position falls 427 → 0, with the restore it stays 427).
The browser check was done only on a Storybook story (port 6006, window 1024x768); the expanded panel in the built board from `BUILD/T0097/board/` was not checked (running it was forbidden).
Not checked on a live board: auto-refresh every 5 seconds during expansion and the behavior of `Esc` with an open ticket window (checked by the code, not in the browser).

## FAILED

- First version: the page under the expanded panel "kept the position" only according to my claim, there was no check of it. `position:fixed` takes the panel out of the flow, the page becomes shorter than the window, the browser shifts the scroll (LEAD: `scrollY` 450 → 0 with a window of 1880x930, after exit it stayed 0). Fixed: `TaskDetail` remembers `window.scrollY` on pressing `Full screen` and in `useLayoutEffect` on exit (by button or `Esc`) calls `window.scrollTo`. The panel height does not matter, the saved number is restored.

## BLOCKED

none

## OUT_OF_SCOPE

- Switching `Tree` → `Kanban` → `Tree` recreates `TicketTreeView`, so collapsed branches are reset in the process (the behavior is the same in the ordinary view, not new). To keep them on view change too, `TaskDetail` would have to keep both views mounted or lift the branch state higher.
- Fitting fires only on the transition; if the expanded browser window later changes size, the tree is not re-fitted (`Fit` is needed). The solution is a `ResizeObserver` on `.tree-viewport`, it is outside the ticket.

## IMPLEMENTED

- The button and the state of the expanded panel in `TaskDetail`: captions `Full screen` / `Exit full screen`, `aria-pressed`, a tooltip (`title`). The state is stored in `TaskDetail`, so board polling does not reset it. If the task is no longer in the server response, the expanded view is removed (and does not come back on the next selection).
- The wrapper `<section className="under">` was moved from `App.tsx` inside `TaskDetail`, so that the panel itself gets the class `full`. The markup and classes of the ordinary view are the same. `TicketTreeView` is not recreated on the transition (the same element in the same place), collapsed branches, zoom and offset are kept.
- Styles `.under.full`: `position:fixed; inset:0; z-index:9` (the ticket window `.backdrop` with `z-index:10` opens on top). The tree and the kanban take the remaining height under the panel header; `resize:none` on `.tree-viewport`, in the expanded view the height from `style` does not apply (`flex:1 1 0`). The kanban columns stretch to the whole height, a long column scrolls inside (`.kcol-body`, `max-height:none`).
- The page under the panel does not scroll: for the duration of the expansion `overflow:hidden` on `<html>`, after return the previous value is restored. The scroll position is remembered on expansion and restored via `window.scrollTo` on collapse (fixed during rework; originally the position was lost).
- `Esc`: a listener on `window` in `TaskDetail` only while the panel is expanded and the ticket window is closed. `App` passes `ticketDialogOpen`, so the first `Esc` closes the ticket window, the second collapses the panel.
- `TicketTreeView`: a new property `fullScreen`. On entry — `computeFitView` (like `Fit`, counted as `userAdjusted`), on exit — `computeInitialView`; done in `useLayoutEffect` after the viewport size changes. A tree mounted right in the expanded panel (return from Kanban) also opens fitted entirely.
- Storybook stories `Board/TaskDetail`: `Normal`, `FullScreenTree`, `FullScreenKanban` (with a long `DONE` column), `InTallPage` (a page taller than the window, the panel at the end; reproduces the loss of scroll).

## FACTS

### Delivered

- The working copy with the changes (without commit) and a build for LEAD's check: `BUILD/T0097/board/` (not run).

### Files

- `../gray-factory-mcp/board/src/App.tsx` — changed: `<section className="under">` removed, `ticketDialogOpen` passed.
- `../gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed: button, state, `Esc`, scroll locking, restoring the scroll position, the `section` wrapper.
- `../gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed: the `fullScreen` property, fitting on the transition.
- `../gray-factory-mcp/board/src/components/TaskDetail.stories.tsx` — created.
- `../gray-factory-mcp/board/src/styles.css` — a block of expanded panel rules added after `.mode-btn.active`; existing rules were not changed.
- `../gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — the build result (not in Git).
- `BUILD/T0097/board/` — the result of `dotnet publish`.

### ChecksRun

- `npm --prefix .../board test` → 29 tests, 29 passed, 0 failed.
- `npm --prefix .../board run build` (`tsc --noEmit && vite build`) → code 0, after rework `index-D24wv7jj.js` and `index-Br97imeK.css` (first version: `index-8qdh60i0.js`).
- `dotnet publish .../GrayFactory.Board -c Release -o .../BUILD/T0097/board` (with `NUGET_PACKAGES` = `runtime/BUILD/nuget/`) → code 0; in `BUILD/T0097/board/wwwroot/assets` `index-D24wv7jj.js` / `index-Br97imeK.css` (a repeated publish after rework, the old bundle deleted).
- `git -C .../gray-factory-mcp status --short` → `M board/src/App.tsx`, `M board/src/components/TaskDetail.tsx`, `M board/src/components/TicketTreeView.tsx`, `M board/src/styles.css`, `?? board/src/components/TaskDetail.stories.tsx`. No new packages.
- Browser, story `FullScreenTree` on the running Storybook (port 6006, window 1024x768, was not stopped): panel `0..768`, tree viewport `125..754`, page height 768 (no scroll), zoom 31% (the tree fitted entirely), `<html>` with `overflow:hidden`. `Esc` → class `under`, viewport 560 px, view `scale(0.7)` (as on opening), `overflow` removed. The `Full screen` button → `under full` again, `aria-pressed="true"`, view fitted. Switching to `Kanban` in the expanded panel: the `DONE` column 592 px high with 1463 px content (scrolls inside), the page does not grow.
- Rework, browser, story `InTallPage` (window 1880x930, page 1357 px, panel at the end): reproduction — with `window.scrollTo` temporarily commented out, scroll 427 → on expansion 0 (page 930) → after exit 0. With the restore: 427 → 0 → 427 after `Exit full screen`; then the tree height was changed to 400 px (as when dragging the corner), scroll 267 → `Esc` → 267. The commented line was restored. Again: `npm test` 29 of 29, `npm run build` code 0, `dotnet publish` code 0, `git status` — the same five paths.
- Not checked: collapsed branches in the browser (there are no collapsible `DONE` branches in the test data; keeping them follows from the fact that `TicketTreeView` is not recreated), polling every 5 seconds, `Esc` with an open ticket window, dragging the tree corner before expansion (by the code, the height from `style` is ignored because `flex-basis:0`).

## JUDGMENT

### IssuesAndRisks

- The expanded view and `Esc` over the ticket window were checked by the code and on the story; on the real board from `BUILD/T0097/board/` they should be walked through by hand (5-second polling, the ticket window on top, the tree corner after stretching).
- `overflow:hidden` on `<html>` removes the page scroll bar: it is not visible on the screen under the panel, on return the page does not shift by width.
- Restoring the scroll was checked on the story, not on a live board; LEAD should repeat the scenario (scroll 450, window 930).

### FollowUp

- `LEAD` runs the built board and performs the acceptance from the ticket; if desired — a separate ticket on fitting the tree when the window size changes (`ResizeObserver`).
