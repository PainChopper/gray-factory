# `T0039` — Repeat D3 and D4 on the T0038 build in Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0039_20261214-0031_TESTER_detach-cli.md`
TestedVersion: `Claude Code CLI 2.1.346; BUILD/daemon/GrayFactory.Mcp.Proxy.exe and GrayFactory.Mcp.Daemon.exe version 0.1.0, files of 14.12.2026 00:22 (Proxy.exe 00:22:12, Daemon.exe 00:22:11, Ipc.dll 00:22:11), the T0038 publication. The product commit was not determined: a working copy with uncommitted changes.`

## Summary

Both expected results were obtained. There are no discrepancies with the expected.

- D3: the daemon started by the session itself survived `taskkill /F /T` on the `claude` tree in all 3 repetitions out of 3. It is alive 0, 1 and 3 s after the kill, the next session got a response with the same `pid` and `instanceId` (3 of 3).
- D3, the tree before the kill: `claude → Proxy`, the daemon exists, but its parent (the short-lived proxy copy `--start-daemon`) no longer exists. In T0025 the daemon was a descendant of the proxy.
- D4: a cold start no longer delays the `claude` exit. Time from `result` to process exit: C (cold start) 783, 752, 765 ms, median 765; A (live daemon) 747, 755, 761, median 755; N (without a server) 726, 744, 732, median 732. The median of C exceeds the median of N by 33 ms with 300 ms allowed. In T0025 it was 2557, 2556, 2630 ms against 733–772 ms.
- Limitations: three runs per condition. Interactive mode and the graphical application were not checked (out of Scope). The tree was killed right after the `probe` response appeared, the window of the milliseconds the proxy copy exists was not checked (a risk from T0038).
- There are no `GrayFactory.Mcp.*` processes after the trial. `sandbox/D/.mcp.json` is left with the T0039 settings: `--pipe t0039-main --idle-timeout 00:15:00`.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- The CLI quota was not hit, there were no refusals.
- The three `d3_N_own` sessions finished with code 1 and without a `result` event: that is how it should be, `taskkill` killed them. This is not a product failure.
- `sandbox/D/.mcp.json` now points to the channel `t0039-main`. For the next ticket it has to be overwritten.

## PASS

- D3, repetition 1 (`d3_1_own`, channel `t0039-main`, threshold 15 min, no `GrayFactory.Mcp.*` processes before the run): the session called `probe`, daemon pid 33580 / `instanceId` `47385767`. The tree before the kill: `claude 26800 → Proxy 37168`; Daemon 33580, parent 25960 does not exist. `taskkill /F /T /PID 26800` terminated `claude` and the proxy, the daemon was not affected (its PID is not in the taskkill output). The daemon is alive after 0, 1 and 3 s. The next session `d3_1_next`: pid 33580 / `47385767`, matches. Log: `RUNLOGS/T0039_20261214-0031_TESTER_detach-cli_log.txt`, streams `..._d3_1_own_stream.txt`, `..._d3_1_next_stream.txt`.
- D3, repetition 2 (`d3_2_own`): daemon 35656 / `9a5f2311`, tree `claude 7312 → Proxy 21448`, daemon's parent 25484 does not exist. Alive after 0/1/3 s. `d3_2_next`: 35656 / `9a5f2311`, matches. The same log and the streams with the `d3_2_` prefix.
- D3, repetition 3 (`d3_3_own`): daemon 42056 / `86aa82b5`, tree `claude 9896 → Proxy 5604`, daemon's parent 17056 does not exist. Alive after 0/1/3 s. `d3_3_next`: 42056 / `86aa82b5`, matches. Streams with the `d3_3_` prefix.
- Between repetitions the daemon was stopped (`cleanup` by `t0039` in the command line), each repetition began without a daemon (`daemons=none proxies=none`).
- D4, cold start (C): `d4c_cold_1..3`, the daemon was absent, the session started it with a `probe` call, the daemon stayed alive (checked after exit: alive). `resultToExit` 783, 752, 765 ms; to stdout EOF 777, 748, 754 ms.
- D4, live daemon (A): `d4a_live_1..3`, a session right after the corresponding C run, the same daemon (the same `instanceId`), `resultToExit` 747, 755, 761 ms; to EOF 738, 743, 749 ms.
- D4, without a server (N): `d4n_nomcp_1..3`, `sandbox/B`, a simple request without tools, `resultToExit` 726, 744, 732 ms; to EOF 727, 744, 720 ms.
- D4 check: median of C 765 ms, median of N 732 ms, difference 33 ms, no more than 300 ms.
- After the trial `cleanup` and `tasklist` — there are no `GrayFactory.Mcp.*` processes.

## FAIL

- none

## FACTS

### Delivered

- `BUILD/tester/t0039s.cs` — a helper program in C# (`dotnet run t0039s.cs -- <d3|d4|cleanup>`), based on `t0025s.cs`. Scenarios D3 (3 repetitions, process tree with a "is the parent alive" indicator) and D4 (rounds C, A, N). Existing `BUILD/tester/` files were not changed.

### ChecksRun

- Before the start: `Get-Process GrayFactory*` — empty; `claude --version` — 2.1.346; `sandbox/B/.mcp.json` is absent. The dates of the `BUILD/daemon/` files are 14.12.2026 00:22.
- `dotnet run t0039s.cs -- d3`, then `dotnet run t0039s.cs -- d4 3`, then `dotnet run t0039s.cs -- cleanup`. All three finished with code 0.
- Client: `C:/Users/<user>/.local/bin/claude.exe -p [--input-format stream-json for D3 own] --output-format stream-json --verbose --model haiku --allowedTools mcp__daemon__probe`, working directory `sandbox/D` (for N — `sandbox/B`), environment without `CLAUDE*` and `ANTHROPIC*`. The model everywhere is `haiku`.
- `sandbox/D/.mcp.json`: the proxy from `BUILD/daemon/`, `--pipe t0039-main --idle-timeout 00:15:00` (written by the harness before each repetition).
- The kill: `taskkill /F /T /PID <claude pid>`, exit code 0 in all three repetitions.
- D4 time was measured by the harness: from the `result` line in stream-json to `Process.HasExited` (polled every 2 ms).

### EvidenceAndArtifacts

- Log: `RUNLOGS/T0039_20261214-0031_TESTER_detach-cli_log.txt` — commands, process trees, daemon liveness checks at 0/1/3 s, D3 and D4 results (`D3.N RESULT`, `D4 summary`).
- Session streams: `RUNLOGS/T0039_20261214-0031_TESTER_detach-cli_{d3_{1,2,3}_{own,next},d4c_cold_{1,2,3},d4a_live_{1,2,3},d4n_nomcp_{1,2,3}}_stream.txt`. Session identifiers are masked.
- Run consoles: `BUILD/tester/t0039_d3_console.txt`, `BUILD/tester/t0039_d4_console.txt` (a duplicate of the log).

## JUDGMENT

### ResultBasis

- The daemon survives forced termination of the tree of the session that started it: 3 of 3. Basis: after the kill the daemon with the same `pid` is alive in three measurements, and the next session got the same `pid` and `instanceId`. The daemon's parent does not exist at the moment of the kill, so the tree by parent PID does not reach it; this is consistent with the T0038 change.
- A cold daemon start does not delay the `claude` exit: C is 33 ms above N (medians), the spread within conditions (726–783 ms) is larger than that. The ~1.8 s delay from T0025 did not reproduce in 3 of 3 C runs. stdout EOF arrives practically at the same time as the process exit.
- The scenario conditions were met: each D3 repetition and each C run began without a daemon, the session itself started the daemon, the 15 min idle threshold did not expire (a scenario takes seconds).

### ScopeCompliance

- The product code, `BUILD/daemon/`, `sandbox/A`, `sandbox/B`, `sandbox/H`, existing `BUILD/tester/` files, global Claude Code settings were not changed (`git status` of the product is as before: `slnx`, README, two Probe files are changed, four projects untracked; Git commands that change the working copy were not run). Written only to `sandbox/D/.mcp.json`, `BUILD/tester/` (`t0039s.cs`, consoles), `RUNLOGS/`, this report.
- The helper program is in C#, CLI sessions on `haiku`.
- Only processes with `t0039` in the command line were stopped. Unrelated `claude.exe` processes were not affected (`taskkill` went by the PIDs of sessions started by the harness).
- At the end there are no `GrayFactory.Mcp.*` processes. `sandbox/D/.mcp.json` is left in the T0039 state (channel `t0039-main`, threshold 15 min).

### IssuesAndRisks

- 3 D3 repetitions each and 3 D4 runs per condition: this is enough for the ticket's criterion, but not for assessing rare races.
- UNCHECKED: killing the tree in the window in which the `--start-daemon` copy exists (milliseconds). The harness killed the tree right after the `probe` response appeared (by the log after ~0.2 s), when the copy had already exited; killing exactly at that moment the daemon start was not reproduced.
- UNCHECKED: reuse of the exited copy's PID by a process from the client tree, behaviour under Job restrictions of the client, interactive mode and the graphical application (all out of Scope).
- The times were measured on `claude -p`. Client exit in other modes could differ.

### FollowUp

- `LEAD`: accept the result of step 1 on the two T0025 defects (D3 and the D4 delay are eliminated in the CLI).
- To the owner, if desired: check interactive mode and the graphical application separately, since these modes are outside the ticket's Scope.
