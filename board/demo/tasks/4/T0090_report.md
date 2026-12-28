# `T0090` — Fixes 2–6 of the `T0088` review, permanent `node --test` tests and a .NET test for a locked file

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0090_20261215-0230_CODER_board-review-fixes.md`

## Summary

All fixes 2–6 from the `CHANGES_REQUIRED` section of the `T0088` report were made: resilience of `TicketLinkIndex` to a locked/inaccessible file with logging to `ILogger<TicketLinkIndex>`, removal of the lower limit `MIN_SCALE` in `computeFitView` + `Math.min(MIN_SCALE, prevScale)` in `zoomAt` + the `LongChain` story, module-level `a`/`img` and a constant `MARKDOWN_COMPONENTS` through context in `Markdown.tsx`, protection of the card's `onKeyDown` in `TicketTreeView.tsx` and a correct arrow `←` in the `title` of the `Back` button in `TicketDialog.tsx`.
Permanent unit tests based on the built-in `node --test` without new npm dependencies and .NET tests for a locked/concurrent ticket file in `TicketLinkIndexTests.cs` were added.
All checks passed with `exit=0`: `npm test` (19/19), `npm run typecheck`, `npm run build` (`src/GrayFactory.Board/wwwroot/` updated), `npm run build-storybook`, `dotnet build -c Release` (`0` warnings), `dotnet test -c Release --no-build` (359/359: Hook 21, Tracking 158, Board 100, Server 80).
Two errors while writing the first version of `ticketLayout.test.ts` (using `T0105 -> T0102` instead of an ancestor with a smaller number and the return type of `edge()`) were fixed in the test itself.
Risk/limitation: rendering in a real browser (visual check of `LongChain` / `Fit`, keeping focus on `Markdown` refresh, focus on nested tree buttons and the `Back` tooltip) was not run (`UNCHECKED`) and requires a `TESTER` check.

## FAILED

- On the first run of the new test `board/src/layout/ticketLayout.test.ts`, the case of forbidding the collapse of a branch with an external parent failed (`2 !== 4`), because the link `T0105 -> T0102`, due to `105 > 102`, is classified by the layout as forward/cycle, not a direct parent. Fixed to `T0100 -> T0102`, after which the test passed.
- On the first run of `npm run typecheck` after adding the tests, `tsc` rejected the calls of `computeLayoutStructuralKey` in `ticketLayout.test.ts` due to the incompatibility of `readonly string[]` (`LayoutTicketEdgeInput.sections`) and `string[]` (`TicketLink.sections`). The return type of the test helper `edge()` was replaced with `TicketLink`, after which `typecheck` passed with `exit=0`.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Fix 2 (`src/GrayFactory.Board/TicketLinkIndex.cs`, `src/GrayFactory.Board/BoardHost.cs`, `tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs`):**
  - `TicketLinkIndex.ParseMentions` opens the task statement file through `FileStream(..., FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 4096, FileOptions.SequentialScan)` and `StreamReader`, without blocking writing and deleting processes.
  - `TicketLinkIndex` accepts `ILogger<TicketLinkIndex>? logger = null` (by default `NullLogger<TicketLinkIndex>.Instance`); in `GetMentions`, `IOException` and `UnauthorizedAccessException` are caught, a warning `_logger.LogWarning(exception, ...)` is written, the previous mentions from the cache or `[]` are returned, and `_cache` is not updated, so that the next poll retries the read.
  - In `BoardHost.Build`, the unused registration `builder.Services.AddSingleton(linkIndex)` was removed, and `TicketLinkIndex` is created in the registration of `BoardSnapshotReader` with `sp.GetRequiredService<ILogger<TicketLinkIndex>>()`.
  - In `TicketLinkIndexTests.cs`, the tests `Skips_uncached_locked_file_and_reads_its_links_after_release`, `Keeps_previous_cached_mentions_when_modified_file_is_locked_and_updates_after_release` (both also check that a warning with `IOException` is written through `RecordingLogger`) and `Reads_file_while_writer_shares_read_access` were added.
- **Fix 3 (`board/src/components/treeViewportMath.ts`, `board/src/components/TicketTreeView.tsx`, `board/src/components/TicketTreeView.stories.tsx`):**
  - The pure scaling math was moved into `board/src/components/treeViewportMath.ts` (and is re-exported from `TicketTreeView.tsx` without changing the public exports): `computeFitView` dropped the lower threshold `MIN_SCALE` (`0.25`) with protection against invalid/non-positive sizes, while `computeInitialView` kept the minimum `0.7`.
  - In `zoomAt`, through `computeZoomScale`, the lower bound is `Math.min(MIN_SCALE, prev.scale)`, so pressing `−` after a deep `Fit` (`< 25%`) does not enlarge the tree.
  - The `LongChain` story (a linear chain of 20 tickets `T0301`–`T0320`) was added to `TicketTreeView.stories.tsx`.
- **Fix 4 (`board/src/components/Markdown.tsx`, `board/src/markdown/runtimeImageSrc.ts`):**
  - `MarkdownAnchor` and `MarkdownImage` were moved to module level and are passed to `<ReactMarkdown>` through the module constant `MARKDOWN_COMPONENTS`; the dynamic `documentPath`, `ticketsByNumber` and `onOpenTicket` are passed through `MarkdownRenderContext`.
  - `resolveRuntimeImageSrc` was moved into `board/src/markdown/runtimeImageSrc.ts` (with a re-export from `Markdown.tsx`) for direct testing under `node --test`.
- **Fix 5 (`board/src/components/TicketTreeView.tsx`):**
  - In the `onKeyDown` handler of the ticket card, the check `if (event.target !== event.currentTarget) return;` was added, so that `Enter`/`Space` on the nested buttons (`−N DONE` and external chips) are not intercepted by the card.
- **Fix 6 (`board/src/components/TicketDialog.tsx`):**
  - The `title` attribute of the `Back` button was fixed to `title={'Back (Alt+\u2190)'}`; the string `Back (Alt+←)` was confirmed in the built bundle `src/GrayFactory.Board/wwwroot/assets/index-Ch6doZV4.js`.
- **Permanent `node --test` tests without new packages (`board/package.json`, `board/tsconfig.json`, `board/src/**/*.test.ts`):**
  - Only the script `"test": "node --test \"src/**/*.test.ts\""` was added to `board/package.json`; the `dependencies`/`devDependencies` sections and `board/package-lock.json` were not changed.
  - To check test files under `tsc --noEmit` without weakening `strict`, `"allowImportingTsExtensions": true` was enabled in `board/tsconfig.json` and strict declarations `board/src/test-node.d.ts` for `node:test` and `node:assert/strict` were added.
  - 19 tests were added in `board/src/layout/ticketLayout.test.ts`, `board/src/markdown/remarkTicketLinks.test.ts`, `board/src/markdown/runtimeImageSrc.test.ts` and `board/src/components/treeViewportMath.test.ts`. A search over `src/GrayFactory.Board/wwwroot/` confirmed that the test files do not get into the production build.

## FACTS

### Delivered

- Fixed the link index `TicketLinkIndex` and its registration in `BoardHost` (opening with `FileShare.ReadWrite | FileShare.Delete`, safe handling of `IOException`/`UnauthorizedAccessException` with logging and without spoiling the cache).
- Fixed `Fit`/`zoomAt`, added the `LongChain` story (20 levels), stabilized the DOM nodes of `a`/`img` in `Markdown.tsx`, fixed `onKeyDown` on nested tree buttons and the `title` of the `Back` button.
- Added permanent `node --test` tests (19 tests) and 3 new .NET tests in `TicketLinkIndexTests.cs`; the embedded bundle `src/GrayFactory.Board/wwwroot/` was rebuilt.

### Files

- `../gray-factory-mcp/src/GrayFactory.Board/TicketLinkIndex.cs` — changed: `ILogger<TicketLinkIndex>`, catching `IOException`/`UnauthorizedAccessException` without updating the cache, reading through `FileStream` with `FileShare.ReadWrite | FileShare.Delete` + `StreamReader`.
- `../gray-factory-mcp/src/GrayFactory.Board/BoardHost.cs` — changed: `ILogger<TicketLinkIndex>` passed from DI into `TicketLinkIndex`, the redundant unused registration `AddSingleton(linkIndex)` removed.
- `../gray-factory-mcp/tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs` — changed: 3 tests for a locked file (outside the cache and in the cache) and a concurrent writer with `FileShare.Read`, plus a nested `RecordingLogger`, added.
- `../gray-factory-mcp/board/src/components/treeViewportMath.ts` — created: `computeInitialView`, `computeFitView` (without `MIN_SCALE`) and `computeZoomScale` (`Math.min(MIN_SCALE, prevScale)`) moved out and refined.
- `../gray-factory-mcp/board/src/components/treeViewportMath.test.ts` — created: 4 tests for `computeInitialView`, `computeFitView` (20 levels and invalid sizes) and `computeZoomScale`.
- `../gray-factory-mcp/board/src/components/TicketTreeView.tsx` — changed: `treeViewportMath.ts` hooked up keeping the exports, `if (event.target !== event.currentTarget) return;` added to the card's `onKeyDown`.
- `../gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx` — changed: the `LongChain` story of 20 tickets (`T0301`–`T0320`) added.
- `../gray-factory-mcp/board/src/markdown/runtimeImageSrc.ts` — created: `resolveRuntimeImageSrc` moved out.
- `../gray-factory-mcp/board/src/markdown/runtimeImageSrc.test.ts` — created: 3 tests for resolving image paths.
- `../gray-factory-mcp/board/src/components/Markdown.tsx` — changed: module-level `MarkdownAnchor`, `MarkdownImage`, a constant `MARKDOWN_COMPONENTS` and `MarkdownRenderContext`.
- `../gray-factory-mcp/board/src/components/TicketDialog.tsx` — changed: `title={'Back (Alt+\u2190)'}`.
- `../gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — created: 7 tests (`WideFanWrapped`, a chain of 20 tickets, transitive reduction, cycles, collapsing a `DONE` branch and the ban on breaking active/shared paths, an empty task, `computeLayoutStructuralKey`).
- `../gray-factory-mcp/board/src/markdown/remarkTicketLinks.test.ts` — created: 5 tests for parsing `Txxxx` in text, `inlineCode`, paths `.../OUT/..._report.md`, skipping `code`/`link`/`html`/self-references/unknown numbers.
- `../gray-factory-mcp/board/src/test-node.d.ts` — created: type declarations of `node:test` and `node:assert/strict` for `tsc --noEmit`.
- `../gray-factory-mcp/board/package.json` — changed: only the `"test"` script added.
- `../gray-factory-mcp/board/tsconfig.json` — changed: `"allowImportingTsExtensions": true` added (`strict: true` kept).
- `../gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — rebuilt with the command `npm run build`.

### ChecksRun

- **The `TicketLinkIndexTests` test failing before fix 2:** `$env:NUGET_PACKAGES='runtime/BUILD/nuget/'; dotnet test gray-factory-mcp\tests\GrayFactory.Board.Tests\GrayFactory.Board.Tests.csproj -c Release --filter "FullyQualifiedName~TicketLinkIndexTests"` → `exit=1` (3 new tests failed as expected with `System.IO.IOException` on `File.ReadLines`, the other 25 passed).
- **Permanent `node --test` tests (Node.js v24.21.0):** `npm --prefix gray-factory-mcp\board test` → `exit=0`, 19 passed, 0 failed.
- **Type check:** `npm --prefix gray-factory-mcp\board run typecheck` → `exit=0`.
- **Production build of the page:** `npm --prefix gray-factory-mcp\board run build` → `exit=0`, 287 modules, `../src/GrayFactory.Board/wwwroot/` updated (`index-Ch6doZV4.js`, `index-BiK6MxZV.css`, `index.html`).
- **Check of bundle cleanliness and the `Back` arrow:** `rg -n "node:test|node:assert|WideFanWrapped|ticketLayout\.test" ...\src\GrayFactory.Board\wwwroot` → no matches (`exit=1`); `rg -o "Back \(Alt.{0,6}" ...\index-Ch6doZV4.js` → `Back (Alt+←)`.
- **Storybook build:** `npm --prefix gray-factory-mcp\board run build-storybook` → `exit=0`, 329 modules.
- **Control of dependencies and the lock file:** `git -C gray-factory-mcp diff board/package-lock.json` → empty; in `board/package.json` only the `"scripts"` block was changed (`"test"` added).
- **.NET Release build (.NET SDK 10.0.405):** `$env:NUGET_PACKAGES='runtime/BUILD/nuget/'; dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` → `exit=0`, `0` warnings, `0` errors.
- **All .NET tests:** `dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` → `exit=0`, all 359 tests passed: `GrayFactory.Mcp.Hook.Tests` (21/21), `GrayFactory.Tracking.Tests` (158/158), `GrayFactory.Board.Tests` (100/100, including 3 new tests for a locked/shared file), `GrayFactory.Mcp.Server.Tests` (80/80).

## JUDGMENT

### IssuesAndRisks

- Live rendering in the browser (visual check of `LongChain` and the `Fit`/`−` buttons, keeping focus on a `Markdown` link when `ticketsByNumber` updates, keyboard navigation on the `−N DONE` button and an external chip, the `Back (Alt+←)` tooltip) was not run (`UNCHECKED` at the UI/DOM level, the behavior is confirmed by unit tests and bundle inspection).
- The changes in `TicketLinkIndexTests.cs` check `IOException` (`FileShare.None`); the `UnauthorizedAccessException` branch is caught by the same exception filter but was not simulated by a separate ACL test (`UNCHECKED` under OS permissions, so as not to leave unstable ACLs in the temporary directory).

### FollowUp

- `REVIEWER`: check the changes of fixes 2–6 and the new tests (`node --test` and `TicketLinkIndexTests`).
- `TESTER`: check in the browser/Storybook the `LongChain` story (`Fit` and the `−` button), keeping focus on links in `Markdown` on redraw with a new `Map`, `Enter`/`Space` on nested `TicketTreeView` buttons and the `Back (Alt+←)` tooltip in `TicketDialog`.
