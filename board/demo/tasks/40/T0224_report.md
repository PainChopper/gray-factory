# `T0224` — Header of a closed task without the green fill

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0224_20261227-2009_CODER_done-header-plain.md`

## Summary

- The green fill of the header of a task in `DONE` is removed: the background is the same as for an open one, in normal view and full screen.
- `tsc`, build and 151 tests are clean; test instance 5189 was replaced (PID 39476) with a build containing this edit and the `T0219` rework.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `styles.css`: the rule `.d-head[data-st="DONE"]` is deleted, not overridden.
- The pinned acceptance line is painted with `var(--panel2)`, so it now matches the header background; it needs no separate edit.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5189/`, PID 39476.
- [Log](../../../RUNLOGS/T0224_20261227-2012_CODER_done-header-plain_log.txt)

### Files

- `gray-factory-mcp/board/src/styles.css` — for `T0224` one deleted line: 140 in the `38de1d4` version. The other hunks of the file belong to `T0219` (now lines 221–247).

### ChecksRun

- `npm run typecheck`, `npm test`, build, `git diff --check`: clean.
- Screenshots on `?data=b5186`, tasks 27 (`DONE`) and 7 (`PAUSED`), viewed with my own eyes: text and icons are readable.
  - before (T0224_before_done.png), after (T0224_after_done.png), full screen after (T0224_after_done_full.png), open (T0224_after_open.png)

## JUDGMENT

### IssuesAndRisks

- The orange age border of an open task remains: it is not a fill and is not part of the ticket.
- The header with acceptance open in full screen was not captured separately (`UNCHECKED`).

### FollowUp

- `LEAD`: commit the `T0224` line separately from `T0219`.
