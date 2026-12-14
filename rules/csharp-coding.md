# C# for CODER

Build the project before submitting. Fix build and analyzer errors in the code. Below are rules that the build does not check: follow them yourself. If neighboring code violates these rules, follow the rules, not the neighboring code.

## File structure

- Each type lives in its own file, and the file name matches the type name. Nested types stay inside their type. The only exception is `Program.cs` with top-level statements.
- Declare every type, including `internal` ones, in a namespace. The build catches only public types without a namespace.
- `Program.cs` is only the composition root: read the configuration, register dependencies in DI, run. Move external API clients, processing loops and response parsing into separate types.

## Resources

- Do not capture an object from a `using` statement or `using` declaration in a lambda, deferred LINQ query, task or event subscription that may run after `Dispose`. Materialize the result (`ToList()`, `await`) before leaving the `using` scope, or transfer ownership of the object.

## HTTP

- Create `HttpClient` once for the lifetime of the application and pass it to the types that need it, or get it from `IHttpClientFactory`. Do not create `HttpClient` for each request, message or method call, including in a field or constructor of a type that is created for each call: each instance opens its own connections, and frequent creation exhausts sockets.
- When an HTTP request fails, log the response status code if a response was received, and when handling `HttpRequestException`, log the failure category from `HttpRequestError`.

## Diagnostics

- Do not suppress diagnostics: no `#pragma warning disable`, `[SuppressMessage]`, `NoWarn`, lowering severity in `.editorconfig`, disabling `Nullable` or `TreatWarningsAsErrors`, or lowering `AnalysisLevel`, unless the ticket explicitly allows it. Fix the cause.

## Abstractions

- Add an interface only when there are two implementations or a test substitutes the dependency. For a single operation, use `Func`/`Action`, not an interface and not a custom delegate type.
- Do not add a type or method that only forwards a call further without logic of its own.

## Dependencies

- Get dependencies through the constructor. Do not pass `IServiceProvider` into types and do not call `GetService` or `GetRequiredService` outside `Program.cs`: the dependency is hidden, and a registration error shows up only at call time. Do not call `BuildServiceProvider` while registering dependencies: this creates a second container with its own singleton instances. Do not dispose an object obtained from the container: the container owns it.

## Asynchrony

- Do not write `async void` (except for event handlers) and do not start a task without awaiting its result. Do not block asynchronous code with `.Result`, `.Wait()` or `GetAwaiter().GetResult()`.

## Errors

- Do not swallow exceptions: no empty `catch`, no returning `null` or `false` instead of an error without the reason being stated in the ticket. When wrapping an exception, pass the original one as `InnerException`. When a caught exception means a failure and you handle it at this level, pass it to `ILogger` through the `exception` parameter to keep the cause of the failure in the log.

## Tests

- A test checks observable behavior: what the method returned, what was sent outside (an outgoing message, an HTTP request), what was written to storage. Do not check private fields and methods through reflection, the internal state of an object, or the order of internal calls, unless the order is part of the requirement.
- Code that depends on the current time receives a `TimeProvider` instead of reading `DateTime.Now`, `DateTime.UtcNow`, `DateTimeOffset.Now` or `DateTimeOffset.UtcNow`. In a test, substitute your own `TimeProvider` implementation and advance time with it, rather than waiting for real time through `Thread.Sleep` or `Task.Delay`.

## Secrets

- Do not write tokens, passwords or keys into code or into files that go into the repository. Read them from configuration or environment variables.
