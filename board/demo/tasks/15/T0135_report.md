# `T0135` — Review of the ticket forest and task header (T0133, Codex)

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0135_20261216-1813_REVIEWER_ticket-forest-review.md`

## Summary

Checked the whole commit `4e0fa6f` (9 files in `board/src/`) and the connected board code: `App.tsx`, `TicketDialog.tsx`, `ClientIndicator.tsx`, `ClientTrail.tsx`, `TicketKanban.tsx`, all of `ticketLayout.ts`, previous versions through `git show 4e0fa6f^:<path>`.

**Verdict: `CHANGES_REQUIRED`, one required fix. The published code can be left until it is fixed:** it loses no data and breaks nothing, it is a visual repeat in one place. No need to redo the structure.

Required fix:

1. The task header shows the client data twice: the `ClientIndicator` icon and the `ClientTrail` chain side by side, the icon tooltip repeats the chain. The owner's decision (item 10) and ticket T0133 require "without repeats".

The main points on the six questions:

- The task node is removed entirely. All its fields and actions are in the header, except the repeat from fix 1. There are no edges or offset from the node in the code.
- React state is done cleanly: `key={task.id}` replaced the reset effect, which in T0088 (recommendation 6) stood as advice. Highlighting, collapsing and view behave on auto-refresh as claimed, but this is confirmed by reading the code, not by running it (`UNCHECKED`).
- The layout is right for all five cases of the ticket. A "cycle without a root" cannot happen by construction (explanation in answer 5).
- Tests: the new layout test proves the main change (all roots in one row) and really was red before the fix. Header behavior, reset on task change and highlighting are not checked automatically at all.
- Leftovers after removing the node: dead layout fields, two orphaned CSS rules, an extra re-export, imaginary memoization. All minor.
- The main risk outside the ticket's code: a forest of many unrelated tickets now goes in one very wide row, and opens centered, cut off on the left and right (`HYPOTHESIS`, volumes of real tasks were not measured). The owner's decision is needed on recommendation 1.

Review limitations: the code, tests, build and browser were not run (role rules). Everything about behavior is derived from the code and CODER logs.

## FAILED

- The `git status --short -uall` check before and after the review **did not match**. Before the review the list was empty, by the end of the review — 17 entries, at the last check already 29, the list keeps growing (`board/src/components/TicketCard.stories.tsx`, `board/src/model.ts` and files in `src/`, `tests/` with a new migration `0004_RequireTicketTask.sql`). I changed nothing in `gray-factory-mcp`, I only used reading and `git show`. The changes appeared during the review from parallel work. The subject of the review (`HEAD` = `4e0fa6f`) is not affected: the commit's files are not in the list, so this does not affect the conclusions. `model.ts` was being changed in parallel, I read from it only `TICKET_STATES` and `isOpenTicket` through unchanged imports.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/components/TaskDetail.tsx:140` and `board/src/layout/ticketLayout.ts:357-363` — stale identifiers in `collapsedRoots`. If a branch was collapsed and then one of its tickets left `DONE`, the branch stops being collapsible and the layout silently skips the identifier, but the `Expand all (N)` button stays with the old number. When the ticket becomes `DONE` again, the branch collapses by itself, without the owner's action. It was there before the commit too. Proposal: on poll, throw out identifiers that are not among `collapsibleDoneCount > 0`, or take the number from the layout (`collapsedCount`).
- Other work is going on in parallel in the working copy (migration `0004`, `TicketRecord`, `TicketView`). I did not look at it, it is not part of the ticket.

## APPROVED

The published commit `4e0fa6f` can be left without a rollback until fix 1 is done: by the code, no data losses or behavior breakage were found, the only fix concerns a repeat and is made in one place. It does not stand in the way of T0133 acceptance in substance (the node is removed, the forest from roots, links and highlighting are preserved).

## CHANGES_REQUIRED

Paths are given from the root of `gray-factory-mcp`. The note relates to the current change. Whether it blocks acceptance: no, see section `APPROVED`.

- **1. `board/src/components/TaskDetail.tsx:188-198` (import of `ClientIndicator` in line 6) — the client data is shown twice.**
  - Condition: the task has client information (`hasClientActivity`) and the leading client is known, that is, any task created after migration `0003`.
  - What happens: the `d-client` row draws the `ClientIndicator` icon (the leading client's icon, the handover dot, the "Created/Claimed/Moved" tooltip with session prefixes) and right after it `ClientTrail` with the same chain ("Created …→ Claimed …→ Moved …", the same clients and the same 8-character hashes). The icon carries nothing that is not in the chain: the icon matches the first step, the tooltip repeats all steps (`ClientIndicator.tsx:128-146`, `ClientTrail.tsx:30-50`). The ticket header does it the same way, but once: `TicketDialog.tsx:193` takes only `ClientTrail`, and the owner's decision of 15.12 (item 9, `requirements.md`) names the `TaskDetail` and `TicketDialog` headers as the place of the full chain without the icon.
  - Consequence: the owner's direct condition "without repeats" (`requirements.md`, item 10) and "Do not duplicate existing fields" (T0133, Inputs) are violated. In a narrow window the row with the icon and chain takes up extra header height. The task header now differs from the ticket header for no reason.
  - Where it came from: the task node showed the icon instead of the chain. During the move the icon was added to the already existing chain and nothing was removed.
  - Fix: remove `ClientIndicator` from `d-client` and its import, keep `ClientTrail`. Along with it goes the rule `.d-head .cli-pip` (`styles.css:378`), which exists only for the icon's dot. There is no need to lose the "Task #N · state" tooltip: the chain is visible right in the header. If the owner still wants the icon, it should be put instead of the chain, not next to it.

## FACTS

### Inputs

- Commit `4e0fa6f` (`git show 4e0fa6f`, 9 files, `+460 −497`) and the previous file versions `4e0fa6f^`; `HEAD` = `4e0fa6f`.
- Current files in full: `TaskDetail.tsx`, `TicketTreeView.tsx`, `ticketLayout.ts`, `treeViewportMath.ts` and tests, `ticketLayout.test.ts`, `TicketTreeView.stories.tsx`, `TaskDetail.stories.tsx`, `ClientIndicators.stories.tsx` (around the layout), `styles.css` (header, tree, full screen), `App.tsx` (poll and passing props), `ClientIndicator.tsx`, `ClientTrail.tsx`, `StatePill.tsx`, `TicketKanban.tsx`, `age.ts`, `package.json`, `tsconfig.json`.
- Requirements: `DOCS/board/requirements.md` (items 2, 6, 8 and 9 of the section "Task view…", item 10 "Tree roots"); ticket T0133 and report T0133; review T0088 (which of its fixes are already taken into account).
- CODER logs: `RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_red.log` (the new test red before the fix, `1 fail` of 8), `..._tests.log` (39 of 39, exit code 0).
- Search in `board/src` for leftovers of the node: `task-root`, `tr-*`, `root-stem`, `active-sig`, `tree-empty`, `rootBottom*`, `ROOT_TOP`, `ROOT_GAP`, `rootHeight` — they are no longer in the code and styles.
- `rules/reviewer.md`, `templates/review-report.md`. I did not apply the `review-csharp.md` rules: the commit contains only TypeScript and CSS.

## JUDGMENT

### Answers to the review questions

**1. Is the task node removed entirely, is everything moved without losses or repeats?** Yes, except the repeat from fix 1.

Comparison with `4e0fa6f^:board/src/components/TicketTreeView.tsx` (the `task-root` node) and the previous header:

| What was in the node | Where it is now | Assessment |
|---|---|---|
| `StateIcon` 18 px | inside `StatePill` (`TaskDetail.tsx:182`) | not lost, the extra "icon + chip" pair is gone |
| `#id` and name | `d-title` (lines 178-180), was already in the header | no repeat |
| `StatePill` | line 182, was already in the header | no repeat |
| `externalId` | line 183, was already in the header | no repeat |
| `ClientIndicator` + tooltip | lines 190-195 | **chain repeat**, fix 1 |
| Age border (`data-age`, `--ag`) and `DONE` tone | `d-head` with `data-age`/`data-st` (line 176), `styles.css:121-122`; `--ag` is set globally (`styles.css:155-156`), closed ones have no border | moved |
| "N tickets" counter and counters by state | `d-stats` (lines 230-241), `TICKET_STATES` order, zero ones are not shown, as before | moved |
| merges button, tooltip | lines 242-252, tooltip as before | moved, `active-sig` replaced with `aria-pressed` |
| cycles button, tooltip | lines 253-263 | moved |
| Lines from the node to the roots and the offset itself | none | removed |

In addition, the Kanban heading "Tickets of task #N N" (`h3.sec`) is removed: its number is duplicated by the header counter. This is justified, but left orphaned CSS rules (recommendation 4). The "Tree|Kanban" and "Full screen" actions did not change. The value of the internal merges counter now does not depend on the node: it is taken from `layout.stats`, one calculation for header and tree (`TaskDetail.tsx:150-160`), there is no second layout calculation.

Beyond the ticket, but in the spirit of the task:
- The merges highlighting became narrower: `(tree|cross) && mergeNodes.has(e.to)` (`TicketTreeView.tsx:241`) instead of "any edge into a merge node and all `cross`". This corresponds to the item "merges refer to links between tickets", it is named in the report.
- Protection against "stuck" highlighting: `hoveredId` is checked for presence in the layout (`TicketTreeView.tsx:198`). Needed because a collapsed node does not get `mouseleave`. Justified.
- The merges/cycles buttons in Kanban mode switch the view to the tree (`TaskDetail.tsx:169-172`). This is not in the owner's decision, the behavior was invented during the move. The owner decides (recommendation 6).

**2. Readability and responsibilities.**
- `TaskDetail.tsx` reads without explanations. The split into the outer `TaskDetail` (mode, full screen, transitive links, page scroll) and `SelectedTaskDetail` (everything that must reset on task change) is justified: a reset with a single `key={task.id}` (line 95) cannot be placed outside without losing the mode and full screen, which used to survive a task change. This closes recommendation 6 from T0088.
- The header–tree–layout boundary is drawn correctly in substance: the layout is computed once where its totals are needed (the header), the tree gets a ready `layout`. Flaws of the boundary:
  - the card dimensions `cardWidth: 220, cardHeight: 132` (`TaskDetail.tsx:153-154`) are knowledge about the look of the tree card, but sit in the header; in the layout its own default value `DEFAULT_CARD_H = 114` (`ticketLayout.ts:160`) no longer matches any call;
  - `TicketTreeView` accepts `onCollapseChange: Dispatch<SetStateAction<Set<string>>>` (line 34): the tree knows about the structure of the parent's state and builds `new Set(prev)` itself in `toggleCollapseBranch` (lines 187-194). More in recommendation 5;
  - the type `SignalFilter` is declared in the tree (line 20), although the header owns and changes it.
- `TicketTreeView.tsx` (517 lines) still has several reasons to change: pan and zoom (91-185), highlighting (196-255), external links (61-87), panel (257-294), node card (363-492). The commit added no reasons and removed two (the root node and its measurement), so it got better. Recommendation 3 from T0088 (extract the canvas and card) remains — the assessment did not change and was not part of this commit.
- The commit added no extra layers.

**3. Excess and duplication.**
- Repeat: fix 1.
- Leftovers after removing the node (all minor, none affects behavior):
  - `styles.css:103` (`.sec`) and `styles.css:26` (selector `.cnt`): after removing the Kanban heading no `.tsx` references them;
  - `ticketLayout.ts:42,1014` (`isRoot`) and `72,218,1020,1028` (`rootIds`): not used anywhere in the page code except tests (earlier `isRoot` built the lines from the node);
  - `ticketLayout.ts:6-7` and `185`: the node fields `width`/`height` and their part in the structural key — `TaskDetail` no longer passes them, and sets the size with options (in tests `node()` still passes them);
  - `ticketLayout.ts:756`: `if (r > 0)` is always true, because the loop starts with `firstFanRank ≥ 1` (the root fan is removed);
  - `TicketTreeView.tsx:18`: re-export of `computeFitView`, `computeInitialView`, `TreeViewMetrics` — nobody uses it (it was there before the commit too);
  - `.d-head .cli-pip` (`styles.css:378`) will disappear along with fix 1.
- Imaginary memoization: `layoutInputs` and `layoutKey` in `TaskDetail.tsx:143-147` are recalculated on every render of `App`, because `App.tsx:219` builds `ticketsOf(selectedTask.id)` anew; the layout is really held only by the key comparison in the ref (recommendation 3).
- Done beyond the ticket: see question 1 (buttons switch the view; `showTransitive` is moved outside to survive a task change, as before; reset of the collected set on Kanban→Tree transition no longer happens).

**4. React state.**
- Task change: `key={task.id}` recreates `SelectedTaskDetail` and the tree. `collapsedRoots`, `signalFilter`, `hoveredId`, the camera are reset; mode, full screen and `showTransitive` live higher and remain (it was so before too). The reset effect from the old version is removed. Correct.
- Auto-refresh with the same structure: `tickets`, `links`, `task` come as new objects, the key is the same → the cache returns the same `layout` (`TaskDetail.tsx:150-160`); `applyViewportFit` depends only on the numbers `canvasWidth/Height`, the fit fires once on mount (`TicketTreeView.tsx:111-117`, `fittedFullScreenRef`). The camera and card links do not change. Correct.
- Auto-refresh with a changed structure: the key changes → new layout → canvas dimensions change → `applyViewportFit` gets a new identity, the effect runs, but the early exit on `fittedFullScreenRef` leaves the camera as it is. The horizontal centering then stays from the old canvas, the tree may shift sideways. This is consistent with the previous rule "do not move the view after the owner's actions". Correct, but not checked visually (`UNCHECKED`).
- `Tree | Kanban`: the tree unmounts, the camera is lost (it was so before too); `collapsedRoots`, `signalFilter`, `showTransitive` now survive the switch (earlier they were reset). Consequence: highlighting turned on before leaving for Kanban comes back on return; the header button is shown pressed (`aria-pressed` takes the mode into account), there is no discrepancy. The T0133 report does not name this.
- `Full screen`: the tree stays mounted, the effect fits the view on `fullScreen` change; on return from Kanban in full screen mounting gives a fit of the whole (`ref` = `null`). Correct by the code. If the viewport is zero on mount, `applyViewportFit` returns `false`, and the fit will be repeated only when the canvas size or mode changes (`HYPOTHESIS`, a rare scenario).
- Writing to `ref` during render (`TaskDetail.tsx:149-159`) is the same technique that was in `TicketTreeView.tsx` and was noted in T0088 (React documentation: [useRef](https://react.dev/reference/react/useRef) asks not to read or write `ref` during render). The commit did not introduce the technique but moved it; it causes no error, because the key fully determines the result.
- Effects and subscriptions (`wheel`, `zoomAt` dependencies, `Esc`, page scroll lock) did not change and are removed correctly.

**5. Layout.**

| Case | Result | Evidence |
|---|---|---|
| Empty task | The layout returns an empty result with zero counters (`ticketLayout.ts:214-232`); the header shows zeros, below it the message "No tickets…" without a canvas (`TaskDetail.tsx:268-269`). Correct | test `empty task…` |
| One root | One node in row 0, canvas 288 px, fit to width. Correct | reading `ticketLayout.ts:386-432` |
| Several roots | All roots of rank 0 lie at one height (`layerY[0] = PAD_Y`, line 861); there is no root fan (lines 696-703 of the old version and the `parentId: null` branch are removed). Correct | new test, red before the fix |
| Cycle without a root | Does not occur by construction: an edge is "back" only when `number(from) < number(to)` and direction is `back` (`ticketLayout.ts:249`), so the graph of forward edges is acyclic and always has a root. A cycle of the kind "only a forward mention" gives two roots and an arc. Correct | reading; there is no test for a graph of arcs only |
| Collapsed branch | Only closed `DONE` branches are hidden, the root stays with a counter (lines 327-363). Correct | test `manual collapsing…` |
| Wide fan under a real parent | Packing into 3 columns remains, anchoring by `getExitAnchorX(parent)` (line 805), descendants of the fan shift along (lines 750-839). Correct | test `WideFanWrapped…`, story `WideFanWrapped` |

A side effect of removing the root fan, not an error: many unrelated roots now form one row about `N × 244` px wide (5000 px with 20 roots). The fit will shrink it to scale 0.2, and opening (scale not below 0.7) will center the canvas and cut off the edges (`treeViewportMath.ts:26`). Recommendation 1.

**6. Tests and Storybook stories.**
- The new test `independent trees start at the same top row…` (`ticketLayout.test.ts:140-153`) proves exactly the layout change: six roots in one row, no fan, edges and overlaps are normal. It is red without the fix (`_red.log`: one of eight). It can pass falsely in only one case: if the roots end up in one row but the descendants drift apart (it contains no x-order check); overall card overlap is checked.
- The updated `treeViewportMath.test.ts` tests only removed the `rootBottomX` parameter; the `y === 0` check is almost tautological (it checks a constant passed into the function). The case "forest wider than the window" is not covered — that is exactly where left-side clipping is possible.
- Not covered automatically at all: reset on task change (`key`), the merges/cycles buttons and their switching, highlighting modes (the logic lies inside the `useMemo` of the `TicketTreeView.tsx:197-255` component and without editing the code is not accessible to `node --test`; extracting the boundary is easy, see recommendation 2), auto-refresh, full screen mode. This is the part of the ticket that the report honestly marks as `UNCHECKED`, but the wording "39 of 39, including … merges, cycles" reads wider: these tests already existed and check the layout, not the header.
- Stories: `ForestAndTaskSwitch` (`TicketTreeView.stories.tsx:94-117`) gives a manual scenario (three roots, a collapsible branch, a task switcher), it suits TESTER but asserts nothing. The title `Board/TicketTreeView` while the component is `TaskDetail` (lines 8-9) is misleading and overlaps with `TaskDetail.stories.tsx`.
- What can be checked without changing production code: `layoutTicketGraph`, `computeInitialView`, `computeFitView` are pure functions. Highlighting and header counters can be checked after extracting a pure highlighting function (recommendation 2). Checking React state without new packages is possible only with Storybook stories.

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| The task node is removed entirely, no lines or offset | `TicketTreeView.tsx` in full, `styles.css`, search in `board/src` | There is no node, edges, `rootStems`, `ROOT_TOP/GAP`, `task-root`/`root-stem` styles | met |
| Data and actions of the node are in the header without losses | `TaskDetail.tsx:176-265`, `4e0fa6f^:TicketTreeView.tsx` | All fields and buttons are moved, table in answer 1 | met |
| No repeats in the header | `TaskDetail.tsx:188-198`, `TicketDialog.tsx:193` | The client icon and chain repeat each other | not met |
| Separate trees start from root tickets | `ticketLayout.ts:696-703,861`, test `ticketLayout.test.ts:140` | All roots in one row, no root fan | met |
| Links between tickets, highlighting, transitive links, collapsing are preserved | `TicketTreeView.tsx:196-255,328-361`, `TaskDetail.tsx:140-172` | Work through a common `layout`, state in the header | met (by code; not checked in a browser) |
| Filters, zoom/Fit, navigation, auto-refresh, Kanban, Full screen | `TicketTreeView.tsx:91-185`, `TaskDetail.tsx:43-113` | Logic is not broken, fit once per mount and `fullScreen` change | met (by code) |
| One layout calculation | `TaskDetail.tsx:150-160`; `TicketTreeView.tsx` does not call `layoutTicketGraph` | The tree gets `layout` as a prop | met |
| Compact adaptive header without clipping in normal and full mode | `styles.css:117-127,141` | Styles wrap lines and give inner scrolling, not checked visually | not checked |
| Empty task, one and several roots, collapsed branches, task change | layout tests; `key` in `TaskDetail.tsx:95` | Layout is covered by tests, task change — only by reading the code and by a story | met (task change — by code) |
| An example for TESTER through local stories | `TicketTreeView.stories.tsx:94-117`, report T0133 | The story and launch instructions exist | met |
| No unrelated changes, API and data contract did not change | `git show 4e0fa6f --stat` | Only `board/src/` (9 files), `package.json` not touched | met |
| No dead code left after removing the node | search and reading, answer 3 | There are minor leftovers | not met (recommendations, not blocking) |
| Automated tests, before/after, type check and build | `RUNLOGS/..._tests.log`, `_red.log` | 39 of 39, red test before the fix; did not run it myself (forbidden by the role) | not checked |

### Recommendations

In descending order of usefulness.

1. **`board/src/components/treeViewportMath.ts:26`, `board/src/layout/ticketLayout.ts:696-703` — a forest of many unrelated roots.** Without the task node 20 unrelated tickets give a row about 4900 px; opening goes at a scale not below 0.7 with centering, so the first trees are cut off on the left, and `Fit` shrinks to 0.2 (`HYPOTHESIS`: the typical number of roots in real tasks was not measured, I did not look in `state.db`). Proposal: for opening, when the canvas is wider than the window, set `x = VIEW_PAD` so that the first tree is fully visible, and ask the owner whether he wants packing of many roots into several rows (earlier the virtual fan gave it). Benefit: the first screen shows the start of the forest, not its middle.
2. **`board/src/components/TicketTreeView.tsx:197-255` — extract the highlighting calculation into a pure function** `computeHighlight(layout, hoveredId, signalFilter)` in a `.ts`. Benefit: the only logic changed in the commit (narrow merges highlighting, protection against stuck highlighting) gets `node --test` without new packages; now nothing checks it. Add to the tests: a graph of cycle arcs only, a forest wider than the window for `computeInitialView`, a forest plus a fan under a non-trivial parent.
3. **`board/src/components/TaskDetail.tsx:143-160` — header memoization.** `layoutInputs` and `layoutKey` are recalculated on every render of `App` (`App.tsx:219` creates the array anew), and the cache in `ref` is written during render. Proposal: either memoize `ticketsOf` in `App`, or remove the `useMemo` from `layoutInputs` and `layoutKey` and keep one key comparison. Fix the comment in line 148: "keep … its viewport" is wrong, the camera is held by `fittedFullScreenRef`, not by the cache. Benefit: less code that seems necessary (T0088, recommendation 7).
4. **Remove the leftovers of the node:** `styles.css:103` (`.sec`) and `:26` (`.cnt`), `TicketTreeView.tsx:18` (re-export), `ticketLayout.ts:42,72,218,1014,1020,1028` (`isRoot`, `rootIds`, together with checks in the test), `ticketLayout.ts:6-7,185` (node `width`/`height` and their part of the key), `ticketLayout.ts:756` (condition `r > 0`). Make the card dimensions one value: a constant next to the layout instead of the literals `220`/`132` in `TaskDetail.tsx:153-154` and the stale `DEFAULT_CARD_H = 114`. Benefit: the owner does not like extra layers, and these fields existed for the node.
5. **`board/src/components/TicketTreeView.tsx:34,187-194` and `:20` — the tree interface.** Replace `onCollapseChange: Dispatch<SetStateAction<Set<string>>>` with `onToggleBranch(id)` and `onExpandAll()`, and move `toggleCollapseBranch` into `TaskDetail`; keep the `SignalFilter` type there too. Benefit: the collapse state and its shape belong to one place, the tree stops depending on the `setState` type and on the structure of the set of collapsed branches.
6. **`board/src/components/TaskDetail.tsx:169-172` — merges/cycles buttons in Kanban mode.** Now a press silently switches the view to the tree, and the highlighted state survives leaving for Kanban. Proposal: decide with the owner whether to leave it so, whether to show the buttons only in tree mode, or at least to write in `title` that a press will open the tree. At the same time decide whether state counters are needed in the header in Kanban mode, where the columns show the same numbers (`TicketKanban.tsx:26-29`). Benefit: no behavior the owner did not order.
7. **`board/src/components/TicketTreeView.stories.tsx:8-9` — rename the file or the story title** (for example, `Board/TaskDetail/Tree`), because the component is now `TaskDetail` and the stories overlap with `TaskDetail.stories.tsx`. For `ForestAndTaskSwitch` consider a `play` function checking the reset of highlighting and collapse; I did not check the availability of `storybook/test` in the installed version (`UNCHECKED`). Benefit: the task change scenario becomes checkable, not just described.
8. **`board/src/components/treeViewportMath.ts:19,32,37` and `TicketTreeView.tsx:139` — top offset.** On opening `y = 0` (the canvas already has `PAD_Y = 24`), on `Fit` `y = VIEW_PAD`, that is 48 px from the top, on scale reset `y = 0`. Proposal: remove the `y` parameter, take one value in all three cases. Benefit: after "without extra offset" the difference between opening and `Fit` disappears too.
9. **Splitting `TicketTreeView.tsx`** — the remaining recommendation 3 from T0088 (the canvas with panning separately from the node card). The commit did not touch or worsen it. Benefit: mouse movement redraws only the canvas.

### FollowUp

- `CODER`: fix fix 1 (remove `ClientIndicator` from the task header); the minor leftovers from recommendation 4 can be taken in the same ticket.
- Owner: decide recommendations 1 and 6 (the first screen with a wide forest and what the merges/cycles buttons do in Kanban).
- `TESTER`: in the browser check on the story `ForestAndTaskSwitch`: reset of highlighting and collapse on task change, `Tree → Kanban → Tree`, `Full screen` with an expanded header in a narrow window, opening a forest wider than the window, auto-refresh when the number of tickets changes.
