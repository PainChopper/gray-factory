# `T0070` — The colour of a task border means only age

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0070_20261214-2148_ANALYST_board-age-frame.md`

## Summary

- In `DOCS/board/board-mockup-6.html` the task card border now means only age and does not depend on the column: every open task (`NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `IN_REVIEW`) — fresh is lime, warming is thin dashed, red is thick solid red; `DONE` and `CANCELLED` have no border. The lime border, the dashed one and the red border are as before; only the condition for lime changed: the "fresh" level instead of the `NEW` state.
- The selected card still has a turquoise ring outside the age border; the fresh selected task 2 reads as lime and selected.
- The thresholds line was replaced with a legend in the header: three border samples with the captions `fresh < 1 day`, `warming 1–3 days`, `forgotten 3 days or more`. The thresholds remain an example.
- Ticket rows in tables and role blocks did not change.
- The picture of the final look was updated: `DOCS/board/board-mockup-6.png`, 1500 pixels, the whole page.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## CONCLUSIVE

- All checks of the ticket passed.

## INCONCLUSIVE

- none

## FACTS

### Delivered

- `DOCS/board/board-mockup-6.html`, `DOCS/board/board-mockup-6.png` — updated.

### ChecksRun

- The picture was looked through: a lime border on tasks 2 and 6, dashed on 3 and 5, red on 1 and 4, 7 and 8 have no border; task 2 has a turquoise ring outside the lime; the legend is visible. The border colours were also checked by script (lime `rgb(163, 230, 53)`, dashed `rgb(184, 120, 120)`, red `rgb(255, 77, 77)`).
- Search for `http://`, `https://`, `<link`, `<script src` in the mockup → 0.
- Behaviour (as in T0069): drag with refusal by the `PAUSED` column, confirmation, ticket card work; columns without scroll. Task 3 (dashed), returned to `IN_PROGRESS`, got a lime border (the age is reset by the transition); accepted into `DONE` — no border. The border follows the age and the "closed" state, not the column.
- Checksums of six mockups, the index and seven pictures of `choices/` before and after matched (14 of 14); `git status` of the product is empty; temporary files outside `RUNTIME_ROOT` were deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.png` — the final look.

## JUDGMENT

### LimitsOfAnalysis

- Headless Edge, width 1500; the Claude Windows app was not checked (`UNCHECKED`).

### IssuesAndRisks

- Now most open tasks on the page have a border, the colour noise is higher than before; the judgement is the owner's.

### FollowUp

- The owner is to look at `board-mockup-6.png`.
