# `T0228` — The folder tab the same color as the body

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0228_20261227-2032_CODER_folder-tab-colour.md`

## Summary

- There is no step under the tab: the color difference at the seam was up to 10 of 255, now no more than 1 at 67, 90, 100 and 125%.
- Along the whole top edge the gradient now starts with the tab color and over 32 px passes into the former diagonal one.
- The folder outline was not changed; `tsc`, 154 tests and build are clean; test instance 5189 was replaced (PID 48640).

## FAILED

- The first style edit did not apply: folders in the tree have the same gradient lines. The "after" measurement that had started ran on the old styles and was stopped; the edit was made by line numbers, the measurement repeated.

## BLOCKED

none

## OUT_OF_SCOPE

- In magnified screenshots at 67% there is a 1 px bulge of the outline under the right corner of the tab (`DONE`, hover). It is there before the edit too, it is the outline from `T0219`, excluded from the ticket.

## IMPLEMENTED

- `styles.css`: on the selected, `DONE` and `REJECTED` folder a vertical layer `var(--tab) 3px` fading to transparent by 32 px lies over the diagonal gradient. The solution does not depend on card width and height. `--tab` remains: it is now the only color source both for the tab and for the top of the body.
- On an open unselected and on a cancelled folder the fill is solid, there was no seam there.

## FACTS

### Delivered

- Magnified screenshots before and after: 67% (T0228_before_after_67.png), 90% (T0228_before_after_90.png), 100% (T0228_before_after_100.png), 125% (T0228_before_after_125.png)
- [Pixel colors on the left, in the middle and on the right](../../../RUNLOGS/T0228_20261227-2041_CODER_folder-tab-colour_log.txt)
- Test instance `http://127.0.0.1:5189/`, PID 48640.

### Files

- `gray-factory-mcp/board/src/styles.css` — lines of the new version 254–255 (comment), 258, 265, 276.

### ChecksRun

- Real Edge zoom, 12 states at each: open, selected open, hovers, selected closed, focus, cancelled. The largest difference after: 1.
- `npm run typecheck`, `npm test` 154/154, build, `git diff --check`: clean.

## JUDGMENT

### IssuesAndRisks

- The look of the selected card changed slightly: the upper 32 px on the right are darker than before.
- There is no `REJECTED` on `b5186`, this state was not captured (`UNCHECKED`).

### FollowUp

- `LEAD`: commit separately from `T0227`.
