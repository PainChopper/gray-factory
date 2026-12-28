# `T0045` — Check of the transport fixes from the review (T0042)

Role: `REVIEWER`
Task: ``
SourceTicket: `MAIL/REVIEWER/IN/T0045_20261214-0058_REVIEWER_review-fixes.md`

## Summary

- The diff of the T0042 fixes relative to `c6845e5` (seven files) was checked: `ConnectionAcceptor.cs`, `ConnectionHandler.cs`, `PipeListener.cs`, `Program.cs`, `ConnectionAcceptorTests.cs`, `DaemonProcesses.cs`, the section "Proxy and daemon" in `README.md`. The related code was read in full: `CallTracker.cs`, `DaemonServerOptions.cs`, the `DaemonProcesses` calls in tests.
- Verdict: `CHANGES_REQUIRED`, one required fix, three lines of code.
- Required note T0041 No. 1 (no test of waiting for started calls): closed. The test `StopWhileCallRunning_...` will fail if the defect returns: in the T0042 log with `await calls.WhenNoCallsAsync()` removed it is red 5 of 5 (`IOException: The server shut down unexpectedly`), with the wait it is green. The sensitivity rests on a race, not on a deterministic order (see Recommendations and JUDGMENT).
- Required note T0041 No. 2 (loss of a connection task's exception): closed. `ConnectionHandler.ServeAsync` became the connection boundary: a last `catch (Exception)` writes Error, the task does not complete with an error, `RemoveAll` and `Task.WhenAll` in `ConnectionAcceptor` lose nothing and throw nothing. The test `ServeAsync_ConnectionFailsUnexpectedly_...` without the last `catch` is red (`ObjectDisposedException`), with it green. The entry level (Error) is not checked by the test but is visible in the code.
- A new required fix (relates to the current change): handling `IOException` at accept violates "exactly one daemon per pipe". The answer to lead's question: yes, it can. If the failure happened on the only pipe instance, while there are no live connections, `PipeListener.cs:54-55` disposes the instance and the pipe name is left without instances for at least 1 s (`ConnectionAcceptor.cs:36`). During this time a proxy gets "pipe not found" and starts a new daemon, and it successfully acquires `FirstPipeInstance`. Then the previous daemon creates its own instance of the same name (`PipeListener.cs:46`), and there are two daemons on one pipe. The fixes cannot be accepted with this, because before T0042 there was no such path: a listening instance always existed, and an accept failure ended the process. The correction is local: create the replacement before disposing the old instance.
- The `TimeProvider` parameter in `ConnectionAcceptor`: the deviation from the T0042 text is disclosed honestly by CODER. It is idiomatic (a standard `Task.Delay` overload, the type is already in DI, the same technique as in `CallTracker`), but now no test substitutes it: the `IOException` path is not covered by a test. There is no need to require removal, no benefit yet. There is no functionality beyond the task statement.
- The rest is in order: `ShutdownTimeout` is set explicitly to 30 s and named in the README; the `DaemonProcesses.Running()` filter is correct; the README texts match the code.
- Not checked (review without running): the two-daemon scenario itself was not reproduced; the exact exception type of `WaitForConnectionAsync` at `ERROR_NO_DATA`; the frequency of such a failure.

## FAILED

- An attempt to download the `NamedPipeServerStream.Windows.cs` source through `curl` in the shell was rejected by the permission system. The source was read through the web reading tool from the allowed source `github.com/dotnet/runtime`. The refusal did not affect the conclusion.
- The source page for `ConnectionValueTaskSource` was not included in the reading tool's output, so I did not confirm which exception (`IOException` or another) `Win32Marshal.GetExceptionForWin32Error` throws for `ERROR_NO_DATA`. Noted in `Summary` and `AcceptanceMatrix`.

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## APPROVED

The change as a whole cannot be accepted yet because of the single note from `CHANGES_REQUIRED`. The other parts are fit for acceptance and need no repeated analysis: the test of waiting for started calls, the connection boundary in `ConnectionHandler`, `ShutdownTimeout`, the `DaemonProcesses` filter, the README. Both required notes of T0041 are closed. After the `PipeListener` fix it is enough to reread `PipeListener.AcceptAsync` and `ConnectionAcceptor` (a full repeated pass is not needed).

## CHANGES_REQUIRED

- [`src/GrayFactory.Mcp.Daemon/PipeListener.cs:52-57`](../../../../gray-factory-mcp/src/GrayFactory.Mcp.Daemon/PipeListener.cs) together with [`ConnectionAcceptor.cs:33-38`](../../../../gray-factory-mcp/src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs) — relates to the current change (T0042, recommendation 1).
  - Violated requirement. T0020 `Acceptance`: "The pipe is created with `FirstPipeInstance`"; the goal of T0020 and T0045 is exactly one daemon per pipe. The guarantee is given by the pipe name being occupied for the whole life of the daemon.
  - What is wrong. At `IOException` from `WaitForConnectionAsync` the code does `_listening = null` and disposes the instance (`PipeListener.cs:54-55`), and creates a new one only at the next `AcceptAsync` (line 46), that is after the `AcceptRetryDelay` pause of 1 s (`ConnectionAcceptor.cs:18,36`). A pipe instance lives while at least one handle is open; "an instance is deleted when the last handle is closed" ([CreateNamedPipe, Remarks](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-createnamedpipea)).
  - Conditions. (1) The accept failure happens when the listening instance is the only one, that is there are no live proxy connections: each connected client has its own instance, and while it is alive the name is occupied. This is the usual state of the daemon between sessions, when it waits out the idle threshold. (2) During the window someone creates the name anew: a proxy that came in the window gets "pipe not found" and per T0020 starts a candidate daemon, and its `PipeOptions.FirstPipeInstance` succeeds, since there are no instances (documentation: the `ERROR_ACCESS_DENIED` error relates to creating a following instance when one already exists). The candidate's start takes on the order of hundreds of milliseconds, the window is no less than a second. (3) After the pause the previous daemon calls `CreateInstance` without the flag. All instances of one name must match in type, number of instances and timeout (here they are the same: `MaxAllowedServerInstances`, `Byte`, `CurrentUserOnly`), so the creation will most likely pass, and one name will have instances of two processes. UNCHECKED: the scenario was not reproduced, and access to an instance of another process of the same user is derived from the documentation, not from a run.
  - Consequence. Clients connect to either of the two daemons; each has its own idle timer, call counter and state. Now this violates the invariant, at step 2 two daemons will write to one database.
  - Why this is done by this change. Before T0042 the listening instance was created right after accepting and always existed; an accept failure ended the whole process, and two live daemons could not arise. The window appeared with the handling of `IOException`.
  - What to do. The choice is CODER's: in `catch` first create the replacement (`_listening = CreateInstance(_pipeName, PipeOptions.None)`), and only then dispose the failed instance. If creating the replacement also throws `IOException` (255 instances are busy), the name is still held by other instances, this is acceptable. Or another scheme in which between "disposed" and "created" the name is not left without an instance. The pause stays.
  - Test: an accept failure cannot be reproduced without a seam for injection (CODER is right), so the fix is checked by reading. If the owner wants a test, a seam in `PipeListener` will be needed; I do not propose it without a separate decision.

## FACTS

### Inputs

- The reviewed change: the diff `RUNLOGS/T0045_20261214-0058_REVIEWER_review-fixes_diff.txt` (working copy `main` against `c6845e5`), read in full; the current versions of `ConnectionAcceptor.cs`, `ConnectionHandler.cs`, `PipeListener.cs`, `Program.cs`, `CallTracker.cs`, `DaemonServerOptions.cs`, `README.md` (lines 94-150) were reread in the working copy.
- T0042 ticket and report, T0041 report (`CHANGES_REQUIRED`, `Recommendations`), T0020 `Acceptance`.
- Log `RUNLOGS/T0042_20261214-0050_CODER_review-fixes_log.txt`: red runs of mutation 1 (5 of 5, lines 31-55), revert (line 58), mutation 2 (lines 86-96), total 33/33 (line 115). I did not run the build and tests myself (role prohibition).
- Documentation: [CreateNamedPipe](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-createnamedpipea) (`FILE_FLAG_FIRST_PIPE_INSTANCE`, requirements for identical instance parameters, instance deletion on closing the last handle); `dotnet/runtime` v10.0.0 `NamedPipeServerStream.Windows.cs` (`WaitForConnectionAsync`: success only for `ERROR_PIPE_CONNECTED`, other Win32 errors are turned into an exception through `Win32Marshal.GetExceptionForWin32Error`; `ERROR_NO_DATA` is not treated as success).
- Rules: `router.md`, `principles.md`, `rules/common.md`, `rules/reviewer.md`, `rules/review-csharp.md`, template `templates/review-report.md`.
- `git status --short` of the product before and after the review: `GrayFactory.Mcp.slnx`, `README.md`, two Probe files are modified; `src/GrayFactory.Mcp.Daemon/`, `src/GrayFactory.Mcp.Ipc/`, `src/GrayFactory.Mcp.Proxy/`, `tests/GrayFactory.Mcp.Daemon.Tests/` are untracked; branch `main`. The set is the same as before.

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Required No. 1 of T0041: test of waiting for started calls | `ConnectionAcceptorTests.cs:35-55`, `ConnectionAcceptor.cs:49`, T0042 log lines 31-58 | The test: `CallStarted`, `StopAsync` without awaiting, `probe` answers during the stop, the stop and connection are not finished, then `CallEnded`, the stop and `client.Completion` finish. No waiting on time, only a 30 s ceiling. The product was not changed for the test. Without `WhenNoCallsAsync` the connection is broken before the answer: red 5 of 5. The revert is confirmed | met |
| The test will fail if the defect returns (robustness) | the same | The failure depends on a race: the break (`CancelAsync` right after token cancellation) against a `probe` exchange over the pipe. There is no order guarantee, the estimate is 5 of 5 (UNCHECKED that it will be so under load). There should be no false failure on correct code: the order on correct code is set by `WhenNoCallsAsync`, not time | met, with a reservation |
| Required No. 2 of T0041: a connection exception is not lost | `ConnectionHandler.cs:23-70`, `ConnectionAcceptor.cs:40-41,51` | `try` outside `await using (connection)`, a last `catch (Exception)` with `LogError`. The `ServeAsync` task does not complete with an error, `RemoveAll` and `WhenAll` are safe. A connection close error also gets into the log. Cancellation by `cutToken`, `IOException`, `InvalidDataException` are handled by the previous branches above | met |
| The connection boundary test fails if the defect returns | `ConnectionAcceptorTests.cs:57-69`, log lines 86-96 | A disposed `MemoryStream` gives `ObjectDisposedException`; without the last `catch` the test is red, with it green. The entry level is not checked | met |
| `IOException` at accept: log entry, instance disposal, pause, continuation | `ConnectionAcceptor.cs:29-38`, `PipeListener.cs:44-60` | There is an Error entry; the failed instance is disposed (`DisposeAsync` is awaited); `_listening = null` and re-creation at the next `AcceptAsync`; the pause is a constant 1 s, a recurring error gives no more than one attempt and entry per second, and idle will stop the daemon by timer. A failure at creating the next instance after a successful accept (`PipeListener.cs:50`) drops an already connected client, the proxy will reconnect as on daemon loss. A failure of `CreateInstance` itself on line 46 outside `try` is also caught by the trap in `ConnectionAcceptor` | met, except the "one daemon" invariant |
| Cancellation during the pause and soft stop | `ConnectionAcceptor.cs:36,44-52` | `Task.Delay(..., timeProvider, stoppingToken)` throws `OperationCanceledException`, the previous outer `catch` with a condition on `stoppingToken` catches it; then `WhenNoCallsAsync`, `CancelAsync`, `WhenAll` as before. `Dispose` with `_listening == null` is safe (`PipeListener.cs:62`) | met |
| One daemon per pipe at accept failure | `PipeListener.cs:46,52-57`, `ConnectionAcceptor.cs:36` | A window without pipe instances on the only listening instance, see `CHANGES_REQUIRED` | not met |
| The original pipe acquisition is unchanged | `Program.cs:12-20`, `PipeListener.cs:24-37` | As before | met |
| `ShutdownTimeout` | `Program.cs:26-27`, `README.md:143-146` | `Configure<HostOptions>` with a value of 30 s equals the platform default, behavior does not change. The README names the ceiling and that a longer call is broken off at process exit. Not covered by a test, as CODER stated; for a configuration value this is acceptable | met |
| `DaemonProcesses.Running()` filter | `DaemonProcesses.cs:13-22,74-85` (by the diff), calls in `ProxyDaemonScenarioTests.cs:50,58,100,137`, `VersionReplacementTests.cs:23`, `DaemonProcesses.cs:31,64` | Comparison of `MainModule.FileName` with `<AppContext.BaseDirectory>\GrayFactory.Mcp.Daemon.exe` case-insensitively, the same way as `VersionReplacementTests`. All `Running()`/`IsRunning` calls work with daemons from the test directory; a new daemon from `NewerBuild` (another directory) is not counted through `Running()`. A process that disappeared or is inaccessible is counted neither as own nor foreign: for another user this is correct. `Process` objects are disposed | met |
| README texts | `README.md:96-98,143-148` | "Right after it has read its configuration and before it builds the host" matches `Program.cs:8-15` (`CreateApplicationBuilder` and configuration reading run before the acquisition, `Build()` after). The statement about closed stderr and log loss matches the conclusions of T0041. The 30 s limit is named | met |
| `TimeProvider` in `ConnectionAcceptor` | `ConnectionAcceptor.cs:14,36`, `Program.cs:29` | The standard `Task.Delay(TimeSpan, TimeProvider, CancellationToken)` overload, the type is already registered in DI and used in `CallTracker`; there are no new registrations. No test substitutes it (`ConnectionAcceptorTests.cs:17,75` pass `TimeProvider.System`); the pause path is not covered by a test | met (not justified by a test today, does not block) |
| Functionality beyond the task statement | the whole diff | None found. Side effects follow from the set fixes: logging of a connection close error (moving the `try`), nullable `_listening`, dropping a client at a failure to create the next instance | met |
| Prohibitions of `review-csharp.md` | diff | `Task.Delay` in the product goes through `TimeProvider`; tests have no `Thread.Sleep`/`Task.Delay`; no suppressions, packages, empty `catch`, `async void`, blocking calls; one type per file, types in a namespace; `Program.cs` is composition | met |
| Product code is not changed; `git status` as before | `git status --short` before and after | The same set | met |

### Recommendations

- `tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs:16,78` — the string `t0042-unit` in the pipe name and in `lab` contains a runtime ticket number that means nothing in the product repository (the rule about `RUNTIME_ROOT` contents is not violated, but the link is non-obvious). Replace with `acceptor-tests`. Benefit: the test is not tied to work history.
- `tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs:57-69` — the connection boundary test checks `ConnectionHandler`, but lies in the `ConnectionAcceptorTests` class and brings up the accept loop with a pipe only to get the handler from DI. If needed, move it into `ConnectionHandlerTests` and assemble the handler directly. Not urgent.
- `tests/GrayFactory.Mcp.Daemon.Tests/ConnectionAcceptorTests.cs:35-55` — the test's sensitivity to the defect returning relies on a race. If the stop order has to be touched again, the behavior "the break happens no earlier than the answer" can be strengthened by sending several `probe` calls during the stop; for this ticket 5 of 5 in the log is enough.
- `src/GrayFactory.Mcp.Daemon/ConnectionAcceptor.cs:14` — the `TimeProvider` parameter is justified only together with a test of the pause. Either a seam for an accept failure appears (a separate decision), or the parameter can be replaced by `Task.Delay(AcceptRetryDelay, stoppingToken)` with one parameter fewer. The owner decides.
- `README.md:97-98` — the line "or does anything else: a second daemon … All instances use …" is longer than 120 characters, the rest of the text is wrapped at 120. The wording "or does anything else" can be removed: it is superfluous after "right after it has read its configuration".
- From T0041 the following remain unaddressed as before (deliberately, outside T0042): the call-loss window on stop, line integrity in the proxy stdout, a pause for a crashing daemon in the proxy, greeting timeout, polling in `ProxyProcess`, log sink.

### FollowUp

- `CODER`: fix `PipeListener.AcceptAsync` per `CHANGES_REQUIRED` (the replacement is created before the failed instance is disposed), build, run the tests of `GrayFactory.Mcp.Daemon.Tests`, republish the daemon into `BUILD/daemon/`. The question this answers: whether the pipe name stays occupied at an accept failure.
- `REVIEWER`: after the fix, reread `PipeListener.cs` and `ConnectionAcceptor.cs`.
- `LEAD` / the owner: decide whether a test of the accept failure path is needed. It will require an error injection seam in `PipeListener`; without it the path is checked only by reading the code.
