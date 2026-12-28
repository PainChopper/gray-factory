# `T0250` — Demo of card shift when tickets appear: the visible demo took place

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0250_20261228-0706_TESTER_show-poll-shift.md`
TestedVersion: `e283f0a` (ready build `BUILD/T0242/dist`, product code was not changed)

## Summary

**The visible demo took place** (after the message from `LEAD`, 07:33–07:37) and reached the last caption; the window was left open.
The ordinary case on screen coincided with the table; the bad one differs: 13 of 20 and 13 of 18 cards, largest 1036 px.
Ordinary case (task `#15`, last 8 tickets by number): a noticeable shift (farther than 30 px) in view — in 3 appearances of 8, the largest 150 px.
Over all six large tasks checked — in 17 appearances of 48, up to 546 px.
Bad case (chosen on purpose: `#15`, under `T0028`): 18 of 21 cards shifted, up to 1009 px.
Outside the view the tree in the ordinary case is rebuilt heavily, even when everything in sight stays put.
The look of the captions and borders was checked from headless frames; in the visible window — from the log and the window state, without frames.

## FAILED

- The first history measurement counted as a shift the move of the newly appeared card itself at the "links" stage and gave false hundreds of pixels. The appeared ticket was excluded from the count, the measurement repeated.
- The history measurement of task `#23` failed twice on a timeout: it has 8 tickets, after removing eight no tree is left. Tasks of 10 tickets or more are taken into the history measurement; `#23` was not checked in the ordinary case.

## BLOCKED

none

## OUT_OF_SCOPE

- When a ticket first gets a number without links, and the links arrive with the next read, its card stands as a separate root and then moves to the parent; in the first measurement run — by 445–1776 px. The table of that run was overwritten by the corrected one, where this card is not counted. Noticed only on an emulation of the two stages.

## PASS

- The numbers are read from the page: card places are taken from their rectangles on screen before and after the next poll.
- Repeatability: two headless demo runs gave the same shift numbers in all 10 appearances.
- `Space` sets the pause and removes it (checked in a headless run: the pause flag and the "PAUSE" chip).
- The launch command from PowerShell brought up the test instance by itself when it was not running.
- No console or page errors in the measurements and demo runs.

## FAIL

- The plan's promise "cards stay put" is not kept. Test instance 5195, task `#15`, full screen, 100%, window 1920×945, 210 px at the bottom for the caption. Poll every 5 seconds. Expected: cards in view stay in place. Got:

| Case | Ticket | In view | Shifted >30 px | Largest, px | Left the view | Shifted in total (out of view too) |
|---|---|---|---|---|---|---|
| ordinary | `T0058` | 4 | 0 | 4 | 0 | 47 of 57 |
| ordinary | `T0059` | 4 | 2 | 32 | 0 | 56 of 58 |
| ordinary | `T0060` | 7 | 0 | 23 | 0 | 46 of 59 |
| ordinary | `T0061` | 8 | 4 | 56 | 0 | 54 of 60 |
| ordinary | `T0062` | 9 | 0 | 1 | 0 | 0 of 61 |
| ordinary | `T0063` | 9 | 4 | 150 | 0 | 54 of 62 |
| ordinary | `T0064` | 10 | 0 | 16 | 0 | 0 of 63 |
| ordinary | `T0135` | 10 | 0 | 2 | 0 | 0 of 64 |
| bad | `T0903` | 21 | 18 | 1009 | 3 | 60 of 65 |
| bad | `T0904` | 19 | 14 | 284 | 2 | 58 of 66 |

- The same history over other large tasks (8 last tickets, one stage per ticket):

| Task | Appearances with a shift >30 px in view | Largest, px |
|---|---|---|
| `#15` | 3 of 8 | 150 |
| `#10` | 2 of 8 | 521 |
| `#1` | 5 of 8 | 102 |
| `#4` | 5 of 8 | 546 |
| `#6` | 0 of 8 | 30 |
| `#24` | 2 of 8 | 189 |

- In two stages ("first the number, then the links") the picture for already drawn cards is close: `#15` 3 of 8, `#6` 1 of 8, the rest the same; the largest over tasks up to 511 px.
- Made-up tickets under each card in the middle of the tree (79 places, 158 appearances): at least one visible card shifted in 150, ten or more — in 24, a largest shift of 300 px or more — in 16; median of the largest shift 172 px. The largest single jump is 2057 px under `T0021` (1 card of 8); for the demo `T0028` was taken, where together with a big jump almost everything in sight slides.

## FACTS

### Delivered

- `BUILD/T0250/show.mjs` — the demo (about 2 min 20 s), captions, pink dashed borders of the former places with arrows, a green border of the new card, pause by `Space`, the window does not close by itself.
- PowerShell command: `node runtime\BUILD\T0250\show.mjs`
- `BUILD/T0250/stand.mjs` (port 5195, the state is set in memory, the snapshot copy `BUILD/T0250/data/b5186.json` is not rewritten), `lib.mjs`, `scan.mjs`.

### ChecksRun

- `node BUILD/T0250/scan.mjs history` — code 0.
- `node BUILD/T0250/scan.mjs bad` — code 0.
- `HEADLESS=1 FRAMES=1 PAUSE_TEST=1 node BUILD/T0250/show.mjs` — reached the last caption.
- `HEADLESS=1 FRAMES=1 RUN=final` through PowerShell, after stopping my own test instance by PID — reached the last caption.
- Both test instances started by these runs were stopped; nothing of mine remained on 5195 after the work.
- Visible demo: `node BUILD/T0250/show.mjs` as a detached process (node PID 21752) without a console; the Edge window was maximized and in the foreground; reached the last caption, page errors 0. The process, the window and test instance 5195 (PID 66324) were left running until the owner closes the window.
- Before the visible demo two lines were removed from `show.mjs` (bringing back the borders under the total); before the demo only the syntax was checked (`node --check`); in the visible demo the scenario reached the end.

### EvidenceAndArtifacts

- [History table](../../../RUNLOGS/T0250_scan_history.tsv), [table of places under cards](../../../RUNLOGS/T0250_scan_bad.tsv).
- [Log of the last run](../../../RUNLOGS/T0250_final.log): captions and the list of shifted cards with distances.
- [Log of the visible demo](../../../RUNLOGS/T0250_show.log): the numbers on screen.
- Frames: ordinary, `T0063` (T0250_final_a6_T0063.png), bad, `T0903` (T0250_final_b1_T0903.png), total (T0250_final_99.png).

## JUDGMENT

### ResultBasis

- The ordinary case was taken by a rule set before the measurement: the largest task and the last 8 tickets without picking. `#15` by the share of appearances with a shift (3 of 8) is close to the sum over six tasks (17 of 48).

### ScopeCompliance

- Product code, `BUILD/T0246/` and the source snapshot were not changed; `state.db` was not opened; nothing was deleted on disk. Only Gray Factory data was shown.
- Only my own test instances on 5195 were stopped. Processes on 5190–5193 were not touched; their PIDs during the work became different from those at the start — I did not do that.

### IssuesAndRisks

- The history was restored in a simplified way: a ticket appears at once with links, tickets of other tasks between them and state changes were not played; links and statuses are from the current snapshot. The live order of changes may differ.
- The view was set by a rule: 100%, the middle of the canvas is the last three existing tickets. At another zoom and view the numbers will be different.
- In the ordinary case only 4–10 cards of 57–64 are in view, and 4 of the 8 new tickets appear beyond the edge; the caption says so.
- The numbers on screen in the visible demo:

| Case | Ticket | On screen: shifted / in view, largest, px, left | In the table (headless) |
|---|---|---|---|
| ordinary, 8 appearances | `T0058`–`T0135` | all 8 coincided; total 3 of 8, 150 | the same |
| bad | `T0903` | 13 / 20, 1036, 3 | 18 / 21, 1009, 3 |
| bad | `T0904` | 13 / 18, 284, 1 | 14 / 19, 284, 2 |

- `HYPOTHESIS`: the bad case differs because of a different canvas size in a maximized window against 1920×945; the window size was not measured. The numbers of the bad case depend on the window, the conclusion about a large jump stands.
- The caption before the bad case ("10 or more — in 24 of 158") is taken from the headless measurement.

### FollowUp

- After the demo the owner is to decide: change the promise in the plan or order a rework so that old cards do not move.
