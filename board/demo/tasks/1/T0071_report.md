# `T0071` — One border: an age scale up to a month for tasks and tickets

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0071_20261214-2151_ANALYST_board-age-scale.md`

## Summary

- In `DOCS/board/board-mockup-6.html` every open task and every open ticket (cards, rows of tables and role blocks) has exactly one border: solid, 2 pixels, the same everywhere; only the colour changes along the age scale from lime "today" to red "a month and more". Closed tasks and tickets (`DONE`, `REJECTED`, `CANCELLED`) have no border. There are no dashes, glow, selection ring, right edges or old thresholds in the file.
- Additions from the owner, received from LEAD during the work: (1) give closed ones their own border (turquoise for `DONE`, grey for the rest) — then withdrawn: the owner chose "no border", as in the ticket itself, and there are no traces of the addition (styles, values, the "Closed:" group in the legend) in the file; (2) fix the outdated description of variant 6 on the page and in `index.html`: now "roles on coloured plates, one frame whose colour shows age from lime to red". Only this line was changed in `index.html`, so its checksum changed.
- The legend in the header: samples of six steps with boundaries in days, without closed ones.
- The selected task card is marked not by a border or a ring, but by the background (a neutral blue-grey `#343d46`, not turquoise); its age border does not change.
- The "in state" times were changed for three records (set and names as before): task 5 — since 22 November, ticket `T0057` — since 10 November (34 days, older than a month), ticket `T0037` — since 11 December. Now all six steps are on the page.
- The picture of the final look was updated after all fixes: `DOCS/board/board-mockup-6.png`, 1500 pixels, the whole page.

Age scale (the boundaries are an example):

| Step | Age in state | Colour | Where in the sample |
|---|---|---|---|
| 0 | less than a day ("today") | `#a3e635` lime | tasks 2, 6; fresh tickets |
| 1 | 1–3 days | `#5db83a` grass green | task 3 |
| 2 | 3–7 days | `#d8cc45` yellow | task 4, ticket `T0037` |
| 3 | 7–14 days | `#eba33a` golden orange | task 1 |
| 4 | 14–30 days | `#f0693a` red-orange | task 5 |
| 5 | 30 days and more | `#ff2b2b` red | ticket `T0057` |

Where they can be confused:
- Red step 5 and red-orange 4 next to the red `BLOCKED` chip and the `Cancel task` button (`#f07272`): the chip and the button are filled, the border is an outline around the whole card; in the sample the `BLOCKED` task (5) with a step 4 border stands right against its chip.
- Yellow and golden steps 2, 3 are close in tone to the `ANALYST` (sand) and `TESTER` (peach) badges: the badges are filled with text, the borders are outlines; in row `T0037` the `TESTER` badge is inside a yellow border.
- Grass-green step 1 and the turquoise badge/state `DONE` are different shades, but both cold greens.

## FAILED

- In the first build steps 0 and 1 hardly differed, and 2 and 3 were close in tone. The colours were picked again, the screenshot was viewed again.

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

- `DOCS/board/board-mockup-6.html`, `DOCS/board/board-mockup-6.png` — updated; `DOCS/board/index.html` — one line of variant 6 changed.

### ChecksRun

- The picture was looked through: all six steps are visible; neighbouring ones differ; every element has one border; the selected task 2 is visible by the background; closed ones (tasks 7, 8, ticket `T0059`) have no border; the legend is visible. The colours and the absence of a border on closed ones were also checked by script.
- Search for `http://`, `https://`, `<link`, `<script src` in the mockup and in `index.html` → 0; search for `dashed`, `border-right` in the mockup → 0.
- Behaviour (as in T0070): drag with refusal by the `PAUSED` column and acceptance by `DONE`, confirmation, ticket card work; columns without scroll. Task 3, accepted into `DONE`, stayed without a border; returned to `IN_PROGRESS` (checked earlier) it gets lime, the age is reset by the transition.
- Checksums of six mockups and seven pictures of `choices/` before and after matched (13 of 13). The checksum of `index.html` changed for an agreed reason (one line of variant 6). `git status` of the product is empty; temporary files outside `RUNTIME_ROOT` were deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.png` — the final look.

## JUDGMENT

### LimitsOfAnalysis

- Headless Edge, width 1500; the Claude Windows app was not checked (`UNCHECKED`).

### IssuesAndRisks

- The six steps are not equally easy to tell apart by eye; yellow and golden are the closest pair. The judgement is the owner's.

### FollowUp

- The owner is to look at `board-mockup-6.png` and name the real step boundaries in days.
