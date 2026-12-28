# `T0252` — A click on a file link in a report does not close the board

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0252_20261228-0708_CODER_report-links-stay-on-board.md`

## Summary

- A link to a picture (`png`, `jpg`, `jpeg`, `gif`, `webp`, `svg`) opens in a new tab, the board and report stay in place.
- A link to any other local file became ordinary text, the path is visible in the tooltip.
- Links to tickets, `http(s)` and `mailto:` work as before.
- `tsc`, 173 tests, the build and `git diff --check` on `board/` passed. Checked with clicks in Edge on the real report `T0189`.
- There is no commit.

## FAILED

- The first run of `render.mjs` failed with `module is not defined`: `react` was loaded through `ssrLoadModule`. Replaced with `require`, the repeated run passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `board/src/markdown/linkTarget.ts`: a pure function `classifyLink` — "picture, other file, the rest". The picture path is resolved by `resolveRuntimeImageSrc`, the same as for `src`.
- `board/src/markdown/linkTarget.test.ts`: a table test. Before the function appeared it failed (`ERR_MODULE_NOT_FOUND`), after — it passes.
- `board/src/components/Markdown.tsx`, `MarkdownAnchor`: a picture — a link with `target="_blank"`, another file — a `span` with the path in `title`. A picture inside such a link stays visible and opens at its own address.
- In the same place: a path with a drive letter (`D:/...`) is no longer wiped to an empty address, but is shown as text with a tooltip.

## FACTS

### Delivered

- A shot of a report with links (T0252_report-links.png): pictures are links, the "log" (`txt`) is ordinary text. The tooltip does not get into a headless shot, its value was read from the DOM.
- [Check log](../../../RUNLOGS/T0252_20261228-0710_CODER_report-links-stay-on-board_log.txt).

### Files

- `gray-factory-mcp/board/src/components/Markdown.tsx` — changed.
- `gray-factory-mcp/board/src/markdown/linkTarget.ts`, `linkTarget.test.ts` — created.
- `BUILD/T0252/` — the `dist` build, the test instance `stand.mjs`, the checks `check.mjs` and `render.mjs`, an Edge profile.

### ChecksRun

- `tsc --noEmit`, `node --test` (173 of 173), `vite build --outDir BUILD/T0252/dist`, run at the same time: code 0.
- `git diff --check -- board`: code 0.
- `check.mjs`, own test instance 5197 with the `b5186` snapshot, one headless Edge with lowered priority: a click on `txt` — the page address and the report window are as before, there are no new tabs; a click on `png` — a new tab `/api/runtime-file?...`, the board in place; a click on a link to `T0186` opened that ticket. 0 page errors.
- `render.mjs` (the component markup): a picture inside a link to `txt` and to `png`, a path with a drive, `https`, `mailto:`, `#part` — as expected.
- Test instance 5197 was stopped. Test instances 5189–5193 listen with their former PIDs.

## JUDGMENT

### IssuesAndRisks

- A link with an empty or forbidden address (`[x]()`, `javascript:`) still gives `href=""`: a click will reload the board. This is not a link to a file, the behaviour was not changed.
- The test instance serves pictures and report texts with its own code, not with the board server; the server was not changed and was not checked here.

### FollowUp

- `LEAD`: acceptance.
