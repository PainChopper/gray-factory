# `T0260` — The "up" button leads to the very top

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0260_20261228-0840_CODER_scroll-up-to-top.md`

## Summary

The "up" button now always scrolls to the very top: in all three cases of the ticket `scrollY` = 0.
The owner's bug was reproduced before the fix: the button returned to 389 and 150.
Remembering the former place (`scrollBeforePick`) is removed entirely; the requirements, item 12, are supplemented.
Types, tests, build and `git diff --check` passed, there are no errors in the console. I did not commit.
The scrollbar in the check was replaced with a `scrollTo` call; nobody dragged the bar with a mouse.

## FAILED

- The `grep -r` search for data over the whole `BUILD/` did not fit in 120 s and went into the background; I stopped my background task, read the needed files directly.
- The first run of the check on the old build: `nothing to click` — the script aimed at a card that was not under the cursor. Replaced with the first visible card.
- The first run on the new build after four `scrollY` cases failed with the same error in `fresh()` before the check of the buttons appearing. A repeated run of the same scenario passed in full. The cause is not established; `HYPOTHESIS`: the cards had not had time to be drawn.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `ScrollButtons.tsx`: "up" calls `window.scrollTo({ top: 0 })`, the `scrollBeforePick` prop and its write in "down" are deleted, the comment is updated.
- `App.tsx`: `scrollBeforePick`, its write in `selectTask`, the component prop and two outdated comments are deleted.
- `DOCS/board/requirements.md`, item 12: the owner's decision of 28.12 is added, the former text is kept.
- No description of returning to the former place was found in Storybook stories (searched `scrollBeforePick`, `ScrollButtons`), I did not change them.

## FACTS

### Delivered

- Build `BUILD/T0260/dist`.
- `scrollY` after "up", window 1920x1080, `?data=b5186`, task title at 777, scroll limit 780:

| Case | Before (`BUILD/T0258/dist`) | After |
|---|---|---|
| by the scrollbar to the middle (389) → "down" → "up" | 389 | 0 |
| click on a card with scroll 150 → "up" | 150 | 0 |
| "down" from 0 → wheel → "up" | 0 | 0 |
| "down" from 389 → wheel → "up" (additional) | 389 | 0 |

### Files

- `gray-factory-mcp/board/src/components/ScrollButtons.tsx` — changed.
- `gray-factory-mcp/board/src/App.tsx` — changed.
- `DOCS/board/requirements.md` — changed.
- [Before](../../../RUNLOGS/T0260_before_scrollY.log), [after](../../../RUNLOGS/T0260_after_scrollY.log) — `scrollY` logs.
- `BUILD/T0260/check.mjs` — the check scenario.

### ChecksRun

- `npm --prefix … run typecheck`, `test`, Vite build, `git diff --check` — code 0; logs `RUNLOGS/T0260_*.log`.
- A search for `scrollBeforePick` over `board/` without `node_modules` — empty.
- Headless Edge, test instance on 5197 (stopped by the script): "down" puts the task title at 0 px before and after; the appearing and fading of the buttons at the checked points are the same before and after; with `prefers-reduced-motion`, 60 ms after "up" `scrollY` = 0 (before the fix 389); 0 console errors.

## JUDGMENT

### IssuesAndRisks

- The wheel after "down" moves the page only by 3 px (limit 780), so the case with the wheel from the ticket, started from the very top, did not show the bug even before the fix.
- `UNCHECKED`: dragging the real scrollbar and a visible browser.

### FollowUp

- `LEAD`: accept the report; the live board on 5186 has to be updated separately, it was not touched.
