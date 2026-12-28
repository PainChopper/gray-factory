# `T0191` — Board: closed tickets have no BLOCKED icon

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0191_20261227-0340_CODER_blocked-mark-open-only.md`

## Summary

The `BLOCKED` icon, the small card corner and the number now exist only for an open ticket in an open task; there is no gray `BLOCKED` any more.
On the shots: `T0634`, `T0620`, `T0622`, `T0626` have neither icon nor corner, `T0643` has a bright icon and the number on the task card is 1.
The color and opacity of `OUT_OF_SCOPE` on these cards are the same as before the fix.
`typecheck`, tests (69 of 69) and the Vite build passed. The new test on the old code fails at load: the rule function does not exist there yet.
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `20168`. No commit.

## FAILED

- At the check right after `kill` the auxiliary "before" test instance on 5189 (PID `39584`) was still listed as listening on the port. At the repeated check it was no longer there.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `model.ts`: instead of `blockedBadgeTone` — `showsBlockedMark` ("show or not"). It is the single place of the rule, used by the icon, the corner and `taskBlockedCount`.
- `ReportBadges.tsx`: on a closed ticket the `BLOCKED` icon is not drawn; if there are no other icons, there is no empty wrapper either.
- `TicketTreeView.tsx`, `styles.css`: the corner only by the same rule, the style `.mini-blocked.closed` is removed.
- `model.test.ts`: the tone test is replaced with a "show or not" test.
- `TicketKanban.stories.tsx`: the example ticket with two icons was moved to `IN_PROGRESS` so that the example still shows both; the caption of the closed task example was corrected.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/` (`?data=b5180` by default, `b5182`, `b5186`), started hidden through `BUILD/T0191/start.ps1`. Stop: `Stop-Process -Id 20168`.
- Shots 1920 × 1080:
  - task 28: task card with the number (T0191_after_task28_lane.png), tree (T0191_after_task28_tree.png), small zoom (T0191_after_task28_mini.png), kanban (T0191_after_task28_kanban.png);
  - task 25: tree (T0191_after_task25_tree.png), small zoom (T0191_after_task25_mini.png), kanban (T0191_after_task25_kanban.png);
  - "before" — `RUNLOGS/T0191_before_*.png`.
- The orange dots on small cards are the branch merge mark, not `BLOCKED`.

### Files

- Changed in `gray-factory-mcp/board/src/`: `model.ts`, `model.test.ts`, `styles.css`, `components/ReportBadges.tsx`, `components/TicketTreeView.tsx`, `components/TicketKanban.stories.tsx`.
- `BUILD/T0191/`: build `dist/`, scripts of the edit, build, test instance and shots, Edge profiles.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0191_typecheck_log.txt).
- `npm test` — code 0, 69 of 69: [log](../../../RUNLOGS/T0191_test_log.txt).
- The new test on the old code — code 1, `does not provide an export named 'showsBlockedMark'`: [log](../../../RUNLOGS/T0191_test-old_log.txt).
- Vite build into `BUILD/T0191/dist` (`build.mjs`) — code 0: [log](../../../RUNLOGS/T0191_vite_log.txt). `npm run build` was not run.
- Headless Edge, snapshot `b5180`: "before" (`BUILD/T0189/dist` on 5189) and "after"; computed colors in the tree, small zoom and kanban, 0 page errors: [log](../../../RUNLOGS/T0191_edge_log.txt).
- A search over `board/src/` (`blockedBadgeTone`, `blockedClosed`, `.mini-blocked.closed`) — no remnants. `.rep-badge.closed` and `reportBadgeTone` are kept for `OUT_OF_SCOPE`.

## JUDGMENT

### IssuesAndRisks

- The bright icon was checked on an example: `T0643` was moved to `IN_PROGRESS` in the data snapshot, this is not live data.
- Storybook was not run.

### FollowUp

- `LEAD`: check the test instance and decide about the commit.
