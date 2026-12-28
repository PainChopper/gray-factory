# `T0025` — The "proxy + daemon" stub in Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0025_20261213-2055_TESTER_skeleton.md`
TestedVersion: `Claude Code CLI 2.1.346; BUILD/daemon/GrayFactory.Mcp.Proxy.exe and GrayFactory.Mcp.Daemon.exe version 0.1.0 (files of 13.12.2026 20:48–20:49, the build from T0020, the product commit was not determined — the working copy has no commits)`

## Summary

All scenarios D1–D7 were carried out, Checks performed. Part of the data was taken from the logs of previous assignees after checking (see EvidenceAndArtifacts), the rest was run anew.

- D1: `probe` answers, the result is visible in the stream-json stream.
- D2: four simultaneous sessions got responses from one daemon (pid 40856, instanceId `791185f8`), four different session hashes. One daemon process.
- D3: the daemon survived an ordinary end of a session. On forced termination of the process tree (`taskkill /F /T`) the outcome depends on who launched the daemon: a daemon launched earlier (its parent is a proxy that exited long ago) survived and answered the next session with the previous `instanceId`; a daemon launched by the killed session itself became a descendant of its proxy and was killed together with the tree, the next session brought up a new one (a different `instanceId`). This is a deviation from Checks D3 ("after both ways the daemon is alive with the previous instanceId"), see FAIL.
- D4: time from the final message to the exit of `claude`: ~0.73–0.77 s without a server, ~0.54–0.57 s when the daemon exits on a short threshold, ~0.54–0.80 s when a live daemon was already there, and ~2.55 s (2.54–2.63 s) when the daemon is launched by the session itself and keeps living. A delay of ~1.8 s above the baseline arises only on a cold start of the daemon by the session.
- D5: the second call went through, `instanceId` new, hash the previous one.
- D6: the daemon exited on idle after ~12.1 s, the second call went through on a new daemon, the hash the previous one.
- D7: in `sandbox/B` there is no server and no tool.
- After the trial there are no `GrayFactory.Mcp.*` processes (`tasklist` is empty, checked at the end).

## FAILED

- The previous assignees were stopped without a report. The log `T0025_20261213-2131_TESTER_skeleton_log.txt` breaks off at `d4c_cold_1`; the cause is unknown (UNCHECKED). In my run the same scenario went normally.

## BLOCKED

- none

## OUT_OF_SCOPE

- `sandbox/D/.mcp.json` remained in the state of the last scenario D6: `--pipe t0025r-idle --idle-timeout 00:00:12`. Overwrite before reuse.
- The client exit delay of ~1.8 s on a cold daemon start is connected, by hypothesis, with the proxy's stdout/stderr handles inherited by the daemon (U2 from T0020). Not proven: HYPOTHESIS, see IssuesAndRisks.

## PASS

- D1: `claude -p` called `mcp__daemon__probe`, `is_error=False`, a response with `pid`/`instanceId`/hash, final `done`. Log: `RUNLOGS/T0025_20261213-2131_TESTER_skeleton_log.txt`, run `d1`, stream `..._d1_stream.txt`.
- D2: four parallel sessions (`d2_1`–`d2_4`) — the same pid 40856 / instanceId `791185f8`, four different hashes (`4c6c978cd224`, `3e6d70e63db4`, `f419ebd76b1f`, `4fe0661a6364`); after exit, `GrayFactory.Mcp.*` — one daemon, no proxies.
- D3, ordinary end: after `d3_s0_normal` the daemon pid 40856 is alive after 0, 400 and 2000 ms, the next session `d3_s1_next` answered with the same `791185f8`.
- D3, forced termination with a daemon launched earlier (`d3_s2_forced`, `taskkill /F /T` by the `claude` pid): daemon 40856 alive after 0/1/3 s, `d3_s3_after_forced` answered with the same `791185f8`.
- D4: all times recorded (see the table below).
- D5: `d5` — the first `probe` pid 35524 / `d6af843b`, the daemon forcibly killed, a 3 s pause, the second `probe` went through: pid 49604 / `7534d247`, hash `538db1c2484c` the previous one. The proxy did not exit during the pause (pid 29568 in the list). The new run `t0025s`: `RUNLOGS/T0025_20261214-0005_TESTER_skeleton_log.txt`.
- D6: `d6`, threshold 12 s — daemon 12032 exited by itself ~12.1 s after the result of the first call, while `claude` was alive; the second call was answered by the new daemon 6556 / `27891e92`, the hash the previous one `198dee917dc7`. Log 20261214-0005.
- D7: `d7_b` — `init.mcp_servers=[]`, `probe` not in the tool list, model answer `no`. Log 20261214-0005.
- Final state: `cleanup` and `tasklist` — no `GrayFactory.Mcp.*` processes.

D4 table (ms from the final `result` message to the exit of the `claude` process; stdout EOF differs by no more than 15 ms):

| Condition | Values | Source |
|---|---|---|
| Without a server (`sandbox/B`), 3 runs | 733, 772, 733 | 20261214-0005, `d4n_nomcp_*` |
| A live daemon was already running, a simple request, 4 runs | 759, 800, 739, 783 | 20261213-2131, `d4a_live_*` |
| A live daemon was already running, a request with `sleep 8`, 4 runs | 568, 542, 547, 556 | 20261213-2131, `d4a_livesleep_*` |
| The daemon is launched by this session and keeps living, 3 runs | 2557, 2556, 2630 | 20261214-0005, `d4c_cold_*` |
| Cold start and a 3 s idle threshold, the daemon exited during `sleep 8`, 3 runs | 540, 538, 544 | 20261214-0005, `d4b_short_*` |

Additionally (the same ~2.5 s): `d1` 2545, `d2_1` and `d2_4` ~2550, `d3_s5` 2544, `d4_warm` 2539, `d5` 2560, `d6` 2455 — everywhere the session launched the daemon itself.

## FAIL

- D3, forced termination of a session that launched the daemon itself. Steps: no daemon; session `d3_s4_forced_own` (stream-json on input) calls `probe`, then `taskkill /F /T /PID <claude>`. Expected (Checks): the daemon is alive and the next session gets the previous `instanceId`. Got: the tree before the kill `claude 18216 → Proxy 18212 → Daemon 23856`; `taskkill /T` terminated the whole tree, including the daemon; after 0/1/3 s there is no daemon; the next session `d3_s5_after_forced_own` answered with a new daemon `cb2711e4` (pid 1632) instead of `a44e70c7`. The scenario conditions were observed (`.mcp.json` parameters: pipe `t0025r-main`, idle 15 min). Established: the daemon is launched by the proxy as a child process, so it is killed by the tree while the proxy is alive. If the daemon was launched earlier (parent — an exited proxy), the tree does not touch it (`d3_s2_forced`). Repeat: 1 run per variant, not repeated.
- Check of the expectation "the daemon does not delay the client's exit" (D4): a live daemon that was already launched does not delay the exit (0.54–0.80 s, like the baseline 0.73–0.77 s). A daemon launched by the session itself and left living delays the exit of `claude` by about 1.8 s relative to the baseline (2.55 s versus ~0.75 s), in all 3 of 3 clean D4 runs and in all other runs where the session launched the daemon. An idle threshold of 3 s, at which the daemon managed to exit, removes the delay (0.54 s).

## FACTS

### Delivered

- `BUILD/tester/t0025s.cs` — a working copy of the harness (C#, `dotnet run t0025s.cs <d4|d5|d6|d7|cleanup>`), the source for this run. Tag `T0025_20261214-0005_TESTER_skeleton`. For D4 it skips the already confirmed parts A.
- `BUILD/tester/t0025r.cs` — the previous assignee's harness (used for D1–D3 and part of D4), not changed.

### ChecksRun

- Before launch: `tasklist` — no `GrayFactory*` processes; `claude --version` was not run again (version 2.1.346 is stated in `probe` responses: `clientVersion`).
- Client: `C:/Users/<user>/.local/bin/claude.exe -p --output-format stream-json --verbose --model haiku --allowedTools mcp__daemon__probe`, working directory `sandbox/D` (for D7 — `sandbox/B`), environment without `CLAUDE*`/`ANTHROPIC*`. For D3/D5/D6 the input is `--input-format stream-json`. For D4 with `sleep`, `"Bash(sleep *)"` was added. The model everywhere is `haiku`.
- `.mcp.json` in `sandbox/D`: proxy `BUILD/daemon/GrayFactory.Mcp.Proxy.exe --pipe <pipe> --idle-timeout <threshold>`. Pipes `t0025r-main` (D1–D5, threshold 15 min), `t0025r-short` (D4b, 3 s), `t0025r-idle` (D6, 12 s). The file was checked and overwritten by the scenario before each run; the values are visible in the lines `.mcp.json for sandbox/D` of the log.
- New runs (20261214-0005): `dotnet run t0025s.cs d4 3`, `d5`, `d6`, `d7`, `cleanup`. Consoles — `BUILD/tester/tmp/d4s_console.txt`, `d5_console.txt`, `d6_console.txt`, `d7_console.txt` (copies of the log contents).
- Limitations: the quota did not hit, there were no refusals. Few runs per scenario (D5, D6, D7, D3 variants — 1 each; D4 — 3–4 per condition).

### EvidenceAndArtifacts

- Check of the old logs `RUNLOGS/T0025_20261213-2131_*`: the binary files in `BUILD/daemon/` are dated 13.12 20:48–20:49 (`Proxy.exe` 20:48:32, `Daemon.exe` 20:49:40, `Ipc.dll` 20:48:42), log 2131 was started at 21:31 — after the build, so the run went on the current binaries. The parameters matched the scenario requirements (`t0025r-main`, 15 min, haiku). Therefore they are accepted as evidence: D1, D2, D3 (all three variants), D4 part A (`d4_warm`, `d4a_live_*`, `d4a_livesleep_*`). For D4 parts C, N, B, as well as D5, D6, D7 only the new logs 20261214-0005 were used. The logs `T0025_20261213-2055_*` were not used (harness before the fix, not needed for the conclusion).
- Log 20261213-2131: `RUNLOGS/T0025_20261213-2131_TESTER_skeleton_log.txt` and streams `..._d1_stream.txt`, `..._d2_{1..4}_stream.txt`, `..._d3_s{0..5}_*_stream.txt`, `..._d4_warm_stream.txt`, `..._d4a_*_stream.txt`.
- Log 20261214-0005: `RUNLOGS/T0025_20261214-0005_TESTER_skeleton_log.txt` and streams `..._d4c_cold_*`, `..._d4n_nomcp_*`, `..._d4b_short_*`, `..._d5_stream.txt`, `..._d6_stream.txt`, `..._d7_b_stream.txt`. They confirm D4 (C, N, B), D5, D6, D7.
- Session identifiers in the logs are masked by the harness (`S1`…).

## JUDGMENT

### ResultBasis

- Exactly one daemon for several simultaneous sessions: yes (D2, 4 sessions, one pid and `instanceId`, one process). The sessions were started simultaneously in the harness; exact coincidence of start moments was not measured.
- Surviving the end of a session: ordinary end — the daemon survives (D3, D2, D4). Forced: the daemon survives killing the client's tree if it was launched earlier and its parent proxy has already exited; a daemon launched by the killed session and still a child of its proxy is killed together with the tree (FAIL above). The next session in all cases gets a working daemon.
- Delay of the client's exit by a live daemon: a live daemon launched earlier — none (0.54–0.80 s, baseline 0.73–0.77 s). A daemon just launched by the session — yes, about 1.8 s (total time to exit ~2.55 s). Why exactly so — not established.
- Daemon killed between calls: the session sees no error, the second call is performed by a new daemon (new `instanceId`), the session hash the previous one. The proxy remains in the session. The daemon exited on idle: the same (D6).
- Limitation: an interrupted call was not checked, only a call in a pause between turns.

### ScopeCompliance

- Product code, `BUILD/daemon/`, `sandbox/A`, `sandbox/B`, `sandbox/H`, `~/.claude/`, `~/.claude.json` were not changed. `sandbox/B` was only read (it has no `.mcp.json`). Writes — `sandbox/D/.mcp.json`, `BUILD/tester/`, `RUNLOGS/`, this report.
- Helper programs in C#. The product solution was not built.
- I launched and stopped only processes by the `t0025r` argument in the command line. The `claude.exe` processes visible in `tasklist` before launch are not mine and were not touched. At the end there are no `GrayFactory.Mcp.*` processes.

### IssuesAndRisks

- A cold start of the daemon gives an additional ~1.8 s of delay to the exit of `claude -p` (about 2.55 s instead of ~0.75 s). HYPOTHESIS: this is the client waiting for EOF of the handles inherited by the daemon (U2) or for a descendant to finish. UNCHECKED: it was not checked whether interactive mode and the app behave the same way; the client did not wait for the daemon to end (it exits after 2.5 s, not when the daemon exits).
- A daemon launched by a session is tied to the process tree of the launching proxy: when the session kills the tree, it dies. For a persistent daemon this reduces the value of "one daemon per machine" as long as it starts from a session.
- D3/D5/D6/D7 one run each.

### FollowUp

- `LEAD`: decide whether the daemon needs a process tree separate from the proxy (for example, launch outside the proxy's job/tree), and whether the ~1.8 s delay on a cold start is acceptable.
- Optionally — a separate ticket to check the handle hypothesis: compare the client exit time with a daemon that does not inherit stdout/stderr.
- For the owner — interactive mode and the app (out of scope).
