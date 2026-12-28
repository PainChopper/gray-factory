# `T0093` — Repeat review of the `T0089` and `T0090` fixes (closing `CHANGES_REQUIRED` from `T0088`)

Role: `REVIEWER`
Task: `4`
SourceTicket: `MAIL/REVIEWER/IN/T0093_20261215-0300_REVIEWER_board-tree-rereview.md`

## Summary

A focused repeat review of the `T0089` and `T0090` fixes on top of the `T0084`/`T0085`/`T0087` changes in the `gray-factory-mcp` working copy was done on the code and diffs without running the build and tests.

**Verdict: `APPROVED`.** All 6 items of `CHANGES_REQUIRED` from the `T0088` report are fully closed in the code, no new violations of the `rules/review-csharp.md` rules and no regressions were found, the changes can be committed.
The permanent `node --test` tests (19 tests in 4 files) and 3 new .NET tests in `TicketLinkIndexTests.cs` check real invariants rather than trivial stubs; `board/package-lock.json` is not changed, only the `"test"` script was added to `board/package.json`, `strict: true` in `board/tsconfig.json` is kept.
Limitation of the check: by the rules of the `REVIEWER` role, the product code and tests were not run (`not checked` at the level of command execution and live browser rendering; the sources, `git diff` and the `T0089`/`T0090` reports were used).
Next step: `LEAD` can make the commit; `TESTER` — check in a real browser the visual/DOM scenarios (`WideFanWrapped`, `LongChain` with `Fit` and `−`, keeping focus in `Markdown` during polling, keyboard on nested tree buttons and the `Back` tooltip).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## APPROVED

The changes of `T0089` and `T0090` (together with the previously checked `T0084`, `T0085`, `T0087` and the issues deferred by the owner) can be accepted and committed: all 6 blockers from `T0088` are resolved correctly, contracts and types are consistent, no extra dependencies and no violations of `rules/review-csharp.md` were found.

## CHANGES_REQUIRED

none

## FACTS

### Inputs

- Ticket `MAIL/REVIEWER/IN/T0093_20261215-0300_REVIEWER_board-tree-rereview.md` and the owner's decisions in `DOCS/board/requirements.md`.
- The report of the previous review `MAIL/REVIEWER/OUT/T0088_20261215-0218_REVIEWER_board-tree-review_report.md` (the list of `CHANGES_REQUIRED` 1–6).
- The assignee reports `MAIL/CODER/OUT/T0089_20261215-0218_CODER_board-tree-scale-fan-fix_report.md` and `MAIL/CODER/OUT/T0090_20261215-0230_CODER_board-review-fixes_report.md`.
- The rules `rules/reviewer.md`, `rules/review-csharp.md`, `rules/common.md`, `principles.md` and the template `templates/review-report.md`.
- The `gray-factory-mcp` working copy (`HEAD` = `fd4a688`): `git status --short`, `git status --short -uall`, `git diff --cached`, `git diff` and full reading of the changed/new files:
  - `src/GrayFactory.Board/TicketLinkIndex.cs`, `src/GrayFactory.Board/BoardHost.cs`, `src/GrayFactory.Board/Program.cs`, `src/GrayFactory.Board/BoardSnapshotReader.cs`, `src/GrayFactory.Board/TicketDocumentReader.cs`, `tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs`;
  - `board/package.json`, `board/package-lock.json`, `board/tsconfig.json`, `board/vite.config.ts`, `board/src/test-node.d.ts`, `board/src/model.ts`, `board/src/App.tsx`, `board/src/styles.css`;
  - `board/src/layout/ticketLayout.ts`, `board/src/layout/ticketLayout.test.ts`;
  - `board/src/components/treeViewportMath.ts`, `board/src/components/treeViewportMath.test.ts`, `board/src/components/TicketTreeView.tsx`, `board/src/components/TicketTreeView.stories.tsx`;
  - `board/src/components/Markdown.tsx`, `board/src/markdown/runtimeImageSrc.ts`, `board/src/markdown/runtimeImageSrc.test.ts`, `board/src/markdown/remarkTicketLinks.ts`, `board/src/markdown/remarkTicketLinks.test.ts`;
  - `board/src/components/TicketDialog.tsx`, `board/src/components/TicketDialog.stories.tsx`;
  - a check of the built bundle `src/GrayFactory.Board/wwwroot/index.html` and `src/GrayFactory.Board/wwwroot/assets/index-Ch6doZV4.js` (the `wwwroot/` directory is ignored via `.gitignore:13`).

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| 1. Descendants of a packed 3-column fan and bypass channels | `board/src/layout/ticketLayout.ts:100-157, 710-845, 889-978`; `board/src/layout/ticketLayout.test.ts:49-106` | After packing a fan, the layers from `firstFanRank` to `maxRank` are traversed from top to bottom, re-sorted by the actual `getExitAnchorX` of the parents (including dummies of transitive edges) and packed by the linear PAVA `packOptimalX`. For `WideFanWrapped`, `T0207` (`x=48`) is left of `T0206` (`x=528`), and the children are aligned strictly under the parents (`T0209` under `T0207`, `T0208` under `T0206`, 0 crossings). Blocked upper cards of the fan are routed into `bypassLaneRelX` inside the inter-column gap (or to the right, accounting for `extraRightW` and `rightMostNodeX`), and all downward outgoing edges of the fan are brought vertically to `belowFanY` / `topBusY` without crossing the curves of neighboring rows | met |
| 2. Resilience of `TicketLinkIndex` to a locked/inaccessible file and DI in `BoardHost` | `src/GrayFactory.Board/TicketLinkIndex.cs:50-55, 137-200`; `src/GrayFactory.Board/BoardHost.cs:23-27`; `tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs:378-469` | `ParseMentions` opens the file through `FileStream` with `FileShare.ReadWrite \| FileShare.Delete` and `FileOptions.SequentialScan`. `GetMentions` catches `IOException` and `UnauthorizedAccessException`, calls `_logger.LogWarning(exception, ...)`, returns `cached?.Mentions ?? []`, and `_cache` is not overwritten, so that the next poll re-reads the file. In `BoardHost.cs`, the unused registration of `linkIndex` was removed and `ILogger<TicketLinkIndex>` is passed from the DI factory of the composition root. 3 new tests cover a locked uncached file with recovery after unlocking, a locked changed cached file without losing the old links, writing a `Warning`-level log with `IOException`, and reading while a writer is open with `FileShare.Read` | met |
| 3. `Fit` without `MIN_SCALE`, `zoomAt`, initial zoom `>= 0.7`, the `LongChain` story | `board/src/components/treeViewportMath.ts:15-49`; `board/src/components/TicketTreeView.tsx:17, 175-208, 660-672`; `board/src/components/TicketTreeView.stories.tsx:141-169`; `board/src/components/treeViewportMath.test.ts:5-59` | `computeFitView` passes `minScale = 0` and protects the calculation from zero/`NaN` sizes, allowing a chain of 20 levels to be fitted (`scale ≈ 0.1317` at height 560 px). `computeInitialView` keeps the minimum `0.7` (`INITIAL_MIN_SCALE`), `y = 24` and centers on `rootBottomX` on width overflow. `computeZoomScale` sets the lower bound `Math.min(MIN_SCALE, prevScale)`, so the `−` button after a deep `Fit` does not enlarge the tree. The `LongChain` story adds 20 tickets `T0301`–`T0320`. On the 5-second auto-refresh, `useLayoutEffect` does not reset the camera after interaction or pressing `Fit` (`userAdjustedViewRef.current = true`) | met |
| 4. Stable module-level `MarkdownAnchor`/`MarkdownImage` and `MARKDOWN_COMPONENTS` | `board/src/components/Markdown.tsx:10, 17-24, 32-99, 110-138`; `board/src/markdown/runtimeImageSrc.ts:26-63`; `board/src/markdown/runtimeImageSrc.test.ts:5-36` | `MarkdownAnchor` and `MarkdownImage` are moved to module level and passed through the module constant `MARKDOWN_COMPONENTS`, while the changing `documentPath`, `ticketsByNumber`, `onOpenTicket` are passed through `MarkdownRenderContext` with `useMemo`. Links and images keep the React component type when the `Map` in `App` is updated and are not recreated in the DOM. `resolveRuntimeImageSrc` is moved into a separate `.ts` module while keeping the re-export from `Markdown.tsx` | met |
| 5. Protection of the ticket card's `onKeyDown` from nested buttons | `board/src/components/TicketTreeView.tsx:561-567, 601-639` | The first line in the `onKeyDown` of the `.tree-node` card is `if (event.target !== event.currentTarget) return;`; `Enter`/`Space` on the nested `−N DONE` buttons and external chips are not intercepted by the card but fire on the button itself | met |
| 6. The arrow `←` in the `title` of the `Back` button | `board/src/components/TicketDialog.tsx:130`; `src/GrayFactory.Board/wwwroot/assets/index-Ch6doZV4.js` | The attribute is set as `title={'Back (Alt+\u2190)'}`; the built bundle `wwwroot/assets/index-Ch6doZV4.js` contains the string `Back (Alt+←)`. A search over `board/src` found no other JSX attributes with unexpanded HTML entities | met |
| Permanent `node --test` tests, without new npm packages, `strict: true` | `board/package.json:12, 14-27`; `board/package-lock.json`; `board/tsconfig.json:8, 15`; `board/src/test-node.d.ts:1-32`; `board/src/**/*.test.ts` | Only the script `"test": "node --test \"src/**/*.test.ts\""` was added to `board/package.json`, `board/package-lock.json` is not changed, `strict: true` and the other strict flags in `tsconfig.json` are kept (`allowImportingTsExtensions: true` is acceptable with `noEmit: true`). 19 tests in `ticketLayout.test.ts` (7), `remarkTicketLinks.test.ts` (5), `runtimeImageSrc.test.ts` (3) and `treeViewportMath.test.ts` (4) check real invariants of geometry, reduction, cycles, collapsing, `Txxxx` parsing, image paths and scale. The test files did not get into `src/GrayFactory.Board/wwwroot/` | met |
| Compliance with `rules/review-csharp.md` | `src/GrayFactory.Board/TicketLinkIndex.cs`, `src/GrayFactory.Board/BoardHost.cs`, `tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs` | One public type per file inside `namespace GrayFactory.Board`; no warning suppressions, empty `catch`, `async void`, `DateTime.Now`/`UtcNow`, `Thread.Sleep`/`Task.Delay`, reflection over private state or new single-implementation interfaces. The call `sp.GetRequiredService<ILogger<TicketLinkIndex>>()` is inside the DI registration in the composition root of the host `BoardHost.Build` | met |
| No changes by the reviewer and an unchanged working tree | `git -C gray-factory-mcp status --short` | The output of `git status --short` before and after the review matches completely (26 changed and 17 untracked files/directories, `git diff --cached` is empty) | met |
| Passing of `npm test`, `typecheck`, `build`, `build-storybook`, `dotnet build/test` and check in the browser | The `T0089` and `T0090` reports | By the rules of the `REVIEWER` role, the build and test commands and the browser were not run; `T0090` records `npm test` (19/19), `typecheck`, `build`, `build-storybook` and `dotnet test` (359/359), the visual DOM render is marked as `UNCHECKED` and requires a `TESTER` check | not checked |

### Recommendations

1. `board/src/layout/ticketLayout.test.ts` — at the next layout change, it is worth adding to the permanent set tests for the bypass channels of blocked upper fan cards (`bypassLaneRelX` + `belowFanY` with `>= 4` continuing branches, modeled on `Fan10SevenContinuing` from `T0089`) and for a packed root fan (`>= 5` roots with descendants), to protect these branches of `ticketLayout.ts:710-743, 889-911` from future regressions.
2. `board/src/components/treeViewportMath.test.ts` — it is worth adding a test of `computeInitialView` on an extra-wide graph (`canvasWidth * 0.7 > viewportWidth`) that checks centering on `rootBottomX`.

### FollowUp

- `LEAD`: accept the report and commit the accumulated changes of `T0084`/`T0085`/`T0087`/`T0089`/`T0090` in `gray-factory-mcp` (the separate improvements from `T0088` deferred by the owner — splitting `ticketLayout.ts`, `UseStaticFiles`, `<dialog>` — move into subsequent tickets after the commit).
- `TESTER`: check in the browser/Storybook the scenarios that cannot be checked statically without the DOM: `WideFanWrapped` and the live Task #1, `LongChain` (`Fit` and the `−` button), keeping focus on links in `Markdown` on the 5-second update, `Enter`/`Space` on the nested `TicketTreeView` buttons and the `Back (Alt+←)` tooltip.
