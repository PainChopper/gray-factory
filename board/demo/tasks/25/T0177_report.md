# `T0177` — The path to a picture in a task description became a link

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0177_20261223-1151_CODER_description-image-links.md`

## Summary

A description line that is entirely a path to a picture in `MAIL/LEAD/IN/` became a link: a click opens the picture in a new tab, the board stays open.
`typecheck`, tests (64 of 64), the Vite build and the check in headless Edge passed.
The test instance `http://127.0.0.1:5188/` is running, PID `28824`, the link at `#5` opens the owner's screenshot.
Changes are only in `board/src/`, there is no commit.
The first run of the check in Edge gave one failure on the item about two polls; the repeated one, waiting for two polls, passed.

## FAILED

- First run of `check.mjs`: the item "after two polls the link is in place" — `FAIL`, during the 11 s fixed pause one `/api/board` request was counted. The script was changed: it waits for two requests (up to 30 s) and checks them and the stillness of the link separately. Repeated run on a fresh copy: two polls in 10.5 s, the link is the same node in the same place. `HYPOTHESIS`: the 11 s pause is too close to the 5 s interval after switching tabs. [First run](../../../BUILD/T0177/check-first.log).
- `dotnet publish` was run without `NUGET_PACKAGES=BUILD/nuget/`, the default NuGet cache was used. The build passed; packages and project settings did not change.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `board/src/descriptionLinks.ts`: the description is split into lines preserving line breaks; a line with the prefix `MAIL/LEAD/IN/` and extension png, jpg, jpeg, gif, webp, svg in any case, without `..` and backslashes, becomes a link. The address is `/api/runtime-file?path=` + `encodeURIComponent(path)`.
- `board/src/components/TaskContent.tsx`: `Description` draws such lines as links with `target="_blank"`, the rest as text, as before. The collapsing order did not change.
- `board/src/styles.css`: link color `var(--accent)`, as in the variant 1 mockup.
- `board/src/descriptionLinks.test.ts`: names (ordinary, spaces and parentheses, `#` and `%`, Cyrillic, `.PNG`), what stays text, preservation of text and line breaks.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/`, PID `28824`, exe `BUILD/T0177/board/GrayFactory.Board.exe`, database `BUILD/T0177/runtime/` (a copy of `BUILD/T0172/runtime/`). Started through `Win32_Process.Create` with `ShowWindow = 0`. To stop: `Stop-Process -Id 28824`.
- Shot of the `#5` header (stand-task5-1024.png).

### Files

- `gray-factory-mcp/board/src/descriptionLinks.ts`, `descriptionLinks.test.ts` — created.
- `gray-factory-mcp/board/src/components/TaskContent.tsx`, `board/src/styles.css` — changed.
- `BUILD/T0177/` — `board/` (publication, `wwwroot` replaced with a fresh build from `dist/`), `runtime/`, `runtime-check/`, `check.mjs`, `start-stand.ps1`, logs and shots.

### ChecksRun

- Test before the fix: code 1, `ERR_MODULE_NOT_FOUND` for `descriptionLinks.ts` — [log](../../../BUILD/T0177/test-before.log).
- `npm run typecheck`, `npm test`, `vite build --outDir BUILD/T0177/dist` — code 0: [typecheck](../../../BUILD/T0177/typecheck.log), [test](../../../BUILD/T0177/test.log), [vite](../../../BUILD/T0177/vite.log). `dotnet publish -c Release` of the board — code 0: [publish](../../../BUILD/T0177/publish.log).
- `node BUILD/T0177/check.mjs check`, port 5189, copy `runtime-check/`, 1024×768, real mouse clicks — 0 failures: [log](../../../BUILD/T0177/check.log). New tabs with a loaded picture for an ordinary name, a name with spaces, parentheses, `#`, `%` and a Cyrillic `.PNG`; the PDF stayed text; `Show more` and `Show less` work, a link below the fold can be clicked after expanding; there are no page errors. Shots: collapsed (folded-1024.png), expanded (unfolded-1024.png).
- `node BUILD/T0177/check.mjs stand`, port 5188, read only — 0 failures: [log](../../../BUILD/T0177/check-stand.log). `/` serves the new build (`index-r0cKlbwV.js`), the `#5` link answers 200 `image/png` and opens by click.
- The files of `BUILD/T0172/runtime/` (except `calls/`) after the work match by SHA-256.
- Ports 5180, 5182, 5186 are listening; the check host 5189 is stopped.
- `git status --short`: besides the earlier `AGENTS.md`, only four files in `board/src/`. `bin/`, `obj/` were rebuilt by the publication (in `.gitignore`).

## JUDGMENT

### IssuesAndRisks

- The accepted limitation of variant 1: with a long note the link in the collapsed description lies under `Show more`.
- `UNCHECKED`: moving with the `Tab` key to a link below the fold. The link there stays focusable, and the browser may scroll the collapsed text.

### FollowUp

- `LEAD`: give the owner the link to the test instance; after the check stop PID `28824`.
