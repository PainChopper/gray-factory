# `T0172` — Acceptance-from-board test instance for the owner

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0172_20261223-0359_CODER_board-acceptance-stand.md`

## Summary

The acceptance test instance is running: `http://127.0.0.1:5188/`, PID `6180`, the set of tasks is untouched, `MAIL/LEAD/IN/` is empty.
The checks in headless Edge with the real host on a second copy of the database passed, 0 failures.
The first run of the check broke off because of an error in the script itself, after the fix it passed completely.
Pasting a picture was checked by a programmatic `paste` event; a real `Ctrl+V` from the Windows clipboard was not checked, that remains for the owner.
On task `#4` a very short note without files (up to 8 characters) will still fit into the description.
Sources, live databases and boards are not changed, there is no commit.

## FAILED

- The first run of `check.mjs` stopped on the return: task `#3` did not move to `IN_PROGRESS`. In the script the second picture was given by a path with `..` in `DOM.setFileInputFiles`. `HYPOTHESIS`: because of such a path Edge could not read the file; the page's response was not printed in the first run. After replacing it with a direct path and refilling the copy the run passed. Product code did not change. [Log of the first run](../../../BUILD/T0172/check-first.log).

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## IMPLEMENTED

- The page is rebuilt from the working copy, the board and MCP server are published into `BUILD/T0172/`.
- A trial database is created by the server over MCP: `#1`–`#6` in `IN_REVIEW`, `#7` `IN_PROGRESS`, `#8` `PAUSED`, `#9` `DONE`.
- What to try: `#1` — acceptance and return, tickets closed; `#2` — two open tickets (`T0003`, `T0004`); `#3` — without a description; `#4` — a description of 1950 characters, a return does not fit; `#5`, `#6` — spares.
- The test instance is launched for the owner hidden and detached.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5188/`, PID `6180`. Launched through `Win32_Process.Create` with `ShowWindow = 0`, no `WindowsTerminal` window appeared.
- Stopping: `Stop-Process -Id 6180`.
- Database: `BUILD/T0172/runtime/state.db`. The files of the owner's returns will appear in `BUILD/T0172/runtime/MAIL/LEAD/IN/`.

### Files

All paths are from `RUNTIME_ROOT`, except `wwwroot`.

- `BUILD/T0172/seed.py`, `check.mjs` — created; `build.log`, `check.log`, `check-first.log`, `git-before.txt`, `git-after.txt` — logs.
- `BUILD/T0172/board/`, `server/` — publication; `runtime/` — the test instance database; `runtime-check/` — the copy for checking; `edge-profile/` — the check profile.
- `gray-factory-mcp/src/GrayFactory.Board/wwwroot/`, `bin/`, `obj/` — rebuilt.

### ChecksRun

- `npm run build`, `dotnet publish -c Release` of the board and server — code 0: [log](../../../BUILD/T0172/build.log). Node `24.21.0`.
- `node BUILD/T0172/check.mjs`, host on `127.0.0.1:5189` with database `runtime-check/`, width 1024: [log](../../../BUILD/T0172/check.log).
  - `#7`, `#8`, `#9` have no acceptance row.
  - `#1`: after one press the state does not change, after the second `DONE`, last move `owner`.
  - `#2`: `T0003`, `T0004` are named, the task is accepted.
  - `#3`: return with text and two PNG (paste and file choice). Both files in `MAIL/LEAD/IN/` matched byte for byte, `/api/runtime-file` served them with the same bytes; the description begins with `Returned by the owner`, `IN_PROGRESS`, last move `owner`.
  - `#4`: response 400, "The task description has 2121 characters; at most 2000 are allowed"; the task is not changed, no file of the refused return remained, text and attachment in the form.
  - There are no page errors.
- Screenshots at 1024 were looked through: the board (stand-board-1024.png), the row (stand-review-1024.png), confirmation (stand-confirm-1024.png), open tickets (stand-confirm-open-1024.png), accepted (stand-accepted-1024.png), form (stand-return-form-1024.png), returned (stand-returned-1024.png), does not fit (stand-too-long-1024.png).
- Ports 5180, 5182, 5186 answer 200, PIDs as before: `34572`, `12588`, `10408`. The test instance 5188 answers 200.
- The check host and Edge are stopped.
- `git status --short` of the repository before and after matches.

## JUDGMENT

### IssuesAndRisks

- `UNCHECKED`: a real `Ctrl+V` from the Windows clipboard and dragging on this test instance.
- With a window height of 800 the send button of the form with attachments is below the screen edge, the page has to be scrolled to it.

### FollowUp

- `LEAD`: give the owner the link; after his check stop PID `6180`.
