# `T0044` — Set of Serilog packages for the daemon log

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0044_20261214-0058_ANALYST_serilog-packages.md`

## Summary

For writing `ILogger` to a file through Serilog two packages are enough: `Serilog.Extensions.Hosting` 10.0.0 (the bridge to Generic Host; pulls in `Serilog.Extensions.Logging` 10.0.0 and `Serilog` 4.4.2) and `Serilog.Sinks.File` 8.0.0. Version 10.0.0 was chosen because its `Microsoft.Extensions.*` dependencies with a lower bound of `>= 10.0.0` are compatible with the pinned `Microsoft.Extensions.Hosting` 10.0.16. The latest stable `Serilog.Extensions.Hosting` and `Serilog.Extensions.Logging` — 11.0.1 — pulls in `Microsoft.Extensions.*` 11.x packages and would require raising Hosting: this is a dependency change that the owner must approve separately.

The file sink can rotate by time (`rollingInterval`), rotate by size (`rollOnFileSizeLimit`, `fileSizeLimitBytes`) and limit the number of files (`retainedFileCountLimit`, 31 by default). The two streams can be separated into different files through a sub-logger `WriteTo.Logger` with a filter; the exact filter API is not confirmed (see below). JSON lines without an additional package are possible, but with the `Serilog.Formatting.Compact` package it is simpler; without it your own `ITextFormatter` is needed.

## FAILED

- The first request of the `Serilog.Extensions.Logging` page returned version 11.0.1 as the latest stable; the comparison with 10.x was done separately through the NuGet version list and the `10.0.0` page. No error remained in the conclusion.
- The NuGet page of `Serilog.Extensions.Hosting` 11.0.1 does not let the `.nuspec` be read directly; net10.0 dependencies were read from the page text ("same as above", including `Microsoft.Extensions.Hosting.Abstractions >= 11.0.0`). This is UNCHECKED until cross-checked with the `.nuspec`.
- The GitHub page `serilog/serilog-sinks-file` has no example of filtering by source; the given filter by `SourceContext` is UNCHECKED.

## BLOCKED

- none

## OUT_OF_SCOPE

- The README of `Serilog.Sinks.File` and `Serilog.Extensions.Hosting` say the repositories are archived, development is moved to `https://github.com/serilog/serilog`. For the owner this matters when choosing a version: `Serilog.Sinks.File` 8.0.0 is the latest stable version in NuGet, but no new line in a separate repository is visible. A check is needed before approval, UNCHECKED.
- The `Microsoft.Extensions.Logging.EventLog` package already comes with `Microsoft.Extensions.Hosting` 10.0.16 (see the `.nuspec` from `BUILD/nuget`, noted in review T0041). No new package is needed for the Windows event log; `Serilog.Sinks.EventLog` is only for reference.
- `Program.cs:23` has `builder.Logging.ClearProviders()`. When Serilog is attached this code changes; it is CODER's decision, not ANALYST's.

## CONCLUSIVE

### Question 1. Set of packages for Generic Host

The minimal set for the first step:

| Package | Version | License | Target platforms | Dependencies (confirmed) |
|---|---|---|---|---|
| `Serilog.Extensions.Hosting` | 10.0.0 (published 28.11.2025) | Apache-2.0 | netstandard2.0, netstandard2.1, net8.0, net9.0, net10.0, .NET Framework 4.6.2 | `Microsoft.Extensions.DependencyInjection.Abstractions >= 10.0.0`, `Microsoft.Extensions.Hosting.Abstractions >= 10.0.0`, `Microsoft.Extensions.Logging.Abstractions >= 10.0.0`, `Serilog >= 4.3.0`, `Serilog.Extensions.Logging >= 10.0.0` |
| `Serilog.Extensions.Logging` (transitively) | 10.0.0 (published 21.11.2025) | Apache-2.0 | net8.0, net9.0, net10.0, netstandard2.0/2.1, .NET Framework 4.6.2 | `Microsoft.Extensions.Logging >= 10.0.0`, `Serilog >= 4.2.0` |
| `Serilog` (transitively) | 4.4.2 (latest stable in the 4.4.x line) | Apache-2.0 | net6.0, net8.0, net9.0, net10.0 and others | net10.0 — no dependencies; netstandard2.0 and .NET Framework — `System.Diagnostics.DiagnosticSource >= 8.0.1`, `System.Threading.Channels >= 8.0.0` |
| `Serilog.Sinks.File` | 8.0.0 (latest stable) | Apache-2.0 | .NETStandard 2.0, .NET Framework 4.6.2/4.7.1, net6.0, net8.0, net9.0, net10.0 | `Serilog >= 4.4.2` |

For reference, not part of the minimal set:

| Package | Latest stable version | License | Dependencies |
|---|---|---|---|
| `Serilog.Extensions.Hosting` | 11.0.1 (04.12.2026) | Apache-2.0 | `Serilog.Extensions.Logging >= 11.0.1`, `Serilog >= 4.4.2`; `Microsoft.Extensions.*` 11.0.0 — for net10.0 UNCHECKED |
| `Serilog.Extensions.Logging` | 11.0.1 | Apache-2.0 | `Microsoft.Extensions.Logging >= 11.0.0`, `Serilog >= 4.4.2` |
| `Serilog.Sinks.EventLog` | 5.0.0 (10.12.2026) | Apache-2.0 | `Serilog >= 4.4.2`; `System.Diagnostics.EventLog >= 10.0.16` (for netstandard2.0 and net6.0+) |

Sources: the NuGet pages `https://www.nuget.org/packages/Serilog.Extensions.Hosting/10.0.0`, `https://www.nuget.org/packages/Serilog.Extensions.Logging/10.0.0`, `https://www.nuget.org/packages/Serilog`, `https://www.nuget.org/packages/Serilog.Sinks.File`, `https://www.nuget.org/packages/Serilog.Sinks.EventLog`; version lists `https://api.nuget.org/v3-flatcontainer/<id>/index.json` for `serilog.extensions.hosting`, `serilog.extensions.logging`, `serilog.sinks.file`, `serilog`. Repositories: `https://github.com/serilog/serilog` (folders `src/Serilog.Extensions.Hosting`, `src/Serilog.Extensions.Logging`, `src/Serilog.Sinks.File`, `src/Serilog.Sinks.EventLog`).

### Question 2. Bridge to ILogger and compatibility with .NET 10 and Hosting 10.0.16

- The bridge is `Serilog.Extensions.Hosting`. The package page shows `AddSerilog()` on the host builder and says the package routes framework messages through Serilog. There is no need to attach `Serilog.Extensions.Logging` separately: it is its direct dependency.
- Compatibility of 10.0.0 with the project: `Serilog.Extensions.Hosting` 10.0.0 requires `Microsoft.Extensions.* >= 10.0.0`; the pinned 10.0.16 satisfies this. The target platform `net10.0` is supported. `Serilog.Extensions.Logging` 10.0.0 is compatible the same way.
- Version 11.0.1 is incompatible with the current set without updating `Microsoft.Extensions.Hosting`: its dependencies are `Microsoft.Extensions.*` 11.0.0 packages. This is a change of dependencies; the owner approves it.

UNCHECKED: build and package restore were not run (role prohibition). Compatibility is derived from dependency declarations on the NuGet pages.

### Question 3. Capabilities of the file sink

From the README of `serilog/serilog-sinks-file`:

- Rotation by time: the `rollingInterval` parameter (for example, `RollingInterval.Day`) appends the period to the file name.
- Rotation by size: `rollOnFileSizeLimit: true` creates numbered files (`log_001.txt`); the size limit is `fileSizeLimitBytes`, 1 GB by default, `null` removes the limit.
- Limit on the number of files: `retainedFileCountLimit`, 31 by default, `null` removes the limit. There is also `retainedFileTimeLimit` — cleanup by age.
- Several processes: `shared: true` lets several processes write to one file; by default only one process writes to a file.

Behavior when writing from one process: by default one writer is allowed. The daemon is one per machine, so this usually holds. HYPOTHESIS: at version replacement the old daemon may still be writing when the new one has already started (review T0041 describes the replacement window). Then `shared: true` is needed, or files of different versions; I did not check the frequency and consequences, UNCHECKED.

### Question 4. Two streams into different files

The Serilog means is a sub-logger `WriteTo.Logger(...)` with a filter: the main logger writes diagnostics to one file, a sub-logger with a filter writes the call journal to another. The wiki page shows the form `WriteTo.Logger(lc => lc.Filter.ByIncludingOnly(...).WriteTo.File(...))`, but the filter arguments are omitted in the example. Which predicate singles out a stream (for example, by the `SourceContext` of the logger category or by an event property) is not confirmed by the pages: UNCHECKED. A practical option is a separate logger category for the call journal and a predicate on its name.

### Question 5. Whether a separate package is needed for JSON lines

- The file sink depends only on `Serilog` (confirmed). It has no ready JSON formatter, the README advises the `Serilog.Formatting.Compact` package (`CompactJsonFormatter`) for JSON.
- `Serilog.Formatting.Compact` 3.1.0 — Apache-2.0 license, dependency `Serilog >= 4.4.2`, target platforms include net10.0. This is a third package.
- Without a package your own `ITextFormatter` is possible, passed as the first argument of `WriteTo.File(...)`. UNCHECKED: that `ITextFormatter` is in the `Serilog` core and what its exact interface is — not confirmed from the wiki.

Since two packages solve the task of writing to a file, a third one is not proposed. If the owner prefers a ready JSON formatter, that is a separate decision.

## INCONCLUSIVE

- The exact API of the sub-logger predicate for separating streams (`Matching.FromSource` or an analog) — UNCHECKED.
- The exact intervals of `rollingInterval` (except `Day`) and the exact signature of `ITextFormatter` — UNCHECKED.
- The full dependencies of `Serilog.Extensions.Hosting` 11.0.1 for net10.0 from the `.nuspec` — UNCHECKED.
- Behavior of `shared: true` with two writers during version replacement — HYPOTHESIS, UNCHECKED.

## FACTS

### Delivered

- Minimal set: `Serilog.Extensions.Hosting` 10.0.0 and `Serilog.Sinks.File` 8.0.0; transitively `Serilog.Extensions.Logging` 10.0.0 and `Serilog` 4.4.2.
- A table of versions, licenses and dependencies — in section CONCLUSIVE, question 1.
- Answers to questions 2–5 — in CONCLUSIVE.

### ChecksRun

- NuGet version list through `api.nuget.org/v3-flatcontainer` for `serilog.extensions.hosting`: stable 10.0.0 (the highest 10.x) and 11.0.1 (the highest overall); 11.0.2 — dev only.
- Version list for `serilog.extensions.logging`: stable 10.0.0 and 11.0.1; 11.0.2 — dev only.
- Version list for `serilog.sinks.file`: the highest stable 8.0.0; 8.0.1 — dev only.
- Version list for `serilog`: the highest stable 4.4.2; 4.4.3 — dev only.
- NuGet pages: `Serilog.Extensions.Hosting/10.0.0`, `Serilog.Extensions.Logging/10.0.0`, `Serilog`, `Serilog.Sinks.File`, `Serilog.Extensions.Hosting`, `Serilog.Extensions.Logging`, `Serilog.Formatting.Compact`, `Serilog.Sinks.EventLog`.
- README and repository pages on GitHub: `serilog/serilog-sinks-file`, `serilog/serilog-extensions-hosting`, the wiki `Configuration-Basics`, `Structured-Data-in-Serilog`.
- `git -C gray-factory-mcp status --short`: `GrayFactory.Mcp.slnx`, `README.md`, `src/GrayFactory.Mcp.Probe/ProbeServerOptions.cs`, `src/GrayFactory.Mcp.Probe/ProbeTool.cs` are modified; `src/GrayFactory.Mcp.Daemon/`, `src/GrayFactory.Mcp.Ipc/`, `src/GrayFactory.Mcp.Proxy/`, `tests/GrayFactory.Mcp.Daemon.Tests/` are untracked. The set matches that described in review T0041; the product was not changed.

### EvidenceAndArtifacts

- `https://www.nuget.org/packages/Serilog.Extensions.Hosting/10.0.0` — version 10.0.0, dependencies by target platform, Apache-2.0 license.
- `https://www.nuget.org/packages/Serilog.Extensions.Logging/10.0.0` — dependencies `Microsoft.Extensions.Logging >= 10.0.0`, `Serilog >= 4.2.0`.
- `https://www.nuget.org/packages/Serilog.Sinks.File` — version 8.0.0, dependency `Serilog >= 4.4.2`, Apache-2.0 license.
- `https://github.com/serilog/serilog-sinks-file` — README: `rollingInterval`, `fileSizeLimitBytes`, `rollOnFileSizeLimit`, `retainedFileCountLimit`, `shared`; a JSON example with `Serilog.Formatting.Compact`.
- `https://www.nuget.org/packages/Serilog.Formatting.Compact` — version 3.1.0, dependency `Serilog >= 4.4.2`.
- `https://www.nuget.org/packages/Serilog.Sinks.EventLog` — version 5.0.0, dependencies `Serilog >= 4.4.2`, `System.Diagnostics.EventLog >= 10.0.16`.
- Source materials of the ticket: `PLANS/P2-model.md` (decision 33), `MAIL/REVIEWER/OUT/T0041_20261214-0036_REVIEWER_transport_report.md` (section "Daemon log", `Recommendations`), `src/GrayFactory.Mcp.Daemon/Program.cs` and `GrayFactory.Mcp.Daemon.csproj`.

## JUDGMENT

### LimitsOfAnalysis

- Build, package restore and running were not performed (role prohibition). Compatibility is derived from dependency declarations on the NuGet pages, not from the `.nuspec` and not from a real `dotnet restore`.
- The "latest stable" version is determined from the NuGet version lists as of 14.12.2026; when new stable versions appear the conclusion may become outdated.
- The sub-logger filter, the rotation intervals and the `ITextFormatter` interface are not confirmed: marked UNCHECKED.

### IssuesAndRisks

- Version 11.x of `Serilog.Extensions.*` will on an update require raising `Microsoft.Extensions.Hosting` from 10.0.16 to 11.x. This affects the whole daemon and needs a separate owner's decision.
- The package repositories are archived and moved to `serilog/serilog`. The risk that future fixes will come out only in the monorepo under a different package name is HYPOTHESIS.
- Two writers into one file at daemon version replacement — HYPOTHESIS; without `shared: true` file write errors are possible. Frequency unknown.
- A call journal in the same file as diagnostics would mix two formats. So stream separation is needed before approving the set, but the exact mechanism is UNCHECKED.

### FollowUp

- The owner: approve `Serilog.Extensions.Hosting` 10.0.0 and `Serilog.Sinks.File` 8.0.0 as the minimal set; if desired, move to the 11.x line separately, with an update of `Microsoft.Extensions.Hosting`.
- The owner: decide whether a ready JSON formatter (a third package `Serilog.Formatting.Compact`) or your own `ITextFormatter` without a package is needed.
- LEAD: if the set is approved, hand CODER a ticket to attach it; before it, check the UNCHECKED items (sub-logger predicate, the `ITextFormatter` interface, 11.x dependencies from the `.nuspec`) — for example, in a TESTER ticket or through a trial `dotnet restore` in `BUILD/`, if lead permits.
