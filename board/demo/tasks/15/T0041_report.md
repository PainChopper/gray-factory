# `T0041` — Review of the "proxy + daemon" transport (T0020 + T0038)

Role: `REVIEWER`
Task: ``
SourceTicket: `MAIL/REVIEWER/IN/T0041_20261214-0036_REVIEWER_transport.md`

## Summary

- The whole diff of commit `c6845e5` (branch `wip/transport`, 41 files) was checked: the projects `GrayFactory.Mcp.Proxy`, `GrayFactory.Mcp.Daemon`, `GrayFactory.Mcp.Ipc`, the tests `GrayFactory.Mcp.Daemon.Tests`, the fixes to `GrayFactory.Mcp.slnx`, `README.md`, `ProbeServerOptions.cs`, `ProbeTool.cs`. SDK behavior was cross-checked with the `csharp-sdk` v2.4.1 sources, console behavior with `dotnet/runtime` v10.0.0.
- Verdict: `CHANGES_REQUIRED`, two required fixes, both small.
- Fix 1: there is no test that would fail if the daemon stopped waiting for started calls before breaking the connections. If `await calls.WhenNoCallsAsync()` in `ConnectionAcceptor.cs:34` is deleted, all tests pass. Acceptance of T0020 requires this ("shut down after the started calls"). The test is written in-process, without fixing product code.
- Fix 2: `ConnectionAcceptor.cs:25` throws completed connection tasks out of the list and does not look at their result. An exception not caught in `ServeAsync` is lost without a trace (the "Asynchrony" rule from `review-csharp.md`).
- Lead's clarification about the daemon log: the T0040 hypothesis is confirmed by the code. The daemon writes its log only to stderr (`Program.cs:22-23`). The proxy copy closes its end of this pipe right after the start (`DaemonLauncher.cs:40-42`). .NET on Windows silently treats a write to a closed pipe as successful (`ConsolePal.Windows.cs` L1276-1281: `ERROR_NO_DATA`, `ERROR_BROKEN_PIPE`, `ERROR_PIPE_NOT_CONNECTED` → `ERROR_SUCCESS`). So the log of a daemon started by the proxy is lost entirely, and no errors come of it. This does not prevent accepting the current change: T0020 did not require a log, and the service log was moved to step 3. But decision 21 from `PLANS/P2-model.md` needs a log sink; the choice is up to lead and the owner (see FollowUp).
- Races and lost calls: there are no races at start, exactly one daemon is guaranteed by `FirstPipeInstance`. At idle stop and at version replacement there is a narrow window for losing a call: `tools/call` is already read from the pipe but not yet counted by the filter. In addition, the wait for started calls is limited by the host shutdown timeout (30 s). There are no resource leaks on normal paths. On the failure path of the accept loop the daemon ends without a soft stop (HYPOTHESIS about frequency, see Recommendations).
- Starting through a proxy copy with removal of inheritance is correct. Clearing the flag in the proxy itself is required, not redundant: otherwise the proxy stdio handle inherited by the copy would go further, to the daemon. Residual risks of T0038 by the code: the milliseconds window is real only on a forced kill of the tree; PID reuse is unlikely and harmless (the daemon restarts); Job is a real risk for other client hosts, it did not show in Claude Code CLI.
- Tests on real processes give no false successes because of timing. False failures are possible in three places: the 300 ms threshold and the idle range under heavy load; `FiveProxiesStartedAtOnce_...` — when a foreign daemon is started on the machine during the test.
- There is no functionality beyond the tickets: `--start-daemon` and `AllowUnsafeBlocks` were accepted by the owner and lead.
- Main recommendations: handle accept errors in the loop without bringing down the daemon; close the call-loss window by step 2; set the host shutdown timeout explicitly; limit the endless restarting of a crashing daemon; clarify the log in the README.
- Not checked (review without running): whether `ConnectNamedPipe` returns the `ERROR_NO_DATA` error on a fresh instance; how a client connected to an instance with a cancelled wait behaves; whether `taskkill /T` cross-checks process creation times; Job in the desktop app and other hosts.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## APPROVED

Both required fixes are local and do not change the design. The transport architecture, the start through a copy, the greeting protocol and the version rule are fit. After the two fixes the change can be accepted without a repeated full review: it is enough to check the new test and the `ConnectionAcceptor` fix.

## CHANGES_REQUIRED

- [`tests/GrayFactory.Mcp.Daemon.Tests/VersionReplacementTests.cs:16-31`](../../../../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/VersionReplacementTests.cs), [`src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs:34`](../../../../gray-factory-mcp/src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs) — relates to the current change.
  - What is wrong. Acceptance of T0020 requires: "a proxy of a newer version makes the old daemon shut down **after the started calls**". Steps of T0020 require covering the Acceptance items with tests. No test checks the wait for started calls before breaking the connections. `CallTrackerTests` check only the counter, not that `ConnectionAcceptor` waits for it. `VersionReplacementTests` check replacement without a call in progress. If line 34 is deleted, all 31 tests pass.
  - Consequence. The main invariant of stopping — a started call gets an answer — rests only on the code. At step 2 calls that write to the database will appear, and a regression will at once give broken-off answers to recorded changes.
  - How to check without fixing the product. In-process, assemble `PipeListener` on a unique pipe, `CallTracker`, `DaemonServerOptions`, `ConnectionHandler` (your own implementation of `IHostApplicationLifetime` or `ApplicationLifetime` from Hosting) and `ConnectionAcceptor`, then `StartAsync`. Connect a client and exchange greetings. Call `calls.CallStarted()`, imitating a call in progress. Begin `StopAsync` without waiting for it. Send `tools/call` `probe` over the connection and get an answer: this proves that the connection is not broken, and without waiting on time. Then `calls.CallEnded()`, and check that the read returns the end of the stream and `StopAsync` has finished. Without line 34 the answer will not come, and the test will fail.
- [`src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs:25-26`](../../../../gray-factory-mcp/src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs) — relates to the current change.
  - What is wrong. The `handler.ServeAsync(...)` tasks are put in a list, and `connections.RemoveAll(task => task.IsCompleted)` removes the completed ones without awaiting them and without reading the exception. `await Task.WhenAll(connections)` (line 36) sees only the tasks alive at the moment of stopping. `ServeAsync` (`ConnectionHandler.cs:50-61`) catches only cancellation by `cutToken`, `IOException` and `InvalidDataException`. Any other exception of a connection — from `McpServer.Create`, from the SDK's `RunAsync`, `ObjectDisposedException` — makes the task faulted, and `RemoveAll` will throw it out before the daemon stops.
  - Consequence. The exception is lost: there is neither a log entry nor a reaction. This violates the "Asynchrony" rule (`rules/review-csharp.md`: a task whose result nobody awaits). And if such a task lives until the stop, `Task.WhenAll` will throw an exception out of `ExecuteAsync` already during the stop.
  - What to do. Make `ServeAsync` the connection boundary: a last `catch (Exception)` with an Error-level log entry. Then the task never completes with an error, and `RemoveAll` loses nothing. Or observe the tasks differently, for example by logging with a continuation. The choice is CODER's.

## FACTS

### Inputs

- The reviewed change: commit `c6845e5` in branch `wip/transport` (`git show --stat c6845e5`: 41 files, +2121/−19). The working copy `../gray-factory-mcp` on `main` was read directly. I did not change a single product file.
- Tickets and reports: T0020 (ticket and CODER report), T0038 (ticket and CODER report), ANALYST report T0019, TESTER reports T0025 and T0039, `PLANS/P2.md` (step 1, "The owner's decisions after the T0019 report" and the paragraph on the results of T0025/T0038), `PLANS/P2-model.md` (decision 21, per lead's clarification).
- Rules: `router.md`, `principles.md`, `rules/common.md`, `rules/reviewer.md`, profile `rules/review-csharp.md`, template `templates/review-report.md`.
- SDK sources `modelcontextprotocol/csharp-sdk` tag `v2.4.1`, downloaded via `gh api` into the session's temporary directory: `McpSessionHandler.cs` (L195-390 processing loop, L240-274 handler with `ForceYielding`, L442-449 incoming filter, L531-549 the response is sent inside the handler), `Server/StreamServerTransport.cs` (L94-183 read-ahead into the message channel, L265-305 disposal), `Server/McpServerImpl.cs` (L597-612 `RunAsync`, L628-644 `DisposeAsync`).
- `dotnet/runtime` tag `v10.0.0`: `System.Console/src/System/ConsolePal.Windows.cs`, L1276-1281 — a write to a closed pipe is considered successful.
- Win32 documentation ([ConnectNamedPipe](https://learn.microsoft.com/windows/win32/api/namedpipeapi/nf-namedpipeapi-connectnamedpipe), [DisconnectNamedPipe](https://learn.microsoft.com/windows/win32/api/namedpipeapi/nf-namedpipeapi-disconnectnamedpipe)) was read through a helper agent:
  - `ERROR_PIPE_CONNECTED`, if a client connected before the call, is success;
  - `ERROR_NO_DATA` is described only for reusing an instance whose previous client closed its handle;
  - at `DisconnectNamedPipe` unread data is lost.
- `BUILD/nuget/packages/microsoft.extensions.hosting/10.0.16/microsoft.extensions.hosting.nuspec`: the package already pulls in `Microsoft.Extensions.Logging.EventLog` and `Microsoft.Extensions.Logging.EventSource`.
- I did not run the build, tests or application (role prohibition). Build and test results are from the CODER reports: 0 warnings, 31/31.
- `git status` of the product before and after the review is the same: `GrayFactory.Mcp.slnx`, `README.md`, two Probe files are modified, four new project directories are untracked.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Acquiring the pipe before everything else, `FirstPipeInstance`, `CurrentUserOnly`, name with SID | `Daemon/Program.cs:8-19`, `PipeListener.cs:24-55`, `Ipc/PipeName.cs:15-26`, `PipeListenerTests.cs` | The first instance with `FirstPipeInstance`, all of them `Asynchronous \| CurrentUserOnly`, `MaxAllowedServerInstances`. The loser exits with code 0 before building the host. Only `Host.CreateApplicationBuilder` runs before the acquisition (reading configuration, no side effects) | met |
| Accept loop: "accepted — immediately created the next instance" | `PipeListener.cs:40-46`, `ConnectionAcceptor.cs:22-30` | Done. An accept exception other than cancellation brings down `ExecuteAsync`, and the soft stop is skipped (see Recommendations) | met, with a risk |
| Greeting without grabbing the start of the MCP stream | `Ipc/GreetingLine.cs:34-52`, `GreetingLineTests.cs` | Byte-by-byte read up to `\n`, limit 1024, errors → `InvalidDataException` with `InnerException` | met |
| Its own `StreamServerTransport` + `McpServer` pair per connection, the transport is disposed separately | `ConnectionHandler.cs:65-71` | Both under `await using`. Repeated disposal of the pipe is safe | met |
| Idle from the last call, even with open connections | `CallTracker.cs`, `DaemonServerOptions.cs:31-48`, `CallTrackerTests.cs`, `NoCallsForIdleTimeout_...` | Timer on `TimeProvider`, only `tools/call` are counted. The response is sent inside the filter (`McpSessionHandler.cs:442-449`, L541-546), so the countdown runs from the response | met |
| Replacement by version: started calls are finished, then break and exit | `ConnectionHandler.cs:33-43`, `ConnectionAcceptor.cs:29-37` | The order in the code is correct. The call-loss window and the 30 s ceiling — see below. Not checked by a test | met in code, not checked by a test → CHANGES_REQUIRED |
| A proxy of the same or an older version is accepted | `ProductVersion.cs:13`, `ProductVersionTests.cs`, `VersionReplacementTests.cs` | Correct | met |
| `accepted:false` refusal of a stopping daemon | `ConnectionHandler.cs:34` | Correct | met |
| Proxy: connect at first data, start when the pipe is absent, reconnect | `DaemonConnector.cs`, `StdioRelay.cs`, `DaemonLink.cs` | Correct. There is no pause or limit when starting a constantly crashing daemon; there is no timeout for reading the response to the greeting (see Recommendations) | met |
| Proxy exit at the end of stdin without waiting for the daemon, ≤ 300 ms | `StdioRelay.cs:15-35`, `StdinClosed_...` | stdin is read by a separate task, forwarding is cancelled at once. The test measures the time | met |
| Proxy stdout is MCP data only | `Proxy/Program.cs`, `DaemonLink.cs:50-65` | Only the copy from the pipe writes to stdout, diagnostics go to `Console.Error` | met |
| Starting the daemon through a copy, removing inheritance, deleting `CLAUDE*`, working directory | `DaemonLauncher.cs:21-76`, `StandardHandles.cs`, `ProxyOptions.cs:20` | Correct (analysis in Recommendations and in the answer below) | met |
| The owner's decision: `LibraryImport` + `AllowUnsafeBlocks` | `Proxy.csproj:8-9`, `StandardHandles.cs:39-44` | Done as decided, there is no hand-written unsafe code | met |
| Packages, suppressions | all `*.csproj` of the diff, search through the diff | Proxy and Ipc without packages. Daemon — `Microsoft.Extensions.Hosting` 10.0.16 and `ModelContextProtocol.Core` 2.4.1. No `#pragma`, `NoWarn`, `SuppressMessage` | met |
| One type per file, types in namespaces, `Program.cs` is composition only | all files of the diff | No violations. `ManualTimer` is nested | met |
| Resources in `using` captured by deferred code | `ConnectionAcceptor.cs:18`, `Program.cs:14,36` | `cutConnections` lives until `WhenAll` on the normal path. On the accept failure path the token of a disposed CTS throws no exceptions (registration returns an empty one), the only consequence is skipping the soft stop | met |
| Tasks without awaiting | `ConnectionAcceptor.cs:25-26` | Completed connection tasks are thrown away without observation | not met → CHANGES_REQUIRED |
| Empty `catch`, returning `null`/`false` instead of an error | `DaemonLink.cs:57-60`, `StdioRelay.cs:31-34`, `PipeListener.cs:31-34`, `DaemonLink.cs:35-39` | The filters catch only their own cancellation. `null` and `false` are justified by the ticket (exit with code 0, reconnection) | met |
| `TimeProvider` instead of `DateTime.Now`; tests without waiting by `Task.Delay` | `CallTracker.cs`, tests | `TimeProvider` in the product. `Task.Delay` in tests is a polling step with an overall timeout of 30 s (`ProxyDaemonScenarioTests.cs:70`, `DaemonProcesses.cs:68`, `ProxyProcess.cs:79`) or a timeout (`ProxyDaemonScenarioTests.cs:136`), not a wait of fixed duration. The result does not depend on load | met |
| Tests check the declared behavior | the whole test project | Yes, except waiting for started calls | partially met → CHANGES_REQUIRED |
| Tests stop their own processes | `ScenarioProcesses.cs:46-53`, `ProxyDaemonScenarioTests.cs:76-88`, `NewerBuild.cs:25-29` | Daemons that answered `probe` are killed. A daemon started before a failed first probe is not remembered and exits by itself on idle (1 min) | met |
| No functionality beyond the tickets | the whole diff | None found | met |
| README matches the code | `README.md`, section "Proxy and daemon" | Matches. Inaccuracies: "It logs to stderr only" keeps silent that this stderr is closed; "before anything else" — the host configuration is built before the acquisition | met, with clarifications |
| Probe: behavior and set of fields as before | `ProbeTool.cs`, `ProbeServerOptions.cs` | The static `InstanceId` in Probe is equivalent to the previous one: one `ProbeTool` per process. The tool description and flags are as before | met |
| Product code is not changed; `git status` as before | `git status --short` before and after | Matches | met |

### Direct answers to the Acceptance questions

- **Races, lost calls, leaks at start, stop, idle and version replacement.**
  - Start: there are no races. The `FirstPipeInstance` acquisition is atomic in the kernel. Extra candidates exit before building the host. A proxy that did not get the pipe within 500 ms simply starts one more candidate.
  - Idle stop and version replacement: started and counted calls get an answer before the break. The response is sent inside the filter, `McpSessionHandler.cs` L531-546; `DaemonServerOptions.cs:30-48`.
  - Window for losing a call on stop. `StreamServerTransport` reads lines ahead into its own channel (L94-123), and the handler reaches the filter only after `ForceYielding` (`McpSessionHandler.cs` L240-274). A `tools/call` already read but not yet counted by the moment `WhenNoCallsAsync` returned will be broken off without an answer. Bytes lying in the pipe are lost the same way. The client waits for the answer until its own timeout. The window is from the triggering of the stop to `cutConnections.CancelAsync()`, on `probe` it is fractions of a millisecond. The tickets exclude answering broken-off calls (decision 5), so for step 1 this is acceptable. The window has to be closed by step 2 — CODER already noted this.
  - Waiting ceiling. The host waits for a `BackgroundService` no longer than `HostOptions.ShutdownTimeout` (30 s by default; not set in `Program.cs`). A call longer than 30 s will be killed by the process exit without an answer.
  - A race of the idle timer with the start of a call (the timer callback already in flight) gives a stop right after that call. This is harmless: the call is waited for.
  - Leaks: on normal paths resources are released. These are the transport and server, connections, `Process` objects, `CallTracker` (through DI), `PipeListener` (`using` in `Program.cs`), proxy client pipes on a failed greeting. On the accept failure path (`AcceptAsync` throws something other than cancellation) `ExecuteAsync` exits with an error, the host stops (`BackgroundServiceExceptionBehavior.StopHost` by default), the steps "wait for calls — break — wait for connections" are skipped.
- **Start through a proxy copy with removal of inheritance. How real the residual risks of T0038 are.**
  - Correct. The proxy clears the flag from its own stdio before starting the copy. This is required: otherwise the copy would inherit the proxy's stdio handles with the inheritance flag kept, and when the daemon started they would go to it. The copy clears the flag from its redirected streams and starts the daemon. The proxy waits for the copy to exit and reads its stderr to the end; this does not hang, because the daemon does not inherit the copy's stderr. By the code there are no other inheritable handles in the proxy: .NET creates the client pipe and the ends of redirections as non-inheritable. UNCHECKED: whether the client can pass the proxy extra inheritable handles beyond the three stdio.
  - Lifetime window of the copy. While the copy is alive (from the start of the daemon to its exit, on the order of milliseconds), the tree `client → proxy → copy → daemon` is intact. The daemon dies only on a **forced** kill of the tree exactly in this window. On a normal close by the client the proxy exits at the end of stdin without waiting for the copy (`ReadToEndAsync` is cancelled). The copy loses its live parent, and `taskkill /T` on the client does not reach it. The consequence is that the next call brings up a new daemon. The risk is low.
  - PID reuse. For the daemon to get into the tree, the PID of the exited copy must go to a live descendant of the client, and the client must be killed with `/T`. The proxy itself has no descendants other than copies, so this is only about an external `taskkill /T` on a client with descendants like Bash processes. Unlikely, the consequence is harmless (daemon restart). UNCHECKED: whether `taskkill /T` cross-checks process creation times.
  - Job. If the client host keeps the proxy in a Job with `KILL_ON_JOB_CLOSE` without breakaway rights, the copy and the daemon will get there too and die together with the Job. `ProcessStartInfo` cannot do `CREATE_BREAKAWAY_FROM_JOB`. Claude Code CLI does not have this (T0025, T0039). For the desktop app and other hosts (IDE, CI runners) the risk is real but not checked. The consequence is that the daemon lives no longer than the session that started it; functionally everything works.
- **False failures and false successes of tests on real processes because of timing.**
  - I found no false successes. The stream-end test checks that the daemon is alive after the end of stdout and stderr. The tree test waits for the copy to exit before connecting: `LaunchAsync` waits for the copy before connecting. The daemon-kill test waits for the lost-connection marker in the proxy's stderr, not for time.
  - Possible false failures:
    - `StdinClosed_...`: a 300 ms threshold against a measured ~10 ms — only under heavy load;
    - `NoCallsForIdleTimeout_...`: the range [1.8 s; 7 s] — only under heavy load;
    - `FiveProxiesStartedAtOnce_...`: `DaemonProcesses.WaitForOnlyNewDaemonAsync` counts all `GrayFactory.Mcp.Daemon` processes on the machine. A daemon started during the test by the owner's session from `BUILD/daemon/` or by a TESTER trial will give a failure by the 30 s timeout;
    - `VersionReplacementTests`: the old daemon may theoretically still be listed among processes after releasing the pipe. This is unlikely: a new daemon takes longer to start.
- **Functionality beyond the tickets.** None. `--start-daemon` and `AllowUnsafeBlocks` were accepted by the decisions of the owner and lead. The proxy argument check with code 2, the greeting line limit and the backslash check in the pipe name are necessary protection, not new functionality.
- **Daemon log (lead's clarification).**
  - It is so. `Program.cs:22-23` leaves a single provider — the console to stderr. `DaemonLauncher.StartDaemon` (`DaemonLauncher.cs:37-42`) starts the daemon with redirected stderr and immediately closes its end, after which the copy exits. The daemon's stderr pipe is left without a reader.
  - A write to such a pipe on Windows ends with the `ERROR_NO_DATA` error, but .NET treats it as success (`ConsolePal.Windows.cs` L1276-1281). The daemon does not crash or slow down, and its whole log silently disappears. The tests do not see it either: the scenarios start the daemon through the proxy.
  - This does not prevent accepting the current change. T0020 and T0038 did not require a log sink, "Logs only to stderr" is the declared behavior, the service log is step 3. For decision 21 (`PLANS/P2-model.md`: a refusal by role is written to the ordinary log at the entrance to the daemon) the current log is unfit: a sink that survives the start through a copy is needed.

### Recommendations

- `src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs:22-30` and `PipeListener.cs:40-46`. Now any accept exception other than cancellation brings down the whole daemon: calls of all sessions are broken off, the soft stop is skipped. Known sources:
  - `IOException` from `CreateInstance` when all 255 instances are busy;
  - HYPOTHESIS: a `ConnectNamedPipe` error if a client connected to a fresh instance and closed in the gap between `CreateInstance` and the next `WaitForConnectionAsync`. Win32 documentation describes `ERROR_NO_DATA` only for a reused instance, not for a fresh one. The gap includes the synchronous part of `ServeAsync`: the greeting, if it has already arrived, and `McpServer.Create`.
  
  I suggest catching `IOException` on a single accept attempt: write to the log, dispose this instance, create a new one and continue. The benefit is that one faulty client does not kill the shared daemon.
- `src/GrayFactory.Mcp.Daemon/DaemonServerOptions.cs:31-48`, `ConnectionAcceptor.cs:34-35`. By step 2, close the call-loss window on stop. For example, after the stop has begun the filter answers new `tools/call` with a JSON-RPC error instead of processing them, as CODER also suggested in T0020. Then the client gets an answer at once rather than waiting for its own timeout. This does not close the break of bytes still lying in the pipe: whether parsing of `id` in the proxy is needed is the owner's decision (decision 5).
- `src/GrayFactory.Mcp.Daemon/Program.cs:25-34`. Set `HostOptions.ShutdownTimeout` explicitly (through `builder.Services.Configure<HostOptions>`) or describe in the README that started calls are waited for no longer than 30 s. The benefit is that the waiting ceiling becomes a visible decision rather than a host default.
- `src/GrayFactory.Mcp.Daemon/Program.cs:21-23`, `README.md` ("It logs to stderr only"). Describe in the README that a daemon started by the proxy has its stderr closed and the log is lost. The sink options are the decision of lead and the owner, see FollowUp. Standard providers that already come with `Microsoft.Extensions.Hosting` 10.0.16 without new packages:
  - `EventLog`: the Windows event log, Warning and above by default;
  - `EventSource`: `dotnet-trace`, `dotnet-monitor`.
  
  `ClearProviders()` currently removes them. There is no file provider in the platform: a file needs a package or your own provider.
- `src/GrayFactory.Mcp.Proxy/DaemonConnector.cs:49-55`. If the daemon crashes at start (bad configuration, no runtime), the proxy endlessly, once every ~500 ms, starts a copy and a daemon while the client waits for an answer. I suggest a growing pause or an attempt limit with an error to stderr and exit, as when the daemon file is missing. The benefit is a clear refusal instead of a quiet cycle of processes.
- `src/GrayFactory.Mcp.Proxy/DaemonConnector.cs:60-61`. Reading the response to the greeting has no timeout: a hung daemon holds the proxy forever. HYPOTHESIS: to a stopping daemon the proxy connects to an instance whose wait is cancelled, and waits for an answer until the old daemon exits. This works, but the end of the wait is determined not by an explicit rule but by a side effect. A short timeout on the greeting will make the behavior explicit.
- `src/GrayFactory.Mcp.Proxy/DaemonLink.cs:50-56`. If the daemon died in the middle of writing a response (the JSON and `\n` are written by two operations, `StreamServerTransport.cs` L79-80), a line without a line feed remains in the proxy's stdout. The first response of the new daemon will stick to it, and the client will lose both messages. A protection without parsing MCP: remember the last byte passed through and, on a connection change, append `\n` if it is not a line feed. Then one fragment is lost, not the next whole response. This concerns the boundary "the proxy does not parse messages", the owner decides.
- `src/GrayFactory.Mcp.Daemon/GrayFactory.Mcp.Daemon.csproj:19-26`. The Probe sources are attached by file links: the same types `GrayFactory.Mcp.Probe.*` are compiled into two assemblies. If a test project ever references both Probe and Daemon, there will be a name conflict (CS0433). Moving into a shared library is already planned for step 2 — on the merits this is the right step.
- `tests/GrayFactory.Mcp.Daemon.Tests/DaemonProcesses.cs:13-27,56-70`. Count only daemons from the test directory: compare `MainModule.FileName` with `AppContext.BaseDirectory`, the same way as `VersionReplacementTests.cs:33-37`. The benefit is that a foreign daemon from `BUILD/daemon/` does not fail `FiveProxiesStartedAtOnce_...`.
- `tests/GrayFactory.Mcp.Daemon.Tests/ProxyProcess.cs:73-81`, `ProxyDaemonScenarioTests.cs:136`. Wait for the daemon-loss marker through a `TaskCompletionSource` that `CollectErrorLinesAsync` sets, instead of polling every 50 ms. Write the stream-end timeout through `WaitAsync`, as in the rest of the harness. The benefit is a uniform waiting style without polling.
- `README.md`, "Pipe": refine the wording "before anything else". Before the pipe is acquired, the host configuration is built (`Program.cs:8-10`). This has no side effects, but the text must match the code.

### FollowUp

- `CODER`: the two fixes from `CHANGES_REQUIRED` (an in-process test of waiting for started calls; observing connection tasks in `ConnectionAcceptor`), then build and tests. Preferably in the same ticket, handle accept errors in the loop (the first recommendation).
- `LEAD` / the owner: before the work on decision 21, choose the daemon log sink — `EventLog` or `EventSource` from the already approved Hosting, a file through a package, your own provider or the step 3 log. The question this answers: where refusals by role and errors of a daemon started by the proxy will be visible.
- `LEAD` / the owner: close the call-loss window on stop by step 2; decide whether protection of line integrity in the proxy stdout is needed.
- `TESTER` (at the owner's decision): check daemon survival in the Claude desktop app and other hosts with respect to Job. This is the only residual risk of T0038 with a real but unchecked consequence.
