# `T0042` — Transport fixes from review T0041

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0042_20261214-0050_CODER_review-fixes.md`

## Summary

- Added the test `StopWhileCallRunning_ConnectionAnswersUntilCallEnds_ThenIsCutAndStopCompletes`: at stop the connection answers while a call is considered started, and after it completes it is broken and the stop finishes. Without `await calls.WhenNoCallsAsync()` the test fails (5 of 5 runs, `IOException: The server shut down unexpectedly`), with it it passes. The temporary edit is reverted, the revert is confirmed.
- `ConnectionHandler.ServeAsync` became the connection boundary: a last `catch (Exception)` writes to the log at Error level, the connection task no longer completes with an error. Covered by the test `ServeAsync_ConnectionFailsUnexpectedly_TaskCompletesWithoutFault` (without the last `catch` it fails with `ObjectDisposedException`, with it it passes).
- `IOException` of one accept attempt: written to the log at Error, the pipe instance is disposed, after a pause of 1 s accepting continues. Not covered by a test (the reason is in `IssuesAndRisks`).
- `HostOptions.ShutdownTimeout` is set explicitly, 30 s. `DaemonProcesses.Running()` counts only daemons from the test directory. README is fixed in three places.
- Build: 0 warnings, 0 errors. Tests: 33/33 (was 31, 2 added). The proxy and daemon are published into `BUILD/daemon/`, `cmp` of the dll with the test binaries matches. There are no `GrayFactory*` processes after the work.
- A deviation from the Scope text: a `TimeProvider` parameter was added to `ConnectionAcceptor` (needed for the pause after an accept error per the `TimeProvider` rule); the type is already registered in DI.

## FAILED

- `dotnet test` with `await calls.WhenNoCallsAsync()` temporarily removed: the build gave warning CS9113 (parameter `calls` is not used). This is expected for a temporary edit; after the revert the build is without warnings.

## BLOCKED

- none

## OUT_OF_SCOPE

- A window on the pipe instance at an accept failure: if the failure happened on the only pipe instance, while `_listening` is disposed the pipe name is free for a moment, and another daemon can take `FirstPipeInstance`. In practice this is possible only at a failure and until the next instance is created (it is created at the next `AcceptAsync`, after a 1 s pause). HYPOTHESIS: in fact harmless (the second daemon will simply become the only one, and this one will exit on idle), but it was not checked. If it matters to the owner, the replacement instance has to be created before disposing the old one.
- The other recommendations of T0041 (call-loss window on stop, line integrity in the proxy stdout, a pause for a crashing daemon, greeting timeout, polling in `ProxyProcess`, log sink) were not touched, as Scope requires.

## IMPLEMENTED

- Required fix 1. `tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs`: the test brings up in-process a real host (`Host.CreateEmptyApplicationBuilder`) with `PipeListener` on a unique pipe, `CallTracker`, `DaemonServerOptions`, `ConnectionHandler` and `ConnectionAcceptor`; an `McpClient` client over `NamedPipeClientStream` after the greeting. The order: `CallStarted()`, start of `host.StopAsync()`, a `probe` call during the stop (answer received, stop not finished, connection not broken), then `CallEnded()`, the stop finishes, `client.Completion` finishes. Without waiting on time (only a 30 s timeout against hanging). Product code was not changed for the test.
- Required fix 2. `ConnectionHandler.cs`: the `try` is moved outside `await using (connection)`, a last `catch (Exception)` with `LogError` is added. Then `connections.RemoveAll` in `ConnectionAcceptor` loses nothing, and `Task.WhenAll` at stop does not throw. The first of the ways named by the reviewer was chosen (connection boundary). Along the way, an error of closing the connection now also gets into the log.
- Recommendation 1. `PipeListener.AcceptAsync`: `_listening` became nullable, at `IOException` (from the wait or from creating the next instance) the instance is disposed, `_listening = null`, the exception is passed on; the next call creates a new instance. `ConnectionAcceptor` catches `IOException`, writes Error and waits `AcceptRetryDelay` (1 s, `Task.Delay` with `TimeProvider` and `stoppingToken`), then continues. The pause was chosen as constant rather than growing: a recurring error gives no more than one attempt and one log entry per second, without a new mechanism. Cancellation and the soft stop did not change: `OperationCanceledException` by `stoppingToken` is caught by the previous outer `catch`, including during the pause. If the failure happens after a successful client connection (the next instance could not be created), this client is dropped: the proxy will reconnect as on loss of the daemon.
- Recommendation 2. `Program.cs`: `builder.Services.Configure<HostOptions>(host => host.ShutdownTimeout = TimeSpan.FromSeconds(30))` with a comment. The README names the ceiling in the Daemon section.
- Recommendation 3. `DaemonProcesses.Running()` keeps processes whose `MainModule.FileName` equals `<AppContext.BaseDirectory>\GrayFactory.Mcp.Daemon.exe` (case-insensitive). A process that disappeared between enumeration and the check is not counted (`InvalidOperationException`, `Win32Exception`).
- Recommendation 4. README: "It logs to stderr only" is supplemented: a daemon started by the proxy has its stderr closed, the log is lost, there is no sink at this step. "Before anything else" is replaced with "right after it has read its configuration and before it builds the host". The same comment in `Program.cs` is fixed.

## FACTS

### Delivered

- A test of waiting for started calls and a test of the connection boundary, both in [`ConnectionAcceptorTests.cs`](../../../../gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs).
- Fixes to `ConnectionAcceptor`, `ConnectionHandler`, `PipeListener`, `Program.cs`.
- The proxy and daemon are republished into `BUILD/daemon/`.
- Log: [`RUNLOGS/T0042_20261214-0050_CODER_review-fixes_log.txt`](../../../RUNLOGS/T0042_20261214-0050_CODER_review-fixes_log.txt) — red and green runs, builds, publishing, `git status`, `tasklist`.

### Files

- `gray-factory-mcp/src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs` — changed (`TimeProvider` parameter, handling of accept `IOException` with a pause).
- `gray-factory-mcp/src/GrayFactory.Mcp.Daemon/ConnectionHandler.cs` — changed (connection boundary).
- `gray-factory-mcp/src/GrayFactory.Mcp.Daemon/PipeListener.cs` — changed (disposing the instance at `IOException`, `_listening` nullable).
- `gray-factory-mcp/src/GrayFactory.Mcp.Daemon/Program.cs` — changed (`ShutdownTimeout`, comment on acquiring the pipe).
- `gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs` — created.
- `gray-factory-mcp/tests/GrayFactory.Mcp.Daemon.Tests/DaemonProcesses.cs` — changed (`Running()`, `IsStartedFrom`).
- `gray-factory-mcp/README.md` — only the section "Proxy and daemon" changed (Pipe and Daemon). Other changes of the file in the working copy were there before me.
- `runtime/BUILD/daemon/` — republishing.
- `runtime/RUNLOGS/T0042_20261214-0050_CODER_review-fixes_log.txt` — created.

### ChecksRun

- Environment: .NET SDK 10.0.405, Release, `NUGET_PACKAGES=BUILD/nuget/packages`, `NUGET_HTTP_CACHE_PATH=BUILD/nuget/http-cache`. There were no `GrayFactory*` processes before the work (`tasklist`).
- New test on the unchanged product (with the wait): `dotnet test ... --filter ConnectionAcceptorTests` — green.
- Mutation 1: `await calls.WhenNoCallsAsync();` removed, 5 runs — 5 red, `System.IO.IOException : The server shut down unexpectedly`. Revert: lines 34-35 of `ConnectionAcceptor.cs` are in place (grep in the log). The test depends on a race in favor of the product in one place: the check runs right after the start of `StopAsync`, so without the wait the break happens before the answer; observed 5 of 5, there is no guarantee by time, but there is no waiting on time in the test either.
- Mutation 2: the last `catch (Exception)` in `ConnectionHandler.ServeAsync` removed — the connection boundary test is red (`ObjectDisposedException : Cannot access a closed Stream`); with `catch` it is green. The revert is confirmed by grep.
- `dotnet build tests/GrayFactory.Mcp.Daemon.Tests -c Release --no-incremental` (builds Proxy, Daemon, Ipc and tests) — 0 Warning(s), 0 Error(s).
- `dotnet test tests/GrayFactory.Mcp.Daemon.Tests -c Release --no-build` — 33/33, code 0.
- `dotnet publish` of Proxy and Daemon into `BUILD/daemon/` — both code 0; before publishing `tasklist` without `GrayFactory*`; `cmp` of `GrayFactory.Mcp.Proxy.dll`, `GrayFactory.Mcp.Daemon.dll`, `GrayFactory.Mcp.Ipc.dll` from `BUILD/daemon/` with the test binaries — match.
- Search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in `src/GrayFactory.Mcp.Daemon` and `tests/GrayFactory.Mcp.Daemon.Tests` — none found. `PackageReference` did not change (`.csproj` were not edited).
- `git status --short` in `gray-factory-mcp` matches the state before the work (`slnx`, `README.md`, two Probe files are modified; four project directories are untracked). The Proxy, Ipc, Probe, Tracking projects and `slnx` were not changed by me; at the level of files inside untracked directories Git shows no differences, edits are only in the files listed above.
- `tasklist` after the work — no `GrayFactory.Mcp.*` processes; my processes were started only by tests, they ended on their own.

## JUDGMENT

### IssuesAndRisks

- Not covered by a test: handling of accept `IOException` (recommendation 1). It can be triggered without fixing product code only by filling all 255 pipe instances, and a client connects to any free instance, so which instance exactly gets the last client is nondeterministic. Making a seam to inject the error would mean changing the product for the test's sake. The code was checked by reading and building.
- Not covered by a test: the Error level of the entry about a connection exception. The test checks that the task does not fail; checking the entry level would need its own log sink or a new package.
- Not covered by a test: the pause after an accept error and `ShutdownTimeout` itself. The 30 s value is visible in the code and README.
- Not covered by a test: the `DaemonProcesses.Running()` filter by directory. It was checked indirectly: the scenarios with real processes (33/33) stay green. The failure with a foreign daemon in `BUILD/daemon/` was not specifically reproduced.
- The call-wait test does not depend on time for a positive outcome, but its sensitivity to the mutation relies on the break (token cancellation) happening earlier than one `probe` exchange over the pipe passes. If the break ever becomes noticeably slower, the mutation may pass; currently 5 of 5 red.
- A client whose connection is dropped at a failure to create the next instance will get a break before the greeting; the proxy handles this as loss of the daemon. Not checked.

### FollowUp

- `LEAD`: pass to `REVIEWER` to check the new test and the `ConnectionAcceptor` fix, as proposed in T0041 (a full repeated analysis is not needed).
- `LEAD` / the owner: the daemon log sink, the call-loss window on stop and the other recommendations of T0041 remain separate decisions.
