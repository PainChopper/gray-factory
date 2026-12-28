# `T0186` — Board: the `forward link` arrows run next to their own cards

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0186_20261225-0724_CODER_arc-lane-near-cards.md`

## Summary

Each side arrow now stands in the nearest free spot to the right of its two cards.
Task 25: the lane `T0615` → `T0614` moved from x = 1733 to x = 520, into the gap left of `T0609`.
On the three snapshots (40 arrows) no vertical and label crosses a card, a vertical or a label of another arrow; no lane became farther right; the cards stand in the same place to the pixel.
`typecheck`, tests (68 of 68) and the Vite build passed; three new tests fail on the old code.
Where a neighboring tree stands 24 px away, the arrow still goes far right (for example, `T0181` → `T0180`, x = 4311) — the ticket rule requires exactly that.
One label lies on a tree branch line: `T0488` → `T0487` on top of `T0486` → `T0490` (the ticket did not forbid this).
The test instance `http://127.0.0.1:5188/` runs with the new page, PID `21052`. No commit.

## FAILED

- First run of the new tests: one failed on the new code, because it compared the lane with the edge of one card, while the two cards of the arrow differ by 0.06 px. A tolerance of less than 1 px was added to the test, the repeated run passed.
- Editing the test through `sed` converted `ticketLayout.test.ts` in the working copy from CRLF to LF. CRLF was restored, the diff has only the added lines.
- The first close-up shots of task 11 came out at zoom 0.4 with unreadable labels. Reshot at 73 % in two frames.

## BLOCKED

none

## OUT_OF_SCOPE

- `board/src/layout/ticketLayout.ts`: arrows now pass inside the tree, and the layout does not count lines of branches and cross links as an obstacle for labels. On the shots it is one label of 40. If it is in the way, a separate ticket is needed.

## IMPLEMENTED

- `ticketLayout.ts`: instead of common lanes from the right edge of all cards (`rightMostNodeX`, `lanes`, `ARC_LANE_GAP`) — a search for a spot for each arrow, short ones first. The old mechanism is removed.
  - Only cards, verticals and labels at the height of the arrow or its label are taken into account.
  - Margins: the line no closer than 22 px to the right of a card and 8 px to the left, verticals no closer than 12 px to each other, 84 × 14 px reserved for a label (the measured width of `forward link` is 73.5 px).
  - The label takes a spot near the middle of its line, where possible not on the horizontal of another arrow.
- The tree width is computed from cards, fans and the arrows themselves with labels.
- `ticketLayout.test.ts`: three tests — separate trees on the right; a far branch of its own tree; a card close on the right at the height of the arrow.

## FACTS

### Delivered

- "Before/after" lanes table: [T0186_lanes.md](../../../RUNLOGS/T0186_lanes.md).
- Screenshots `RUNLOGS/T0186_{before,after}_*.png`, 1920 × 1080:
  - task 25: before (T0186_before_task25.png), after (T0186_after_task25.png), close-up (T0186_after_task25_arcs.png);
  - task 11: before (T0186_before_task11.png), after (T0186_after_task11.png), top close-up (T0186_after_task11_arcs1.png), bottom close-up (T0186_after_task11_arcs2.png);
  - task 51: before (T0186_before_task51.png), after (T0186_after_task51.png), close-up (T0186_after_task51_arcs.png).
- Test instance `http://127.0.0.1:5188/`, PID `21052`, started hidden: `node BUILD/T0186/stand.mjs 5188 BUILD/T0186/dist`. The board is chosen by address: `?data=b5180` (default), `b5182`, `b5186`. Stop: `Stop-Process -Id 21052`. Ticket documents do not open on the test instance.

### Files

- `gray-factory-mcp/board/src/layout/ticketLayout.ts` — changed.
- `gray-factory-mcp/board/src/layout/ticketLayout.test.ts` — changed.
- `BUILD/T0186/` — builds `dist/` and `dist-old/`, scripts of the test instance, shots and checks, copies of the old files.

### ChecksRun

- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0186_typecheck_log.txt).
- `npm test` — code 0, 68 of 68: [log](../../../RUNLOGS/T0186_test_log.txt).
- Vite build into `BUILD/T0186/dist` (through the Vite API, project configuration, own `outDir`) — code 0: [log](../../../RUNLOGS/T0186_vite_log.txt). `npm run build` was not run.
- New tests with the old `ticketLayout.ts` — 3 failures, the other 10 tests of the file pass: [log](../../../RUNLOGS/T0186_test-old_log.txt).
- [Programmatic check](../../../RUNLOGS/T0186_verify.mjs) of all tasks of the three snapshots, with transitive links hidden and shown (244 layouts): 0 violations, 0 labels on horizontals of other arrows, cards, height and other lines match the old ones: [log](../../../RUNLOGS/T0186_verify_log.txt).
- Labels on top of tree lines: 1 of 40: [log](../../../RUNLOGS/T0186_branches_log.txt).
- Lanes that stayed in place or almost in place: `T0026` → `T0025` (#4, an arrow at the right edge of the task); `T0181` → `T0180` (#5), `T0286` → `T0285` and `T0299` → `T0298` (#10), `T0317`, `T0319`, `T0320` → `T0316` and `T0318` → `T0317` (#11) — there is no free spot nearby; `T0127` → `T0126` (b5182 #15), `T0350` → `T0349` (b5182 #32) — already stood nearby.
- Headless Edge: no page errors. The "before" page was built from the previous `ticketLayout.ts`, temporarily brought up on 5189; the process is stopped.
- The live boards 5180, 5182, 5186 are listening, `state.db` was not used.

## JUDGMENT

### IssuesAndRisks

- The horizontals of arrows may now be long where neighboring trees stand in a solid row (#10): that is the price of the ban on entering foreign cards.
- The label width is set by a number (84 px). If the font or size of `.arc-label` changes, it must be adjusted together with it.

### FollowUp

- `LEAD`: check the test instance and decide about the commit.
