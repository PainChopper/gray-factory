# `T0187` — The fixed arrow is put onto the live cryptan-one board

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0187_20261225-0731_CODER_arc-lane-cryptan-trial.md`

## Summary

The cryptan-one board on `http://127.0.0.1:5180/` runs from `BUILD/T0187/publish/` with its database, PID `21380`; downtime 1.65 s, no rollback was needed.
In task 25 the vertical and label of the arrow `T0615` → `T0614` run between their own cards and `T0609`, they do not go past `T0609`.
The lower horizontal segment of this arrow passes behind the neighboring card `T0613`: it stands between `T0615` and the arrow lane.
Boards 5182 and 5186 (PID 55784 and 10176) and the `board-0005` folder did not change. The 5188 test instance is running. No commit.
`DOCS/connections.md` does not reflect that cryptan-one now runs from another folder.
To the owner: refresh the open 5180 tab and check the arrow.

## FAILED

- At the end of the build command I by mistake left an extra `cd` into `board-0005`, contrary to the ban on changing the working directory. The command wrote and deleted nothing; files of `board-0005` did not change.
- The first run of `revert.ps1 -CheckOnly` from the PowerShell tool did not start: `pwsh.exe` — "The filename or extension is too long". I did not find out the cause. The same run from Git Bash passed.

## BLOCKED

none

## OUT_OF_SCOPE

- `DOCS/connections.md`, the boards section: cryptan-one is now started from `BUILD/T0187/publish/`, not from `board-0005`. Board replacement by the earlier scripts will be stopped by this at the command line check. The record is worth fixing by a separate assignment or at a common release.

## IMPLEMENTED

- The page and board were built from `b25f27d` with the uncommitted `T0186` fix into `BUILD/T0187/publish/` (`index-BArkp0zG.js`, `index-CE4CekoT.css`). `index.html` and both files in `assets/` matched the test instance build `BUILD/T0186/dist`.
- Only PID 13688 was stopped; the new board was started hidden with the previous arguments, the working folder is `BUILD/T0187/publish/`.

## FACTS

### Delivered

- Live board `http://127.0.0.1:5180/`, PID `21380`, database `D:\.DEV\cryptan-one-runtime\state.db`.
- Shots of task 25 from the live board: the whole tree (T0187_task25.png), close-up (T0187_task25_arcs.png).
- The command for going back to `board-0005`:

```powershell
pwsh -NoProfile -File runtime\BUILD\T0187\revert.ps1
```

  The script stops 5180 only if the board there is from `BUILD/T0187/publish/`, and starts the previous one with the previous arguments. With `-CheckOnly` it passed; the return itself was not run.

### Files

- Created: `BUILD/T0187/` (publication, `common.ps1`, `swap.ps1`, `revert.ps1`, `check.mjs`, a `GET /api/board` snapshot before the replacement, `board-0005` hashes, an Edge profile).
- Created: `RUNLOGS/T0187_*` (logs, script copies, shots).
- Build results ignored by Git in `gray-factory-mcp/`: `wwwroot/`, `bin/`, `obj/`.

### ChecksRun

- `npm run build` (with type check) and `dotnet publish -c Release` — code 0: [log](../../../RUNLOGS/T0187_20261225-0732_CODER_arc-lane-cryptan-trial_build_log.txt). Tests were not repeated, per the ticket instruction.
- Publication contents against `board-0005`: 57 files each. Only the JS bundle name (and its `.gz`, `.br`), `index.html` (and `.gz`, `.br`) and `GrayFactory.Board.staticwebassets.endpoints.json` differ.
- Before the replacement PID 13688, the command line and port 5180 were cross-checked. Replacement: [log](../../../RUNLOGS/T0187_20261225-0732_CODER_arc-lane-cryptan-trial_swap_log.txt), scripts [swap.ps1](../../../RUNLOGS/T0187_20261225-0732_CODER_swap.ps1), [common.ps1](../../../RUNLOGS/T0187_20261225-0732_CODER_common.ps1), [revert.ps1](../../../RUNLOGS/T0187_20261225-0732_CODER_revert.ps1).
- `GET http://127.0.0.1:5180/api/board` → 200, the same database; tasks 28 → 28, tickets 629 → 629, links 1586 → 1586, no missing tasks and tickets.
- `index.html` and `assets/` served by the board equal the new publication.
- Headless Edge 1920 × 1080, task 25, `Tree` view (17 tickets): no console errors; the arrow lane at x = 520, the left edge of `T0609` — x = 1012: [script](../../../RUNLOGS/T0187_20261225-0732_CODER_check.mjs), [log](../../../RUNLOGS/T0187_20261225-0732_CODER_arc-lane-cryptan-trial_edge_log.txt). The acceptance and return buttons were not pressed.
- 5182 and 5186 → 200, PID 55784 and 10176; 57 files of `board-0005` matched the hashes before the replacement; PID 21052 is listening on 5188.
- `git -C gray-factory-mcp status --short`: only `ticketLayout.ts` and `ticketLayout.test.ts`.

## JUDGMENT

### IssuesAndRisks

- The cryptan-one board runs from `BUILD/T0187/publish/`. Cleaning `BUILD/` while the board is running or restarted later will break it and the return command (`revert.ps1` lies there too).
- `UNCHECKED`: tabs opened before the replacement probably show the previous page until refreshed; the owner's browser was not checked.

### FollowUp

- `LEAD`: accept the report, ask the owner to refresh the 5180 tab and look at task 25. After his decision — release to all boards or return.
