# `T0230` — Switching into a foreign folder keeps the gray cards and the former task

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0230_20261227-2044_CODER_keep-task-on-switch.md`

## Summary

- A double click on a foreign folder makes its task active, and everything pulled in stays in place; of the former task a gray folder and the tickets with links on the canvas remain.
- The owner's chain is checked in headless Edge: the gray did not shift, of `#10` a folder with `T0122` remained, return gave the same picture.
- The case when a poll removed the link of the former task in advance is checked in the browser: no crash and no empty folder.
- `tsc` with unused names forbidden, 148 tests, build, Storybook build and `git diff --check` passed.
- Test instance `http://127.0.0.1:5189/` was replaced with the new build, PID `23032`. Nothing is committed.
- Not checked by a live hand; `b5182` and `b5180` were not opened in the browser; Storybook was only built, the stories were not opened.

## FAILED

- The first variant of the "taken place" test did not take the place: the cluster was not supposed to move off, the test failed on my wrong expectation. The test input data was fixed, after that it was checked that without the place search it fails.
- The task chip check in the browser at first did not find a case: on `b5186` there are no links between tasks. A `#14`–`#10` link was added into the poll response inside the browser, the data files were not changed. Then one check gave `FAIL` because the header text starts with the "← #14" button; the condition was fixed, the repeat is clean.
- The `cases.mjs` step "headers of different height" did not find the needed chip (`note nothing to click`), same as with the analyst. The same case `#24` ↔ `#1` passed in `pair.mjs`.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- The prototype edit was carried over to the code after `c6e7c8c` per items 1–5 of the `T0226` instruction; the fields `trees` and `order` were not carried over, unfolding was not brought back.
- Of what was deleted in `T0227` only `revealRect` with its test, `ZOOM_BAR_ROOM`, `export` of `stayShift` and the imports of `walk.ts` came back.
- Differences from the prototype:
  - `TaskDetail`: `key={canvas ?? task.id}` instead of `canvas = 0`. Without `canvas` (Storybook stories switch the task exactly this way) a task change would get into the folder branch and crash.
  - `ReviewBar` and `TaskContent` got different keys (`review-…`, `content-…`): two siblings with one `key={task.id}` would give a duplicate key warning in React.
  - `clearShift` is not exported.
- `T0222`: `enterTask` does not touch `scrollBeforePick`; the "up" button after a switch returned the page to where it stood before the task was selected (from 777 to 0).
- Tests of item 6: six `enterTask` tests in `walk.test.ts`, two in `taskLinks.test.ts`. Before the code both files failed on missing exports. The tests caught three temporary corruptions of `walk.ts` (without the place search, without the former task's tickets, with an empty folder).

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/`, PID `23032`, build `BUILD/T0230/dist-final`. The former PID `37176` was stopped after checking the command line; my temporary test instance 5231 is stopped. 5186, 5182, 5180 were not touched.
- [Log](../../../RUNLOGS/T0230_20261227-2056_CODER_keep-task-on-switch_log.txt).
- The owner's chain: before (T0230_owner_1_before.png), after the click on `#17` (T0230_owner_2_at17.png), return (T0230_owner_3_back.png).
- `#4` → `#1`: before (T0230_pair_pair_before.png), after (T0230_pair_pair_after_fit.png), after cleanup by chips (T0230_pair_cleaned.png).
- Chain of switches `#10` → `#16` → `#18` (T0230_cases_chain18.png), the canvas after cleanup with close crosses (T0230_cases_clean.png).
- Link removed by a poll: switch into `#17` (T0230_lost_17.png), into `#14` (T0230_lost_14.png).

### Files

Paths from `gray-factory-mcp/board/src/`, all changed, no commit:

- `App.tsx`, `taskLinks.ts`, `taskLinks.test.ts`
- `layout/walk.ts`, `layout/walk.test.ts`, `layout/regrow.ts`
- `components/TaskDetail.tsx`, `components/TicketTreeView.tsx`, `components/treeViewportMath.ts`, `components/treeViewportMath.test.ts`

Scripts and builds are in `BUILD/T0230/`, nothing was deleted.

### ChecksRun

- `npm --prefix board run typecheck -- --noUnusedLocals --noUnusedParameters` — clean.
- `npm --prefix board test` — 148 of 148 (was 140).
- `node BUILD/T0230/build.mjs dist-final` — passed, a Vite warning about chunk size. `build-storybook` — passed.
- `git diff --check` — exit code 0.
- Item 7, `?data=b5186`, window 1920×1080, test instance 5189 (`extra.mjs`, `link.mjs`, `cases.mjs`, `pair.mjs`), page errors and refusals 0:
  - the owner's chain and return; `Enter` and `Shift` with a double click on a folder do nothing;
  - `#4` → `#1`, cleanup with five chips on `T0082`, with the last one the folder leaves;
  - `#24` ↔ `#1` with headers of different height: the gray cards stay in the window;
  - the chain `#10` → `#16` → `#18` → `#10`; no overlaps, no cards without lines and no lines without cards;
  - cleanup by chip and close crosses; drag with the mouse; a poll with a new ticket; `Kanban`; full screen; `Reset Layout`;
  - clean canvas: the top kanban, a task chip, "← #N", `F5`;
  - the former task's link removed by a poll before the switch: in a chain and with a single pull-in.

## JUDGMENT

### IssuesAndRisks

- After several switches in a row the return is not always exact: in the chain `#10` → `#16` → `#18` → `#10` the cards and folders of `#16` and `#18` ended up 34 and 151 screen px below the original. They shifted when their task became active; the gray did not move during the switches. The numbers are the same as the prototype's.
- `Reset Layout` after a switch lays the gray out anew, the cards move.
- The gray piles up until it is closed.

### FollowUp

- `LEAD`: acceptance and commit; item 8 of the instruction (the plan `PLANS/tree-folders-walk.md` already contains the new rule).
- Owner: try it on the test instance.
