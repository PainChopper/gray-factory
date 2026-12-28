# `T0067` — Pictures of the choice variants for the board

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0067_20261214-2138_ANALYST_board-choices.md`

## Summary

- Seven PNG pictures of variant 6 (Deep Sea) were taken, width 1500 pixels, the whole page, with a large caption in Russian at the top with a letter or digit.
- Roles: `A` stripe on the edge (`Stripe`), `B` full fill (`Tint`), `C` only a coloured name (`Label`), `D` name in a badge (`Chip`); `Aging` is off, there is no red.
- Forgotten: `1` red border (`Border`), `2` fill (`Tint`), `3` icon by the time (`Mark`); roles in the `Stripe` scheme. All three show fresh, warming and red.
- The mockups and the index did not change; the mockup itself was not edited, the caption and the switch positions were inserted only into temporary copies.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- On picture `D` the role badges in the tables stand slightly above the line (a small layout shift of the `Chip` scheme). If the owner picks `D`, this has to be fixed.

## CONCLUSIVE

- The pictures are ready for choosing by eye; the switch position on each matches the file name (checked by the header screenshot of each picture).

## INCONCLUSIVE

- none

## FACTS

### Delivered

Folder `DOCS/board/choices/`:

| File | Caption on the picture |
|---|---|
| `roles-A-stripe.png` | A — roles: stripe on the edge |
| `roles-B-tint.png` | B — roles: full fill |
| `roles-C-label.png` | C — roles: only a coloured name |
| `roles-D-chip.png` | D — roles: name in a badge |
| `aging-1-border.png` | 1 — forgotten: red border |
| `aging-2-tint.png` | 2 — forgotten: fill |
| `aging-3-mark.png` | 3 — forgotten: icon by the time |

### ChecksRun

- All seven pictures were looked through: the caption is readable, the page is visible in full, the switches in the header match the file name, there is no reddening on the role pictures, the ticket card is closed, task 2 is selected (by default).
- The width of each PNG is 1500 pixels (read from the file header).
- SHA-256 checksums of the seven mockups and `index.html` before and after: matched (8 of 8).
- The temporary directory outside `RUNTIME_ROOT` was deleted.

### EvidenceAndArtifacts

- `DOCS/board/choices/*.png` — seven pictures.

## JUDGMENT

### LimitsOfAnalysis

- The screenshots were taken in headless Edge at width 1500; the look in the Claude Windows app window was not checked (`UNCHECKED`).

### IssuesAndRisks

- none

### FollowUp

- The owner names the letter of the role and the digit of the forgotten; after the choice we fix the scheme and the way as default values.
