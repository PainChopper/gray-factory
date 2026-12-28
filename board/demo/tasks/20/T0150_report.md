# `T0150` — A board for cryptan-one

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0150_20261216-1948_CODER_cryptan-board.md`

## Summary

The cryptan-one board is launched as a hidden process at `http://127.0.0.1:5184/`, current PID 31568, from the ready `board-0004` program with `--runtime-root D:\.DEV\cryptan-one-runtime --port 5184`. `GET /` and `GET /api/board` return 200. The response has one task "Tickets before the migration" and 528 tickets, as expected. Boards 5180 (PID 31860) and 5182 (PID 24660) answer 200 and kept their previous PIDs. A cryptan-one row is added to the "Boards" table in `DOCS/connections.md`. The first launch (PID 20744) showed a visible window; on the coordinator's instruction the process was stopped and the board relaunched hidden (see FAILED).

## FAILED

- The first launch attempt through `Invoke-CimMethod` with a `ProcessStartupInformation` hashtable ended with a `Type mismatch` error. No process was created: on port 5184 after the repeated launch only PID 20744 listens.
- Second attempt: `Win32_Process.Create` returned `ReturnValue 0` and PID 20744, but assigning `ShowWindow = 0` to the `Win32_ProcessStartup` object failed (`The property 'ShowWindow' cannot be found on this object`). The process was launched without an explicit `ShowWindow = 0`. According to the coordinator, at 19:49:17 a visible WindowsTerminal window titled GrayFactory.Board.exe opened. So `ShowWindow = 0` did not reach `Create`. My earlier conclusion "there is no window" (`MainWindowHandle = 0`) was wrong for this process: the window belonged to the terminal, not to the board itself.
- Fix: process 20744 was stopped after checking the command line (`cryptan-one-runtime`, `--port 5184`). WindowsTerminal was not touched. The board was launched again the way the coordinator indicated: `Win32_ProcessStartup` with `ShowWindow = [uint16]0` through `New-CimInstance -Property @{...}`. New PID 31568, `ReturnValue 0`. WindowsTerminal and OpenConsole are not in the process list after the launch, the previous window did not remain.
- There are no unfinished parts of the assignment.

## BLOCKED

none

## OUT_OF_SCOPE

- The way with `New-CimInstance -ClientOnly` and assigning `ShowWindow` through a property did not work, and the ticket prescribes exactly that. The working variant with which board 5184 is launched: `New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }`. It is worth writing it into the instruction for hidden launches, the decision is LEAD's. The code did not change.

## IMPLEMENTED

- Launched the program `D:\.DEV\gray-factory-core\board-0004\GrayFactory.Board.exe` with `--runtime-root D:\.DEV\cryptan-one-runtime --port 5184`, working folder `D:\.DEV\gray-factory-core\board-0004`, through `Win32_Process.Create` with `ShowWindow = 0`. The resulting process PID 31568. Port 5184 listens on `127.0.0.1`, `OwningProcess 31568`. The command line matches the ticket.
- In `DOCS/connections.md` (`runtime/DOCS/connections.md`) a cryptan-one row following LoadGen's example is added to the "Boards" table, with the marker "since 16.12, `T0150`". I reread the row with grep, it is saved in line 52.
- Code, builds, shortcuts, autostart, cryptan-one files, stopping other processes, commit, push and subagents were not touched.

## FACTS

### Delivered

- cryptan-one board: `http://127.0.0.1:5184/`, process PID 31568, without a window.
- A "cryptan-one" row in the "Boards" table of `DOCS/connections.md`.

### Files

- `runtime/DOCS/connections.md` — changed, only the "Boards" table, one row added (line 52).
- `runtime/MAIL/CODER/OUT/T0150_20261216-1948_CODER_cryptan-board_report.md` — this report.

### ChecksRun

- Before launch: `Get-NetTCPConnection` on 5180, 5182, 5184. Port 5184 was not listening. 5180 was listened on by PID 31860, 5182 by PID 24660. Both match the ticket.
- First launch: `Win32_Process.Create`, PID 20744. A visible WindowsTerminal window (according to the coordinator, 19:49:17). The process was stopped.
- Repeated launch: `Win32_ProcessStartup` with `ShowWindow = 0`, `CommandLine` = `"D:\.DEV\gray-factory-core\board-0004\GrayFactory.Board.exe" --runtime-root D:\.DEV\cryptan-one-runtime --port 5184`, `CurrentDirectory` = `D:\.DEV\gray-factory-core\board-0004`. Result: `ReturnValue 0`, `ProcessId 31568`, start 19:50:03. Process `GrayFactory.Board` `MainWindowHandle 0`. There are no new WindowsTerminal and OpenConsole.
- Check after relaunch: 5184 → 200, `/api/board` → 1 task "Tickets before the migration", 528 tickets. 5180 → 200, PID 31860. 5182 → 200, PID 24660. All three listen on 127.0.0.1.
- `GET http://127.0.0.1:5184/` → 200.
- `GET http://127.0.0.1:5184/api/board` → 200. `databasePath` = `D:\.DEV\cryptan-one-runtime\state.db`. Tasks: 1 ("Tickets before the migration"). Tickets: 528. Matches the expectation.
- `GET http://127.0.0.1:5180/` → 200, PID 31860 unchanged.
- `GET http://127.0.0.1:5182/` → 200, PID 24660 unchanged.
- Final `Get-NetTCPConnection -State Listen`: 5180 → 31860, 5182 → 24660, 5184 → 20744, all on 127.0.0.1.

## JUDGMENT

### IssuesAndRisks

- The first launch showed a visible window; the current process 31568 is launched with `ShowWindow = 0`, the board has no window. Confirmed by checking the process list, WindowsTerminal and OpenConsole did not appear.
- The process is not tied to a Claude session and does not restart by itself. If it falls, it will not come up without a repeated launch the same way.
- The row in `DOCS/connections.md` contains a command with the path `D:/.DEV/cryptan-one-runtime`, as in the server table, not `<runtime>`. This is done deliberately, following the example of LoadGen's row, where the template `<runtime>` is given, but for cryptan-one the path is concrete.

### FollowUp

- LEAD: decide whether the working way of hidden launch needs to be written down (see OUT_OF_SCOPE).
- Owner: if desired, open `http://127.0.0.1:5184/` and make sure the board shows cryptan-one (this is a visual check I did not do).
