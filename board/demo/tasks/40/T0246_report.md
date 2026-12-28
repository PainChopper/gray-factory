# `T0246` — The board demo for the owner went to the end, 15 checks of 15

Role: `TESTER`
Task: 
SourceTicket: `MAIL/TESTER/IN/T0246_20261228-0652_TESTER_show-board-demo.md`
TestedVersion: `e283f0a` (test instance `http://127.0.0.1:5191/?data=b5186`, PID `32736`)

## Summary

- The visible demo in a maximized Edge window reached the last caption in exactly 5 minutes (10:01:50–10:06:50 UTC).
- All 15 checks passed, page errors 0.
- 15 seconds after the last caption the window was closed. The demo does not close it by itself.
- The first visible launch crashed after 3 seconds on bringing the window to the front: the window flashed and closed. Fixed, the second launch went through in full.
- The dragged arrow in `#4`, on leaving `T0090`, goes under this very card and comes out from under it. The tip is straight.
- On the overview of `#15` the lines are barely visible, so the density there can only be judged up close.
- Repeat: `node runtime\BUILD\T0246\show.mjs`

## FAILED

- First visible launch: the command to maximize a minimized window was rejected by the browser (`To maximize a minimized or fullscreen window, restore it to normal state first`), the demo stopped before the first caption. An intermediate normal window state was added. Because of this the visible window opened twice, not once.

## BLOCKED

none

## OUT_OF_SCOPE

- Product: after moving `T0091` above and to the left of `T0090` the start of the arrow `T0090` → `T0091` runs under the source card `T0090` (frame (T0246_real1_6_11.png)). If this bothers the owner, the exit of the arrow of a dragged card can be routed around the source by a separate ticket.

## PASS

The initial conditions are common: a temporary profile, the `Show all links` checkbox unchecked, data `b5186`, everything in the board's full screen.

- `#14`, six chips on `T0141` (`T0122`, `T0148`, `T0144`, `T0165`, `T0158`, `T0147`): all six without overlaps were expected. 15 cards and folders on the canvas, no overlaps.
- Mouse on the arrow `T0144` → `T0147`: the balloon names both `T0144` and `T0141`.
- Mouse on `T0140`: 5 folders of 5 and 7 cards went dark.
- Mouse on `T0141`: 5 folders of 5 light, 6 folder lines of 6 visible.
- Turning on `Show all links` on `#14`: there were 9 arrows, now 14, `T0141` → `T0147` appeared, card places and the view did not change.
- Balloon `T0141` → `T0147`: only this link.
- Switching to `#4`: the checkbox stayed on, 21 arrows.
- The balloon of the new arrow `T0083` → `T0086` opened for exactly it.
- Reload: the checkbox is checked.
- Unchecking in `#4`: 10 arrows, as many as in a separate clean browser without the checkbox; `T0083` → `T0086` was removed.
- Dragging `T0091` up and to the left: the arrow rises above the card and enters from above, sideways drift at the tip 0.0.
- `Reset Layout`: the card returned to its former place.
- `#15` with the checkbox: there were 72 arrows, now 147, cards in place.
- `#15`, mouse on `T0028`: 45 arrows highlighted.
- No errors on the page (the fifteenth check).
- Pause by space: checked separately headless on the same caption code, the first press sets the pause and a mark, the second removes it. It was not pressed in the visible window.

## FAIL

none

## FACTS

### Delivered

- `BUILD/T0246/show.mjs`: a demo of eight steps with captions, its own pointer, pause by space and real checks. Needs a running test instance 5191.
- Repeat in PowerShell: `node runtime\BUILD\T0246\show.mjs`

### ChecksRun

- `HEADLESS=1 FAST=1 FRAMES=1 RUN=fast1`, window 1920×945: 15 of 15, code 0.
- `HEADLESS=1 FRAMES=1 RUN=real1`, real pauses, 1920×945: 15 of 15, code 0, 5 min 18 s.
- After `real1` the reading pause was reduced from 65 to 50 ms per character and a normal window state was added before maximizing. There was no separate headless run after these changes; the visible run confirmed them.
- Visible demo (`node show.mjs` as a detached process, console hidden): at the start the window was visible, maximized and in the foreground; 15 of 15, page errors 0.
- `BUILD/T0246/pause.mjs`: code 0.
- No more than two browsers at once.

### EvidenceAndArtifacts

- [Log of the visible demo](../../../RUNLOGS/T0246_show.log), the first unsuccessful launch is in it too.
- [Fast run](../../../RUNLOGS/T0246_fast1.log), [run with real pauses](../../../RUNLOGS/T0246_real1.log), [pause](../../../RUNLOGS/T0246_pause.log).
- Frames `RUNLOGS/T0246_fast1_*.png` and `T0246_real1_*.png`, for example a balloon (T0246_fast1_2_2.png), dimming (T0246_fast1_3_3.png), `#15` whole (T0246_fast1_7_13.png), `#15` close up (T0246_fast1_7_14.png), the total (T0246_fast1_8.png).

## JUDGMENT

### ResultBasis

- The acceptance criterion is met: the visible demo wrote `LAST STEP shown` to the log. Every check reads the page, not the scenario's memory.

### ScopeCompliance

- Product code and `demo.mjs` were not changed, nothing was deleted, test instances were not stopped, `state.db` was not opened, `cd` was not used.
- The frames were looked through before the visible demo: all steps from `fast1` and step 6 from `real1` (in it the drop place was changed so that the card covers nobody).

### IssuesAndRisks

- I did not see the visible window with my own eyes: the frames were taken headless at 1920×945, the height of a maximized Edge may differ by a few pixels.
- Who closed the demo window cannot be determined from the log.

### FollowUp

- Owner: say whether `#15` is not too dense and whether the arrow going under `T0090` is a bother.
