# `T0179` — How to get back from the ticket tree to the task cards

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0179_20261223-1256_ANALYST_board-back-to-cards.md`

## Summary

Done: [the comparison page](../../../DOCS/board-back-to-cards/index.html), an overview picture (compare.png) and [a live trial](../../../DOCS/board-back-to-cards/demo.html) that opens without a server.

Five variants: A a big red button, B a "↑ Cards" button in the task header, C a translucent "Up?" button on mouse movement, D "Back" of the mouse or browser, E the wheel scrolls the page over the tree too.

The recommendation is C: while not needed, it takes and covers nothing, and it is the behavior described by the owner.

The weak point of C: you cannot guess it exists; in an ordinary window you have to hit a 32 px strip; more code than the others.

The main cause of the inconvenience: the wheel over the tree changes zoom and does not scroll the page, and the tree takes almost the whole width of the window.

Variant C cannot be made with CSS alone: a strip with `:hover` would cover the header buttons.

The feel with a live mouse is `UNCHECKED`: movements are imitated by a script.

The owner's decision is needed: which variant to make; whether to show C when the mouse leaves above the page; the language of the label (the board interface is English, the mockup has the Russian for "Up?").

Rework on a `LEAD` note (received by message): the pictures of variant B lacked the button itself; the mockup was fixed, the B pictures and `compare.png` were reshot, all pictures were viewed.

At 1024 button B wraps a long task name to a second line.

Additions to the ticket were received from `LEAD` by messages during the work and taken into account. Product code, live boards and live databases did not change.

## FAILED

- The first run of measurements at 1024 and 1920 broke off: after a page reload the script did not wait long enough for the cards. The cause is not established; repeated runs passed. In the broken run one measurement each of `Home` and `Page Up` showed a motionless page, in the repeated ones the page moved. `HYPOTHESIS`: the measurement was taken before the end of the browser's smooth scrolling.
- The last check run exceeded the 55 second limit on the last step: the live trial, variant E at 1920 is not checked. At 1024 the same variant is checked in the live trial.
- The first shot of "over the tickets" turned out to be above the header: the page had nowhere to scroll further. The button was placed over a ticket forcibly, which the caption says.

- The pictures of variant B (`b-header-1024.png`, `b-header-1920.png`, panel B in `compare.png`) were delivered without the button, found by `LEAD`. The cause is in the mockup: in `kit.js` the `header` branch inserted the button into the header once, at startup, that is, before the click on a card, when the header does not exist yet; there was no error. I viewed the pictures selectively and did not notice the omission. Fixed: the button is inserted every time the header appears. In `demo.html` the button was there even before the fix: the header exists there from the very start.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Now.** After a click on a card the cards are entirely above the top of the window.

| Measurement | 1024×768 | 1920×1080 |
|---|---|---|
| Scrolled after the click | 926 px | 814 px |
| Wheel over the tree, three notches | page stays, zoom changes | same |
| Wheel on margins and over the header, three notches | −300 px | −300 px |
| `Home` | to the very top | to the very top |
| `Page Up` | to 254 px from the top, cards visible | to the very top |
| Browser "Back" | no board entries in history, will not return to cards | same |

- **Variants.**

| Variant | Returns | Visible when the tree is scrolled far | Full screen | What it covers | HTML/CSS or script | Code, estimate |
|---|---|---|---|---|---|---|
| A red button | to the previous place | yes, always | hidden | corner of the tree; without the acceptance row at 1024 — the `Fit` button | anchor link — HTML and CSS only (to the cards block); previous place — script | ~25 lines |
| B in the header | to the previous place | while the header is on screen; the wheel over the tree does not take it away | hidden | nothing; at 1024 the task name wraps to a second line | same | ~10 lines |
| C on movement | to the previous place | called at the top edge | does not appear | when called — part of the header | script | ~70 lines |
| D "Back" | to the previous place | not visible | `UNCHECKED` | nothing | script | ~20 lines |
| E wheel | wherever you scroll to | not visible | unchanged | nothing | script | ~5 lines |

- **Behavior of C and the threshold.** Pointer in the top 32 px of the window for 0.4 s and not over a button or link → a 300×86 button fades in over 0.4 s and after that can be pressed. There is no need to detect a "push" into the edge separately: the delay is enough. Wheel up is not taken as a sign: over the tree it already zooms.
- **Pressing.** A solid color and firing on release are given by ordinary `:active` and `click`; there is no separate code for pressing. The script must put the button out when the mouse is moved away.
- **Layers.** The button is on layer 8: below full screen (9) and the ticket window (10); the script does not show the button with them.
- **Mouse leaving above the page.** The page gets no mouse movements there, but gets the leave event. In the mockup the button fades in on it and goes out after 4 s if the mouse did not return; it is switched off by a checkbox in the live trial. The price: it may appear on the way to the tabs, it does not hinder clicks on the page.

## INCONCLUSIVE

- The 32 px and 0.4 s threshold: measurement shows that they do not hinder the header buttons and fire on stopping; whether they are convenient for the owner's hand cannot be said from imitation. His trial in `demo.html` is needed.

## FACTS

### Delivered

- [index.html](../../../DOCS/board-back-to-cards/index.html): measurements, five variants with behavior, pictures at 1024 (1920 by link, including for C), the recommendation.
- compare.png (compare.png): all variants in one picture, 1600×2056.
- [demo.html](../../../DOCS/board-back-to-cards/demo.html): a snapshot of the real page with a task of 32 tickets and a variant switcher.

### ChecksRun

- An own copy of the `BUILD/T0178/publish/` build on port 5197 with a copy of the trial database in `BUILD/T0179/runtime/`; task #10 with 32 tickets was added, then moved to `IN_REVIEW`, so that the header had `Accept` and `Return with a note`. The measurements above were taken before this move and repeated at 1024 after: the scroll numbers are the same.
- C, both window sizes: the button did not appear on the way to `← #2`, `Full screen`, `Accept`, `Return with a note` (in 200 and 900 ms, with a stop), a click on these points goes to the buttons themselves. `← #2` was added to the page by the mockup.
- C: did not appear with the wheel over the tree and on margins, dragging the tree to the top edge, a quick pass along the strip, visible cards, full screen, an open ticket window.
- C: a stop at y = 4, 20, 30 — appears, at y = 40 — no. Pressing gives a solid color; release on the button returns; moving away, including with the button pressed, puts it out without scrolling.
- C: a button in the center (stopping at the right header buttons) does not go out while the mouse is being moved to it.
- C with "reduce motion": the button has no fade-in, the return is immediate.
- Without a script a 0–32 px strip would cover `← #2`, `Full screen`, `Tree`, `Kanban` (by their coordinates).
- A: at 1024 without the acceptance row the button overlaps `Fit`. D: `history.back()` and an imitated side button returned to the previous place. E: three wheel notches over the tree moved the page by 300 px.
- Live trial from `file://`: A–E at 1024 and A–D at 1920 return to the previous place.
- `index.html` at 1024 and 1920: horizontal overflow 0, 9 pictures loaded, no page errors. The pictures in the first delivery were viewed selectively.
- Rework: on the real board at 1024 and 1920 there is one `↑ Cards` button, in the window, covered by nothing, stays after choosing another task; a click on it returns to the previous place. Checked on the board and in `demo.html`: previous place 0 at both sizes and 200 px at 1024 (board and trial) and at 1920 (trial; on the board at 1920 the page without a selected task has nowhere to scroll). The earlier conclusion about B relied only on the trial with previous place 0; the "~10 lines" volume is an estimate, it did not rely on a run.
- Rework: the return of A, C and D in the first delivery was checked only with previous place 0; repeated at 1024 with 200 px — all three returned to 200.
- Rework: button B is outlined, `b-header-*.png` and `compare.png` reshot; in `index.html` the "What it covers" line of B was refined; no overflow or broken pictures at 1024 and 1920.
- Rework: all 18 variant shots and `compare.png` were viewed: each shows what is said in the caption.
- `git -C gray-factory-mcp status --short` — empty.
- Own board and Edge processes were stopped.

### EvidenceAndArtifacts

- [fixb.mjs](../../../BUILD/T0179/fixb.mjs), [from200.mjs](../../../BUILD/T0179/from200.mjs) — reshooting B and the rework checks.
- [kit.js](../../../BUILD/T0179/kit.js) — the behavior of all variants in the mockup.
- [measure-1024.log](../../../BUILD/T0179/measure-1024.log), [measure-1920.log](../../../BUILD/T0179/measure-1920.log) — the current behavior.
- Variant trials: [1024, mouse paths](../../../BUILD/T0179/t-1024-1.log), [1024, states](../../../BUILD/T0179/t-1024-2.log), [1024, A, D, E](../../../BUILD/T0179/t-1024-3.log), [1920, mouse paths](../../../BUILD/T0179/t-1920-1.log), [1920, states](../../../BUILD/T0179/t-1920-2.log), [1920, A, D, E](../../../BUILD/T0179/t-1920-3.log).
- [trials.mjs](../../../BUILD/T0179/trials.mjs), [shots.mjs](../../../BUILD/T0179/shots.mjs), [page.py](../../../BUILD/T0179/page.py), [seed.py](../../../BUILD/T0179/seed.py).

## JUDGMENT

### LimitsOfAnalysis

- Only Edge without a window; the mouse, the side button and the pointer leaving the edge are imitated.
- The variants are a mockup over the real page; behavior in React under board polling is `UNCHECKED`.
- Tree zooming in the live trial is simplified, dragging and the ticket window do not work in it.
- The amount of code is an estimate.

### IssuesAndRisks

- All "to the previous place" variants remember the place up to the last click on a card; after moving along a task link the selected card may turn out to be another one.
- At 1024 after returning the `IN_REVIEW` column is not fully visible: the row of columns scrolls sideways, the board behaves that way now too.
- D after several clicks on cards lengthens the "Back" path out of the board.

### FollowUp

- The owner: try `demo.html`, choose a variant, decide about the mouse leaving upward and the label language.
- `LEAD`: after the choice — a separate `CODER` ticket on the owner's command.
