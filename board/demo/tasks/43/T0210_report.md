# `T0210` — Scroll buttons up to the cards and down to the task: look variants

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0210_20261227-0816_ANALYST_scroll-buttons-design.md`

## Summary

Ready are [a page with five variants and a live window](../../../DOCS/board-scroll-buttons/index.html) and a shared picture (compare.png).

Variants: A three little arrows in a column, B one wide one, C a tab at the window edge, D a circle with an arrow, E three little arrows in a row. Next to them the current red one.

Recommendation — A: narrow (120 px instead of 300), turquoise, three little arrows read as "whiz far". The backup is B.

The "down" button appears when a task is selected and there is no less than a quarter of the window to scroll to its header. It is never visible together with the upper one and does not land on the `Fit` / `Reset Layout` panel.

The condition was checked on the variants page and on the real board build in seven window sizes: no failures.

Not checked with a live hand: mouse movements are imitated.

The first check runs gave failures because of headless Edge settings; fixed, the runs were repeated in full.

The product, live boards and test instance were not changed. Nothing was deleted from disk.

The owner's decision is needed: a letter.

## FAILED

- First check run: on variants B–E and on the board at 1024 the press fired, but the page did not move. Headless Edge stopped drawing frames, and smooth scrolling stalled. After flags against this both runs were repeated in full, no failures.
- The same first run on the board broke off at 1280×600: the check did not find the card `#22`. The cause is not exactly established; `HYPOTHESIS` — the page of the previous size had not yet changed. Now the check first opens an empty page and waits for exactly this card; the repeat passed.
- A debugging script hung for the same frame reason; only my own processes were stopped, PIDs `19156` and `19860`.
- The pages of Discord, SAP Fiori (server refusal) and Nord (page not found) did not open. They did not get into the survey.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Which variant.** A. A single chevron often means "collapse", three in a row — "far"; this is a judgment, there are no measurements on people. A width of 120 px covers the task header less: at 681 px, where the old button could land on `Tree` and `Kanban`, the new one covered no button in the check. B is larger and calmer, but its color coincides with the folder of the selected task.

| Variant | Size, px | Color | How it differs |
|---|---|---|---|
| A | 120 × 86 | dark glass, turquoise border and arrows | the arrow nearest the edge is brighter |
| B | 200 × 86 | the task folder color, a white arrow | closest of all to the current shape |
| C | 150 × 86 | solid turquoise, a dark arrow | flush to the window edge, the most noticeable |
| D | 86 × 86 | gray, a light arrow | an ordinary arrow with a stem, the quietest |
| E | 190 × 86 | dark, a gray border, turquoise arrows | rounding like the board cards |

- **Color.** Turquoise `#4fc9c0` is the color of the board interface itself: the name, the pressed toggle, focus, the task folder. It does not mean states, ages, roles or the `Shift` highlight. One coincidence: the small "owner" client icon is drawn with it.
- **Contrast.** For all five variants the icon against the button is no lower than 4.6:1, the button against the background no lower than 3:1 in eight places of the board, from the background to light role badges and white text. The palest arrow of A on a light badge is 3.2:1. For the current red one on light badges it is 2.3 and 1.6.
- **When "down" appears.** All conditions at once: there is a `.d-head`; there is no `.under.full` and `.backdrop`; `dHead.top > max(160, innerHeight / 4)`. The call is like the upper one's: 0.4 s in the lower 32 px or the mouse leaving below the window.
- **Where it scrolls.** To the header of the selected task, as after a click on a card. The place it left from is remembered, and "up" returns there.
- **Why it does not get in the way of the zoom.** The task panel is no shorter than the window (`min-height:100vh`), so `Fit` / `Reset Layout` are visible only when there is less than 92 px to the header, and the button needs more than 160.
- **How others do it.** Seven were looked at: Nielsen Norman Group, PatternFly, NYC Design System, Red Hat, Ant Design, MUI Chat, Stream Chat. Taken: contrast, an appearance threshold, scrolling to a place and not to the end. Not taken: a caption, a screen corner (the zoom is there), permanent visibility. Three little arrows and a wide arrow are not in these descriptions: A, B, C and E are a shape of our own.
- **Deviations from the owner's wishes.** None.

## INCONCLUSIVE

- Whether it is convenient to call the lower button with a live mouse if the Windows taskbar is under the window: going past the edge will show the button for 4 s, as going to the tabs does now. In the checks the mouse leaving below the window was not played out, `UNCHECKED`.

## FACTS

### Delivered

The page, the picture and the instruction for `CODER`.

**Instruction for `CODER` (variant A):**

1. One component for both buttons instead of `BackToCards`. The behavior of the upper one stays, for the lower one the same mirrored vertically.
2. Place: 10 px from the window edge, under the mouse; if it would cover the `.d-head` buttons — at the center of the window.
3. The "down" condition is from the section above; check on showing and on every `scroll`.
4. Do not call over `CONTROLS` (task cards are already `role=button`) and when `event.target.id === 'lanes'`: a horizontal column scrollbar may stand at the bottom edge.
5. Press "down": `scrollBeforePick.current = window.scrollY`, then `.d-head` `scrollIntoView`, smooth; with `prefers-reduced-motion` without smoothness.
6. Without text and `title`. `aria-label`: `Back to cards` and `Go to the selected task`. The "down" icon is the same SVG rotated by 180°.
7. Ready styles and SVG are at the bottom of the variants page. The working logic of both buttons is the function `edgeButtons` in the source of the same page.

**For another letter** only the styles `.eb.vB`…`.eb.vE` and the SVG from `ICON` in the page source change. C also has `--edge:0px`.

### ChecksRun

- The variants page from disk, real mouse events: 42 checks, 0 failures, no console errors. Each letter: appeared, was pressed, arrived, returned to the former place. Window 480, 720 and 1100 px: a task selected and not, a ticket open, the page almost scrolled to the end.
- The real build `BUILD/T0207/dist` on data `b5186`, the logic of variant A injected by a script: 681×900, 1024×768, 1280×600, 1280×800, 1920×1080, 1280×1400, 1280×2100 — 70 checks, 0 failures. At each 5 px scroll step both buttons at once are not allowed, "down" together with the zoom panel — neither. In the console only the missing `favicon.ico` of the check server.
- Contrast computed by the WCAG formula with transparency taken into account.
- All final pictures were opened and looked through. At a width of 681 px the page does not spill sideways.
- My own processes were stopped: nobody is listening on 5197 or the debugging ports.

### EvidenceAndArtifacts

- [Variants page](../../../DOCS/board-scroll-buttons/index.html) — states, a live window, a survey with links, a contrast table, styles.
- Shared picture (compare.png), 1200 × 842.
- Logs: [page](../../../RUNLOGS/T0210_20261227-0832_ANALYST_scroll-buttons-design_page_log.txt), [board](../../../RUNLOGS/T0210_20261227-0832_ANALYST_scroll-buttons-design_board_log.txt), [contrast](../../../RUNLOGS/T0210_20261227-0832_ANALYST_scroll-buttons-design_contrast_log.txt).

## JUDGMENT

### LimitsOfAnalysis

- On the real board only variant A was checked; the others differ in look and were checked in the live window of the page.
- The board was checked in the `T0207` build and on one task (`#22`), in the `Tree` and `Kanban` views.
- The survey was made from descriptions on websites, the products themselves were not opened.

### IssuesAndRisks

- The lower button may land on a neighboring task card. While it is visible, a click on the covered spot will go to it; moving the mouse away dismisses it. The upper one is the same now.
- If someone removes `min-height:100vh` from the task panel, the guarantee about the zoom panel is gone.

### FollowUp

- Owner: choose a letter from the picture or in the live window.
- `LEAD`: after the choice give `CODER` the instruction above and update item 12 in `DOCS/board/requirements.md`: the caption and the former look are recorded there.
- `LEAD`: temporary screenshots, scripts and Edge profiles `edge-9931`…`edge-9934`, `edge-9936` remain in `BUILD/T0210/`; per your instruction I did not delete them.
