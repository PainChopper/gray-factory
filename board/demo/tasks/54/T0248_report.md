# `T0248` — Protective headers: a script in SVG does not execute, the board is not shown in a foreign frame

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0248_20261228-0700_CODER_svg-sandbox-frame-headers.md`

## Summary

The board server now answers with two forbidding headers: a frame is forbidden for all responses, picture files additionally get `sandbox` and `nosniff`.
Before the change a script in SVG executed on behalf of the board and read `/api/board` (200), including on a click from a report and from a return; after the change it does not execute.
Before the change the board opened in a foreign frame; after the change the frame is empty.
SVG and PNG are visible through `<img>`, in a separate tab and in a report, the board by itself opens.
`GrayFactory.Board.Tests` in Release: 154 of 154, 0 warnings.
The live boards 5186, 5182, 5180 run from `gray-factory-core/board-0005` and will get the change only after a new build is released.
Outside the ticket: the XML comment of `BoardHost.Build` has a reference to a non-existent parameter `reader`.

## FAILED

- The first run of the browser scenario with opening a report failed waiting for a new tab: my script clicked the ticket card but did not switch to the `Report` tab. I added the step, the repeated run passed. The product was not changed.
- Two background commands starting my own host finished with code 1: these are my stops of the host by PID after the check.

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Board/BoardHost.cs`, the XML comment of `Build`: `<paramref name="reader"/>` points to a parameter that does not exist (the snapshot is built from `store`). It was there before the change; the text is worth correcting separately.

## IMPLEMENTED

- `BoardHost.cs`: a middleware handler at the start of the pipeline sets `Content-Security-Policy: frame-ancestors 'none'` on all responses (page, static files, API, 404). It adds no other restrictions to the page.
- `BoardHost.cs`: a found `/api/runtime-file` file gets `Content-Security-Policy: frame-ancestors 'none'; sandbox` and `X-Content-Type-Options: nosniff`. The XML comment is supplemented.
- `SecurityHeaderTests.cs`: a frame is forbidden on `/`, `/api/board`, a ticket 404, an unknown address 404; a file has `sandbox` and `nosniff`. Without the change all 5 cases fail, with the change they pass.

## FACTS

### Delivered

- The server change and tests in the working copy, without a commit.
- The check log with the browser output before and after: [log](../../../RUNLOGS/T0248_20261228-0702_CODER_svg-sandbox-frame-headers_log.txt).
- Screenshots: SVG from a return after the change (T0248_20261228-0702_after_return-svg.png), a foreign frame before (T0248_20261228-0702_before_framed.png), a foreign frame after (T0248_20261228-0702_after_framed.png), a report with pictures after (T0248_20261228-0702_after_report.png); the rest — `RUNLOGS/T0248_20261228-0702_{before,after}_*.png`.

### Files

- `gray-factory-mcp/src/GrayFactory.Board/BoardHost.cs` — changed.
- `gray-factory-mcp/tests/GrayFactory.Board.Tests/SecurityHeaderTests.cs` — created.
- `BUILD/T0248/` — created: `seed/seed.cs`, `files.mjs`, `check.mjs`, a temporary database and the `rt/` files, build copies `host-before/`, `host-after/`, output `before.txt`, `after.txt`.
- `board/src/layout/allLinks.ts` and its test are changed in the working copy by another assignee; I did not touch them.

### ChecksRun

- `dotnet test ... -c Release --filter FullyQualifiedName~SecurityHeaderTests` before the change: 5 of 5 failed, there is no header.
- `dotnet build -c Release --no-incremental`: 0 warnings, 0 errors. `dotnet test -c Release --no-build`: 154 passed. `NUGET_PACKAGES=BUILD/nuget`.
- `dotnet format --verify-no-changes` (the host project and the new test), `git diff --check`: code 0; Git only warns about the future replacement of LF with CRLF in `BoardHost.cs`.
- Browser: windowless Edge (`playwright-core`), own host 5194 on a temporary database, foreign page on 5195; `node check.mjs before|after`.
  - SVG in a separate tab, by a click from a report and by a link from a return: before — the tab title `SCRIPT RAN ... read /api/board 200`; after — empty, in the console `Blocked script execution`, the picture is drawn.
  - `<img>` from a page of another port and in a report: SVG and PNG 240×120 before and after.
  - PNG in a separate tab and from a return: opens before and after.
  - Frame: before — the board inside; after — `chrome-error://`, in the console a violation of `frame-ancestors 'none'`.
  - The board directly: a task, a ticket card, the `Report` tab, a task with a return opened; there are no errors or warnings in the console.
- My own processes were stopped by PID, nobody listens on 5194 and 5195; there is no commit. The host priority was checked: `BelowNormal`.

## JUDGMENT

### IssuesAndRisks

- The page for checking is the earlier built `wwwroot` of 27.12 (I did not rebuild `board/`: another assignee is working there).
- Checked only in Edge (Chromium); Firefox and Safari — `UNCHECKED`.
- I did not press the button to accept or return a task on the page in the browser: the return was made with a `POST` request, the routes themselves are covered by tests.

### FollowUp

- `LEAD`: at the next board release rebuild and restart the live boards, otherwise the hole remains on them.
