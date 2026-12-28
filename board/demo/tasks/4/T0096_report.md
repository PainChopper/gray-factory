# `T0096` — A control for expanding an arbitrary task column (Variant A: `50%` and `80%`)

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0096_20261215-0335_CODER_board-lane-expand.md`

## Summary

A pure module for calculating the state and CSS grid of task column widths, `laneWidth.ts`, was implemented with 7 permanent tests in `laneWidth.test.ts`.
In the `.lane-head` header of the `TaskLane.tsx` component, between `<StatePill>` and `.lane-count`, the Variant A control was added (two compact SVG icons `50%` and `80%` without digits, with `aria-pressed`, `aria-label` and `title`), fully keeping `orderLaneTasks` and `.lane-body`.
In `App.tsx` and `styles.css`, switching of the width modes was hooked up, with priority compression of empty columns into narrow clickable strips, a multi-column card grid in the expanded column and preservation of the state across the 5-second auto-refresh.
An interactive Storybook story `TaskLanesExpand.stories.tsx` was created (7 columns: 5 empty, 1 with 2 tasks, `DONE` with 24 tasks).
All checks (`npm test` — 29/29, `typecheck`, `vite build`, `build-storybook`) passed with `exit=0`; other people's changes and forbidden files were not touched, no commits were created.
An interactive visual inspection in a live browser was not done (`UNCHECKED` until the `TESTER` check).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Pure width calculation module (`board/src/components/laneWidth.ts`):**
  - The types `LaneExpandMode = '50' | '80'` and `ExpandedLane = { state: TaskState; mode: LaneExpandMode } | null` are declared (`laneWidth.ts:3-8`).
  - `toggleLaneExpand(current, state, mode)` is implemented: a repeated click on the active pair `(state, mode)` returns `null`, a click on another mode or another column switches the expansion to the new pair (`laneWidth.ts:59-64`).
  - `computeLaneGridTemplate(lanes, expanded)` is implemented: with `expanded === null` it returns `repeat(7, minmax(190px, 1fr))` and `compressed: false`; with `mode === '50'` it allots the expanded column `minmax(360px, 50fr)`, with `mode === '80'` — `minmax(460px, 80fr)`.
  - The other columns share the remaining `50fr` / `20fr` with a weight priority of `10:1` in favor of non-empty ones (`minmax(165px, ...)` with `compressed: false`), while empty unexpanded columns shrink toward `minmax(48px, ...)` and get the flag `compressed: true` (`laneWidth.ts:69-127`).
- **The Variant A control and column states (`board/src/components/TaskLane.tsx`, `board/src/styles.css`):**
  - In `.lane-head`, between `<StatePill state={state} />` and `<span className="lane-count">`, the group `.lane-width-ctrl` with two buttons was added (`type="button"`, `aria-pressed`, `aria-label`, `title` `'Expand column to 50% width'` / `'Expand column to 80% width'` and `'Restore normal column width'` when active) and a `16×12` SVG with a `14.5×10.5` frame and inner filling `width="6"` and `width="10.2"` without bare digits (`TaskLane.tsx:8-11, 78-102`).
  - The highlight of the active button is done in Deep Sea colors (`background: #1c514e`, `border-color: var(--accent)`, `color: #4fc9c0`, where `--accent: #4fc9c0`) (`styles.css:70`).
  - In expanded mode, the cards inside `.lane-body` switch to a grid `display: grid; grid-template-columns: repeat(auto-fill, minmax(195px, 1fr)); gap: 10px; align-content: start;` with `margin-bottom: 0` on `.card`, `max-height: 480px` in `50%` and `max-height: 540px` in `80%` (`styles.css:74-80`).
  - In a compressed empty column (`compressed && tasks.length === 0`), the width buttons and `.lane-body` are hidden, only `<StateIcon size={18} />` and the counter `0` are shown in a vertical layout, and a click (and `Enter`/`Space`) on the compressed strip gently restores the ordinary view (`TaskLane.tsx:43-105`, `styles.css:81-89`).
  - The existing call `orderLaneTasks(state, tasks)` and the `.lane-body` structure in `TaskLane.tsx`, as well as the base rule `.lane-body{max-height:420px;overflow-y:auto;padding-right:2px}` in `styles.css`, are fully kept (`TaskLane.tsx:106-125`, `styles.css:72`).
- **Integration into the board (`board/src/App.tsx`):**
  - Added the `expandedLane` state (not reset on the 5-second auto-refresh of `snapshot`), grouping of tasks by state `tasksByState` and a memoized calculation of `laneLayout` for `#lanes` (`App.tsx:17, 127-158, 196-215`).
- **Permanent tests and Storybook (`board/src/components/laneWidth.test.ts`, `board/src/components/TaskLanesExpand.stories.tsx`):**
  - 7 tests were added to `laneWidth.test.ts` (switching `50%` / `80%` / change of column / return of `null`, the ordinary mode, share distribution and `compressed` for the `loadgen` configuration, expansion of an empty column, edge cases with all-empty/all-non-empty neighbors and invalid input).
  - 4 stories were added to `TaskLanesExpand.stories.tsx` (`LoadgenInteractive`, `DoneExpanded50`, `DoneExpanded80`, `MultipleActiveColumns`) on 7 columns with 24 tasks in `DONE`, 2 in `IN_PROGRESS` and 5 empty columns.

## FACTS

### Delivered

- The column width logic module: `gray-factory-mcp/board/src/components/laneWidth.ts`
- A set of permanent `node --test` tests: `gray-factory-mcp/board/src/components/laneWidth.test.ts`
- The updated task column component with the Variant A control: `gray-factory-mcp/board/src/components/TaskLane.tsx`
- The updated integration of the expansion state in the root board component: `gray-factory-mcp/board/src/App.tsx`
- Styles of the Variant A control, the multi-column grid of the expanded column and the compact empty strips: `gray-factory-mcp/board/src/styles.css`
- Interactive Storybook stories for 7 columns: `gray-factory-mcp/board/src/components/TaskLanesExpand.stories.tsx`
- The rebuilt client bundle in `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` (result of `vite build`).

### Files

- `gray-factory-mcp/board/src/components/laneWidth.ts` — created; the calculation of `toggleLaneExpand` and `computeLaneGridTemplate`.
- `gray-factory-mcp/board/src/components/laneWidth.test.ts` — created; 7 tests for `toggleLaneExpand` and `computeLaneGridTemplate`.
- `gray-factory-mcp/board/src/components/TaskLane.tsx` — changed; added optional expansion/compression props, the Variant A buttons in `.lane-head` and the compact mode of the empty strip while keeping `orderLaneTasks` and `.lane-body`.
- `gray-factory-mcp/board/src/App.tsx` — changed; added the `expandedLane` state, task grouping and calculation of `gridTemplateColumns` for `#lanes`.
- `gray-factory-mcp/board/src/styles.css` — changed; added the styles `.lane-width-ctrl`, `.lane-width-btn`, `.lane.lane-expanded`, `.lane.lane-compressed` and tightening of the `.lane` / `.lane-head` paddings for 190px columns while keeping the base `.lane-body`.
- `gray-factory-mcp/board/src/components/TaskLanesExpand.stories.tsx` — created; 4 Storybook stories (`LoadgenInteractive`, `DoneExpanded50`, `DoneExpanded80`, `MultipleActiveColumns`).
- `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — updated with `npm run build` artifacts (`index.html`, `assets/index-BJepQw0V.css`, `assets/index-3dw4Xqtb.js`); there are no manual edits in `.NET` files, `model.ts`, `model.test.ts`, `TaskLane.stories.tsx`, `package.json`, `package-lock.json`.

### ChecksRun

- `npm --prefix gray-factory-mcp\board test` (`node --test "src/**/*.test.ts"`): `exit=0`, `tests 29`, `pass 29`, `fail 0` (including 7 new tests in `laneWidth.test.ts` and 3 `model.test.ts` tests).
- `npm --prefix gray-factory-mcp\board run typecheck` (`tsc --noEmit`): `exit=0`.
- `npm --prefix gray-factory-mcp\board run build` (`tsc --noEmit && vite build`): `exit=0`, `288 modules transformed`, files in `../src/GrayFactory.Board/wwwroot/` updated.
- `npm --prefix gray-factory-mcp\board run build-storybook` (`storybook build --disable-telemetry`): `exit=0`, `333 modules transformed`, including `TaskLanesExpand.stories-C3Fq94VA.js` and `TaskLane.stories-BzbmEQX7.js`.
- `git -C gray-factory-mcp status`: `exit=0`; the list of changes has only `board/src/App.tsx`, `board/src/components/TaskLane.tsx`, `board/src/styles.css` and the new files `board/src/components/laneWidth.ts`, `board/src/components/laneWidth.test.ts`, `board/src/components/TaskLanesExpand.stories.tsx`.

## JUDGMENT

### IssuesAndRisks

- **Visual check in the browser (`UNCHECKED`):** the CSS Grid layout at a real screen width (including keeping the `IN_PROGRESS` header on one line at the minimum width `190px`, the actual width of the compressed strips ~48px and grid switching in Storybook) was checked by calculation and build but was not opened in a live browser — left for the `TESTER` check.
- **Overwritten/clean `wwwroot`:** on running `vite build` (`emptyOutDir: true`), the bundle hashes in `src/GrayFactory.Board/wwwroot/assets/` were updated to the current ones (`index-BJepQw0V.css`, `index-3dw4Xqtb.js`), as expected by the ticket checklist.

### FollowUp

- `TESTER`: visually check in the running board and/or Storybook the story `Board/TaskLanesExpand` (modes `50%` and `80%` on `DONE` and other columns, compression of empty columns without clipping icons/counter, keeping the mode on the 5-second update, no regression in `Board/TaskLane -> LongDone`).
- `REVIEWER`: check the diff in `board/src/` for conformance to Variant A, preservation of `orderLaneTasks` and the absence of extraneous changes.
