# `T0213` — A balloon on arrows, link chips and report icons

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0213_20261227-0845_CODER_link-balloons.md`

## Summary

On hovering over an arrow, an external link chip or a report icon a balloon pops up after a third of a second.
For an arrow it holds both tickets and the line because of which they are linked; for a chip the other ticket and the same kind of line; for an icon the text of the `OUT_OF_SCOPE` or `BLOCKED` section.
An understandable line was found for 2159 links of 3664 (58.9 %). For the other 1505 (41.1 %) the number stands only in a list of reports, a path or an access list. The balloon says this in words and names the section.
By board there is a line for 46 % of links on `b5180`, 68 % on `b5182` and 91 % on `b5186`.
Scenarios with a real mouse and keys passed on the build that is on 5189; the former behavior of `T0208` and `T0211` did not change.
Mouse movement and dragging with 57 foreign tickets did not get noticeably slower: a difference of up to 0.5 ms per movement, the frames are the same.
Not checked: the Storybook examples were not launched, only the type check passed.
The changes are not committed. Nothing was deleted on disk.

## FAILED

- The balloon of the next chip did not appear if you moved to it with the `Tab` key while the previous one was closing: the closing cancelled the new wait too. A scenario found it, fixed.
- On small cards the yellow `BLOCKED` corner at first had no balloon. I noticed after the first full run, fixed, rebuilt and repeated all the checks. The past log `RUNLOGS/T0213_20261227-0917_CODER_link-balloons_log.txt` belongs to the previous build.
- A highlighted arrow at small zoom stayed thin: the style property I was counting on does not take the canvas zoom into account. The thickness is now computed from the zoom.
- The first speed measurement of the previous build hung on the second round and was stopped by time, the cause is not established. The measurement was repeated with six short alternating runs, there were no hangs.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Arrow: both tickets with number, role, state, name and the beginning of the outcome, below a line from the referring ticket. For a mutual reference lines from both. The folder lines have no balloon.
- A line is caught at a distance of 8 screen pixels at any zoom, of several the closest is taken and highlighted. Nothing was laid over the cards and canvas, so clicks and dragging are as before.
- Chip: information about the other ticket at once, below a line from the text of this card for `↙` and from the text of the relying ticket for `↗`. From the keyboard the balloon appears on focus.
- Choice of line: first `Inputs` and `RequiredReads`, then the summary and `Scope`, then the rest. Access lists are not quoted. The phrases "excluded", "do not touch", "in parallel" are taken last. The number is highlighted, a long line is trimmed around it.
- Icons: the report section with the formatting of the ticket window, from the beginning, with scrolling; ticket numbers in it open the ticket. The same for the yellow `BLOCKED` corner on a small card.
- You can move onto the balloon, select and scroll the text. It closes on moving the mouse away, on a press, on page scroll and on `Esc`; the first `Esc` closes only the balloon, full screen remains.
- Texts are read through `fetchDocuments` one ticket at a time and remembered while the page is open. A ticket changed on the board and a failed read are reread. Loading and error are named in words.
- The old `title`s on icons and working chips were removed, the names for screen readers stayed. A chip with an unknown ticket has no balloon, its tooltip is kept.

## FACTS

### Delivered

- Test instance `http://localhost:5189` serves the final build `BUILD/T0213/dist-final2`, process 55460. The former process 47520 was stopped after verifying the command line. Live boards 5180, 5182, 5186 are untouched.
- Line examples: 10 with a quote and 10 without it from each board, in the check log. Read by eye.
- Unclear among those read with a quote: `T8292 → T8294` (a list of sources), `T8403 → T8409` (a scrap of the header), `T0183 → T0184` (a list of reports inside `Scope`). The other 27 are understandable.

### Files

Code in `gray-factory-mcp/board/src/`:

- `components/Balloon.tsx` — created: the balloon, its waiting and closing, contents.
- `components/balloonPlace.ts` and `balloonPlace.test.ts` — created: the place of the balloon in the window.
- `layout/edgeHit.ts` and `edgeHit.test.ts` — created: the closest line.
- `ticketTexts.ts` and `ticketTexts.test.ts` — created: choice of line, report section, text memory.
- `App.tsx`, `components/TicketTreeView.tsx`, `components/ReportBadges.tsx`, `styles.css` — changed: the balloon is hooked up.
- `sample.ts`, `components/TicketTreeView.stories.tsx`, `components/TicketKanban.stories.tsx` — changed: the balloon in Storybook examples.

Evidence:

- `RUNLOGS/T0213_20261227-0924_CODER_link-balloons_log.txt` — all checks of the final build, shares, examples, measurements.
- `RUNLOGS/T0213_red_tests_log.txt` — new tests before the code: 11 failed.
- Screenshots `RUNLOGS/T0213_*.png`: `line_own`, `line_foreign`, `line_small`, `line_full_screen`, `lines_crossing`, `mutual_cycle`, `chip_in`, `chip_out`, `no_answer`, `mark_out_of_scope_tree`, `mark_kanban`, `mark_blocked_roles`, `mark_blocked_small`, `edge_*`, `tiny_window`.

Left on disk and no longer needed: in `BUILD/T0213/` the folders `dist-try`, `dist-final`, `mut`, `red`, `docs`, the profiles `edge-99*` and scenarios; in `RUNLOGS/` trial screenshots `T0213_look_*.png`.

### ChecksRun

- `npm run typecheck`, `npm test` (118 of 118), Vite build, `git diff --check` — no errors.
- New tests on a copy of the code: 18 violations of the requirements were introduced one at a time, all 18 were noticed.
- Arrows in headless Edge, `b5180`, task 25: the own cluster, an unfolded task, between tasks, crossed lines, 100 % and small zoom, on the line and 6 pixels from it. Each time the two tickets at the ends of the line were named.
- `↙` and `↗` chips, keyboard focus, a repeated hover without a new read, a slow response, a 500 error and reading after it — as expected.
- Both icons: tree, kanban, "Open tickets by role". The snapshots have no open tickets, so for `BLOCKED` ticket `T0132` was opened by substituting the `/api/board` response in the test browser.
- Mutual reference: the `example-cycle` example, `T0162` and `T0163`, the lines of both are shown.
- Full screen, five places at the window edges for an icon and a chip, 10 lines at the edges, a 420×520 window: the balloon is entirely inside, what was hovered is not covered.
- `Esc`, dragging the canvas and a card, the wheel during the wait, double click, `Shift` — as required. No page or console errors, except the intentional 500 response.
- The `T0211` scenarios, including the `T0208` behavior, were repeated on the new build, 0 failures.
- Speed: `b5180`, task 25, 57 foreign tickets, 158 lines, three runs each on the `T0212` and `T0213` builds. The table shows script time per mouse movement, ms. Half of the frames fit in 16.7 ms both before and after.

| Action | Zoom | Before | After |
|---|---|---|---|
| Mouse over the canvas | 100 % | 2.02–2.29 | 2.03–2.22 |
| Dragging the canvas | 100 % | 3.79–4.41 | 4.36–4.76 |
| Dragging a card | 100 % | 3.83–4.26 | 3.97–4.14 |
| Mouse over the canvas | `Fit` | 0.48–0.66 | 0.61–0.64 |
| Dragging the canvas | `Fit` | 1.17–1.36 | 1.17–1.63 |
| Dragging a card | `Fit` | 1.69–1.80 | 1.73–1.76 |

- The "after" measurement was made on a trial build. The final one differs from it only by the balloon at the `BLOCKED` corner.

## JUDGMENT

### IssuesAndRisks

- On `b5180` more than half of the links are without an explanation: old tickets list reports separated by commas. The choice rule cannot fix this, there is no explanation in the text.
- The choice rule works by words and sometimes takes a list instead of an explanation. The share of unclear quotes over all links was not measured, a sample was read.
- If the text of a ticket or report was edited and nothing changed for the ticket on the board, the balloon will show the former text until the page is reloaded.
- The balloon covers neighboring cards under it while it is open.
- Small cards have no chips and no `OUT_OF_SCOPE` icon, so there are no balloons for them there either.

### FollowUp

- `LEAD`: accept and commit the changes in `board/src/` if the result suits.
- `TESTER`: independently walk through the balloons on test instance 5189.
