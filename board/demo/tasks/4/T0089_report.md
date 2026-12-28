# `T0089` — Initial tree zoom `>= 70%` and positioning of children in `WideFanWrapped`

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0089_20261215-0218_CODER_board-tree-scale-fan-fix.md`

## Summary

In `TicketTreeView.tsx`, the initial view (`computeInitialView` with `scale >= 0.7`, anchored to the top edge `y = 24` and focused on the task root) and the `Fit` button (`computeFitView` for a full overview down to `MIN_SCALE = 0.25`) were separated, keeping the camera on the 5-second auto-refresh.
In `ticketLayout.ts`, post-processing of the layers below packed 3-column fans by the parents' actual coordinates (`packOptimalX`) was added, as well as routing the edges of blocked upper/middle grid nodes through inter-axis vertical channels with a common exit at `belowFanY`.
In `WideFanWrapped`, the children `T0209` and `T0208` are aligned right under `T0207` `(48, 526) -> (48, 712)` and `T0206` `(528, 368) -> (528, 712)` with zero center offset and `0` crossings of edges and cards.
Two failures during the check were fixed: a crossing of a diagonal curve from a non-bottom row with a bypass channel on a synthetic 10-node fan (alignment of all exits was moved out to `belowFanY`) and a `react` resolve error in a temporary `esbuild` script (switched to `format: 'cjs'`).
The `node` geometry checks, `npm run typecheck`, `npm run build`, `npm run build-storybook` and all `356` tests of `dotnet test -c Release` passed with `exit=0`; `package.json`, `package-lock.json` and the `.NET` files were not changed.
Suggestion in `OUT_OF_SCOPE`: add a separate npm script for layout/camera autotests in `board/package.json`.
Next step: a `TESTER` check on the published host (including the live Task #1 and the interactivity of `TicketTreeView` in the browser).

## FAILED

- On the first iteration of the change in `ticketLayout.ts`, in the synthetic scenario `Fan10SevenContinuing` (a 4-row fan, 7 continuing branches), the node `T0509` (row 2, col. 2, `y_bottom = 658`) started a cubic curve right from `658`, crossing the vertical bypass channel of `T0506` (row 1, col. 2, `laneX = 1201.7` down to `belowFanY = 828`). Fixed by unifying the `fanExit`: all nodes of a packed fan go down vertically to the common horizontal `belowFanY = layerY + totalHeight + 12` and only after it curve toward the child layer.
- When adding the import of `TicketTreeView.tsx` to the node check script, the `data:text/javascript` loader could not resolve the bare specifier `react` (`ERR_UNSUPPORTED_RESOLVE_REQUEST`). Fixed in the check script by switching to `esbuild` bundling in `format: 'cjs'` with a local `require`.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/package.json` lacks a built-in command for running unit/geometry JS/TS tests for `ticketLayout.ts` and `TicketTreeView.tsx` (editing `package.json` is not part of `T0089`). It is suggested to open a separate ticket to hook up `node --test` (or `vitest`) in `board/package.json`, so that regression checks of the layout and camera transform run with a standard project command.

## IMPLEMENTED

- **`board/src/components/TicketTreeView.tsx`:**
  - Introduced the pure functions `computeInitialView` (`INITIAL_MIN_SCALE = 0.7`) and `computeFitView` (`MIN_SCALE = 0.25`) based on a common calculation `computeTreeViewTransform` (accounting for `VIEW_PAD = 24`).
  - `computeInitialView` limits the initial scale to the range `[0.7, 1]`, fixes the top position `y = 24` and, when the width of the scaled graph is larger than the viewport, centers on `rootBottomX * scale` (`viewportWidth / 2 - rootBottomX * scale`), and when it is smaller, on the center of the graph.
  - `useLayoutEffect` calls `fitInitialView` on mount and on change of `task.id`; the `Fit` button calls `fitToViewport` (fitting the whole tree down to `0.25`) and sets `userAdjustedViewRef.current = true`, so that the subsequent 5-second auto-refresh (including a change of `rootHeight` or of the graph size) does not reset the camera back to the initial zoom.
- **`board/src/layout/ticketLayout.ts`:**
  - Added a linear algorithm of optimal 1D packing `packOptimalX` (Pool Adjacent Violators), minimizing the sum of squared offsets from the target X positions while keeping the intervals `gapX` / `DUMMY_GAP`.
  - Grid parameters were added to `FanGroup` (`colCardW`, `gridW`, `gridStartX`, `extraRightW`). After `fanGroups` are determined, a pass is made from the topmost layer with a fan (`firstFanRank`) to `maxRank`: for each lower layer, nodes are re-sorted by the actual coordinates of the parents' exits `getExitAnchorX` (including the dummy nodes of transitive edges) and packed by `packOptimalX` directly under their parents.
  - For fan nodes in a non-last row of a column that have a fan card below them in the same column and have outgoing edges downward, non-crossing vertical bypass channels `bypassLaneRelX` are computed in the inter-axis gap `FAN_GAP_X = 20` (or to the right of the last column, accounting for `extraRightW` and `rightMostNodeX`). All downward outgoing edges from a packed fan are brought vertically to the common line `belowFanY` (or `topBusY` for nested fans), ruling out crossings with cards and with each other.

## FACTS

### Delivered

- An updated tree layout and edge routing under 3-column fans in [ticketLayout.ts](file:///gray-factory-mcp/board/src/layout/ticketLayout.ts).
- Updated logic of the initial zoom and the `Fit` button in [TicketTreeView.tsx](file:///gray-factory-mcp/board/src/components/TicketTreeView.tsx).
- Rebuilt static resources of the board in `src/GrayFactory.Board/wwwroot/` and of Storybook in `board/storybook-static/`.
- Recorded coordinates of `WideFanWrapped` (`cardWidth = 220`, `cardHeight = 132`):
  - **Before the change:** `T0206` `(528.0, 368.0)` (`centerX = 638.0`), `T0207` `(48.0, 526.0)` (`centerX = 158.0`), `T0208` `(776.0, 712.0)` (`x = 775.96096`, `centerX = 886.0`, offset `+248.0px` from `T0206`), `T0209` `(1020.0, 712.0)` (`x = 1019.96096`, `centerX = 1130.0`, offset `+972.0px` from `T0207`), the edges `T0206→T0208` and `T0207→T0209` crossed, graph width `1273.96`.
  - **After the change:** `T0206` `(528.0, 368.0)` (`centerX = 638.0`), `T0207` `(48.0, 526.0)` (`centerX = 158.0`), `T0208` `(528.0, 712.0)` (`centerX = 638.0`, `ΔcenterX = 0.0px`), `T0209` `(48.0, 712.0)` (`centerX = 158.0`, `ΔcenterX = 0.0px`), the order of the children is consistent with the actual `parent.x` (`T0207.x < T0206.x ⇒ T0209.x < T0208.x`), graph width `782`.

### Files

- `board/src/components/TicketTreeView.tsx` — changed (in the working tree it was an untracked file of the previous step): added `TreeViewMetrics`, `INITIAL_MIN_SCALE`, `VIEW_PAD`, `computeTreeViewTransform`, `computeInitialView`, `computeFitView`, `applyViewportFit`, `fitInitialView`; updated `useLayoutEffect` and the `Fit` handler.
- `board/src/layout/ticketLayout.ts` — changed (in the working tree it was an untracked file of the previous step): added `packOptimalX`, grid fields in `FanGroup`, calculation of the bypass channels `bypassLaneRelX`, reordering and repositioning of the layers below packed fans, `fanExit` routing.
- `src/GrayFactory.Board/wwwroot/index.html`, `src/GrayFactory.Board/wwwroot/assets/index-BiK6MxZV.css`, `src/GrayFactory.Board/wwwroot/assets/index-CeXVse-A.js` — rebuilt with the command `npm run build`.
- `board/storybook-static/` — rebuilt with the command `npm run build-storybook`.

### ChecksRun

- Behavioral node check of the geometry and camera parameters (a temporary script in a scratch directory with `esbuild` over `ticketLayout.ts` and `TicketTreeView.tsx`): `exit=0`.
  - `WideFanWrapped`: `T0206=(528,368)`, `T0207=(48,526)`, `T0208=(528,712)`, `T0209=(48,712)`, `0` card overlaps, `0` edge-card crossings, `0` tree edge crossings.
  - `CleanTree`, `MergesAndCycle`, `Fan7FiveContinuing`, `RootFan7With2Children`, `NestedWrappedFans`, `FanWithNonEligibleSibling`, `MultiRankDescendantBelowFan`: `0` card overlaps, `0` edge-card crossings, `0` tree edge crossings.
  - `Fan5AllContinuing` (5/5 continuing) and `Fan10SevenContinuing` (4 rows, 7 continuing): `0` card overlaps, `0` edge-card crossings, `0` mutual crossings of child edges.
  - Camera calculation at viewport `1220x560`:
    - `MergesAndCycle` (7 tickets): `computeInitialView -> { x: 381, y: 24, scale: 0.7 }`; `computeFitView -> { x: 480, y: 24, scale: 0.3987538940809969 }`.
    - `WideFanWrapped` (10 tickets): `computeInitialView -> { x: 336, y: 24, scale: 0.7 }`; `computeFitView -> { x: 418, y: 24, scale: 0.491362763915547 }`.
    - Small graph (`500x360`): `computeInitialView -> { x: 360, y: 24, scale: 1 }`.
    - Extra-wide graph (`2400x500`, `rootBottomX = 1200`): `computeInitialView -> { x: -230, y: 24, scale: 0.7 }` (`-230 + 1200 * 0.7 = 610`), `computeFitView -> { x: 24, y: 24, scale: 0.48833333333333334 }`.
- `npm --prefix gray-factory-mcp\board run typecheck` (`tsc --noEmit`): `exit=0`.
- `npm --prefix gray-factory-mcp\board run build` (`tsc --noEmit && vite build`): `exit=0`, built `wwwroot/index.html` (`0.38 kB`), `wwwroot/assets/index-BiK6MxZV.css` (`18.78 kB`), `wwwroot/assets/index-CeXVse-A.js` (`435.12 kB`).
- `npm --prefix gray-factory-mcp\board run build-storybook`: `exit=0`, built into `board/storybook-static`.
- `git -C gray-factory-mcp diff board/package.json board/package-lock.json`: `exit=0`, empty output; `git status -s -- src/ tests/ board/package.json board/package-lock.json` confirms that we made no changes to the `.NET` sources and dependencies.
- `$env:NUGET_PACKAGES='runtime/BUILD/nuget/'; dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release`: `exit=0`, all `356` tests passed (`GrayFactory.Mcp.Hook.Tests`: `21`, `GrayFactory.Tracking.Tests`: `158`, `GrayFactory.Board.Tests`: `97`, `GrayFactory.Mcp.Server.Tests`: `80`; `0` failed, `0` skipped).

## JUDGMENT

### IssuesAndRisks

- The live Task #1 and the DOM behavior of `TicketTreeView` (`ResizeObserver`, redraw on the 5-second poll, pressing `Fit` in a real browser) were not checked in a live browser / on a live host, since `T0089` forbids access to `state.db` and to other people's tickets in `MAIL/`, and `board/` has no browser test runner (`UNCHECKED` at the level of real DOM rendering, confirmed by the code and pure transform functions).
- In multi-row fans with `>= 4` continuing nodes, where nodes of non-last rows in columns `0` or `1` have descendants below, the vertical bypass channel in the gap between columns crosses at a right angle the horizontal bus `rowBusY` from the fan's parent (topologically unavoidable with a comb to the left of column `0`), while cards are not affected and child edges do not cross.

### FollowUp

- `TESTER` checks the built `GrayFactory.Board` host and Storybook in the browser: the initial zoom `>= 70%` from the top and the `Fit` button on `MergesAndCycle`, `WideFanWrapped` and the live Task #1, keeping the camera on the 5-second auto-refresh, and the visual geometry of `T0206→T0208` and `T0207→T0209` in `WideFanWrapped`.
- If desired, to secure a regression check of the layout in the repository — open a separate ticket for `CODER` to add a test runner/script to `board/package.json`.
