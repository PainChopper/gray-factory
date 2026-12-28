# `T0239` — The empty constant `NEAREST` removed

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0239_20261228-0452_CODER_drop-empty-nearest.md`

## Summary

- `NEAREST` is removed, `findPlace` is called without the last parameter, `regrow.ts` passes `{ down: true }`.
- Tests did not change, 157 of 157; `tsc` and `git diff --check` are clean.
- The diff has only three files, there is no commit.

## FAILED

- The first edit with a single script stopped at `walk.ts`: the second call is written as `NEAREST));`, and `NEAREST);` was searched for. `freePlace.ts` and `regrow.ts` were already changed, so the first run of checks failed (`tsc` exit code 2, one test file did not load). `walk.ts` was corrected, the repeat run is clean. Both runs are in the log.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `freePlace.ts`: `NEAREST` and its comment deleted; the `findPlace` parameter has the default `{}`. The type `Search` is kept: this parameter is described by it.
- `walk.ts`: the `NEAREST` import and passing it in two calls removed.
- `regrow.ts`: the import removed, `{ ...NEAREST, down: true }` replaced with `{ down: true }`.

## FACTS

### Delivered

- Cleanup in the working copy of `gray-factory-mcp`, base `eea4435`.

### Files

- `gray-factory-mcp/board/src/layout/freePlace.ts` — changed.
- `gray-factory-mcp/board/src/layout/walk.ts` — changed.
- `gray-factory-mcp/board/src/layout/regrow.ts` — changed.
- [Check log](../../../RUNLOGS/T0239_20261228-0453_CODER_drop-empty-nearest_log.txt).

### ChecksRun

- `npm run typecheck` (`noUnusedLocals`, `noUnusedParameters` are enabled in `tsconfig.json`) — exit code 0.
- `npm test` — 157 of 157.
- `git diff --check` — exit code 0.
- `grep -rn NEAREST board/src` — no matches.
- `git ls-files --eol` — the three files in the working copy still have CRLF.
- `git log -1` — `eea4435`, no new commit.

## JUDGMENT

### IssuesAndRisks

none

### FollowUp

- `LEAD`: acceptance; commit — on the owner's word.
