# `T0068` — Fix the owner's choice in the variant 6 mockup

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0068_20261214-2142_ANALYST_board-chosen.md`

## Summary

- `DOCS/board/board-mockup-6.html` was brought to the owner's choice: roles — a name on a coloured badge (scheme D), the forgotten — a border (way 1). Both switches, the three other role schemes and the two other ways were removed together with styles and code (including the icon by the time and its function). Remaining: the line with the thresholds ("Forgotten items: fresh < 1 day · warming 1–3 days · red 3 days or more") and the note that the data is an example.
- Note 1 (badges above the line): the cause — the badge style was put on the table cell itself and turned it into an inline block. Now the role in the tables and on the ticket card is a separate element inside the cell; the badges stand on the text line.
- Note 2 ("warming" almost indistinguishable from red): the levels now differ by shape, not by shade. "Warming" is a thin dashed border of muted red `#b87878`; red is a thick solid bright border `#ff4d4d` with a faint glow. There are no amber or brown tones in the base, the role badge colours are not used. For table rows and role blocks it is the same on the right edge: dashed (warming) and solid wide (red).
- The description of variant 6 on the page and in `index.html` was updated ("roles on coloured plates, forgotten items in a red frame"); there are no other changes to the index.
- The final picture: `DOCS/board/board-mockup-6.png`, 1500 pixels, the whole page.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- The thresholds in the line ("1 day" and "3 days") are still sample ones; the questions about the real thresholds and about `PAUSED` stayed in the T0066 report.

## CONCLUSIVE

- All checks of the ticket passed.

## INCONCLUSIVE

- none

## FACTS

### Delivered

- `DOCS/board/board-mockup-6.html` (updated), `DOCS/board/board-mockup-6.png`, the line of variant 6 in `DOCS/board/index.html`.

### ChecksRun

- Search for `http://`, `https://`, `<link`, `<script src` in `board-mockup-6.html` → 0.
- Case-insensitive search for the names of the removed schemes and ways and the switch labels (`aging`, `stripe`, `chip`, `tint`, `scheme`, `Role colours`) → 0; there are no `select` elements in the file.
- The picture was looked through: the role badges stand on the text line (role blocks, both tables); "warming" (dashed on tasks 3, 5) and red (solid bright border on tasks 1, 4) differ at once; fresh is not highlighted; seven columns are visible, there is no scroll (also checked by script).
- Behaviour (headless Edge, as in T0065/T0066): three buttons are enabled for a task in `IN_REVIEW`; drag is accepted into `DONE`, `PAUSED` does not accept; the confirmation opens and moves the card; search and the ticket card work (the role badge in the ticket card is in place); the age levels are as before (`1:2, 4:2, 5:1, 3:1`, the rest 0).
- Checksums of six mockups (1–5 and 7) and seven pictures of `choices/` before and after matched (13 of 13); `git status` of the product is empty; temporary files outside `RUNTIME_ROOT` were deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.png` — the final look.

## JUDGMENT

### LimitsOfAnalysis

- Checked in headless Edge at width 1500; the Claude Windows app window was not checked (`UNCHECKED`).

### IssuesAndRisks

- A task in `BLOCKED` now has a dashed "warming" border next to the red `BLOCKED` state chip; they differ by shape, but this was not checked by the owner's eye (`UNCHECKED`).

### FollowUp

- The owner is to look at `board-mockup-6.png` and answer the open questions (thresholds, `PAUSED`).
