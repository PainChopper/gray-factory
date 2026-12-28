# `T0072` — Marks of closed ones and a noticeable selected card

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0072_20261214-2157_ANALYST_board-closed-marks.md`

## Summary

- Completed (`DONE`): a small checkered flag drawn in the file itself (a background of black-and-white squares and a pole, without characters, pictures or fonts), on the task card next to the number and in the ticket row next to the number.
- Cancelled tasks (`CANCELLED`), cancelled and rejected tickets (`CANCELLED`, `REJECTED`): half transparency and a struck-through title; the text is readable. The completed (flag, normal brightness) and the cancelled (pale, struck through) differ at first sight. Closed ones still have no borders.
- The selected task card: a solid turquoise fill with a gradient, white text and a shadow downward, with no ring or second border; the age border is untouched (the selected task 2 kept its lime border). A selected closed card (checked on task 8 in a temporary copy) reads as selected: a turquoise fill, while the title is struck through, brightness 0,85.
- The picture of the final look was updated: `DOCS/board/board-mockup-6.png`, 1500 pixels, the whole page, `Show closed` turned on (in a temporary copy, in the file itself the checkbox is off by default), closed tickets are visible. There are no cancelled or rejected tickets in the table of the task 2 selected by default (in the sample they belong to tasks 1 and 8), so they are not shown on the picture; their look was checked on screenshots with tasks 1 and 8 selected.
- Age borders, their colours, sample data and behaviour did not change.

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

- The picture was looked through: a flag on task 7 and on completed tickets (`T0059`, `T0062`, `T0055`, `T0054`, `T0003`, `T0001`); task 8 is pale with a struck-through title; the selected task 2 is noticeable at once; closed ones have no borders; age borders as on the previous picture.
- Screenshots with tasks 8 and 1 selected (temporary copies): the selected closed card reads as selected; cancelled and rejected tickets (`T0048`, `T0047`, `T0044`) are pale with struck-through titles, next to them completed ones with flags.
- Search for `http://`, `https://`, `<link`, `<script src` in the mockup → 0.
- Behaviour (as in T0071, by script): columns without scroll; drag with refusal by the `PAUSED` column, confirmation, ticket card work; task 3, accepted into `DONE`, gets a flag; task 3, cancelled, gets a pale look (0,5, and 0,85 while selected) without a flag.
- Checksums of six mockups, the index and seven pictures of `choices/` before and after matched (14 of 14); `git status` of the product is empty; temporary files outside `RUNTIME_ROOT` were deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.png` — the final look.

## JUDGMENT

### LimitsOfAnalysis

- Headless Edge, width 1500; the Claude Windows app was not checked (`UNCHECKED`).

### IssuesAndRisks

- The selected card is painted turquoise, next to it is the turquoise accent of the page (the `DONE` chip, the `Board` heading); they differ by size and fill, but the tone is shared.

### FollowUp

- The owner is to look at `board-mockup-6.png`.
