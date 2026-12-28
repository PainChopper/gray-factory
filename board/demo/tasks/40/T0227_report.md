# `T0227` — Remove unfolding another task, a "1 of 65 tickets" label on the folder

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0227_20261227-2029_CODER_remove-unfold.md`

## Summary

- Unfolding another task is removed from the code; on the folder, instead of the `+` and `−` buttons, a gray label `1 of 65 tickets` (at small zoom `1 of 65`), with all tickets on the canvas there is none.
- The whole list of item 7 was gone through in the browser; positions of all cards and folders in 16 states matched the build before the removal.
- `tsc` with unused names forbidden, 140 tests, build and Storybook build are clean; test instance 5189 was replaced (PID 37176).
- The plan `PLANS/tree-folders-walk.md` was not changed: that is item 6 of the instruction, it is for `LEAD`.

## FAILED

- The first check of a poll with a new own ticket changed nothing: the tickets were not added to `ticketsByTask`. The scenario was fixed and repeated.
- The label check in full screen expected the normal text, but there it is small zoom (`1 of 2`); the condition was fixed.
- After the removal `tsc` found an extra import `folderIdOf` in `walk.test.ts`; removed.

## BLOCKED

none

## OUT_OF_SCOPE

- `PLANS/tree-folders-walk.md` describes unfolding; update per item 6 of the `T0225` report.

## IMPLEMENTED

- Removal and simplifications per items 1–3 and 5 of the instruction. Done by the analyst's script `BUILD/T0225/cut.py`, redirected to the working copy (the copy is `BUILD/T0227/cut.py`); the resulting diff was viewed and checked separately.
- The label per item 4: `TaskFolder.tsx`, counting in `TicketTreeView.tsx`, styles. It is not a button; a double click on it opens the task.
- Two comments in the Storybook stories were fixed.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/`, PID 37176.
- Screenshots: the label, normal zoom (T0227_label_usual.png), small (T0227_label_mini.png), all tickets on the canvas (T0227_all.png), full screen (T0227_full.png)
- [Log](../../../RUNLOGS/T0227_20261227-2044_CODER_remove-unfold_log.txt)

### Files

Paths relative to `gray-factory-mcp/board/src/`, all changed, no commit:

- `layout/`: `walk.ts`, `walk.test.ts`, `regrow.ts`, `ticketLayout.ts`
- `components/`: `TaskDetail.tsx`, `TaskFolder.tsx`, `TicketTreeView.tsx`, `TicketTreeView.stories.tsx`, `treeViewportMath.ts`, `treeViewportMath.test.ts`
- `styles.css`, `T0227` lines: 379 (`.folder-more` instead of `.folder-count`), 385–386 (instead of `.node-folder.mini .chip.more`). `T0228` lines: 254–255, 258, 265, 276.

### ChecksRun

- There were 154 tests, now 140: unfolding tests deleted, the test `a folded task takes along…` replaced with a short `withoutStrays` test.
- Headless Edge, `b5186`, real mouse events, both scripts on the new and the former build:
  - pull-in by chip and closing by a repeat one, the label `1 of 2` → none → `1 of 2`;
  - poll with a new ticket of a foreign task: `1 of 3`, nothing shifted;
  - poll with seven new own tickets: a covered foreign task moved with its folder; a card moved with the mouse stayed in place, a covered folder left alone; no overlaps;
  - dragging a folder alone and with `Shift`, `Reset Layout`, the close cross, double click on the title and on the label;
  - the middle of a chain closed: cards without lines left;
  - full screen, `Kanban` and back.
- The differences from the former build are only in the label and the absence of the button.

## JUDGMENT

### IssuesAndRisks

- On a poll with seven new tickets the task's own cards in view shifted on screen because the tree was rebuilt; in the former build the same.
- Below about 40% zoom the label reads poorly (noticed by the analyst already).

### FollowUp

- `LEAD`: commit separately from `T0228`; update the plan; after this `T0226` can go.
