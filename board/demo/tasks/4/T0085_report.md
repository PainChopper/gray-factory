# `T0085` — Task link tree, 8 color state icons and clickable `Txxxx` in the viewer

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0085_20261215-0128_CODER_board-task-tree-ui.md`

## Summary

- In `board/src/model.ts` the types `TicketLink` (`from`, `to`, `strength`, `direction`, `sections`), `ItemState`, `ALL_STATES` and the field `links: TicketLink[]` in `BoardSnapshot` were added by the `T0084` contract with a safe fallback `snapshot?.links ?? []`.
- The canonical `StateIcon` component was implemented with all 8 approved color SVG icons from `DOCS/board/task-view/index.html` and a lively emerald styling of finished `DONE` cards (without the 2px age border); introduced into `StatePill`, `DoneFlag`, `TaskCard`, `KanbanCard`, `TaskLane`, `TicketKanban`, `TicketDialog` and the link tree.
- An own layered layout module `board/src/layout/ticketLayout.ts` (`0` new npm packages) was created behind the isolated interface `layoutTicketGraph` with transitive reduction, classification of cross (`cross`) and cycle (`cycle`) edges, barycentric ordering with transposition polishing, 3-column packing of wide fans (`5+` children), manual collapsing of self-contained `DONE` sub-branches (no auto-collapse by default) and the structural key `computeLayoutStructuralKey` for protection from jumps on the 5-second auto-update.
- The `TicketTreeView.tsx` component was implemented (a light Pan/Zoom viewport with `− / 100% / + / Fit` buttons, wheel zoom and background dragging, a task root card with counters of states, merges and cycles, branch path highlighting on hover, fixed-width cards with `line-clamp: 2`, external chips of cross-task links and a button for manual collapsing of a `DONE` sub-branch) and a `Tree | Kanban` mode switch (default `Tree`) in `TaskDetail.tsx`.
- An own remark AST plugin `board/src/markdown/remarkTicketLinks.ts` (`0` new npm packages) was implemented for clickable `Txxxx` in `Markdown.tsx` (does not touch fenced code blocks and ordinary links, opens the `Report` tab for paths `.../OUT/..._report.md`) and a navigation history stack in `App.tsx` and `TicketDialog.tsx` (`← Back`, `Alt+←`, breadcrumbs, a `Depends on` / `Referenced by` strip, keeping `fullScreen` on transitions).
- Storybook stories were added and updated (`StateIcon.stories.tsx`, `TicketTreeView.stories.tsx`, `TicketDialog.stories.tsx`).
- All checks passed with `exit=0`: `tsc --noEmit` (TypeScript 6.0.3), `vite build` (bundle in `src/GrayFactory.Board/wwwroot/`), `storybook build`, `dotnet test` (`319` tests) and behavioral checks of the layout algorithm and the remark plugin; `board/package.json`, `board/package-lock.json` and .NET files were not changed.
- During the implementation, found and removed before the final check: the initial `collapsibleMap` logic allowed collapsing an intermediate `DONE` node leading into an active merge node (`T0003 → T0005`); a check that the outgoing edges of the `DONE` sub-branch are closed was added.

## FAILED

- On the first run of the behavioral check of `layoutTicketGraph` it turned out that the rule for computing the collapsible `DONE` sub-branch (only by incoming parents) allowed collapsing the intermediate `DONE` node `T0003`, which has an outgoing cross link into the unfinished node `T0005`, temporarily hiding that link. In `board/src/layout/ticketLayout.ts` a check that the outgoing forward edges of the sub-branch are closed (`fullDirectChildren`) was added, after which a repeated check confirmed that only self-contained `DONE` sub-branches are collapsed, without breaking active paths.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Data model (`board/src/model.ts`):**
  - Added `ALL_STATES`, `ItemState`, `LinkStrength`, `LinkDirection`, `TicketLink` and the property `links: TicketLink[]` in `BoardSnapshot` exactly matching the `T0084` JSON contract (`from`, `to`, `strength`, `direction`, `sections`). In `App.tsx` and components a safe fallback `links ?? []` is provided.
- **Canonical 8 color SVG icons and the `DONE` style (`StateIcon.tsx`, `StatePill.tsx`, `DoneFlag.tsx`, `TaskCard.tsx`, `KanbanCard.tsx`, `styles.css`):**
  - Into `board/src/components/StateIcon.tsx` the exact SVG paths and colors of all 8 approved states (`NEW`, `IN_PROGRESS`, `IN_REVIEW`, `PAUSED`, `BLOCKED`, `DONE`, `REJECTED`, `CANCELLED`) were carried over from `DOCS/board/task-view/index.html`.
  - In `StatePill.tsx` `StateIcon` was embedded and the chip palette updated (`TaskLane`, `TicketKanban`, `TicketCard`, `TaskDetail`, `TicketDialog` got color icons automatically).
  - In `TaskCard.tsx` and `KanbanCard.tsx` the display of the old black-and-white flag was replaced with `<StateIcon>` for all states; `DoneFlag.tsx` was switched to `<StateIcon state="DONE" />`.
  - In `board/src/styles.css` state tokens were updated and a lively emerald styling `.card[data-st="DONE"]` / `.node-card[data-st="DONE"]` with a thin border and a left accent `#2ee8a5` without the 2px age border was added, as well as pink and slate styles with strike-through for `REJECTED` and `CANCELLED`.
- **Own layered layout (`board/src/layout/ticketLayout.ts`):**
  - An isolated interface `layoutTicketGraph(inputNodes, inputEdges, options): TicketLayoutResult` without third-party dependencies, ready for a single-file replacement of the engine with `@dagrejs/dagre`.
  - It does scoping of edges by the task's tickets, marking of counter/cycle links (`direction === 'forward'` or `fromNum >= toNum`), transitive reduction by `direction === 'back'`, choice of the main parent (`strong` takes priority over `weak`, then the nearest rank and the higher number) with marking the other direct parents as `cross` (amber dashed), placement of ranks with slack loosening, insertion of dummy nodes, barycentric passes with transposition polishing and symmetric alignment by `X`.
  - 3-column multi-row packing of wide fans (`5+` single-parent children on one layer, including a fan from the task root) with a comb bus without card crossing was implemented.
  - Manual collapsing of self-contained `DONE` sub-branches was implemented (`collapsedBranchRoots` is empty by default — no auto-collapse).
  - `computeLayoutStructuralKey` was implemented for caching the layout without node jumps on the 5-second auto-update.
- **Task link tree and mode switch (`TicketTreeView.tsx`, `TaskDetail.tsx`):**
  - In `TicketTreeView.tsx` a Pan/Zoom viewport (background dragging, mouse wheel around the cursor with `passive: false`, `−`, `100%`, `+`, `Fit` buttons; auto-fit only on `task.id` change), a task root card with state counters and clickable merge/cycle counters, a legend and a toggle of transitive links, fixed-size ticket cards (`220×132 px`, `line-clamp: 2`), branch path highlighting on hover, a button for manual collapsing of a `DONE` sub-branch (`▾ −N DONE` / `▸ +N DONE`) and clickable chips of cross-task links were implemented.
  - In `TaskDetail.tsx` a `Tree | Kanban` switch was added (default `Tree`) with full preservation of the `TicketKanban` kanban (`T0078`).
- **Clickable `Txxxx` in the viewer and transition history (`remarkTicketLinks.ts`, `Markdown.tsx`, `TicketDialog.tsx`, `App.tsx`):**
  - In `board/src/markdown/remarkTicketLinks.ts` a compact remark AST plugin (`0` npm packages) was written that processes `text` and `inlineCode`, skips `code`, `link`, `linkReference`, `definition`, `html`, ignores self-references and unknown numbers and sets `?tab=report` for `.../OUT/..._report.md` paths.
  - In `Markdown.tsx` the plugin and a safe `urlTransform` were connected (passes strictly `ticket://Txxxx?tab=ticket|report`, hands everything else to `defaultUrlTransform`), rendering valid links as a `.tlink` chip with `<StateIcon>` and a tooltip.
  - In `App.tsx` an atomic history stack `{ stack, index }` was introduced and `key={openedTicket.ticketId}` was removed from `<TicketDialog>`, thanks to which the `fullScreen` mode is kept when following `Txxxx`.
  - In `TicketDialog.tsx` a navigation panel (`← Back`, hotkey `Alt+←`, breadcrumbs of the last 5 steps), a strip of direct links `Depends on` / `Referenced by` and a body scroll reset on ticket/tab change were added.
- **Storybook (`StateIcon.stories.tsx`, `TicketTreeView.stories.tsx`, `TicketDialog.stories.tsx`, `TaskCard.stories.tsx`):**
  - Stories were added for all 8 icons and chips (`StateIcon`), for the link tree (`CleanTree`, `MergesAndCycle`, `WideFanWrapped`, `EmptyTask`) and the interactive story `InteractiveLinksAndHistory` in `TicketDialog.stories.tsx`.

## FACTS

### Delivered

- The board model was updated, 8 canonical SVG icons and the `DONE` style introduced, the layered layout, the link tree component with Pan/Zoom and a `Tree | Kanban` switch, clickable `Txxxx` with "Back" history and new Storybook stories were implemented in `../gray-factory-mcp/board/src/`.
- The current production board bundle was built into `../gray-factory-mcp/src/GrayFactory.Board/wwwroot/` and the static Storybook into `../gray-factory-mcp/board/storybook-static/` (both directories are ignored by git).

### Files

- `../gray-factory-mcp/board/src/model.ts` — changed (`ALL_STATES`, `ItemState`, `LinkStrength`, `LinkDirection`, `TicketLink`, the `links` field in `BoardSnapshot` added).
- `../gray-factory-mcp/board/src/components/StateIcon.tsx` — created (8 canonical color SVG state icons and the `STATE_META` metadata).
- `../gray-factory-mcp/board/src/components/DoneFlag.tsx` — changed (switched to `<StateIcon state="DONE" />`).
- `../gray-factory-mcp/board/src/components/StatePill.tsx` — changed (a color `<StateIcon>` added inside the chip).
- `../gray-factory-mcp/board/src/components/TaskCard.tsx` — changed (`<StateIcon>` added for all task states instead of only `DoneFlag`).
- `../gray-factory-mcp/board/src/components/KanbanCard.tsx` — changed (`<StateIcon>` added for all ticket states instead of only `DoneFlag`).
- `../gray-factory-mcp/board/src/layout/ticketLayout.ts` — created (the layered layout `layoutTicketGraph`, transitive reduction, cycles, 3-column fan packing, manual collapsing of `DONE` sub-branches, `computeLayoutStructuralKey`).
- `../gray-factory-mcp/board/src/components/TicketTreeView.tsx` — created (the task link tree, task root, Pan/Zoom, path highlighting, manual collapsing of `DONE` branches, external chips).
- `../gray-factory-mcp/board/src/components/TaskDetail.tsx` — changed (the `Tree | Kanban` switch, default `Tree`).
- `../gray-factory-mcp/board/src/markdown/remarkTicketLinks.ts` — created (the remark AST plugin of clickable `Txxxx` without new packages).
- `../gray-factory-mcp/board/src/components/Markdown.tsx` — changed (connecting `remarkTicketLinks`, a safe `urlTransform`, rendering of `.tlink` chips with `<StateIcon>`).
- `../gray-factory-mcp/board/src/components/TicketDialog.tsx` — changed (the `← Back` + `Alt+←` + breadcrumbs panel, the `Depends on` / `Referenced by` strip, scroll reset, passing clickable `Txxxx` into `Markdown`).
- `../gray-factory-mcp/board/src/App.tsx` — changed (the navigation history stack, passing `links` and `ticketsByNumber`, `key={openedTicket.ticketId}` removed from `<TicketDialog>` to keep `fullScreen`).
- `../gray-factory-mcp/board/src/styles.css` — changed (tokens of 8 states, lively `DONE` without the 2px age border, styles of the switch, tree, Pan/Zoom, breadcrumbs, link strip and `.tlink`).
- `../gray-factory-mcp/board/src/components/StateIcon.stories.tsx` — created (stories of all 8 icons and chips).
- `../gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx` — created (stories `CleanTree`, `MergesAndCycle`, `WideFanWrapped`, `EmptyTask`).
- `../gray-factory-mcp/board/src/components/TicketDialog.stories.tsx` — changed (an interactive story `InteractiveLinksAndHistory` added).
- `../gray-factory-mcp/board/src/components/TaskCard.stories.tsx` — changed (the comment on the `Done` story updated).

### ChecksRun

- A behavioral check of `ticketLayout.ts` and `remarkTicketLinks.ts` under Node.js `v24.21.0` (`node --input-type=module -e "..."`) → `exit=0` (`ALL_CHECKS_PASSED`): transitive reduction, cross and cycle links, the absence of auto-collapse by default, manual collapsing of self-contained `DONE` sub-branches without breaking active paths, 3-column packing of a fan of 7 children with `0` rectangle crossings, stability of `computeLayoutStructuralKey` and the AST transformation of `remarkTicketLinks` (including `?tab=report`, skipping fenced code blocks, ordinary links, self-references and unknown numbers) were checked.
- `npm --prefix gray-factory-mcp\board run typecheck` (`tsc --noEmit`, TypeScript 6.0.3) → `exit=0`, `0` errors.
- `npm --prefix gray-factory-mcp\board run build` (`tsc --noEmit && vite build`, Vite 8.4.3) → `exit=0`, `285 modules transformed`, `index-BfkeiNPj.js 430.32 kB (gzip 132.43 kB)`, `index-Cs8Z560z.css 18.13 kB (gzip 4.69 kB)`.
- `npm --prefix gray-factory-mcp\board run build-storybook` (Storybook 11.0.5) → `exit=0`, `327 modules transformed`, `Storybook build completed successfully` (`storybook-static/` is ignored by git).
- `git -C gray-factory-mcp diff board/package.json board/package-lock.json` → `exit=0`, output empty (dependencies not changed).
- `git -C gray-factory-mcp status --short` → `exit=0`, new changes only in `board/src/` (plus the previously made `T0084` edits in `src/GrayFactory.Board/` and `tests/GrayFactory.Board.Tests/`).
- `$env:NUGET_PACKAGES='runtime/BUILD/nuget/'; dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` → `exit=0`, all `319` tests passed (`Hook.Tests`: 21, `Tracking.Tests`: 158, `Board.Tests`: 60, `Server.Tests`: 80).

## JUDGMENT

### IssuesAndRisks

- Live rendering in a browser (visual check of interactive Pan/Zoom, clicks on `Txxxx` and Storybook in a browser window) was not done within this ticket (`UNCHECKED` in the browser; the build, types and logical invariants of the layout/AST plugin were checked).
- Node cards in `TicketTreeView` have a fixed size of `220×132 px` with `line-clamp: 2`; if a ticket has a merge, a cycle, a collapse button and two external chips all at once, the bottom line `.n-badges` may wrap into two lines and with a very long `outcome` slightly squeeze the text (external chips are limited to 2 + `+N ext`).
- In the Storybook build there is a standard Vite warning about the chunk size `iframe-*.js > 500 kB` (an internal Storybook chunk, like in previous builds).

### FollowUp

- `TESTER` / `REVIEWER`: visual and interactive check of the board (switching `Tree | Kanban`, 8 icons and the `DONE` style, 3-column packing of fans, manual collapsing of `DONE` branches, Pan/Zoom, clickable `Txxxx`, `← Back` / `Alt+←`, keeping `fullScreen`) on a live `GrayFactory.Board` and in Storybook, as well as a code review of `T0085`.
