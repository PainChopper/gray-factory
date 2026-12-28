# `T0038` — The daemon is detached from the proxy's process tree and streams

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0038_20261214-0007_CODER_detach.md`

## Summary

- The daemon start in the proxy is changed. The proxy no longer starts the daemon itself: it starts its own copy with the `--start-daemon` switch, the copy starts the daemon and exits at once. The daemon is left with no living parent, and `taskkill /F /T` on the client tree does not reach it.
- Before each start the proxy and its copy clear the inheritance flag on their stdin, stdout and stderr: P/Invoke `SetHandleInformation` from `kernel32`. There is no standard way in .NET 10. So the end of the proxy's stdout and stderr arrives right after its exit, even while the daemon is alive.
- Two new tests on real processes failed on the original code and pass on the new one. Full run of `GrayFactory.Mcp.Daemon.Tests`: 31/31 (29 former and 2 new).
- LEAD's hypothesis about handle inheritance is confirmed by an experiment with a single changing factor. The daemon stays a direct descendant of the proxy, only the clearing of the inheritance flag is added. Result: the end of stdout and stderr arrives with the daemon alive, and the tree still kills the daemon.
- Build: 0 warnings, 0 errors. No suppressions, no new packages.
- The proxy and daemon are republished to `BUILD/daemon/`. The published builds match byte for byte those the tests ran on.
- Deviation for LEAD: `AllowUnsafeBlocks` is added to the proxy project. Without it `LibraryImport` does not build (SYSLIB1062), no unsafe code is written by hand. A service switch `--start-daemon` appeared in the proxy's command line interface, it is described in the README.
- Not checked: behaviour in Claude Code CLI, including the ~1.8 s delay of the `claude` exit from T0025. TESTER will repeat this.

## FAILED

- Build 2 failed: SYSLIB1062 and CS0227, `LibraryImport` requires `AllowUnsafeBlocks`. The property is added to `GrayFactory.Mcp.Proxy.csproj`, the next build passed.
- Build 3 failed: CA1849, synchronous `Dispose` on `StandardInput` in an asynchronous method. Replaced with `DisposeAsync`. My script did not stop on the build error, so test run 2 went on the old binaries. It is marked as invalid in the log, its result only repeats red run 1.
- Experiment A did not give a clean conclusion. The plan: start through the proxy copy without clearing the inheritance flag. Both tests failed by timeout and ran for about 2 minutes. Reason: the proxy waits for the end of its copy's stderr, and the daemon started by the copy holds an inherited copy of that pipe. This is one more manifestation of the same inheritance. Experiment B was taken as evidence for the hypothesis. The tests did not learn the PIDs of the daemons of experiment A and did not stop them, the daemons exited on their own after 1 minute idle. After the experiment `tasklist` is empty.
- The check for the `--start-daemon` string in the published DLL through `iconv | grep` gave 0: the UTF-16 literal lies at an odd offset. The check proves nothing, the evidence is the byte-for-byte `cmp` match with the tested builds.

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## IMPLEMENTED

- `DaemonLauncher`: a two-link start.
  - `LaunchAsync` (proxy) starts `GrayFactory.Mcp.Proxy.exe --start-daemon <daemon arguments>` from its own folder and waits for the copy to exit. On a non-zero exit code it throws `InvalidOperationException` with the text of the copy's stderr.
  - `StartDaemon` (copy) starts the daemon and immediately closes its streams.
  - Both starts go through one method with the former parameters: `UseShellExecute = false`, `CreateNoWindow`, `CreateNewProcessGroup`, three streams redirected, the working folder is the daemon's folder, `CLAUDE*` removed. `StandardHandles.StopInheritance()` is called before `Process.Start`.
  - Requirements: the daemon survives `taskkill /F /T` on the tree of the process that started it; the end of stdout and stderr arrives without waiting for the daemon.
- `StandardHandles` (new file): `GetStdHandle` and `SetHandleInformation(h, HANDLE_FLAG_INHERIT, 0)` through `LibraryImport`. A missing handle (0) is skipped, an error gives `Win32Exception`.
- `ProxyOptions`: the `--start-daemon` switch is allowed only as the first argument, the indicator is the `StartDaemon` field. The other arguments are parsed and passed to the daemon as before. `Usage` did not change, the switch is a service one.
- The proxy `Program.cs`: in `--start-daemon` mode it starts the daemon and exits with code 0, otherwise it works as before. `DaemonConnector` takes `Func<CancellationToken, Task>` instead of `Action` and awaits the start.
- The rest of the behaviour did not change: one daemon per channel, idle time from the last call, replacing the daemon under a newer proxy, removing `CLAUDE*`. The former tests confirm this, all green.
- Tests:
  - `ProxyThatStartedDaemonExits_ItsStdoutAndStderrEndWhileDaemonRuns`: the proxy calls `probe` and thereby starts the daemon, then stdin is closed and the proxy exits. The end of stdout and stderr must arrive within 5 s, with the daemon alive.
  - `ProcessTreeOfProxyParentKilled_DaemonStartedByProxyKeepsServing`: the proxy is started as a child process of `cmd.exe` and starts the daemon, then `taskkill /F /T /PID <cmd>`. A new proxy must get a response from the same daemon: the same `processId` and `instanceId`.
  - Harness: `ProxyProcess.Start` got the parameter `startedByShell`, the property `ErrorEnd` is added. The raw `probe` call is moved into the helper `ProbeThroughRawLinesAsync`, used by `StdinClosed_...` and the new test.
  - The workaround for the old defect is removed from `StdinClosed_...`: stopping the daemon before reading the rest of stdout. Outdated comments about inherited handles in `ProxyProcess` and `ScenarioProcesses` are fixed.
- README, "Proxy and daemon" section, "Proxy" subsection: the start through a copy, the clearing of inheritance and the start parameters are described. The paragraph about the limitation (the daemon holds the proxy's stdout and stderr) is removed, the behaviour is no longer such.
- Published to `BUILD/daemon/`.

## FACTS

### Delivered

- Code and tests in the `../gray-factory-mcp` working copy, without commits.
- The published `BUILD/daemon/GrayFactory.Mcp.Proxy.exe` and `BUILD/daemon/GrayFactory.Mcp.Daemon.exe`, builds of 14.12.2026 00:22.
- Log of commands and outputs, including the full diff of the ticket: [RUNLOGS/T0038_20261214-0012_CODER_detach_log.txt](../../../RUNLOGS/T0038_20261214-0012_CODER_detach_log.txt).

### Files

- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/StandardHandles.cs` — created.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/DaemonLauncher.cs` — changed: `LaunchAsync`, `StartDaemon`, the common `Start`. `RemoveClientVariables` did not change.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/ProxyOptions.cs` — changed: `StartDaemonSwitch`, the `StartDaemon` field.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/Program.cs` — changed: the `--start-daemon` mode, the new `DaemonLauncher` constructor, `LaunchAsync`.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/DaemonConnector.cs` — changed: asynchronous daemon start.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/GrayFactory.Mcp.Proxy.csproj` — changed: `AllowUnsafeBlocks` with a comment.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/ProxyDaemonScenarioTests.cs` — changed: 2 new tests, the helpers `ProbeThroughRawLinesAsync` and `KillProcessTreeAsync`, the workaround in `StdinClosed_...` removed.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/ProxyProcess.cs` — changed: `startedByShell`, `ErrorEnd`, a comment.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/ScenarioProcesses.cs` — changed: the `startedByShell` parameter, a comment.
- `../gray-factory-mcp/README.md` — only the "Proxy" subsection of the "Proxy and daemon" section is changed. The other edits of the file from T0020 are not touched.
- `src/GrayFactory.Mcp.Daemon/` and `src/GrayFactory.Mcp.Ipc/` were not changed.
- All files are in UTF-8 without BOM, LF line endings, as in the repository.
- `BUILD/daemon/` — republished.
- `RUNLOGS/T0038_20261214-0012_CODER_detach_log.txt` — created.

### ChecksRun

- Environment: .NET SDK 10.0.405, Release, `NUGET_PACKAGES=BUILD/nuget/packages`, `NUGET_HTTP_CACHE_PATH=BUILD/nuget/http-cache`. Before the work there were no `GrayFactory*` processes.
- New tests on the original code (run 1) — both failed, as expected:
  - tree: `Expected: 21400, Actual: 48732`, after `taskkill /F /T` another daemon answered;
  - streams: `The proxy stdout did not end within 00:00:05 after the proxy exited.`
- New tests on the new code (run 3) — both passed, in 1 s each.
- Experiment B, hypothesis check. A temporary edit: the daemon is again a direct descendant of the proxy, `StopInheritance()` is kept.
  - The streams test passed: end of stdout and stderr with the daemon alive.
  - The tree test failed (`Expected: 36588, Actual: 34064`).
  - Conclusion: the delay of the end of streams comes only from handle inheritance, and the tree kill is cured only by starting through a copy.
  - The edit is rolled back from a saved copy, `cmp` confirmed the match, `grep TEMP` over `src` and `tests` is empty.
- `dotnet build tests/GrayFactory.Mcp.Daemon.Tests -c Release --no-incremental` builds Proxy, Daemon, Ipc and the tests: 0 Warning(s), 0 Error(s), code 0 (build 5).
- `dotnet test tests/GrayFactory.Mcp.Daemon.Tests -c Release --no-build` — 31/31, code 0 (run 4). This includes the former scenarios: version replacement, five proxies — one daemon, idle time, killing the daemon between calls, proxy exit after 300 ms.
- Search for `pragma warning disable|NoWarn|SuppressMessage` in the changed files — no matches. There is no `PackageReference` in the proxy project.
- Publishing: before it `tasklist` without `GrayFactory*`. Then `dotnet publish src/GrayFactory.Mcp.Proxy -c Release -o BUILD/daemon` and `dotnet publish src/GrayFactory.Mcp.Daemon -c Release -o BUILD/daemon`, both with code 0. `cmp` of the published `GrayFactory.Mcp.Proxy.dll`, `GrayFactory.Mcp.Daemon.dll`, `GrayFactory.Mcp.Ipc.dll` with the test binaries — they match.
- `git status` of the product — the same set as before the ticket: `GrayFactory.Mcp.slnx`, `README.md` and two Probe files from T0020 are changed, four new projects are untracked. My edits are only in files from `WriteAllowlist`, the list is in Files, the diff in the log.
- After the work `tasklist` — there are no `GrayFactory*` processes.

## JUDGMENT

### IssuesAndRisks

- The proxy copy lives for a few milliseconds. If the client tree is killed in this window, the daemon as its descendant may die. The next call will bring up a new one.
- `taskkill /T` builds the tree by parent PID. If the PID of the exited copy goes to a process from the client tree, the daemon may end up in the tree again. UNCHECKED: whether `taskkill` compares process creation times.
- Job objects are not affected. If the client keeps the proxy in a Job without permission to break away from it, the daemon will get there too. In T0025 the daemon survived an ordinary exit of `claude`, that is, this is not so for Claude Code CLI.
- The daemon start became longer by the start time of the proxy copy. Not measured, the tests fit within the former timeouts.
- The proxy has a new service switch `--start-daemon` on the command line. If it is specified in the client settings, the proxy will start the daemon and exit.
- The ~1.8 s delay of the `claude` exit and the daemon's survival when the session is killed in the CLI were not checked: out of scope. HYPOTHESIS: both causes from T0025 are eliminated, this is seen from the behaviour at process level in the tests.

### FollowUp

- `TESTER`: repeat scenarios D3 (forced termination of a session that started the daemon itself) and D4 (exit time of `claude` on a cold daemon start) in Claude Code CLI with the new `BUILD/daemon/`.
- `LEAD`: accept or reject `AllowUnsafeBlocks` in the proxy project and the service switch `--start-daemon`. The alternative to `AllowUnsafeBlocks` is `DllImport` without the generator.
