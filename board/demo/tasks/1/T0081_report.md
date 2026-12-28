# `T0081` — The owner's board: auto-refresh

Role: `CODER`
Task: `1`
SourceTicket: `MAIL/CODER/IN/T0081_20261214-2314_CODER_board-auto-refresh.md`

## Summary

The board now re-reads `/api/board` every 5 s while the tab is visible, and immediately on returning to the tab. A new request does not start until the previous one has finished. The Refresh button stayed. A request error is visible in the header (a marker) and in a banner. Checked: typecheck, build, build-storybook, dotnet build pass; on host 5181 requests come about once every ~5 s, the selected task and the open viewer survive updates. Not checked: the display of the error marker (the host needs to be stopped and watched in the error mode).

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- The `board` build writes its result into `src/GrayFactory.Board/wwwroot/` (ignored by git, does not get into status). This is normal behaviour, not a problem.

## IMPLEMENTED

- `board/src/App.tsx`: `refresh` no longer accepts an `AbortSignal`; a `useRef` flag `requestInFlight` was added, with which a new request is skipped until the previous one has finished. The polling effect: a call right at mounting, `setInterval` 5000 ms with a check of `document.visibilityState === 'visible'`, a `visibilitychange` handler (the same `poll`), clearing of the timer and handler at unmounting. The Refresh button uses the same `refresh`.
- `board/src/App.tsx`: in the header, next to the snapshot time (`read ...`), the marker `last update failed, data may be out of date` is shown while `error !== null`. The banner `Cannot read the board` is kept.
- `board/src/styles.css`: the class `header.top .source .stale-mark` (colour `--s-blk`, bold) for the marker.
- The task selection, the open viewer, the state of the window tabs and the column scroll are not reset: the state lies in `App` and in components with stable keys, `snapshot` is replaced without unmounting the tree.

## FACTS

### Delivered

- Changes in `board/src/App.tsx` and `board/src/styles.css`. There are no commits, no publication.

### Files

- `gray-factory-mcp/board/src/App.tsx` — changed (polling, protection from parallel requests, error marker).
- `gray-factory-mcp/board/src/styles.css` — changed (+1 line, class `stale-mark`).
- `git -C gray-factory-mcp status --short` → only `M board/src/App.tsx`, `M board/src/styles.css`. Build artifacts (`wwwroot/`, `storybook-static/`, `bin/`, `obj/`) are ignored.

### ChecksRun

- `npm --prefix gray-factory-mcp/board run typecheck` (with `npm_config_cache` from the ticket) → exit 0.
- `npm --prefix ... run build` → exit 0, 282 modules, no errors.
- `npm --prefix ... run build-storybook` → exit 0, `storybook-static` built.
- `dotnet build gray-factory-mcp/src/GrayFactory.Board -c Release` (with `NUGET_PACKAGES` from the ticket) → Build succeeded, 0 warnings, 0 errors.
- Host: `dotnet GrayFactory.Board.dll --runtime-root runtime --port 5181` (a background process). `GET /api/board` → 200. The owner's board on 5180 was not touched.
- Built-in browser on `http://127.0.0.1:5181/`: in the host log `/api/board` requests come about once every 5 s (in ~25 s — 4 repeated requests after the first; in the following ~33 s — about 6 more). A click on the task opened the viewer of T0081 (task #1); after several polling cycles the window stayed open.
- The host is stopped (TaskStop), the browser tab is closed.
- Not checked: the error scenario (stopping the host during polling → appearance of the marker and banner). Also not checked that column scroll is not reset on polling (not compared visually).

## JUDGMENT

### IssuesAndRisks

- If the open ticket disappears from the snapshot, the viewer will close (`openedTicket` becomes `null`). This is the previous behaviour, but now it also triggers on polling, not only on manual update. Most likely a rare case.
- The `requestInFlight` flag protects from parallel requests. If a request hangs without a timeout, polling will silently skip ticks until it finishes. There is no timeout on `fetch` (as before).
- Cancellation of requests at unmounting was removed (there was an `AbortController` before). The application root does not unmount, so there is no risk, but this is a difference from the previous code.
- The error marker in the header was not checked in a browser.

### FollowUp

- Lead or the owner: check the error scenario live (stop the host on 5181 while the page is open) and make sure the marker and banner appear and disappear after recovery.
