# `T0151` — Tasks in the board columns by number, bigger ones on top

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0151_20261216-2334_CODER_lane-order-by-number.md`

## Summary

In all seven columns `orderLaneTasks` now sorts tasks by number descending, the `state` parameter is removed, the call in `TaskLane.tsx` is fixed, the test is brought to the new order. The `board` build finished with code 0. The new page is published into `D:/.DEV/gray-factory-core/board-0004/wwwroot/`, the previous `index.html` is saved in `ARCHIVE/`. The boards on ports 5180, 5182 and 5184 serve `GET /` with HTTP 200 and the script `index-BQ-ufmSV.js` with HTTP 200. Tests were not run and the browser was not opened: excluded by the owner's decision.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- The previous `index.html.br` and `index.html.gz` remain in `board-0004/wwwroot/` (they were not deleted per the ticket). If the server serves compressed variants on `Accept-Encoding: br/gzip`, the boards may show the old page. The owner's decision is needed: delete these two files or update them. Not checked so far, at T0138 it was confirmed that with `--compressed` they are not served.

## IMPLEMENTED

- `board/src/model.ts`: `orderLaneTasks(tasks)` sorts by `id` descending for any state; the `state` parameter and the comparison by `updatedAt` are removed; the function comment is rewritten. Fulfills the requirement "for any state the order is by `id` descending".
- `board/src/components/TaskLane.tsx`: the call is changed to `orderLaneTasks(tasks)`.
- `board/src/model.test.ts`: two tests for `DONE`/`CANCELLED` and the test for the other columns are replaced with one test: input `[1, 2, 3, 4]` with different update dates → `[4, 3, 2, 1]`, the input array is not changed. The test was not run by the owner's decision.
- Build: `npm --prefix gray-factory-mcp/board run build` (`tsc --noEmit && vite build`) with `npm_config_cache` = `runtime/BUILD/npm-cache/`, code 0. The result is in `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` (new script `assets/index-BQ-ufmSV.js`, styles `assets/index-ZfZMWbQj.css` unchanged).
- Rollout: the previous `board-0004/wwwroot/index.html` is saved into `RUNTIME_ROOT/ARCHIVE/board-0004-index-before-T0151.html` (matches byte for byte). First `assets/index-BQ-ufmSV.js` and `assets/index-ZfZMWbQj.css` were copied, then `index.html` (matches the build result byte for byte). The previous `assets/` files were not deleted.

## FACTS

### Delivered

- The published page: `D:/.DEV/gray-factory-core/board-0004/wwwroot/index.html` — refers to `/assets/index-BQ-ufmSV.js` and `/assets/index-ZfZMWbQj.css`.
- Archive of the previous page: `RUNTIME_ROOT/ARCHIVE/board-0004-index-before-T0151.html`.

### Files

- `gray-factory-mcp/board/src/model.ts` — changed (`orderLaneTasks`).
- `gray-factory-mcp/board/src/components/TaskLane.tsx` — changed (one call).
- `gray-factory-mcp/board/src/model.test.ts` — changed (expectations for the new order).
- `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — the build result; `emptyOutDir` in `vite.config.ts` cleared the previous contents of this folder (not included in Git, allowed by `WriteAllowlist`).
- `D:/.DEV/gray-factory-core/board-0004/wwwroot/index.html` — replaced.
- `D:/.DEV/gray-factory-core/board-0004/wwwroot/assets/index-BQ-ufmSV.js` — created, 445780 bytes (445.78 kB by the build output).
- `D:/.DEV/gray-factory-core/board-0004/wwwroot/assets/index-ZfZMWbQj.css` — created, 26.23 kB (matches the existing file by name; the content is the same as at T0138).
- `RUNTIME_ROOT/ARCHIVE/board-0004-index-before-T0151.html` — created.
- There are no commits.

### ChecksRun

- `npm run build` in `board` with `npm_config_cache` = `runtime/BUILD/npm-cache/` — code 0, `tsc --noEmit` and `vite build` passed.
- `cmp` of `index.html` in `board-0004/wwwroot` and in the build result — matches; `cmp` of the archive and the previous page — matches.
- `curl http://127.0.0.1:5180/`, `:5182/`, `:5184/` — HTTP 200, each response has a reference to `index-BQ-ufmSV.js` (1 match found in each).
- `curl /assets/index-BQ-ufmSV.js` on 5180, 5182, 5184 — HTTP 200.
- Tests (`node --test`) and the browser check were not performed: excluded by the owner's decision.
- The board processes were not stopped or restarted.

## JUDGMENT

### IssuesAndRisks

- The order of tasks by number is not checked visually or by tests (by the owner's decision). Expected result: the task with the largest number on top in each column.
- The old `index.html.br` / `index.html.gz` in `board-0004/wwwroot/` may serve a stale page with compression (see OUT_OF_SCOPE).

### FollowUp

- The owner checks the look and order of the columns on boards 5180, 5182 and 5184.
- If a rollback is needed, restore `board-0004/wwwroot/index.html` from `RUNTIME_ROOT/ARCHIVE/board-0004-index-before-T0151.html`.
- Decide on `index.html.br` / `index.html.gz` (see OUT_OF_SCOPE).
