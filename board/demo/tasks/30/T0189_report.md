# `T0189` — Board: the BLOCKED mark is bright only on open tickets

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0189_20261225-0752_CODER_blocked-mark-closed-tickets.md`

## Summary

The `BLOCKED` mark is now bright and counted in the number on a task card only while both the task and the ticket are open.
Task 25: on `T0620`, `T0622`, `T0626` the mark and corner are gray, there is no number on the card. Task 28: on `T0631` the mark is bright, number 1.
`OUT_OF_SCOPE` and the closed task (#23) look as before by computed colors and opacity.
`typecheck`, tests (69 of 69) and the Vite build passed; the new tests fail on the old code.
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `32704`. No commit.

## FAILED

- The first run of shots failed on selecting task 23 in both variants ("before" and "after"): the card was not found. After adding to the script an output of the card list before scrolling, two repeated runs passed. The cause is not established; the page showed no errors in the completed runs.
- In the first run the script labeled icons with the words `a` / `an` instead of the section name. Fixed in the script, shots and log were retaken.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `model.ts`: `blockedBadgeTone` added — the single place of the rule (open ticket by `isOpenTicket` and open task). It is used by the icon on the card, the corner and `taskBlockedCount`.
- `ReportBadges.tsx`, `styles.css`: the class `closed` moved from the common wrapper to each icon, `OUT_OF_SCOPE` still depends only on the task.
- `TicketTreeView.tsx`: the corner of a small card is chosen by each ticket.
- `TaskCard.tsx`: tooltip to the number — `Open tickets with a BLOCKED section in the report: N`.
- `model.test.ts`: a new test of the mark tone, the count test rewritten for open tickets.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/` (`?data=b5180` by default, `b5182`, `b5186`), PID `32704`, started hidden: `node BUILD/T0189/stand.mjs 5188 BUILD/T0189/dist`. Stop: `Stop-Process -Id 32704`.
- Shots `RUNLOGS/T0189_{before,after}_task{25,28,23}_{card,tree,mini,kanban}.png`, 1920 × 1080. The main ones:
  - task 25: tree (T0189_after_task25_tree.png), small zoom (T0189_after_task25_mini.png), kanban (T0189_after_task25_kanban.png), card (T0189_after_task25_card.png);
  - task 28: card and tree (T0189_after_task28_card.png), small zoom (T0189_after_task28_mini.png), kanban (T0189_after_task28_kanban.png);
  - closed task 23: tree before (T0189_before_task23_tree.png), tree after (T0189_after_task23_tree.png).

### Files

- In `gray-factory-mcp/board/src/` changed: `model.ts`, `model.test.ts`, `styles.css`, `components/ReportBadges.tsx`, `components/TaskCard.tsx`, `components/TicketTreeView.tsx`.
- `BUILD/T0189/` — build `dist/`, scripts of the test instance, build, edit and shots, Edge profiles.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0189_typecheck_log.txt).
- `npm test` — code 0, 69 of 69: [log](../../../RUNLOGS/T0189_test_log.txt).
- Old code, count test: fails, `5 !== 2`: [log](../../../RUNLOGS/T0189_test-old-count_log.txt).
- Old code with the tone test: `model.test.ts` does not load, there is no function `blockedBadgeTone`: [log](../../../RUNLOGS/T0189_test-old_log.txt).
- Vite build into `BUILD/T0189/dist` (Vite API, project configuration, own `outDir`) — code 0: [log](../../../RUNLOGS/T0189_vite_log.txt). `npm run build` was not run.
- Headless Edge, snapshot `b5180`, "before" (build `0207a2b` from `BUILD/T0186/dist` on 5189) and "after"; computed colors of icons and corners in the tree, small zoom and kanban: [log](../../../RUNLOGS/T0189_edge_log.txt). 0 page errors.
  - task 25: the number was 3, became none; `BLOCKED` was `rgb(233, 225, 106)`, became gray `rgb(148, 163, 184)`;
  - task 28: number 1, `T0631` bright, as before;
  - `OUT_OF_SCOPE` in tasks 25, 28 and 23 and everything in task 23 — the same values as "before".
- The test instance on 5189 is stopped, no own Edge processes are left. Live boards and `state.db` were not touched.

## JUDGMENT

### IssuesAndRisks

- Storybook was not run: the ticket does not require it.

### FollowUp

- `LEAD`: check the test instance and decide about the commit.
