# `T0069` — Lime border for a task in the `NEW` state

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0069_20261214-2145_ANALYST_board-new-frame.md`

## Summary

- In `DOCS/board/board-mockup-6.html` a task card in `NEW` got a bright lime border `#a3e635` (2 pixels solid, a faint glow). It is more saturated and yellower than the `CODER` badge (`#b5d99c`) and does not look like the turquoise border of the selected card or the red borders.
- A selected task in `NEW` reads as new and selected: the lime border stays, a turquoise ring is added outside.
- A `NEW` task lying too long: the lime border acts only while the age level is "fresh"; at "warming" and "red" the dashed and red reddening borders take its place. Shown in a temporary copy (task 6 with the time 8 December, "in state 6d 0h"): a solid red border, no lime. The data in the sample did not change, there is no separate picture in `DOCS/board/`.
- The picture of the final look was updated: `DOCS/board/board-mockup-6.png`, 1500 pixels, the whole page. The rest on it is as before.
- For this a task state attribute and three style rules were added to the card; data and behaviour did not change.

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

- The picture was looked through: task 6 has a lime border, the selected task 2 a turquoise one, the `CODER` badge is pale lime; the red and dashed borders of tasks 1, 3, 4, 5 are as before.
- A selected `NEW` (temporary copy, task 6 selected): a lime border and a turquoise ring outside; checked on the screenshot and by script (border colour `rgb(163, 230, 53)`, ring colour `rgb(79, 201, 192)`).
- Search for `http://`, `https://`, `<link`, `<script src` in the mockup → 0.
- Behaviour (as in T0068): three buttons, drag with refusal by the `PAUSED` column and acceptance by `DONE`, confirmation, ticket card — works; there is no column scroll.
- Checksums of six mockups, the index and seven pictures of `choices/` before and after matched (14 of 14); `git status` of the product is empty; temporary files outside `RUNTIME_ROOT` were deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.png` — the final look.

## JUDGMENT

### LimitsOfAnalysis

- Headless Edge, width 1500; the Claude Windows app was not checked (`UNCHECKED`). How noticeable the lime is on the owner's screen is up to his eye.

### IssuesAndRisks

- none

### FollowUp

- The owner is to look at `board-mockup-6.png`.
