# `T0137` — Compact task header, Montevideo time and cleanup of the node remains

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0137_20261216-1825_CODER_task-header-compact.md`

## Summary

The height of the selected task's header went down by one line (it was four lines, now three): the client trail is in the state line to the right of the creation date, the duplicate icon is removed. `formatMoment` shows Montevideo time (`2026-12-16 18:14`, without a zone label) through `Intl` with the name `America/Montevideo`; this applies both in the header and in the "read …" line. The node remains and the bogus memoization from T0135 are removed. `npm test` (42 of 42), `typecheck` and `vite build` pass. I did not look with my eyes (`UNCHECKED`).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/model.ts` and `board/src/components/TicketCard.stories.tsx` were changed by another CODER (T0136); I did not touch them. In `git status` they are marked as modified, but not by me.

## IMPLEMENTED

- `board/src/age.ts`: `formatMoment` formats through `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', hourCycle: 'h23' })`. A string without a zone is treated as UTC (`Z` is appended). The computer's zone has no effect.
- `board/src/age.test.ts` (new): three tests, including the change of day (`2026-12-17T01:30Z` → `2026-12-16 22:30`, `2027-01-01T02:00Z` → `2026-12-31 23:00`) and input with the offset `+00:00` and without a zone.
- `board/src/components/TaskDetail.tsx`: `ClientTrail` is moved into `d-sub` after the creation date, the separate line and `ClientIndicator` with its import are removed. Without client data `hasClientActivity` outputs nothing, there is no empty space. The line already wraps (`flex-wrap`), text is not clipped.
- `board/src/styles.css`: removed `.sec`, `.cnt` (from a shared selector), `.d-head .cli-pip`; the rule `.d-client .cli-sess-badge` is replaced by `.d-sub .cli-trail{min-width:0}` and `.d-sub .cli-sess-badge{flex-wrap:wrap;min-width:0}`.
- `board/src/components/TicketTreeView.tsx`: removed the unused re-export of `computeFitView`, `computeInitialView`, `TreeViewMetrics`.
- `board/src/layout/ticketLayout.ts`: removed `isRoot`, `rootIds`, the input fields `width`/`height` of the node (and their part in the structural key), the options `cardWidth`/`cardHeight`, the always-true `if (r > 0)`. The card size is set by one pair of constants `CARD_W = 220`, `CARD_H = 132`; the outdated `DEFAULT_CARD_H = 114` and the literals in `TaskDetail` are deleted. The output `width`/`height` of the node are kept: `TicketTreeView.tsx:388-389` and the canvas height calculation read them.
- `TaskDetail.tsx`: `layoutInputs` and `layoutKey` are computed without `useMemo`, the cache by key in `ref` stayed; the incorrect comment about the viewport is replaced by an accurate one. `fittedFullScreenRef` holds the tree view, it did not change.
- `board/src/layout/ticketLayout.test.ts`: removed the checks of `rootIds`, `width`/`height` in `node()` and the card size options; the height test `20 * 132 + ...` stayed and now relies on the constant.

## FACTS

### Delivered

- Report: `MAIL/CODER/OUT/T0137_20261216-1825_CODER_task-header-compact_report.md`.
- Logs: `RUNLOGS/T0137_red.log`, `RUNLOGS/T0137_tests.log`, `RUNLOGS/T0137_typecheck.log`, `RUNLOGS/T0137_build.log`, `RUNLOGS/T0137_diffcheck.log`.
- Build (not into product directories): `BUILD/T0137/vite`.

### Files

All paths in `gray-factory-mcp/board/src/`:
- `age.ts`, `components/TaskDetail.tsx`, `components/TicketTreeView.tsx`, `layout/ticketLayout.ts`, `layout/ticketLayout.test.ts`, `styles.css` — changed.
- `age.test.ts` — created.
- Before removal, every remnant was checked by searching `board/src`: `.sec`, `.cnt`, `isRoot`, `rootIds`, `DEFAULT_CARD_*`, `cardWidth` were used only in the places being removed and in tests. `.cli-pip` in other places (cards, roles) is still needed.

### ChecksRun

- Before the fix `npm test` → red: three new tests failed (`2026-12-17 01:30 UTC` instead of `2026-12-16 22:30` and so on), `RUNLOGS/T0137_red.log`.
- `npm test` in `board` → 42 of 42, code 0.
- `npm run typecheck` → code 0.
- `npx vite build --outDir runtime/BUILD/T0137/vite --emptyOutDir` → code 0.
- `git -C gray-factory-mcp diff --check` → code 0, no errors.
- I did not change the T0136 files (`src/`, `tests/`, `README.md`, `model.ts`, `TicketCard.stories.tsx`).

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: the header was not looked at in a browser. It is not confirmed by eye that in a narrow window the trail wraps below the date and that the header block is really shorter; according to the code, the `d-sub` line has `flex-wrap`.
- A hypothesis about the zone: `America/Montevideo` currently has a fixed offset of UTC-3 (no daylight saving time); `Intl` will take into account any change in the browser's zone database, but the test checks only winter and summer dates of 2026 as UTC-3.
- The behavior of `if (r > 0)`: removed on the grounds that fans are now created only for the children of a parent (rank no less than 1). If a fan of roots appears later, the condition must be restored. The layout tests pass.
- Auto-refresh: the layout is still taken from the cache by the structural key, but this is confirmed by reading the code, not by running it.

### FollowUp

- `TESTER` or the owner: look at the task header in Storybook or on the board (a narrow window, a task without a client, a task with a trail of several steps) and at the dates in the header and in the "read …" line.
