# `T0087` — Fix `Fit` and task tree width + show images in the Markdown viewer

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0087_20261215-0154_CODER_board-tree-fit-fix.md`

## Summary

In `TicketTreeView.tsx`, the measurement of the task root height was switched to the unscaled height `el.offsetHeight`, and the automatic `fitToViewport()` is recalculated on switching the task and on the initial change of `rootHeight`, until manual panning/zoom.
In `styles.css`, `transform-origin: 0 0` for `.tree-stage` was confirmed and the horizontal scroll of the `#lanes` and `#roles` grids was isolated inside `main` (`grid-template-columns: minmax(0, 1fr)` and `min-width: 0`), so that `.under` and its controls no longer slid past the edge of a narrow window.
In `src/GrayFactory.Board/`, a read-only route `GET /api/runtime-file?path=<relative-path>` was added with a check that the path is strictly inside `runtimeRoot`, a whitelist of image extensions (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`), refusal `400` for traversal/`.db`/other extensions, `404` for a missing file and the header `Cache-Control: no-cache`.
In `TicketDialog.tsx`, `Markdown.tsx` and `styles.css`, `documentPath` was passed through, resolution of local `<img>` `src` relative to the document directory or `RUNTIME_ROOT` was added, along with `.md img` styling and opening the image in a new tab at full size.
During the test run, two failures in `RuntimeFileTests` caused by `Path.GetFullPath` on Windows stripping trailing spaces and dots were recorded and fixed.
All build and test checks (`npm run typecheck`, `npm run build`, `dotnet build -c Release`, `dotnet test --no-build` — 356 tests, `git diff board/package.json board/package-lock.json` empty) completed successfully with `exit=0`.
A live check in the browser (the visual `Fit` margin, the narrow side panel, loading and clicking images in the modal window) was not performed (`UNCHECKED`) and remains for `TESTER`.

## FAILED

- On the first (TDD) run of `RuntimeFileTests`, before the route `GET /api/runtime-file` was added, 36 of 37 test cases failed with status `404 NotFound` (expected, since the route was not yet registered in `BoardHost.cs`).
- After the first implementation of `RuntimeFileResolver.cs`, the full `dotnet test` run found 2 failures out of 97 tests in `GrayFactory.Board.Tests`: for `queryPath: "DOCS/board/pic.png "` and `queryPath: "DOCS/board/pic.png."` the host returned `404 NotFound` instead of `400 BadRequest`, because `Path.GetFullPath` on Windows drops trailing spaces and dots before the `Path.GetExtension` check. An explicit check `path.Length != path.Trim().Length` and `normalizedRelative.EndsWith('.')` was added before the call to `Path.GetFullPath`, and the test was updated to check against the actually existing file `DOCS/board/screen.png` (a trailing space and dot are also rejected with code `400`). A repeated run of the whole build and tests passed completely (`97/97` in `GrayFactory.Board.Tests`).

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Fix of `Fit` and the tree root measurement (`board/src/components/TicketTreeView.tsx`, `board/src/styles.css`):**
  - In `board/src/styles.css` (line 145), the presence of `transform-origin: 0 0` on `.tree-stage` was confirmed.
  - In `TicketTreeView.tsx` (lines 122–134), the height measurement of `rootCardRef` was switched from `Math.ceil(el.getBoundingClientRect().height)` to `el.offsetHeight`, so that the `scale(...)` on `.tree-stage` does not shrink the measured root height when `ResizeObserver` fires; the width `rootCardWidth` was also added to the dependencies of `useLayoutEffect`.
  - In `TicketTreeView.tsx` (lines 152–206, 234–246, 650–662), `fitToViewport()` returns `boolean`, reads the inner sizes `vp.clientWidth || rect.width` and `vp.clientHeight || rect.height`, and `useLayoutEffect` tracks `fittedStateRef` (`{ taskId, rootHeight }`) and `userAdjustedViewRef`, to re-fit the tree when `rootHeight` changes on the first render or the task changes, but never reset the camera after manual pan/zoom or on the 5-second auto-refresh.
- **Isolating horizontal overflow in a narrow window (`board/src/styles.css`):**
  - For `main`, `grid-template-columns: minmax(0, 1fr)` and `main > * { min-width: 0 }` were set (lines 48–49).
  - For `#roles`, `minmax(0, 1fr)` was set in 4/2/1 columns (media queries `max-width: 1000px` and `max-width: 600px`, lines 51–55), `min-width: 0` was added for `.under`, `.lane`, `.role-box`, `.tree-shell`, `.tree-viewport` (and `max-width: 100%` for `.tree-viewport`), and `overflow-wrap: anywhere` for long headings and paths (lines 45, 53, 58, 62, 74, 77, 82, 129, 140–143). As a result, the wide horizontal grid `#lanes` scrolls locally inside itself without stretching `<main>` and `.under`.
- **Safe read-only route `GET /api/runtime-file` (`src/GrayFactory.Board/`):**
  - Added `RuntimeFileOutcome.cs`, `RuntimeFileResult.cs` and `RuntimeFileResolver.cs`: they check for a non-empty relative path without `:`/invalid characters/trailing spaces and dots/root prefixes, normalize the full path via `Path.GetFullPath(Path.Combine(_runtimeRoot, normalizedRelative))` and check strict containment inside `_rootPrefix` (with the directory separator), reject `.db`/`.db-wal`/`.db-shm` and any extensions outside the whitelist (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`), and map the correct MIME types (including `image/svg+xml` for `.svg`).
  - In `BoardHost.cs` (lines 10, 27, 43–56), the route `GET /api/runtime-file` was registered: it returns `200` with `Cache-Control: no-cache`, `400` for an invalid path or extension, `404` for a missing file (or directory).
- **Images in the Markdown viewer (`board/src/components/TicketDialog.tsx`, `board/src/components/Markdown.tsx`, `board/src/styles.css`):**
  - In `TicketDialog.tsx` (`DocumentView`, line 307), `documentPath={path}` of the current ticket or report is passed to `<Markdown>`.
  - In `Markdown.tsx`, the function `resolveRuntimeImageSrc(src, documentPath)` was added: external/embedded URLs (`http(s)://`, `data:`, `blob:`, `//`) are not rewritten; local paths with `./` or `../` are resolved against the directory of `documentPath` with normalization of `..` segments (extra `..` are not discarded, so that the server rejects going outside `runtimeRoot`), and paths from `RUNTIME_ROOT` (`DOCS/board/...`, `MAIL/...`) are passed as is to `/api/runtime-file?path=<encoded>`. In `transformTicketAwareUrl`, `data:image/*` URLs are preserved, which `defaultUrlTransform` would otherwise have nulled.
  - The component `MarkdownImage` wraps the image (if it is not `data:` and is not already inside an external Markdown link `[![...](...)](...)`) in a link `<a className="md-img-link" href={resolvedSrc} target="_blank" rel="noreferrer">` to open it in a new tab at full size.
  - In `styles.css` (lines 287–290), the styles `.md img` (`max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--line); display: block; margin: .75em 0;`) and `.md a.md-img-link` were added.
- **Tests (`tests/GrayFactory.Board.Tests/RuntimeFileTests.cs`):**
  - Added 37 test runs: serving all 6 image extensions with the exact `Content-Type` and `Cache-Control: no-cache`, immediate serving of updated bytes without caching, rejection with `400` of an empty path, `state.db*`, `.md`/`.txt`/`.html`/`.js`, a missing extension, trailing spaces/dots, traversal `../` and escaping into a sibling directory with a common prefix, `404` for a nonexistent file/directory, `405` for `POST`/`PUT`/`PATCH`/`DELETE`.

## FACTS

### Delivered

- Fixed the `Fit` calculation and the root height measurement in `TicketTreeView.tsx`, isolated the `#lanes`/`#roles` overflow in narrow windows in `styles.css`.
- Implemented and tested the route `GET /api/runtime-file` in `GrayFactory.Board`.
- Added support for displaying local images from `RUNTIME_ROOT` and opening them in a new tab in `Markdown.tsx` and `TicketDialog.tsx`, rebuilt the frontend bundle in `src/GrayFactory.Board/wwwroot/`.

### Files

- `src/GrayFactory.Board/RuntimeFileOutcome.cs` — created; enumeration of file resolution outcomes.
- `src/GrayFactory.Board/RuntimeFileResult.cs` — created; record of the file resolution result.
- `src/GrayFactory.Board/RuntimeFileResolver.cs` — created; validation of the path inside `runtimeRoot`, the image extension whitelist check and MIME type mapping.
- `src/GrayFactory.Board/BoardHost.cs` — changed (lines 5–58; the file already had changes from earlier tickets of task `#4`, added `RuntimeFileRoute`, the registration of `RuntimeFileResolver` and the handler `GET /api/runtime-file` with `Cache-Control: no-cache`).
- `tests/GrayFactory.Board.Tests/RuntimeFileTests.cs` — created; 37 HTTP test cases for `/api/runtime-file`.
- `board/src/components/TicketTreeView.tsx` — changed (lines 118–246, 650–662; the file had changes from earlier tickets, the root measurement was switched to `el.offsetHeight`, auto-fit on `rootHeight` and the first render without reset after manual pan/zoom was refined).
- `board/src/components/Markdown.tsx` — changed (the file had changes from earlier tickets; added `documentPath`, `resolveRuntimeImageSrc`, `MarkdownImage`, `InsideLinkContext` and passing through safe `data:image/*` in `urlTransform`).
- `board/src/components/TicketDialog.tsx` — changed (line 307; the file had changes from earlier tickets, added passing `documentPath={path}` to `<Markdown>`).
- `board/src/styles.css` — changed (lines 45–82, 129, 140–143, 287–290; the file had changes from earlier tickets, added `minmax(0, 1fr)`/`min-width: 0` for scroll isolation and the styles `.md img`/`.md a.md-img-link`).
- `src/GrayFactory.Board/wwwroot/index.html`, `src/GrayFactory.Board/wwwroot/assets/index-BiK6MxZV.css`, `src/GrayFactory.Board/wwwroot/assets/index-Bbrw4QCe.js` — rebuilt with the command `npm run build` in `board/`.

### ChecksRun

- `npm --prefix gray-factory-mcp\board run typecheck` (`tsc --noEmit`) — `exit=0`.
- `npm --prefix gray-factory-mcp\board run build` (`tsc --noEmit && vite build`) — `exit=0` (285 modules, the bundle was built into `../src/GrayFactory.Board/wwwroot/`).
- Vite SSR check of `Markdown.tsx` via `node` (`resolveRuntimeImageSrc` + `renderToStaticMarkup` for relative `../../../DOCS/...`, `./...`, `../IN/...`, root `DOCS/...`, `MAIL/...`, traversal `../../../../outside.png`, `https://...`, `data:image/png;base64,...`, the nested link `[![...](...)](...)`) — `exit=0`, `ALL_MARKDOWN_CHECKS_PASSED`.
- `$env:NUGET_PACKAGES='runtime/BUILD/nuget/'; dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` — `exit=0`, `0 Warning(s)`, `0 Error(s)`.
- `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` — `exit=0`, all tests passed: `GrayFactory.Mcp.Hook.Tests` (21/21), `GrayFactory.Tracking.Tests` (158/158), `GrayFactory.Board.Tests` (97/97, including 37/37 from `RuntimeFileTests`), `GrayFactory.Mcp.Server.Tests` (80/80).
- `git -C gray-factory-mcp diff board/package.json board/package-lock.json` — empty output, `exit=0`.

## JUDGMENT

### IssuesAndRisks

- A live interactive check in the browser (`TicketTreeView` with a real DOM `offsetHeight` and `ResizeObserver` on first opening and the `Fit` button, the absence of horizontal scroll of `.under` in the narrow browser side panel, rendering and clicking images in `TicketDialog`) was not performed within the `CODER` role (`UNCHECKED`) and requires a check by `TESTER`.
- The command `npm run build` rebuilt the static files in `src/GrayFactory.Board/wwwroot/` (they remain in the working tree as the result of the frontend build for the host; publishing to `D:/.DEV/gray-factory-2/board` was not performed, per `Scope`).

### FollowUp

- `TESTER`: check the live operation of the built host at a narrow window width, the initial `Fit` and a repeated `Fit` in `TicketTreeView`, as well as the display of local images (`.png`, `.svg`, relative `../` and paths from `RUNTIME_ROOT`) in `TicketDialog` with opening in a new tab and `Cache-Control: no-cache`.
- `REVIEWER`: review the changes in `src/GrayFactory.Board/`, `tests/GrayFactory.Board.Tests/` and `board/src/`.
