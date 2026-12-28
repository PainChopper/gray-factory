# `T0088` — Review of the board ticket tree (T0084, T0085, T0087)

Role: `REVIEWER`
Task: `4`
SourceTicket: `MAIL/REVIEWER/IN/T0088_20261215-0218_REVIEWER_board-tree-review.md`

## Summary

All uncommitted changes of `gray-factory-mcp` relative to `fd4a688` were checked: 17 changed and 14 new files.

**Verdict: `CHANGES_REQUIRED`. Do not commit before fixes 1–4.** Fixes 5–6 do not by themselves block the commit, but they take one line each and are worth doing in the same ticket. No architecture rework is needed for acceptance: all six fixes are local.

Required fixes:

1. Layout: after a fan is packed into 3 columns, its descendants stay in their old places. This is the cause of LEAD's observation about `Wide Fan Wrapped`.
2. Link index: one ticket file that is locked or deleted during reading brings down the whole `GET /api/board`.
3. `Fit` does not fit a chain of 11 levels or more: the lower cards are clipped. The T0087 acceptance is not met.
4. Viewer: on every auto-refresh all links and images of the document are removed and created again, keyboard focus is lost.
5. Tree with the keyboard: Enter on the collapse button or an external chip opens the card's ticket instead of the button's action.
6. The `Back` button tooltip shows the text `←` instead of an arrow.

The main points from the recommendations:

- The layout took 855 lines instead of the estimated 160–200. The library `@dagrejs/dagre` would replace about 280 of them, the rest are board rules. The owner should confirm the decision again; the review's advice is to keep our own for now.
- Serving images (113 lines and a handler) can be replaced by the standard static file serving of ASP.NET Core, but that requires changing the address from T0087.
- The layout and link parsing can be checked permanently without new packages: `node --test`.

Limitation: the code was not run. Conclusions about behavior are drawn from the code and documentation.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Board/TicketDocumentReader.cs:49,52` — `File.ReadAllText` also gives a 500 response if the file is locked. The code existed before these tickets, and only one window suffers. Suggestion: read the same way that will appear under fix 2.
- `board/src/App.tsx:104-120` — an open window does not re-read documents: a report that appears while the window is open is not visible until it is reopened. It was the same before the changes. Suggestion: re-read when the ticket's `updatedAt` changes.

## APPROVED

none

## CHANGES_REQUIRED

Paths are given from the root of `gray-factory-mcp`. All notes relate to the current change.

- **1. `board/src/layout/ticketLayout.ts:651-695` — fan descendants do not follow their parents.**
  - Condition: a fan of 5 or more children, and at least one of them has a descendant. The same for 5 or more root tickets of a task.
  - Cause: the X coordinates of all layers are computed at step 7 (lines 560–601), while the fan still stands in one row. Step 8 rearranges only the fan layer, for the other layers `continue` fires (line 654).
  - Consequence: the card stands far from its parent, lines cross the canvas. The calculation for the story `Wide Fan Wrapped` is in the answer to question 5.
  - Fix: go through the layers from top to bottom. After packing a fan, reorder each following layer by the parents' centers and align it with `relaxLayer(…, predsOf)`, then pack the fans of that layer. Alignment alone is not enough: the order of T0208, T0209 is opposite to the new order of their parents, and the lines would keep crossing.
  - Check: `layoutTicketGraph` is a pure function. On the story data, the center of T0208 must coincide with the center of T0206, the center of T0209 with the center of T0207.

- **2. `src/GrayFactory.Board/TicketLinkIndex.cs:142-163,175` — a read error of one file brings down the whole board.**
  - Condition: a file that is not in the cache or that has changed is open for writing by another program, is inaccessible by permissions or was deleted between `Exists` and the read. `File.ReadLines` throws `IOException` or `UnauthorizedAccessException`, and nobody higher up the call chain catches them.
  - Consequence: `GET /api/board` answers 500. An open page stops updating, and right after the host starts it is empty while the file is locked. Previously the snapshot did not depend on files. T0084 requires skipping missing files safely.
  - Fix: catch these two exceptions in `GetMentions`, write them to `ILogger` with the `exception` parameter, return the previous mentions from the cache (or an empty list) and do not update the cache, so that the next poll retries the read. Open the file with `FileShare.ReadWrite | FileShare.Delete` so that the board does not get in the writer's way.
  - Check: a test modeled on `TicketLinkIndexTests.cs:325`, but with a file that is not yet in the cache. The links of the other tickets must be returned, and after the file is released its links must appear too.

- **3. `board/src/components/TicketTreeView.tsx:39,162` — `Fit` is limited to a 25 % zoom.**
  - Condition: a chain of 11 levels or more at the default canvas height of 560 px. The tree height is about `186·n + 136` px with a root card of 80 px. At 25 % about 2136 px are visible, 11 levels need about 2182, 12 need about 2368.
  - Consequence: at 11 levels the lower card is clipped, at 12 it is not visible at all. The T0087 condition "the tree fits entirely on opening and on `Fit`" is not met. T0083 considers chains of 20+ tickets; in its prototype the lower limit was reduced to 0.10 for the same reason.
  - Fix: do not apply `MIN_SCALE` in `fitToViewport`. In `zoomAt`, take as the lower bound the smaller of `MIN_SCALE` and the current scale, otherwise the "−" button would enlarge the tree after such a `Fit`.
  - Check: a Storybook story with a chain of 20 tickets.

- **4. `board/src/components/Markdown.tsx:146-193` — the `a` and `img` components are created anew on every render.**
  - Condition: the ticket window is open. `App` re-renders on every poll, that is every 5 seconds or more often.
  - Cause: `react-markdown` uses the passed function as the element type (`hast-util-to-jsx-runtime/lib/index.js:183,200,748`). For React a new function is a different component, so it removes the old DOM and creates a new one. The React documentation calls this a mistake: [react.dev](https://react.dev/learn/preserving-and-resetting-state).
  - Consequence: the link loses keyboard focus, and a click that lands at the moment of the refresh can get lost. Images are created anew; whether flicker is visible is `HYPOTHESIS`.
  - Fix: move both components to module level with a constant `components` object, and pass `ticketsByNumber`, `onOpenTicket` and `documentPath` through context. A `useMemo` alone will not help: `ticketsByNumber` changes on every poll.
  - Check: in Storybook, re-render `Markdown` with a new `Map` and make sure the link node is the same and focus is preserved.

- **5. `board/src/components/TicketTreeView.tsx:552-557` — keyboard on nested buttons.**
  - Condition: focus is on the `−N DONE` button or on an external chip, Enter is pressed.
  - Consequence: the event bubbles up to the card, which calls `preventDefault()` and opens its ticket. You cannot collapse a branch or follow a chip from the keyboard.
  - Fix: at the start of the handler, return if `event.target !== event.currentTarget`.

- **6. `board/src/components/TicketDialog.tsx:130` — `title="Back (Alt+←)"`.**
  - Consequence: in a JSX string attribute such notation is not expanded, the tooltip shows `←` literally.
  - Fix: write `←` or `title={'Back (Alt+←)'}`.

## FACTS

### Inputs

- `git diff HEAD` and the new files of `gray-factory-mcp`, `HEAD` = `fd4a688` — the subject of the review.
- Tickets and reports T0084, T0085, T0087; reports T0082 and T0083; `DOCS/board/requirements.md` — requirements and grounds for decisions.
- `rules/review-csharp.md`, `rules/csharp-coding.md` — the language rules. No violations from the `review-csharp.md` list were found in the new code.
- `board/node_modules/` — the behavior of `react-markdown` 10.1.0 and `mdast-util-find-and-replace` 3.0.5.
- Documentation: [static files in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/static-files?view=aspnetcore-10.0), [File.ReadLines](https://learn.microsoft.com/en-us/dotnet/api/system.io.file.readlines?view=net-10.0), [useRef](https://react.dev/reference/react/useRef), [dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog), [dagre](https://github.com/dagrejs/dagre/wiki).
- `git status --short -uall` before and after the review is the same (31 files), `git diff --cached` is empty.

## JUDGMENT

### Answers to the review questions

**1. Responsibilities**

| File | Reasons to change | Boundary and benefit |
|---|---|---|
| `TicketLinkIndex.cs` (394) | Task statement format (165–358); file cache (133–163); building links (57–131) | Move text parsing into a separate class: it can be tested with a string, without files. Do not split cache and building |
| `ticketLayout.ts` (855) | Board rules: cycles, reduction, collapsing, fan; general algorithm: layers, order, coordinates | Two files: graph rules and geometry. Only this way will replacing the algorithm not touch the rules |
| `TicketTreeView.tsx` (667) | Panning and zoom (144–254); highlighting (266–323); root lines (326–347); ticket card (524–636) | Extract the canvas with panning and the node card. Now every mouse move re-renders all cards; a canvas with `children` removes that |
| `TicketDialog.tsx` (314) | Window, history, link strip, documents | Splitting is not required: the parts are already separated into functions or short |
| `App.tsx` (207) | Polling, navigation history, document loading, markup | Move the history into `useTicketHistory`: the Storybook story (`TicketDialog.stories.tsx:166-203`) currently repeats the same logic |

**2. SOLID and information hiding**

- Dependencies are directed correctly: the page depends on the contract, the host on `ITrackingReader`. There are no unnecessary interfaces in C#.
- Replacing the layout "in one file" is not entirely true:
  - `TicketTreeView.tsx:338-340` draws the lines to root tickets itself and knows the fan margins: `13` is `FAN_GAP_Y / 2`, `14` is `FAN_GUTTER - 4`. Another algorithm with roots at different heights would get wrong lines.
  - `TicketDialog.tsx:2` takes `ticketNumber` from the layout module, although it is a model function.
  - Inside the file, the board rules and the algorithm are one function of 700 lines, so its middle would have to be changed.
- `BoardHost.cs:24` registers `TicketLinkIndex` in the container, but nobody gets it from there: it is passed by hand on the line below.

**3. "Reinvented wheels"** — in the table below.

**4. Link index**

- A change, deletion and a ticket leaving the snapshot are handled correctly and covered by tests. A renamed file counts as missing: the path in the database does not change, the links disappear, the card remains.
- A half-written file does not get stuck in the cache: size and time are taken before reading (149–161), so after writing finishes they will not match and the file will be read again.
- Concurrent requests are safe: the worst case is a repeated read. There is no separate test for this.
- A locked file — fix 2.
- The cost of polling: one `FileInfo` check per ticket and building a list in memory, the text is not re-read. For 527 tickets the response grows by about 55 KB (T0082). Time was not measured — `UNCHECKED`; from the code there is no reason to change the scheme.

**5. Layout**

| Case | Conclusion |
|---|---|
| Cycle | Correct: back links are excluded from the layers (201–228) and drawn separately. When a branch is collapsed, its cycles also disappear from the header counter |
| Several roots | Correct up to 4. From 5 roots packing kicks in, and the defect of fix 1 appears |
| Wide fan with descendants | Incorrect: fix 1. In addition, a child with two or more descendants does not get into packing (608), so a fan of 7 with three such children will stay in one row |
| Collapsed branch | Correct: only closed branches of `DONE` are hidden (279–305) |
| Empty task | Correct: a separate return (166–184) and a caption in the tree |

The cause of LEAD's observation, card centers relative to T0200:

| Card | Before packing | After packing | Descendant stayed at | Discrepancy |
|---|---|---|---|---|
| T0206 | 488 | 240 (row 2, column 3) | T0208: 488 | 248 px |
| T0207 | 732 | −240 (row 3, column 1) | T0209: 732 | 972 px |

The line T0207 → T0209 goes from left to right across the line T0206 → T0208, hence the crossing.

Another consequence of packing: the comment on line 610 promises continuing branches in the bottom row, but with 4 or more such children some end up higher, and their lines pass under other cards.

**6. React state**

- Subscriptions (`wheel`, `keydown`, `ResizeObserver`, timer) are removed correctly. The view and history are not reset on auto-refresh. Exception: if the height of the root card changed and the owner has not yet moved the tree, `Fit` will repeat.
- Recreation of links — fix 4. The whole Markdown is parsed again on every `App` render; it was so before too.
- `TicketTreeView.tsx:69-82` reads and writes a `ref` during render, which the React documentation forbids. Besides, the cache is not needed against "jumps": the function gives the same coordinates for the same data. It only saves computation time.
- On the first ticket of the history `Alt+←` is not intercepted (`TicketDialog.tsx:83`), and the browser may leave the board page.

**7. Duplication and leftovers**

- Unused: `DoneFlag.tsx`; the variable `--s-done-gold`; the parameter `initialTab` in `App.openTicket`, `TaskDetail` and `TicketTreeView`; the layout fields `rank`, `primaryParentId`, `rootIds`, `directEdgeCount`, `crossEdgeCount`, `wrappedFanCount`, as well as `strength` and `sections` of lines; the settings `gapX`, `rankGap`, `fanWrapThreshold`, `fanColumns`.
- Unreachable: `IsDatabasePath` (`RuntimeFileResolver.cs:75-86`) — `.db` is not in the image list anyway.
- Repeats within one language: the "path inside directory" check in `MailPathResolver` and `RuntimeFileResolver`; line colors in `TicketTreeView.tsx:355-416` and `styles.css:13`; the closed card styles `.card` and `.node-card`; the `ticket://` address in the plugin and `Markdown.tsx`.
- The legend has already diverged from the lines: `Tree branch` is shown in the color `#4fc9c0`, while an ordinary line is `#4b6169`.
- Between C# and TypeScript the `Txxxx` pattern, the report marker `_report.md` and the link direction rule are repeated (`ticketLayout.ts:201` compares the numbers again). The first two are unavoidable without shared code, the third can be removed.
- Beyond the tickets: a highlight filter by the merge and cycle counters (`signalFilter`).

**8. Testability**

- The .NET tests prove the parsing rules of T0084, the cache, the delivery of `links` and the image route of T0087.
- Can pass falsely: the case `../outside.md` (`TicketLinkIndexTests.cs:285`). The test creates a file with a different name, so the result is empty even without a boundary check. The boundary itself is proven by the neighboring cases `MAIL/../state.db` and `MAILBOX/T0001.md`.
- There are no tests for a locked file and concurrent requests.
- T0085 and the part of T0087 about `Fit` are not covered by permanent tests: the Storybook stories assert nothing.
- A permanent check without new packages: the script `"test": "node --test"`. `ticketLayout.ts` imports only types, `remarkTicketLinks.ts` imports nothing, and according to the T0085 report both have already been run in Node.js 24.21. The input is arrays of nodes and links or a Markdown tree, the result is the returned data, no mocks are needed.
- `resolveRuntimeImageSrc` cannot be checked that way: the function lives in `Markdown.tsx` next to JSX. It needs to be moved to a `.ts` file.

### Homemade solutions

| Solution | Place and size | Ready-made facility | What it would replace | What prevents it | Conclusion |
|---|---|---|---|---|---|
| Graph layout | `ticketLayout.ts`, 855 lines | `@dagrejs/dagre` | Layers, order, coordinates, curves: about 280 lines | A new package; the documentation has no packing of a row into several lines; the board rules remain our own | Keep, confirm the decision with the owner |
| Panning and zoom | `TicketTreeView.tsx:144-254`, about 110 lines | `d3-zoom` | Gestures and scale calculation, about 70 lines | A new package; `Fit` remains our own | Keep, extract separately |
| `Txxxx` in Markdown | `remarkTicketLinks.ts`, 91 lines | `mdast-util-find-and-replace` (installed as a dependency of `remark-gfm`) | Replacement in plain text | Does not handle inline code, and numbers and paths are more often written that way; needs a direct dependency | Keep |
| Parsing task statements | `TicketLinkIndex.cs:165-358`, about 190 lines | Markdig | Parsing of headings and code blocks, about 100 lines | T0084 forbids new packages; the section rules remain our own | Keep |
| Image paths and types in the host | `RuntimeFile*.cs`, 113 lines, and the handler | `UseStaticFiles` with `PhysicalFileProvider` and `FileExtensionContentTypeProvider` | All three files and the handler, about 10 lines instead of them | T0087 specifies the address `?path=` and code 400; the standard facility gives a path-style address and 404 | Replace, if LEAD agrees on a new address |
| Image paths on the page | `Markdown.tsx:24-83`, 60 lines | The browser's `URL` | Normalization of `.` and `..`, about 20 lines | `URL` silently drops extra `..`; the rule of paths from `RUNTIME_ROOT` remains | Keep, simplify |
| Navigation history | `App.tsx:66-102`, about 35 lines | History API | The button and `Alt+←`, will add the mouse "Back" button | On closing the window the browser history would have to be cleared; breadcrumbs still need a list | Keep, simplify |
| Viewer window | `TicketDialog.tsx`, backdrop and `Esc` | `<dialog>` and `showModal()` | Backdrop, `Esc`; will add focus trapping, which is missing now | The window was made earlier, style changes are needed; the click on the backdrop remains our own | Replace in a separate ticket |

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| T0084: 6 parsing rules, order, merging | `TicketLinkIndex.cs`, `TicketLinkIndexTests.cs` | Conforms | met |
| T0084: inaccessible files are skipped safely | `TicketLinkIndex.cs:142-175` | A missing one is skipped, a locked one gives 500 | not met |
| T0085: 8 icons, `DONE` without an age border | `StateIcon.tsx`, `styles.css:105-109,193-196` | All states are there, no border; cross-check against the mockup was not done | met |
| T0085: `Tree` by default, kanban preserved | `TaskDetail.tsx:29,73-89` | Conforms | met |
| T0085: packing of wide fans | `ticketLayout.ts:603-695` | The fan is packed, descendants are not aligned | not met |
| T0085: collapsing only by hand | `TicketTreeView.tsx:44,256-263` | Conforms; does not work from the keyboard | met |
| T0085: the view does not jump on auto-refresh | `TicketTreeView.tsx:170-181` | No reset after the owner's actions | met |
| T0085: links, `Back`, breadcrumbs, full screen | `App.tsx`, `TicketDialog.tsx`, `remarkTicketLinks.ts` | The logic is correct; links are recreated on poll | met |
| T0087: the tree fits entirely | `TicketTreeView.tsx:162` | Not met from 11 levels | not met |
| T0087: no horizontal scroll | `styles.css:48-58` | Correct by the styles, not checked in the browser | not checked |
| T0087: safe image serving | `RuntimeFileResolver.cs`, `RuntimeFileTests.cs` | Conforms | met |
| No new packages | `git diff HEAD` | `package.json` and project files are not changed | met |
| Build and 356 tests | T0087 report | Running is forbidden by the role | not checked |

### Recommendations

In descending order of benefit:

1. **Layout, the owner's decision.** The T0083 estimate was 160–200 lines and about 50 for the canvas; it came out as 855 and about 110. The "0 packages" argument now costs about 280 lines of a general algorithm without permanent tests. But the defect of fix 1 is in the fan packing, which `dagre` does not do, and about 575 lines will remain in any case. Advice: keep our own, cover it with tests and return to `dagre` at the next defect in order or coordinates. The package size (17–18 KB according to T0083) and compatibility with TypeScript 6 are `UNCHECKED`.
2. **Permanent page tests.** Add `node --test` for the layout and link parsing, move `resolveRuntimeImageSrc` into `.ts`. This will protect the most complex code without new packages.
3. **Split `ticketLayout.ts`** into graph rules and geometry, compute the lines to the root there as well, move `ticketNumber` into `model.ts`. Then the promise of "replacement in one file" will become true.
4. **Images next to the document.** `Markdown.tsx:65-78`: `![](shot.png)` is looked up from `RUNTIME_ROOT`, while ordinary viewers look next to the document. Treat a path as root-based only if it starts with `MAIL/`, `DOCS/` and other known directories. There are currently no images in the Markdown files of `MAIL/` and `DOCS/`, so the fix is not urgent.
5. **Remove the leftovers** from answer 7: less code that seems necessary. Take the line and legend colors from CSS variables.
6. **`TaskDetail.tsx:74` — `key={task.id}` for the tree.** Removes the reset effect (50–54) and the tracking of task changes in `Fit`.
7. **Layout cache** (`computeLayoutStructuralKey` and `ref`, about 30 lines): remove it or confirm it with a measurement. T0085 required it, so LEAD decides.
8. **Simplify `RuntimeFileResolver`** if the standard serving does not fit: a directory check and an extension list are enough. Merge the directory check with `MailPathResolver`.
9. **Navigation history:** move into `useTicketHistory` and store only the list. `index` is not needed because there is no "Forward" button. Always intercept `Alt+←` while the window is open.
10. **Fan with branching children** (`ticketLayout.ts:608`): decide whether packing is needed when the children have 2 or more descendants each.

### FollowUp

- `CODER`: fixes 1–6 in one ticket, with tests for a fan with descendants and for a locked file.
- `TESTER`: check in the browser the fan, `Fit` on a long chain, a narrow window and focus in the viewer during auto-refresh.
- The owner: confirm our own layout at its actual volume or allow `@dagrejs/dagre`.
- `LEAD`: decide whether the image address may be changed for the sake of standard file serving.
