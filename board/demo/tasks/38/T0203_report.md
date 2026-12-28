Role: `CODER`
Task: 
SourceTicket: T0203

## Summary

- Rework on LEAD's note: the "…" button now has the same look as clickable chips, 24px wide; the number of cards where it goes to a third line did not grow (39 before and after). Test instance 5188 is replaced (PID 5208; the previous 15696 was stopped).
- On a tree card up to four external links are visible as chips without a counter; with five or more, after the fourth stands a "…" button that stretches the card down over the lower ones and collapses it back.
- Checked in headless Edge: 1728 collapsed cards in three snapshots, scenarios on `T0609`, `T0317`, `T0312`, the worst case for room — no notes; `typecheck` code 0, tests 80/80, Vite build code 0.
- The test instance `http://127.0.0.1:5188/` is up on the new build (PID 15696). No commit.
- A visible consequence: when chips take three lines, the outcome of a collapsed card is almost or completely hidden (for example `T0609`).
- On cards with 5–6 links expanding adds one line and does not reach the lower cards; the overlap and a click on a chip over a lower card were checked on `T0609`.
- Deviation: there is no automated test before the change (the project has no component tests).

## FAILED

- Rework: the first build showed the text `&ctdot;` on the button (JSX does not know this entity), width 52px; replaced with `\u22ef`, `cards.mjs` repeated. The first run of `worst.mjs` did not pass because the test instance of the previous build for comparison was stopped; the instance was brought up, the run repeated.
- A test before the behavior change was not added: the project's tests check only pure TypeScript, there are no component tests, new packages are forbidden. The behavior was checked with Edge scenarios after the change.
- The first build did not pass the worst case: three lines of chips went beyond the bottom of the 220×132 card. Fixed by reducing the line spacing of chips only on cards with a "…" button; after that all checks were run on the final build (except `four.mjs`, it only takes a screenshot).
- Errors of my own scenarios (not of the product): a missing function for pressing `Shift`, a wrong search for a mini card and a wrong expectation of its height, a nonexistent task in the arguments. Fixed, runs repeated.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Rework: colors and hover of the button are set by common rules with `.chip.ext-link`; `min-width:24px`, content centered, weight 800; the sign `…` replaced with `⋯` (dots at mid height). The height equals the height of neighboring chips (15px).
- `TicketTreeView.tsx`: the `+N ext` counter is removed; 4 chips are shown, then the "…" button (`aria-expanded`, tooltip `Show N more` / `Hide N more`), in the expanded state the other chips follow it. The button stays after the fourth chip in the expanded state too. Expanded cards are stored in page state (several are possible), `F5` collapses. An expanded card gets `min-height` instead of height.
- `styles.css`: an expanded card is above neighboring ones and always opaque; when the rest of the tree is dimmed, it darkens by brightness, not transparency (the opaque background requirement); a dragged card is raised above expanded ones; on an expanded card the outcome is computed by content; on cards with a "…" button chips sit more densely.
- The example in stories was not changed: the counter does not appear in it.

## FACTS

### Delivered

- Test instance 5188: `BUILD/T0203/dist` (`index-CGBS27Ar.js`, `index-BEBXywik.css`), PID 15696 (replaced during rework, now PID 5208). My temporary test instances 5189 (PID 28312) and 5187 (PID 26368, the previous build for comparison) were stopped.

### Files

- `gray-factory-mcp/board/src/components/TicketTreeView.tsx`
- `gray-factory-mcp/board/src/styles.css`

### ChecksRun

- Rework, final build `index-DObSJr_L.js`, `index-CmkTcZ2B.css`:
  - `typecheck` and Vite build — code 0 (the same logs, overwritten); `npm test` was not repeated per LEAD's instruction;
  - `cards.mjs` on three snapshots — no notes; the button is 24×15 (was 19×15); on the third line before and after: `b5180` 33 and 33, `b5182` 0 and 0, `b5186` 6 and 6. "Before": [`b5180`](../../../RUNLOGS/T0203_cards_before-button_b5180_log.txt), [`b5182`](../../../RUNLOGS/T0203_cards_before-button_b5182_log.txt), [`b5186`](../../../RUNLOGS/T0203_cards_before-button_b5186_log.txt);
  - `worst.mjs` and `expand.mjs` on `T0317` — `failed 0`; screenshots of collapsed and expanded `T0317` and of the card `T0087`/`T0086` are updated, the button close up (T0203_more_button_zoom.png).
  - The runs below on `T0609` and `T0312` were made on the build before rework and were not repeated.
- `npm run typecheck` — code 0: [log](../../../RUNLOGS/T0203_typecheck_log.txt).
- `npm test` — 80 of 80, code 0: [log](../../../RUNLOGS/T0203_test_log.txt).
- Vite build in `BUILD/T0203/dist` — code 0: [log](../../../RUNLOGS/T0203_vite_log.txt).
- All collapsed cards at 100% (`BUILD/T0203/cards.mjs`): size 220×132, nothing goes beyond the card or overlaps, `min(4, links)` chips, "…" only with 5 or more, no ` ext` text:
  - [`b5180`](../../../RUNLOGS/T0203_cards_b5180_log.txt): 703 cards (53 with a button);
  - [`b5182`](../../../RUNLOGS/T0203_cards_b5182_log.txt): 831 (18);
  - [`b5186`](../../../RUNLOGS/T0203_cards_b5186_log.txt): 194 (6).
- Expanding, `b5180` (`BUILD/T0203/expand.mjs`), `failed 0`: [`T0609`](../../../RUNLOGS/T0203_expand_T0609_log.txt) (57 links), [`T0317`](../../../RUNLOGS/T0203_expand_T0317_log.txt) (5), [`T0312`](../../../RUNLOGS/T0203_expand_T0312_log.txt) (6). Click and `Enter` on "…", the ticket does not open, the outcome is visible, other cards and line paths do not change, moving, the `Shift` frame around the whole card, expansion is kept after the next data read (with a changed outcome) and reset by reload, the last chip is reachable and opens its ticket, no chips in small zoom, no console errors.
- [Cards with 0–2 links](../../../RUNLOGS/T0203_worst_log.txt) (`example-cycle`, tasks 23 and 14, including two with `cycle`): markup and size match the previous build.
- Worst case (the same log, `BUILD/T0203/worst.mjs`): a two-line title, `cycle`, four chips `↙ #25: T0609`, "…", client icon — it fits; the texts were substituted into the page, no such card was picked from the snapshots.
- Screenshots: 4 links (T0203_b5180_task6_T0087_four.png), 57 collapsed (T0203_b5180_task25_T0609_collapsed.png), `T0609` expanded (T0203_b5180_task25_T0609_expanded.png), 5 collapsed (T0203_b5180_task11_T0317_collapsed.png), the same expanded (T0203_b5180_task11_T0317_expanded.png), worst case (T0203_example-cycle_task14_worst.png). Others: `RUNLOGS/T0203_*.png`.

## JUDGMENT

### IssuesAndRisks

- The outcome on a collapsed card with three lines of chips is hidden or partly visible; this is the order of giving way allowed by the ticket.

### FollowUp

none
