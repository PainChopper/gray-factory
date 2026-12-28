# `T0193` — Comments no longer describe a gray BLOCKED

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0193_20261227-0345_CODER_blocked-mark-comments.md`

## Summary

Five comments are fixed: not a single comment in `board/src/` promises a gray `BLOCKED` any more.
Relative to the state after `T0191` only comments are changed; `typecheck` passed. No commit.
Found outside the scope: the name of one test speaks about the gray color of "marks" in general; the ticket forbids changing tests.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/model.test.ts:43`, test name `report marks are grey in a closed task and coloured otherwise`: it checks `reportBadgeTone`, which is now visible only on `OUT_OF_SCOPE`. `report marks` can be replaced with `the tone of a closed task` or `OUT_OF_SCOPE` can be named.

## IMPLEMENTED

- `styles.css:103`, `components/TicketTreeView.stories.tsx:116`: in a closed task `OUT_OF_SCOPE` is gray, `BLOCKED` is not shown.
- `components/KanbanCard.tsx:12`, `components/TicketCard.tsx:11`, `model.ts:87`: `taskState` is described not only as a choice of color.

## FACTS

### Delivered

- [Comment-only diff relative to the state after T0191](../../../RUNLOGS/T0193_20261227-0345_CODER_comments_log.diff).

### Files

- Changed in `gray-factory-mcp/board/src/`: `styles.css`, `model.ts`, `components/TicketTreeView.stories.tsx`, `components/KanbanCard.tsx`, `components/TicketCard.tsx`. The `T0191` fix is preserved.
- `RUNLOGS/T0193_20261227-0345_CODER_before_log.diff`, `..._after_log.diff` — `git diff` before and after.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0193_20261227-0345_CODER_typecheck_log.txt).
- Comparison of the state after `T0191` with the working copy — one comment line each in five files.
- A search for `grey|gray` and comments about marks over `board/src/` — there are no other promises of a gray `BLOCKED`.
- Tests and build were not run: the ticket requires only `typecheck`. The 5188 test instance was not touched.

## JUDGMENT

### IssuesAndRisks

- none

### FollowUp

- `LEAD`: accept and decide about the commit.
