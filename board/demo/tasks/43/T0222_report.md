# `T0222` — Scroll buttons up and down, variant A

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0222_20261227-1948_CODER_scroll-buttons.md`

## Summary

The red "Back to cards?" button was replaced by two turquoise ones with three little arrows, without a caption or tooltip. "Down" fades in only with a selected task that is far away; "up" returns to where you left from.

`tsc` is clean, unit tests 154/154, the build passed. Headless Edge in five windows: the last run without failures.

The first two browser runs gave failures (1 and 2) only in the 681×900 window: headless Edge stopped drawing frames, and the check did not wait for the scroll to finish.

Test instance `http://127.0.0.1:5189/` replaced, PID `31312`.

Not checked with a live hand: mouse movements and going past the window edge are imitated.

Nothing is committed.

## FAILED

- First run (`check.mjs`): 681×900, "up" after "down" did not return to the former place (919 instead of 0). Second: in the same place "down" had not arrived at the moment of measurement (header at 109 px) and "up" again gave 919. A scroll trace showed that during screenshots headless Edge does not draw frames for about 2 s, and the former wait considered scrolling finished after 120 ms without movement. `HYPOTHESIS`: in both failures the measurement was before the end of scrolling; the failing moment itself was not caught by the trace. The wait was lengthened, the full third run: 206 `ok`, 0 failures. The board code did not change because of this.
- The trace with screenshots (`trace.mjs`, second launch) was stopped by its own time limiter after 4 runs of 6; all 4 passed.
- One check Bash command failed on syntax (`eval ... unexpected EOF`); repeated differently.
- One command by mistake had `rm -f /dev/null`. It is not a file on disk, nothing was deleted.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- One component `ScrollButtons` for both buttons instead of `BackToCards`. The old component, caption and `.back-to-cards` styles were removed from the code.
- The upper one behaves as before: 0.4 s in the upper 32 px or the mouse leaving above the window, cards past the top of the screen, not in full screen and not with an open ticket.
- The lower one is mirrored: the header of the selected task is farther than `max(160, window height / 4)`. A press remembers the place and scrolls to the header; with `prefers-reduced-motion` without smoothness.
- Over controls and over the horizontal column bar (`#lanes`) the buttons are not called. If a button would cover the task header buttons, it stands at the center.
- The show conditions were moved into `scrollRules.ts` and covered by a test; before the module appeared the test failed (`ERR_MODULE_NOT_FOUND`).
- The look follows the styles and SVG of the variants page; `aria-label`: `Back to cards`, `Go to the selected task`.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/`, PID `31312`, without the `data` parameter it opens `b5186`. The former PID `39476` was stopped after verifying the command line.
- [Log](../../../RUNLOGS/T0222_20261227-2032_CODER_scroll-buttons_log.txt).
- Screenshots, window 1920×1080:
  - up: faded in (T0222_1920_up_shown.png), hover (T0222_1920_up_hover.png), press (T0222_1920_up_pressed.png);
  - down: faded in (T0222_1920_down_shown.png), hover (T0222_1920_down_hover.png), press (T0222_1920_down_pressed.png).
- Screenshots, window 681×900:
  - up: faded in (T0222_681_up_shown.png), hover (T0222_681_up_hover.png), press (T0222_681_up_pressed.png);
  - down: faded in (T0222_681_down_shown.png), hover (T0222_681_down_hover.png), press (T0222_681_down_pressed.png).

### Files

Paths from `gray-factory-mcp/board/src/` of the `gray-factory-lab` repository.

- `components/ScrollButtons.tsx` — created.
- `components/scrollRules.ts`, `components/scrollRules.test.ts` — created.
- `components/BackToCards.tsx` — removed from the code; the file was moved to `runtime/BUILD/T0222/BackToCards.tsx.removed`.
- `App.tsx` — the new component hooked up, the comment on `scrollBeforePick` refined.
- `styles.css` — the `.back-to-cards` styles replaced with `.scroll-button`.

### ChecksRun

- `npm --prefix board run typecheck` — clean.
- `npm --prefix board test` — 154 tests, 154 passed.
- `node BUILD/T0222/build.mjs dist-final` — the build passed (a Vite warning about chunk size).
- `node BUILD/T0222/check.mjs 5195`, data `b5186`, task `#22`, windows 681×900, 1024×768, 1280×600, 1920×1080, 1280×2100: faded in, hover, press, arrived, returned to place; moving the mouse away; leaving above and below the window; no task selected; a ticket open; full screen. 0 failures, the console is clean.
- Scrolling in 5 px steps in the `Tree` and `Kanban` views, at each step the component was sent the mouse leaving at the top and bottom: both buttons did not appear together, nor "down" together with the zoom panel.
- Horizontal column bar at the bottom edge: checked at 681×900, 1024×768, 1280×600. At 1920×1080 there is no bar, at 1280×2100 it does not reach the bottom edge.
- Smoke on the new test instance 5189 (`again.mjs`, 681×900): 7 `ok`.
- Screenshots looked through selectively: the look coincides with variant A in `compare.png`.
- My own test instance 5195 was stopped; 5180, 5182, 5186 are untouched, there were no write requests.
- Base `e9c7e33`; a neighboring commit appeared during the work, in the page sources it changes only a comment in `model.ts`.

## JUDGMENT

### IssuesAndRisks

- While a button is visible, a click on the spot it covers goes to it. In a narrow window (681×900) the lower one covers part of the horizontal column bar, and the upper one part of the task name; moving the mouse away dismisses them.
- The mouse leaving below the window toward the Windows taskbar with a live hand is `UNCHECKED`.

### FollowUp

- `LEAD`: acceptance; the build, scripts and Edge profiles remain in `BUILD/T0222/`, per instruction they were not deleted.
