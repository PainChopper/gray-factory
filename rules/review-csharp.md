# C# for REVIEWER

Below are the checks that the build does not perform. Each one names the [report](../templates/review-report.md) section where the finding goes.

## File structure

- If in the diff a file contains several top-level types or the file name does not match the type name (except `Program.cs` with top-level statements), state the file and the types in `CHANGES_REQUIRED`. Nested types do not count.
- If the diff contains a type, including `internal`, outside a namespace, state it in `CHANGES_REQUIRED`. The build catches only public types.
- If the diff adds to `Program.cs` logic beyond composition and startup (an external API client, a processing loop, response parsing), state it in `CHANGES_REQUIRED` and which type to move it to. Reading configuration, registering dependencies in DI and startup are acceptable contents of `Program.cs`.

## Resources

- If an object from a `using` statement or a `using` declaration is captured by a lambda, a deferred LINQ query, a task or an event subscription that may run after `Dispose`, state the location in `CHANGES_REQUIRED`. Name the execution path on which the object is used after disposal: who runs the deferred code and when. Do not raise the finding without a named path.

## HTTP

- If the diff creates an `HttpClient` in code that runs on every request, message or method call (including in a field or constructor of a type created on every call), state the location in `CHANGES_REQUIRED` and the path by which this code runs on every call: who calls it and how often. An instance created once at startup or obtained from `IHttpClientFactory` is not a violation.

## Diagnostics

- If the diff adds `#pragma warning disable`, `[SuppressMessage]`, `NoWarn`, a severity downgrade in `.editorconfig`, disabling of `Nullable` or `TreatWarningsAsErrors`, or a lowered `AnalysisLevel`, and the ticket does not explicitly allow it, state the location in `CHANGES_REQUIRED`.

## Abstractions

- If the diff adds an interface that has a single implementation and is not substituted in any test, or a custom delegate type instead of `Func`/`Action`, state it in `CHANGES_REQUIRED`. If such an interface existed before the diff, record the advice in `Recommendations`.
- If the diff adds a type or method that only forwards a call and performs no check, no transformation and no substitution in a test, state it in `CHANGES_REQUIRED`. If such a wrapper existed before the diff, record the advice in `Recommendations`.

## Dependencies

- If the diff passes `IServiceProvider` into a type or calls `GetService` or `GetRequiredService` outside `Program.cs`, calls `BuildServiceProvider` while registering dependencies, or disposes (`Dispose`, `using`) an object obtained from the container, state the location in `CHANGES_REQUIRED` and the consequence: a hidden dependency whose error shows up only when it is called; a second container with duplicate singleton instances; access to a disposed object on the next call. A single `BuildServiceProvider` after registration and `GetRequiredService` in `Program.cs` at startup are not a violation.

## Asynchrony

- If the diff adds `async void` outside an event handler, a task whose result nobody awaits, or blocking via `.Result`, `.Wait()`, `GetAwaiter().GetResult()`, state the location in `CHANGES_REQUIRED` and the consequence: which exception will be lost or where the thread will be blocked.

## Errors

- If the diff adds an empty `catch`, a return of `null` or `false` instead of an error without a reason in the ticket, or an exception wrapper without `InnerException`, state the location in `CHANGES_REQUIRED` and what error information is lost.

## Tests

- If a test in the diff checks private fields or methods through reflection, the internal state of an object or the order of internal calls rather than the result, what was sent out or what was written, state the test in `CHANGES_REQUIRED` and what observable behavior it should check instead.
- If the diff adds to production code a read of `DateTime.Now`, `DateTime.UtcNow`, `DateTimeOffset.Now` or `DateTimeOffset.UtcNow` instead of `TimeProvider`, or a test waits for real time via `Thread.Sleep` or `Task.Delay`, state the location in `CHANGES_REQUIRED`. For a test, name the consequence: a slow test suite or a result that depends on machine load.

## Secrets

- If the diff adds a token, password or key to code or to a file that goes into the repository, state the location in `CHANGES_REQUIRED`.
