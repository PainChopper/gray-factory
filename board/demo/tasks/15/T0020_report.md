# `T0020` — Skeleton: stdio proxy and a per-machine daemon over a named pipe

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0020_20261213-2010_CODER_skeleton.md`

## Summary

Three projects were made (`GrayFactory.Mcp.Proxy`, `GrayFactory.Mcp.Daemon`, `GrayFactory.Mcp.Ipc`) and a test project `GrayFactory.Mcp.Daemon.Tests`, all added to `GrayFactory.Mcp.slnx`. The daemon serves only `probe` with the previous set of fields; the session hash is taken from the proxy's greeting. `dotnet build` of the solution — 0 warnings, 0 errors. `dotnet test` — 42/42 old Probe tests and 29/29 new ones, including scenarios on real processes for all Acceptance items. The packages match Checks, there are no suppressions. README is extended. The proxy and daemon are published to `BUILD/daemon/`, the published proxy is checked with a stdio client. The U2 problem from T0019 is confirmed: the daemon inherits the proxy's stdout/stderr. It cannot be removed without P/Invoke (level 2), the owner's decision is needed. One thing is not checked by a test: that the daemon, when replaced by a new version, waits for a call that is going at that moment. `probe` answers instantly, and there is no slow tool in the skeleton. This behavior is in the code, but covered only by `CallTracker` unit tests.

## FAILED

- Build 1 failed: CA2000 in `GreetingLineTests` (`StreamReader` without `using`) and CS1061 (`.AsTask()` on `Task<string?>`). Fixed, build 2 and the following ones are clean.
- The first full test run: 3 of 30 failed.
  - `StdinClosed_...` and `OneProxyExits_...`: the test harness read the proxy's stderr via `BeginErrorReadLine`, so `Process.WaitForExitAsync` waited for EOF of stderr. EOF did not come while the daemon was alive: it holds an inherited copy of stderr (see U2 in IssuesAndRisks). Reading stderr in the harness was redone as a separate task, the product was not changed.
  - `DaemonKilledBetweenCalls_...`: `McpClient` writes JSON and the line break in two writes. The first write right after killing the daemon went into the not yet closed pipe of the dying daemon and was lost. The new daemon got only `\n`, and the call hung. This is not a proxy bug but data loss on daemon death: responses to interrupted calls are out of scope. I found the cause with temporary traces in the proxy and daemon and a temporary test `TempDiagnosticTests.cs`; everything temporary is deleted, deletion checked with grep. The test now waits until the proxy reports loss of the connection in stderr, and only then makes the next call, as in real work between calls. The check is not weakened: a new call through the same proxy must get a response from the new daemon.
- The first series of mutation checks is invalid: the test project did not build (CS0246, `using Xunit.Abstractions` was missing), and the tests ran on old binaries. This is marked in RUNLOGS. After the fix the series was repeated, results in ChecksRun.
- The new `ProxyProcess.cs` was saved with CRLF, while in the repository `.cs` files are stored with LF. Converted to LF, then build and tests were repeated.

## BLOCKED

- none

## OUT_OF_SCOPE

- The `probe` code is connected to the daemon by links to the Probe project's files (see IMPLEMENTED). At step 2 it is worth moving it into a separate library shared by Probe and the daemon: links to another project's files are fragile. The ticket did not permit a fourth project.
- A window when the daemon stops: after `WhenNoCallsAsync` has returned control and before the connections are cancelled, a new call may arrive. It will be cut off without a response. In the skeleton this is acceptable: responses to interrupted calls are out of scope. But when the journal and write queue appear, the window must be closed: for example, stop accepting `tools/call` in the filter before waiting.
- If a stdin chunk boundary falls in the middle of a message at the moment the daemon dies, the new daemon will get a scrap of a line. Currently the SDK transport drops such a line. The ticket excludes a full solution (parsing messages or a retry key).

## IMPLEMENTED

- `src/GrayFactory.Mcp.Ipc`: the shared library.
  - Pipe name `<base>.<user SID>`, default base `gray-factory-mcp`.
  - Greeting lines `ProxyGreeting(ProxyVersion, SessionHash)` and `DaemonGreeting(Accepted, DaemonVersion)`: one JSON line, read byte by byte up to `\n` and not capturing the start of the MCP stream. A limit of 1024 bytes, errors give `InvalidDataException`.
  - Version rule: the daemon is replaced only if the proxy is newer.
  - Session hash.
  - A single source of the product version — `<Version>0.1.0</Version>` in `GrayFactory.Mcp.Ipc.csproj`.
- `src/GrayFactory.Mcp.Proxy`: a console application without packages.
  - Arguments `--pipe`, `--idle-timeout` (passed to the daemon); wrong arguments — a message in stderr and code 2.
  - Connects on the client's first data. If nobody answers on the pipe within 500 ms, launches `GrayFactory.Mcp.Daemon.exe` from its folder and retries.
  - Launch only via `System.Diagnostics.Process`: `UseShellExecute=false`, `CreateNoWindow`, `CreateNewProcessGroup`, three streams redirected and immediately closed, working folder — the daemon's folder, `CLAUDE*` variables (including `CLAUDECODE`) removed.
  - After the greeting it only forwards bytes. stdout carries only MCP, diagnostics go to stderr.
  - On losing the daemon it does not exit: reconnects with the next data and launches a new daemon if necessary. On `accepted:false` it waits 200 ms and retries.
  - On stdin EOF it exits at once.
- `src/GrayFactory.Mcp.Daemon`: Generic Host.
  - The pipe is captured before everything else: `FirstPipeInstance`; all instances have `CurrentUserOnly`. A failed capture — exit with code 0.
  - For each connection its own `StreamServerTransport` and its own `McpServer`. The transport is released separately via `await using`.
  - A proxy of the same or older version is accepted. A newer one gets `accepted:false`: the daemon stops accepting connections, waits for the end of the started `tools/call` (they are counted by the incoming message filter), cuts the connections and exits. A stopping daemon also answers `accepted:false`.
  - Idle: `CallTracker` on `TimeProvider`. The timer is stopped during calls and re-armed after the last one. The daemon exits after the threshold from the last call (or after start, if there were no calls), even with open connections.
  - `--pipe` and `--idle-timeout` are set at launch, 30 minutes by default.
  - Logs only in stderr. No database, no journal, no `bind_lead`.
- `probe` in the daemon. The fields are the same, plus:
  - `claudeCodeSessionId` is taken from the greeting;
  - `ServerInfo` = `GrayFactory.Mcp.Daemon` and the product version;
  - `boundLead` is always `null`;
  - `instanceId` is one per daemon process;
  - `lab` = the base pipe name. This is my decision: the daemon has no `--lab`. I ask LEAD to confirm.
  - An empty `CLAUDE_CODE_SESSION_ID` gives the status `missing` in the daemon, and `invalid` in Probe. Per the ticket, the greeting passes only the hash or its absence.
- Shared Probe code — a minimal edit, only in `ProbeTool.cs`, without changing Probe's behavior:
  - instead of `LeadBindingStore` it takes `Func<string, string?> findBoundLead`, Probe passes `store.FindLeadName`;
  - `instanceId` became a static field: in Probe there is one `ProbeTool` per process, so behavior is the same, while in the daemon an instance is created per connection;
  - the tool definition moved from `ProbeServerOptions` into `ProbeTool.CreateServerTool()`, name, description and flags are the previous ones.
  - The daemon includes `MetaField`, `MetaFieldReader`, `MetaFieldStatus`, `ProbeResult` and `ProbeTool` via `<Compile Include=... Link=...>` links. A reference to the Probe project would have pulled in `Microsoft.Data.Sqlite` and `bind_lead`, and the ticket did not permit a fourth project. The Probe tests were not changed and pass.
- The new projects target `net10.0-windows`: the user SID and pipe ACL are needed. Probe stays on `net10.0`.
- Tests, `tests/GrayFactory.Mcp.Daemon.Tests`:
  - unit tests of the greeting, version rules, variable filter and idle on controllable time (`ManualTimeProvider` with timers);
  - a test of pipe capture by a second owner and of the pipe ACL (one Allow rule for the current user);
  - scenarios on real processes for every Acceptance item;
  - version replacement: the `NewerBuild` fixture publishes the proxy and daemon with `-p:Version=99.0.0.0` to a temporary folder and deletes it after the tests.
- `README.md`: section "Proxy and daemon" — scheme, pipe, greeting and versions, behavior of proxy and daemon, launch parameters, publishing into one folder with a prior daemon stop, how to stop the daemon, the U2 limitation.
- Publication: `BUILD/daemon/` — proxy, daemon, `GrayFactory.Mcp.Ipc.dll` and the daemon's dependencies.

## FACTS

### Delivered

- Code and tests in the working copy `../gray-factory-mcp`, without commits.
- Published executables: `BUILD/daemon/GrayFactory.Mcp.Proxy.exe`, `BUILD/daemon/GrayFactory.Mcp.Daemon.exe`.
- Log of commands and outputs: [RUNLOGS/T0020_20261213-2021_CODER_skeleton_log.txt](../../../RUNLOGS/T0020_20261213-2021_CODER_skeleton_log.txt).

### Files

- `../gray-factory-mcp/GrayFactory.Mcp.slnx` — changed: 3 projects added to `/src/` and a test project to `/tests/`.
- `../gray-factory-mcp/README.md` — changed: a link paragraph in the introduction and a new section "Proxy and daemon".
- `../gray-factory-mcp/src/GrayFactory.Mcp.Probe/ProbeTool.cs` — changed: `Func` instead of `LeadBindingStore`, static `InstanceId`, method `CreateServerTool()`.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Probe/ProbeServerOptions.cs` — changed: `probe` created via `CreateServerTool()`.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Ipc/` — created: `GrayFactory.Mcp.Ipc.csproj`, `PipeName.cs`, `ProductVersion.cs`, `SessionHash.cs`, `ProxyGreeting.cs`, `DaemonGreeting.cs`, `GreetingLine.cs`.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Proxy/` — created: `GrayFactory.Mcp.Proxy.csproj`, `Program.cs`, `ProxyOptions.cs`, `DaemonLauncher.cs`, `DaemonConnector.cs`, `DaemonLink.cs`, `StdioRelay.cs`.
- `../gray-factory-mcp/src/GrayFactory.Mcp.Daemon/` — created: `GrayFactory.Mcp.Daemon.csproj`, `Program.cs`, `DaemonOptions.cs`, `PipeListener.cs`, `CallTracker.cs`, `DaemonServerOptions.cs`, `ConnectionHandler.cs`, `ConnectionAcceptor.cs`.
- `../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/` — created:
  - project: `GrayFactory.Mcp.Daemon.Tests.csproj`;
  - unit tests: `GreetingLineTests.cs`, `ProductVersionTests.cs`, `DaemonLauncherTests.cs`, `CallTrackerTests.cs`, `PipeListenerTests.cs`;
  - process scenarios: `ProxyDaemonScenarioTests.cs`, `VersionReplacementTests.cs`;
  - helper classes: `ManualTimeProvider.cs`, `DaemonProcessCollection.cs`, `DaemonProcesses.cs`, `ProxyProcess.cs`, `ScenarioProcesses.cs`, `NewerBuild.cs`.
  - `TempDiagnosticTests.cs` was created temporarily and deleted.
- `BUILD/daemon/` — created at publishing.
- `BUILD/nuget/` — `Microsoft.Extensions.Hosting` 10.0.16 with dependencies restored into the package cache.
- `RUNLOGS/T0020_20261213-2021_CODER_skeleton_log.txt` — created: builds, test runs, mutation checks, publishing, check of the published proxy.

### ChecksRun

- Environment: .NET SDK 10.0.405, Release configuration, `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` point to `BUILD/nuget/`.
- `dotnet build GrayFactory.Mcp.slnx -c Release` — 0 Warning(s), 0 Error(s), code 0 (builds 4 and 5 in the log). Matches expectation.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build` — Probe.Tests 42/42, Daemon.Tests 29/29, code 0 (runs 3 and 4). Matches expectation.
- Scenarios on real processes. Each test works on its own pipe `t0020-test-<guid>` and at the end kills only its own daemons.
  - `Proxy_ListsProbe_...`: a client through the proxy sees `probe` with 13 previous fields; session hash = SHA-256 of the proxy's `CLAUDE_CODE_SESSION_ID` value; the response pid ≠ the proxy pid.
  - `FiveProxiesStartedAtOnce_...`: five proxies started simultaneously — one daemon and each has its own hash.
  - `FiveDaemonsStartedAtOnce_...`: of five daemons started simultaneously, one holds the pipe, the others exit with code 0.
  - `OneProxyExits_...`: the daemon is alive, the second proxy gets a response from the same pid.
  - `StdinClosed_...`: the proxy exited 10.35 ms after stdin closed (threshold 300 ms). In stdout there are only JSON-RPC responses with id 1 and 2.
  - `DaemonKilledBetweenCalls_...`: the next call through the same proxy is answered by the new daemon, the session hash is the previous one.
  - `NoCallsForIdleTimeout_...`: with a 2 s idle the daemon exited with an open connection, the next call launched a new one.
  - `NewerProxyConnects_...`: a version 99 proxy made daemon 0.1 exit and got a response from the new daemon from its folder. The old proxy was then accepted by the new daemon.
- Mutation checks (breakage → build → tests → rollback; return of the original text checked with grep). Every mutation was caught:
  - `FirstPipeInstance` removed → `TryClaim_NameAlreadyClaimed_...` and `FiveDaemonsStartedAtOnce_...` fail;
  - `>` replaced with `>=` in the version rule → the equal versions case fails;
  - `CLAUDE*` not removed → `RemoveClientVariables_...` fails;
  - the idle timer is not stopped during a call → 2 `CallTracker` tests fail;
  - the greeting is read 2 bytes at a time → 3 `GreetingLine` tests fail;
  - `CurrentUserOnly` removed → the ACL test fails;
  - the filter does not count `tools/call` → the idle scenario fails.
- grep over `src/GrayFactory.Mcp.{Daemon,Ipc,Proxy}` and the test project for `pragma warning disable|NoWarn|SuppressMessage` — no matches.
- Package references:
  - Proxy and Ipc — none;
  - Daemon — only `Microsoft.Extensions.Hosting` 10.0.16 and `ModelContextProtocol.Core` 2.4.1.
- grep over the sources of the new projects for `DllImport|LibraryImport` — matches only in third-party DLLs in `bin/`.
- Publishing: before it there were no `GrayFactory.Mcp.Daemon` processes. `dotnet publish src/GrayFactory.Mcp.Proxy -c Release -o BUILD/daemon` and `dotnet publish src/GrayFactory.Mcp.Daemon -c Release -o BUILD/daemon` finished with code 0.
- The published proxy was checked with a Python client over stdio: pipe `t0020-published-check`, `CLAUDE*` removed, `CLAUDE_CODE_SESSION_ID` set.
  - Results: `serverInfo` = `GrayFactory.Mcp.Daemon 0.1.0.0`; `tools/list` = `['probe']`; 13 fields; the session hash matched the expected SHA-256; `lab` = `t0020-published-check`.
  - The daemon was launched from `BUILD/daemon/`. The proxy exited with code 0 10 ms after stdin closed.
  - I stopped this daemon (pid 28372) myself. No GrayFactory processes remained, nor temporary `t0020-newer-*` folders.
- U2: the same scenario was checked with a Python client with an 8 s idle. The proxy exited 16 ms after stdin EOF, but the client saw EOF of its stdout and stderr only after ~8020 ms, when the daemon exited on idle.

## JUDGMENT

### IssuesAndRisks

- U2 is confirmed. `Process.Start` calls `CreateProcess` with handle inheritance, and the daemon gets the proxy's inheritable handles, including stdout and stderr received from the client.
  - Consequence: a client that waits for EOF of the proxy's stdout or stderr will see it only after the daemon exits (up to 30 minutes). It does not delay the exit of the proxy itself.
  - Whether it affects Claude Code I did not check: trials in the client are out of scope.
  - It cannot be fixed without P/Invoke (`SetHandleInformation` or `STARTUPINFOEX` with a handle list, level 2 from T0019). The owner's decision is needed.
- Waiting for started calls on version replacement is covered only by `CallTracker` unit tests and the filter code; there is no end-to-end test, because `probe` is instant. Worth adding when a long-running tool appears.
- A call sent at the moment of daemon death is lost: the client waits for a response until its timeout. The ticket excludes responses to interrupted calls, but in live work this is noticeable.
- `lab` in the daemon equals the base pipe name. If `lab` means something else for LEAD or the owner, a launch parameter is needed.
- An empty `CLAUDE_CODE_SESSION_ID` gives `missing` instead of `invalid`, as in Probe: the greeting passes only the hash or its absence.
- The proxy timeouts (500 ms to connect, 200 ms between retries) are set as constants. With a slow daemon start the proxy may launch several candidates; the extra ones exit with code 0, this is checked by the five-daemon scenario.
- Process tests run sequentially (a collection without parallelism) and take ~20 s. `NewerBuild` calls `dotnet publish`, so the tests need the SDK and the package cache.

### FollowUp

- `LEAD` / the owner: decide on U2 (level 2, P/Invoke) and confirm `lab` = pipe name.
- `TESTER`: check the skeleton against Acceptance (P2 order: CODER → TESTER → REVIEWER). Make trials in Claude Code CLI with `BUILD/daemon/GrayFactory.Mcp.Proxy.exe`.
- Step 2: move the `probe` code into a shared library instead of file links; close the window between waiting for calls and cutting connections when the journal and write queue appear.
