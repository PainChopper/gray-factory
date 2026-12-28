# `T0050` — The core in the stdio server: task and ticket tools

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0050_20261214-0250_CODER_server-core.md`

## Summary

- The core is connected to `GrayFactory.Mcp.Server`: the server opens the database via `SqliteTrackingStore.Open` and `LeadBindingStore.Open` on one file, builds a `CommandRunner` and serves fourteen tools: `probe`, `bind_lead`, six reading and six mutating ones.
- The reads are extracted from `ITrackingStore` into `ITrackingReader`; the reading tools depend only on it, `ITrackingStore` goes only to `CommandRunner`.
- `MetaField*` are renamed to `SessionHash*`; product files have neither `MetaField` nor `gray-factory-probe`.
- Arguments: `--runtime-root` is required, `--db` defaults to `<runtime-root>/state.db`; an argument error and a database newer than the server give a message to stderr and code 2. Checked by launching a real process.
- The lock wait of `LeadBindingStore` is raised from 5 to 30 seconds.
- Release build: 0 errors, 0 warnings. Tests: server 40 (was 21), core 115, all green. I ran the server run three times in a row: stably green.
- Not checked: the 30-second timeout value itself is not confirmed by a test (see IssuesAndRisks).
- The `probe` catalog test in `ProbeToolTests` is changed in substance (the check of the two-name list is removed), see Files.

## FAILED

- Writing `Program.cs`: the first rewritten version (through the shell) and the earlier replacement of `MetaFieldReader` with `SessionHashReader` in this file were not saved; `git status` showed the file unchanged, the build failed on `MetaFieldReader`. I did not establish the cause: the other writes in the same call were saved. I rewrote the file with the write tool, a repeated check by build and `git status` confirmed the result. After that I cross-checked the other files against `git status`.
- The first test builds failed on analyzers (CA1849 synchronous SQLite calls in asynchronous tests, CA2100 SQL from a parameter, CA2000 an undisposed `TemporaryDatabase`, CA1305) and on two compilation errors. I fixed them in the test code: special methods `DropJournal` and `RecordAppliedScript` in `TemporaryDatabase`, without suppressions.

## BLOCKED

none

## OUT_OF_SCOPE

- `list_task_tickets` for a nonexistent task returns an empty list without a `NOT_FOUND` refusal: this is how `ITrackingReader.ListTicketsByTask` behaves, the task statement does not require a refusal. If a refusal is needed, LEAD's decision is required.

## IMPLEMENTED

- Read interface in the core: new `src/GrayFactory.Tracking/ITrackingReader.cs` with the six reads; `ITrackingStore : ITrackingReader` and adds only `Write`. The `SqliteTrackingStore` implementation and the core tests did not change.
- Type renaming: `SessionHash`, `SessionHashStatus`, `SessionHashReader` (files renamed by means of the file system). The shape of the `claudeCodeSessionId` field in the `probe` response did not change, the `probe` and `bind_lead` tests pass with the same expectations, except for the renamed types and the catalog list (see Files).
- Launch: `ServerArguments` (parsing `--runtime-root`, `--db`, the `state.db` default, folder checks) and `Program.cs` as the composition root; `DatabaseSchemaTooNewException` gives a message and code 2.
- `LeadBindingStore`: `DefaultTimeout = 30` in the connection string instead of `PRAGMA busy_timeout = 5000`, like in the core.
- Twelve tools:
  - `TrackingReadTools` (reading, depend on `ITrackingReader`): `show_ticket`, `list_tickets`, `search_tickets`, `list_task_tickets`, `show_task`, `list_tasks`.
  - `TrackingLeadTools` (mutating, depend on `CommandRunner`, the session hash and `LeadBindingStore`): `get_or_create_task`, `claim_task`, `change_task_state`, `get_or_create_ticket`, `commit_ticket`, `change_ticket_state`. The caller is read from the binding on every call; with no binding or hash — a call error pointing to `bind_lead`, the database is not touched. `CreatedInSessionId` is the session hash of the process.
  - Responses: `ToolResponse<TView>` (`record`, `rejectionCode`, `rejection`), `ListResponse<TView>` (`items`, ...), `IssuedTicketResponse` (record and `fileNamePrefix`); `TaskView` and `TicketView` write the role and state as the model's text, the ticket as `ticketId` of the form `T0049`. `ModelArguments` parses the role, states and ticket number; a wrong value — `INVALID_ARGUMENT` with the list of allowed ones. `DatabaseCalls` turns `SqliteException` into a call error (decision 32). There are no retries and no version substitution.
  - Registration in `ServerOptions`: `ServerInfo.Name = gray-factory-mcp`; the six reading ones and `probe` are marked `ReadOnly`, the description of each mutating one contains "For leads only.".
- Tests (`tests/GrayFactory.Mcp.Server.Tests`), 19 new:
  - `ToolCatalogTests` (2): exactly 14 names, the read-only flag, the server name, "For leads only.", required arguments.
  - `TrackingToolsTests` (6): the full lead scenario with reads and a check that the raw session identifier does not occur in responses; read refusals; task refusals (`EXTERNAL_ID_MISMATCH`, `VERSION_CONFLICT`, `INVALID_ARGUMENT`); ticket refusals (`ROLE_MISMATCH`, publication without a file, `VERSION_CONFLICT`, wrong form of the number); all six mutating tools without a binding and without a session hash; a database failure as a call error.
  - `SharedDatabaseTests` (4): both storages in any order on a new and an existing file, simultaneous opening from eight threads, two servers of one database with different leads claim one task five times in a row (one success, one `VERSION_CONFLICT`, the task has the winner's lead).
  - `ServerStartupTests` (6 cases): a real server process; the `state.db` default, an explicit `--db`, a missing or nonexistent `--runtime-root` (code 2), a database newer than the server (code 2).
- `README.md`: launch, all fourteen tools, storage, timeout.

## FACTS

### Delivered

- The working copy with changes per the task statement, without commits and without the index.
- Build and test log: `RUNLOGS/T0050_20261214-0250_CODER_server-core_log.txt`.

### Files

Paths relative to `../gray-factory-mcp/`.

- Changed: `README.md`; `src/GrayFactory.Tracking/ITrackingStore.cs` (inherits `ITrackingReader`, `Write` remains); `src/GrayFactory.Mcp.Server/{BindLeadTool,ProbeResult,ProbeTool,LeadBindingStore,ServerOptions,Program}.cs`, `GrayFactory.Mcp.Server.csproj` (two project references, packages did not change); `tests/GrayFactory.Mcp.Server.Tests/{ServerHarness,TemporaryDatabase,ProbeToolTests}.cs`.
- `ProbeToolTests.cs`: besides the type renaming, the catalog test is renamed to `Catalog_ProbeIsReadOnlyClosedWorldWithoutInputProperties` and the check of the two-name list is removed from it (the list is now checked by `ToolCatalogTests`). The other expectations of the former tests did not change.
- `ServerHarness.cs`: opens both storages and `CommandRunner`, a tool call and recording of response texts are added. `TemporaryDatabase.cs`: optional path, `DropJournal`, `RecordAppliedScript`.
- Created: `src/GrayFactory.Tracking/ITrackingReader.cs`; in `src/GrayFactory.Mcp.Server/`: `DatabaseCalls`, `IssuedTicketResponse`, `ListResponse`, `ModelArguments`, `ServerArguments`, `SessionHash`, `SessionHashReader`, `SessionHashStatus`, `TaskView`, `TicketView`, `ToolResponse`, `TrackingLeadTools`, `TrackingReadTools`; in tests: `ServerStartupTests`, `SharedDatabaseTests`, `TemporaryRuntimeRoot`, `ToolCatalogTests`, `TrackingToolsTests`.
- Deleted (renamed): `MetaField.cs`, `MetaFieldReader.cs`, `MetaFieldStatus.cs`.
- `GrayFactory.Tracking.Sqlite` and `GrayFactory.Tracking.Tests` were not changed.

### ChecksRun

- `dotnet build GrayFactory.Mcp.slnx -c Release` (SDK 10.0.405, `NUGET_PACKAGES=BUILD/nuget`) → 0 errors, 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release` → server 40/40, core 115/115; this is the last entry of the log. I ran the server tests separately three more times: 40/40.
- A search for `Task.Delay` and `Thread.Sleep` in the server tests → nothing found.
- A search for `MetaField` and `gray-factory-probe` in the product's `.cs`, `.md`, `.csproj`, `.slnx` → nothing found.
- A search for `#pragma warning disable`, `NoWarn`, `SuppressMessage` in the server code and its tests → nothing found; `git diff` has no lines with `PackageReference`.
- `git status --short -uall`: only paths from `WriteAllowlist` are touched; `git diff --cached` is empty.
- I did not run a "the test catches a violation" check by code mutation: the test expectations are direct (names, codes, versions, the winner's lead).

## JUDGMENT

### IssuesAndRisks

- UNCHECKED: the 30-second lock wait of `LeadBindingStore` is checked only by the code and by consistency with the core (`DefaultTimeout`); I did not write a test holding the lock for 30 seconds. The `busy_timeout` in SQL itself is removed: the wait is provided by the provider retrying the command, as in the core.
- The tests with a process launch `dotnet GrayFactory.Mcp.Server.dll` from the test folder and require `dotnet` in `PATH`.
- The "lead or assignee" checks, `LEAD_REQUIRED`, the hook and the call journal were not done, as the task statement says: a mutating tool is now available to any session with a binding via `bind_lead`.
- For `list_*` and `search_tickets` an argument refusal is returned as an ordinary response with empty `items`, not as a call error; the task statement does not set the shape for lists, the choice is mine.

### FollowUp

- LEAD: review of the implementation (`REVIEWER`) and step 3 of plan P3 (roles and the call journal).
- LEAD: decide whether `NOT_FOUND` is needed for `list_task_tickets` on a nonexistent task.
