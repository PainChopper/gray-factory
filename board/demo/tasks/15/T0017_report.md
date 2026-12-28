# `T0017` — A bind_lead stub with SQLite (P1, step 1)

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0017_20261212-1918_CODER_bind.md`

## Summary

- The `probe` server got the `Microsoft.Data.Sqlite` 11.0.1 dependency, the mandatory `--db <path>` argument, the `LeadBindingStore` store with the `LeadBindings` table (WAL, `busy_timeout` 5000 ms, a connection per call without a pool), the `bind_lead(name)` tool with statuses `bound` / `unchanged` / `conflict` and the `boundLead` field in the `probe` response.
- Release build: 0 errors, 0 warnings. Tests: 42 of 42 green (there were 27, 15 added). Three more runs in a row also 42 of 42.
- A deliberate overwrite on conflict (UPDATE with the previous `conflict` response) fails 2 tests: the tool conflict test and the concurrent single-hash binding test. After the rollback, 42 of 42 again.
- The EXE is republished to `runtime/BUILD/probe`. Without `--db`, with an empty `--db` and with `--db` in a non-existent directory, the process exits with code 2, writes a message to stderr, stdout is empty, the directory is not created.
- Beyond Checks, a stdio run of the published EXE was made with a synthetic `CLAUDE_CODE_SESSION_ID` and a temporary database. The native SQLite loads, and `bind_lead` gives `bound` → `unchanged` → `conflict`. After binding, `probe` returns `boundLead`.
- The multi-process check and the run in Claude Code were not carried out: per P1 this is TESTER's task (`UNCHECKED`).

## FAILED

- The first build after implementation failed with the CA2100 analyzer error: the text of `PRAGMA busy_timeout` was built by interpolation from a constant. I replaced it with a string constant, without suppressing the diagnostic. The build passed with 0 errors.
- The rollback of the deliberate breakage did not get into the build the first time. I restored the file with `Copy-Item` from a backup, the command kept the old modification time, and the incremental build skipped compilation. The tests repeated 2 failures. I updated the file's modification time and rebuilt: 42 of 42. Both steps are in the log.
- The first version snapshot via `Format-List` wrote formatting objects into the log instead of values. I repeated it as strings, and took the native SQLite version from a string inside `e_sqlite3.dll`.
- No edits outside the assignment's scope were made.

## BLOCKED

none

## OUT_OF_SCOPE

- Microsoft.Data.Sqlite itself retries a command on `SQLITE_BUSY` until `CommandTimeout`, 30 s by default. This adds to the native `busy_timeout` of 5000 ms, so under a long lock a call may wait longer than 5 s. The ticket requires only `busy_timeout`, I did not change `Default Timeout`. If a hard wait limit of about 5 s is needed, LEAD may add `Default Timeout=5` in the connection string to the ticket.

## IMPLEMENTED

- `Microsoft.Data.Sqlite` 11.0.1 — the latest stable version on nuget.org (checked against the version index). Its dependency group is declared for `net10.0`. Transitively pulled in: `Microsoft.Data.Sqlite.Core` 11.0.1, `SQLitePCLRaw.bundle_e_sqlite3` 3.0.5, `SQLitePCLRaw.core` 3.0.5, `SQLitePCLRaw.provider.e_sqlite3` 3.0.5, `SQLitePCLRaw.config.e_sqlite3` 3.0.5 and the native library package `SQLite` 3.53.4. The native SQLite in the publication is 3.53.4 (2026-07-24). This is not lower than 3.51.3, which T0003 names as the version with the WAL-reset fix. There are no other new packages, the test project was not changed.
- `--db <path>` is parsed in `Program.cs` next to `--lab`. With an empty or absent value the process writes `Missing or empty --db <path>. Usage: ...` and returns code 2. If the file's directory does not exist, it writes `The directory of --db does not exist: '<dir>'.` and also returns 2. Both checks fire before the transport is created. The server does not create directories, SQLite creates the file (`Mode=ReadWriteCreate`). The Usage string for `--lab` now mentions `--db` too.
- `LeadBindingStore.Open(path, TimeProvider)` turns on `PRAGMA journal_mode = WAL` and checks that the mode is really `wal`, otherwise throws an exception. Then `CREATE TABLE IF NOT EXISTS LeadBindings (SessionHash TEXT NOT NULL PRIMARY KEY, LeadName TEXT NOT NULL, BoundAt TEXT NOT NULL)` is executed. `NOT NULL` on the key was added because SQLite otherwise allows NULL in a text PK.
- Each connection is opened anew (`Pooling=false`) and immediately gets `PRAGMA busy_timeout = 5000`. The instance stores only the connection string and `TimeProvider`, there is no mutable state. The pool is turned off, because otherwise Microsoft.Data.Sqlite reuses native connections inside the process and keeps the file open.
- `Bind(hash, name)` works in one transaction `BeginTransaction(deferred: false)`, that is, `BEGIN IMMEDIATE`. The transaction reads the record by hash. If there is no record, `INSERT` and `bound`. A name match by ordinal gives `unchanged`, a different name — `conflict`. In both cases the record does not change and the transaction is rolled back. The response has `leadName` and `boundAt` from the table. `BoundAt` is stored as a UTC `DateTime` in format `O`, for example `2026-12-12T22:00:00.0000000Z`, the time is taken from `TimeProvider`. `Program.cs` passes `TimeProvider.System`.
- `BindLeadTool.BindLead(string name)` — the only model argument. If the process hash is not `present`, the tool throws `McpException` with text about `CLAUDE_CODE_SESSION_ID`. Then the name is trimmed with `Trim()`: a length of 0 or more than 64 also gives `McpException`. The SDK turns the exception into `isError: true` with the text `An error occurred invoking 'bind_lead': <message>`. The messages do not contain IDs and hashes.
- Typed response: `BindLeadResult(Status, LeadName, BoundAt)`. The statuses are set by the enum `LeadBindingStatus` with exactly three values. `bind_lead` annotations: `readOnlyHint=false`, `destructiveHint=false`, `idempotentHint=true`, `openWorldHint=false`.
- `probe`: a last parameter `BoundLead` was added to `ProbeResult`. `ProbeTool` receives the store and, with a `present` hash, reads the lead name through a separate connection, otherwise returns `null`. The other fields and `ReadOnly` did not change. A mention of the bound lead was added to the tool description.
- `ProbeServerOptions.Create(lab, claudeCodeSessionId, store)` registers two tools. There are no interfaces, the store is a concrete class.
- README describes `--db`, the store and schema, `bind_lead` with statuses and errors, `boundLead`, the launch command.
- Tests, all on a temporary database in `%TEMP%`, the file and `-wal`/`-shm` are deleted in `Dispose`:
  - `BindLeadToolTests` (11 tests through an in-memory client-server):
    - catalog: `bind_lead` has only the mandatory `name`;
    - refusal without a hash for `missing` and `invalid`, the table is empty;
    - `bound`: the table holds the SHA-256, not the raw ID, the trimmed name and the time `...Z`;
    - `unchanged`: after shifting the clock, `boundAt` is the previous one, the table did not change;
    - `conflict`: the response has the previous lead, `probe` shows the previous lead, the table did not change;
    - validation of an empty name, a name of spaces and a name of 65 characters: an error without ID and hash, the table is empty;
    - 64 characters with spaces around are accepted;
    - a new server on the same file sees the binding and gives `conflict`.
  - `LeadBindingStoreTests` (3 tests):
    - a new file in `wal` mode with an empty table;
    - two store instances on one file start simultaneously through a `Barrier` on separate threads. Ten rounds with a new hash in each: exactly one `bound` and one `conflict` with the winner's name, 10 records in the table;
    - eight instances bind different hashes simultaneously: all `bound`, all records in place, no lock exceptions.
  - `ProbeToolTests`:
    - a `boundLead` before-and-after-binding test was added (`null` → `lead-a`);
    - the catalog test now expects `bind_lead` and `probe`;
    - the previous tests were moved to a temporary database without changing the checks.
  - Helper types:
    - `TemporaryDatabase` reads table rows and journal mode;
    - `ManualTimeProvider` — a custom `TimeProvider` for the test, as `csharp-coding.md` requires;
    - `BindLeadAsync` and `BindLeadErrorAsync` were added to `ProbeServerHarness`, and `StartAsync` opens the store the same way as `Program.cs`.

## FACTS

### Delivered

- Published EXE: `runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe` (+ `Microsoft.Data.Sqlite.dll`, `SQLitePCLRaw.*.dll`, `runtimes/<rid>/native/e_sqlite3`).
- Log: [RUNLOGS/T0017_20261212-1922_CODER_bind_log.txt](../../../RUNLOGS/T0017_20261212-1922_CODER_bind_log.txt).

### Files

Paths below are given relative to `gray-factory-mcp/`. The current contents were compared with a snapshot taken before the work started. `AGENTS.md`, `.gitignore`, `GrayFactory.Mcp.slnx` and the test `.csproj` did not change.

- Created:
  - `src/GrayFactory.Mcp.Probe/LeadBindingStore.cs`
  - `src/GrayFactory.Mcp.Probe/BindLeadTool.cs`
  - `src/GrayFactory.Mcp.Probe/BindLeadResult.cs`
  - `src/GrayFactory.Mcp.Probe/LeadBindingStatus.cs`
  - `tests/GrayFactory.Mcp.Probe.Tests/BindLeadToolTests.cs`
  - `tests/GrayFactory.Mcp.Probe.Tests/LeadBindingStoreTests.cs`
  - `tests/GrayFactory.Mcp.Probe.Tests/TemporaryDatabase.cs`
  - `tests/GrayFactory.Mcp.Probe.Tests/ManualTimeProvider.cs`
- Changed:
  - `src/GrayFactory.Mcp.Probe/GrayFactory.Mcp.Probe.csproj` — PackageReference;
  - `src/GrayFactory.Mcp.Probe/Program.cs` — `--db`, store, Usage;
  - `src/GrayFactory.Mcp.Probe/ProbeResult.cs` — `BoundLead`;
  - `src/GrayFactory.Mcp.Probe/ProbeTool.cs` — store and `boundLead`;
  - `src/GrayFactory.Mcp.Probe/ProbeServerOptions.cs` — the second tool and the `store` parameter;
  - `tests/GrayFactory.Mcp.Probe.Tests/ProbeServerHarness.cs`;
  - `tests/GrayFactory.Mcp.Probe.Tests/ProbeToolTests.cs`;
  - `README.md`.
- Outside the product:
  - `runtime/BUILD/probe/` republished, `Microsoft.Data.Sqlite.dll`, `SQLitePCLRaw.*` and `runtimes/` added;
  - the SQLite packages went into `runtime/BUILD/nuget/packages`;
  - the log `RUNLOGS/T0017_20261212-1922_CODER_bind_log.txt` was created.
- The temporary test and stdio-run databases are deleted. After the runs there are no `gf-probe-test*` and `gf-probe-t17-smoke.db*` in `%TEMP%`.

### ChecksRun

Environment: SDK 10.0.405. `NUGET_PACKAGES` and `NUGET_HTTP_CACHE_PATH` point to `runtime/BUILD/nuget`. In all runs `CLAUDE_CODE_SESSION_ID` is removed from the process environment, and the stdio run gets the synthetic value `synthetic-t17-session`.

- Red phase: `dotnet build GrayFactory.Mcp.slnx -c Release` with the new tests and the package reference before the implementation gave 3 CS0246 errors (no `BindLeadResult` and other new types). This is the expected reason. As in T0012, the red phase is a compilation one.
- `dotnet build GrayFactory.Mcp.slnx -c Release` after implementation: first the CA2100 error (see FAILED), after the fix 0 errors and 0 warnings.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build`: Passed 42, Failed 0. Three more repeat runs also gave 42 of 42 each.
- Deliberate breakage: on conflict `UPDATE LeadBindings SET LeadName = $lead` with a commit, the response still `conflict` with the previous name. Result: Failed 2 of 42 — `BindLeadToolTests.BindLead_OtherName_IsConflictAndDoesNotOverwrite` and `LeadBindingStoreTests.Bind_SameHashFromTwoStoresAtOnce_OneBoundOneConflictAndOneRecord`, both with `Strings differ`. After the rollback and rebuild, 42 of 42.
- `dotnet publish src/GrayFactory.Mcp.Probe -c Release --self-contained false -o runtime/BUILD/probe`: code 0, EXE and DLL updated at 19:25.
- EXE launches with empty stdin:
  - `--lab t17`: code 2, stderr `Missing or empty --db <path>. Usage: GrayFactory.Mcp.Probe --lab <label> --db <path>`, stdout 0 bytes;
  - `--lab t17 --db ""`: the same;
  - `--lab t17 --db state-does-not-exist/A.db`: code 2, stderr `The directory of --db does not exist: 'state-does-not-exist'.`, stdout 0 bytes, the directory is absent before and after;
  - without `--lab`: code 2, the previous message about `--lab`.
- Stdio run of the published EXE: `--lab t17 --db %TEMP%/gf-probe-t17-smoke.db`, revision 2025-11-25. The full exchange is written to the log.
  - `tools/list` shows `probe` and `bind_lead`. The `inputSchema` of `bind_lead` contains only `name` in `required`. `outputSchema` contains `status` with enum `bound|unchanged|conflict`, `leadName` and `boundAt` (`date-time`). In the `outputSchema` of `probe`, `boundLead: string|null` was added, and it is in `required` as well.
  - Call sequence: `probe` (`boundLead: null`), `bind_lead(" lead-a ")` (`bound`, `lead-a`), `bind_lead("lead-a")` (`unchanged`, the same `boundAt`), `bind_lead("lead-b")` (`conflict`, `lead-a`), `bind_lead("   ")` (`isError`, validation text), `probe` (`boundLead: "lead-a"`).
  - The process exited with code 0, stderr is empty. After exit only the `.db` remained, without `-wal`/`-shm`. The file is deleted.
- Search over `src/*.cs` without `bin`/`obj`:
  - `Console.Out` and `Console.Write`: 0 matches;
  - network (`HttpClient|WebRequest|Socket|System.Net`): 0;
  - logger (`ILogger|LoggerFactory`): 0;
  - file APIs (`File.|FileStream|StreamWriter|Directory.Create`): 0;
  - `DateTime(Offset).(Utc)Now`: 0;
  - `GetEnvironmentVariable`: 1, `Program.cs:41`, `CLAUDE_CODE_SESSION_ID`.
- Diff cross-check: the list of changed files from the pre-work snapshot matches the list in `Files`. The modification time of `AGENTS.md` is 16:51, the file did not change.

## JUDGMENT

### IssuesAndRisks

- The schema is created at the startup of each process. A simultaneous first start of several processes on a new file (`PRAGMA journal_mode = WAL` + `CREATE TABLE IF NOT EXISTS`) is not checked: the test opens instances one by one. `busy_timeout` is set before the pragma, but it is `UNCHECKED` until the TESTER run.
- Concurrency was checked with several store instances in one process on separate connections without a pool. SQLite locks in this case work at the file level, as between processes. Checking in several processes on Windows remains TESTER's task (`UNCHECKED`).
- `boundAt` in the response is serialized by the SDK as `2026-12-12T22:27:03.1061907+00:00`, while in the table it is stored as `...Z`. Both forms are ISO 8601 UTC, but the strings differ.
- Lead names are compared by ordinal: `Lead-A` and `lead-a` are different leads, this would give `conflict`. Length is counted in UTF-16 code units, a surrogate pair is 2 characters. The ticket does not specify this.
- A corrupted or foreign file at `--db` (not a database, or a directory) gives an unhandled SQLite exception. Then the process exits with a non-zero code and a stack in stderr before the protocol starts. There is no separate message.
- A possible wait longer than 5 s under a lock — see OUT_OF_SCOPE.

### FollowUp

- `TESTER`:
  - a stdio run of several EXE processes on one file with synthetic hashes, including a simultaneous first start on a new file;
  - connecting `--db state/A.db` in `sandbox/A/.mcp.json`. The `state/` directory does not currently exist, and the server does not create it;
  - CLI runs per P1.
- `LEAD`: accept the report and decide whether `Default Timeout=5` is needed. Hand the code to the owner for review.
