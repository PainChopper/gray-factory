# `T0051` — Review of connecting the core to the server (T0050)

Role: `REVIEWER`
Task:
SourceTicket: `MAIL/REVIEWER/IN/T0051_20261214-0618_REVIEWER_server-core.md`

## Summary

The whole difference of the working copy `../gray-factory-mcp/` from commit `b6a9d7c` (15 changed and 19 new files) was checked against the T0050 task statement, the CODER report, the build log and the P2-model decisions. Verdict: `CHANGES_REQUIRED`, three required fixes.

- Required fix 1: `--db` with an empty value, without a value or written as `--db=<path>` is silently replaced with the default path `<runtime-root>/state.db`. Before T0050 an empty `--db` gave an error and code 2.
- Required fix 2: `bind_lead` and `probe` access the database without the `DatabaseCalls` wrapper. A database failure or a lock timeout in them reaches the client as the generic SDK text, not as a clear call error (decision 32).
- Required fix 3: the test "two servers claim one task" also passes with sequential calls, that is, it does not prove the simultaneity that `Acceptance` requires.

The rest conforms to the task statement, and on eight of the nine questions there are no deviations.
- The caller's name is read from the binding on every mutating call; there is no path without a binding or with someone else's name.
- The raw session identifier cannot get into responses and errors.
- The reading tools depend only on `ITrackingReader`; there is no writing into the core tables past `CommandRunner`.
- The binding table does not break the core schema cross-check, the opening order does not matter.
- Core refusals reach the client undistorted, with the current record.

The build and tests were not run (prohibited by the role rules); the CODER log was used: 0 warnings, server 40/40, core 115/115, the last entry of the log is a full green run.

Significant recommendations:
- Null values of string arguments (`null` in JSON) give the generic SDK text instead of `INVALID_ARGUMENT` (HYPOTHESIS).
- A failure at launch other than `DatabaseSchemaTooNewException` (a file that is not an SQLite database, a folder instead of a file) crashes with a trace and a code other than 2.
- There is no test of a real process with the protocol: the composition of `Program.cs` is not checked, `ServerHarness` duplicates it with a copy.
- Process tests are without a timeout and without terminating the process.
- README and tool descriptions have no list of refusal codes, and the meaning of "empty `items` with a code" is not explained.

Limitation of the review: the SDK behavior (McpException reaches the client, other exceptions are replaced with a generic text) and the provider's retrying of a busy lock are taken from the documentation and existing tests, not from a run.

A note already decided by the owner and not counted as a fix: `list_task_tickets` for a nonexistent task returns an empty list (decision 49, a separate ticket).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- `src/GrayFactory.Tracking/ModelNames.cs:60-67`: `ParseTaskState`, `ParseTicketState` and `ParseTicketRole` have no `TryParse`, and the server parses arguments through `catch (FormatException)` (`ModelArguments.cs:44-55`). An exception as control flow on every wrong input. Proposal: add `TryParse*` to the core in a separate ticket, the server will get simpler.
- `src/GrayFactory.Tracking/TicketRecord.cs:42` formats the ticket number as `T` and four digits, while the parsing lives on the server side (`ModelArguments.cs:10,24`). The format is written in two places. Proposal: move the parsing into the core next to `FormatTicketId`.
- The `INVALID_TRANSITION` messages (`ChangeTaskState.cs:35-37`, `ChangeTicketState.cs:49-51`) do not name the allowed transitions. An agent that called `change_task_state` will learn them neither from the tool description nor from the refusal. Proposal: add the allowed target states to the refusal explanation.
- The `LeadBindings` table is created by `CREATE TABLE IF NOT EXISTS` in `LeadBindingStore.cs:49-57`, outside the DbUp scripts. The binding schema is not versioned, and a future core script with the same table name will collide with it (HYPOTHESIS, there is no such script now). Proposal: at the next schema change decide whose schema file this is.
- `bind_lead` accepts any name from any session, including the name of another session's lead: the conflict is checked only by hash. This is a consequence of decision 9 and step 3 of plan P3, not a note on T0050.

## APPROVED

I do not confirm: the three required fixes below do not allow accepting the change as is. The rest of the change (the read interface, the `SessionHash*` renaming, the twelve tools, the response shape, the caller binding, opening two storages on one file, README) is accepted without notes and after the fixes does not require a repeated review if the fixes do not touch it.

## CHANGES_REQUIRED

- Launch: `--db` is silently replaced with the default value. Related to the current change.
  - Place: `src/GrayFactory.Mcp.Server/ServerArguments.cs:40-42` (an empty value gives the default path) and `:55-66` (`ValueOf` walks indexes up to `args.Length - 1`, there is no value without a pair).
  - Scenarios:
    - `--runtime-root R --db ""` gives `R/state.db`;
    - `--runtime-root R --db` (no value) gives `R/state.db`;
    - `--runtime-root R --db=D:/x.db` gives `R/state.db`, the option with `=` is not recognized;
    - `--runtime-root R --database D:/x.db` gives the same.
  - Consequences: before T0050 an empty `--db` ended with code 2 (`b6a9d7c`, `Program.cs`: "Missing or empty --db"), and the task statement requires "argument error, as now". Now `--db` is optional, so a typo in `.mcp.json` gives no error. Each session opens its own `state.db` database in `RUNTIME_ROOT`, not the shared one. Two leads do not see each other's tasks and claim one task without a refusal.
  - Correction: an option written without a value or with an empty value, and an unknown option (an argument starting with `--` that is not in the list) return an error from `TryParse` with `Usage` and code 2. The default value is substituted only when `--db` is not specified at all. Add the cases `--db ""` and `--db` without a value to `ServerStartupTests`.
  - Note on the standard means: the argument parsing is homemade, `System.CommandLine` would replace it, and when parsing options it reports a missing value and an unknown option itself. It cannot be used: the task statement prohibits new packages, so strictness is needed in the homemade parsing.

- Database accesses in `bind_lead` and `probe` without the decision 32 wrapper. Related to the current change: `DatabaseCalls` appeared in it, while the former tools were left without it.
  - Place: `src/GrayFactory.Mcp.Server/BindLeadTool.cs:27` (`store.Bind`) and `src/GrayFactory.Mcp.Server/ProbeTool.cs:15` (`store.FindLeadName`).
  - Scenario: another process holds the lock longer than 30 seconds, the database file is unavailable or damaged. `SqliteException` is not an `McpException`, and the SDK replaces it with the generic text `An error occurred invoking 'bind_lead'.` (HYPOTHESIS: SDK behavior from the statement of question 4; indirect confirmation — `LeadTool_DatabaseFailure_IsToolError...` checks that the `McpException` text reaches the client). The same call in `RequireLead` is wrapped (`TrackingLeadTools.cs:107`), so one and the same failure reads differently.
  - Consequences: `bind_lead` is the lead's first call. On a lock the agent gets a nameless refusal and does not know that the database refused, although the task statement in "Tool rules" requires: "A storage exception becomes a call error (decision 32)".
  - Correction: wrap both accesses in `DatabaseCalls.Run`. The same `internal` class, in the same assembly. The successful responses of both tools do not change, so the condition "without a change in behavior" is preserved. Add a test: a database failure on `bind_lead` gives a call error with the text `The tracking database failed the call`. If LEAD believes that "without a change in behavior" forbids this too, it is a question for the owner, but decision 32 remains unfulfilled for two tools.

- The two-server test does not check simultaneity. Related to the current change, this is an `Acceptance` condition: "claim one task at the same time… Fixed by a test".
  - Place: `tests/GrayFactory.Mcp.Server.Tests/SharedDatabaseTests.cs:47-70`.
  - Scenario: `Task.WhenAll` launches two calls, but nothing makes both wait for the lock at the same time. If the first `claim_task` completes before the second starts, the second will get `VERSION_CONFLICT`, because its `expectedVersion` is outdated. All the test's assertions (one success, one `VERSION_CONFLICT`, the winner's lead) also hold with sequential execution.
  - Consequences: if writing stops being serialized (for example, `BeginTransaction(deferred: true)`), the test will notice it only on an accidental overlap. Five rounds raise the probability of overlap but do not guarantee it.
  - Correction: bring both calls to one point before the write, for example wrap `ITrackingStore` in a test decorator whose `Write` waits on `Barrier(2)` and only then calls the real `Write`. `ServerHarness.StartAsync` accepts a storage, the decorator is substituted without editing the product. Or rename the test and drop the word "simultaneously", if LEAD considers the check at the core level (`ConcurrencyTests`) sufficient; this is a decision for LEAD.

## FACTS

### Inputs

- The change: the working copy `../gray-factory-mcp/` against commit `b6a9d7c`, without a commit and the index. `git diff b6a9d7c`, `git status --short -uall` and reading the new files in full (`ServerArguments`, `Program`, `ServerOptions`, `TrackingLeadTools`, `TrackingReadTools`, `ModelArguments`, `DatabaseCalls`, `ToolResponse`, `ListResponse`, `IssuedTicketResponse`, `TaskView`, `TicketView`, `SessionHash*`, `ITrackingReader`, six new test files and the changed `ServerHarness`, `TemporaryDatabase`, `ProbeToolTests`).
- The core was read as a reference: `CommandRunner`, `SqliteTrackingStore`, `GetOrCreateTicket`, `CommitTicket`, `ChangeTicketState`, `ModelNames`, `TicketFileName`, `TaskChange`, `SqliteTrackingTransaction`, `0001_CreateSchema.sql`, the `SchemaDeploymentTests` tests.
- `MAIL/CODER/IN/T0050_...md`, `MAIL/CODER/OUT/T0050_..._report.md`, `RUNLOGS/T0050_20261214-0250_CODER_server-core_log.txt` (34 lines: build 0 warnings, core 115, server 40, `exit=0`; the last entry is a test run), `PLANS/P3.md` step 2, `PLANS/P2-model.md` decisions 3, 9, 12, 14, 19, 20, 25–27, 32, 39, 47–49.
- Documentation: `https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/database-errors` (the provider retries a busy or locked command until the command timeout expires; by default 30 seconds; `DefaultTimeout` also applies to implicit commands such as `BeginTransaction`), `.../connection-strings` (`Default Timeout`, by default 30).
- Check of the repository state: `git -C ../gray-factory-mcp status --short -uall` before and after the review gives the same output (34 lines, cross-checked with `diff`), `git diff --cached --name-only` is empty.
- Product code, tickets and reports of other roles were not changed; only this report was written.

## JUDGMENT

### QuestionAnswers

1. Conformance to `Inputs` and `Acceptance`, anything extra.
   - All eleven `Acceptance` items are met, except "at the same time" in the item about two servers (fix 3) and "code 2 as now" for an empty `--db` (fix 1); see the matrix.
   - There is no extra behavior. The `Idempotent`/`Destructive` annotations in `ServerOptions.cs:104-127` were not required by the task statement; this is metadata without behavior, modeled on `bind_lead`, I do not count it as a note.
   - The types `ToolResponse`, `ListResponse`, `IssuedTicketResponse`, `TaskView`, `TicketView`, `ModelArguments`, `DatabaseCalls`, `ServerArguments` are needed by the requirements: response shape, text of roles and states, `T0049`, call error, `Program.cs` as composition only (`review-csharp.md`, section "File structure"). I found no mechanism without which all requirements would be met.
   - `ITrackingReader` in the server is not substituted in a test directly and has one implementation (`SqliteTrackingStore`). The "interface with one implementation" rule is not violated: `Acceptance` and the accepted T0047 recommendation require it, and `StoreStub` (`StoreContractViolationTests.cs:57`) implements `ITrackingStore`, and therefore this interface too.
   - The test `Catalog_ProbeIsReadOnly...` in `ProbeToolTests.cs:15-20` is changed in substance: the check of the two-name list is removed, it moved to `ToolCatalogTests`. Disclosed in the CODER report, there is no discrepancy with the task statement, because the catalog grew.

2. The caller's name.
   - The binding is read on every mutating call: `TrackingLeadTools.cs:98-109` (`RequireLead` calls `bindings.FindLeadName(sessionHash.Sha256!)` without a cache; the class stores only `sessionHash`).
   - All six methods get the name only through `RequireLead`: `:19` and `:24` through `RunTask` (`:89-90`), `:31`, `:45`, `:61`, `:78`. The tools have no `caller` parameter, a command without a bound lead or with a name set by the client is impossible.
   - The binding does not change (`LeadBindingStore.Bind` does not overwrite), so there is no race between reading the name and the command.
   - Test: `TrackingToolsTests.cs:144-169` (both cases without a binding: no hash and no record), scenario `:22-67`. There is no test "bound after the first refusal, the same call passed": see recommendation 5.
   - A name can be chosen by oneself via `bind_lead` (OUT_OF_SCOPE), these are decision 9 and step 3.

3. The raw session identifier.
   - It is read once (`Program.cs:25`), turned into a hash by `SessionHashReader.Classify` (`SessionHashReader.cs:10-24`) and stored nowhere. Only `sessionHash.Sha256` gets into `GetOrCreateTicket` (`TrackingLeadTools.cs:51`).
   - The tool's error texts are static (`TrackingLeadTools.cs:102-108`) or contain `SqliteException.Message` (`DatabaseCalls.cs:17`). The SQLite message contains a code and the name of a constraint or table, but not parameter values (UNCHECKED: checked by the schema error types, not by a run).
   - A core refusal echoing the value (`GetOrCreateTicket.cs:37-39`) outputs the hash, not the raw value, and is unreachable: the hash always passes the format check.
   - Test: `TrackingToolsTests.cs:66` and `:168` check that no response and no error message contains the raw string; only the full value is checked, not its part.
   - The hash is visible in `createdInSessionId` to every reader: this is decision 19.

4. Database errors.
   - All six reading tools, `RequireLead` and `runner.Execute` are wrapped in `DatabaseCalls.Run`: `TrackingReadTools.cs:18, 34, 45, 50, 55, 69`, `TrackingLeadTools.cs:52, 95, 107`. `McpException` is created with an `InnerException` (`DatabaseCalls.cs:17`).
   - `BindLeadTool.cs:27` and `ProbeTool.cs:15` are not wrapped: see fix 2. There is a failure test only for a lead write (`TrackingToolsTests.cs:171-182`, `DropJournal`); there is no test for reads and for reading the binding.
   - Other exceptions that the SDK will replace with a generic text: a null string value in `role`, `newState`, `state` gives an `ArgumentNullException` from `FrozenDictionary.TryGetValue(null)` (`ModelNames.cs:60-67`, `ModelArguments.cs:44-55`, only `FormatException` is caught), a null `ticket` gives a `NullReferenceException` on `text.Length` (`ModelArguments.cs:24`) (HYPOTHESIS: the SDK does not check the input schema and `null` is not cut off; not checked by a run). The server does not crash in this case: the error goes into the call response.
   - Other core exceptions on writing (`InvalidOperationException` from `TaskChange.cs:23`, `TicketChange.cs:28`) mean a violation of the storage contract and are unreachable under `BEGIN IMMEDIATE`.
   - A core refusal reaches undistorted: `ToolResponse.From` and `IssuedTicketResponse.From` carry over the code, explanation and record as is (`ToolResponse.cs:18-20`, `IssuedTicketResponse.cs:15-20`). Tests: `TrackingToolsTests.cs:93-142` for `VERSION_CONFLICT`, `ROLE_MISMATCH`, `EXTERNAL_ID_MISMATCH` and publication without a file, the current record is cross-checked everywhere. The server's own refusals (`INVALID_ARGUMENT` at parsing) carry no record; the core did not read a record for such arguments, so "when the core returned it" is observed.

5. Writing past the core.
   - The reading tools get only `ITrackingReader` (`TrackingReadTools.cs:8`, `ServerOptions.cs:11`). `ITrackingStore` goes only to `CommandRunner` (`Program.cs:24`).
   - A search for `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ExecuteNonQuery` over `src/GrayFactory.Mcp.Server/*.cs`: the only write is `LeadBindingStore.cs:49-57, 90-94` into its own `LeadBindings` table. The server does not write into core tables.
   - Direct writing in tests (`TemporaryDatabase.DropJournal` and `RecordAppliedScript`) is needed to model a failure and a newer server, it does no harm.

6. Two storages on one file.
   - Order in `Program.cs:15, 23`: first `SqliteTrackingStore.Open` (`BEGIN IMMEDIATE`, schema, then WAL: `SqliteTrackingStore.cs:55-58, 147-192`), then `LeadBindingStore.Open` (WAL, `CREATE TABLE IF NOT EXISTS`). Both open a connection without a pool with a 30-second timeout.
   - Several servers on a new file: the core deployment goes under `BEGIN IMMEDIATE`, the second one waits for the lock and finds nothing to apply (`SqliteTrackingStore.cs:142-177`; core test `SchemaDeploymentTests.cs:43-50`). Switching to WAL and `CREATE TABLE IF NOT EXISTS` are idempotent, the provider retries a busy lock until the timeout (documentation above). Server test `SharedDatabaseTests.cs:28-44`: eight threads with a `Barrier` open both storages, the order alternates. There are no processes in the test; by the owner's decision (P3, step 2) connections of one process are considered equal to processes. The inter-process check is UNCHECKED, the owner's decision.
   - Any order on a new and an existing file: `SharedDatabaseTests.cs:12-25` (both orders on a new file and the reverse one on an existing file, then both sides work, mode `wal`).
   - The binding table does not break the core cross-check: `GetExecutedButNotDiscoveredScripts` reads the DbUp journal, not the list of tables (`SqliteTrackingStore.cs:162-166`), `0001_CreateSchema.sql` neither creates nor checks `LeadBindings`. The "bindings first" order test confirms this.
   - Replacing `PRAGMA busy_timeout = 5000` with `DefaultTimeout = 30` (`LeadBindingStore.cs:36`): the provider itself retries the command for up to 30 seconds, this is the default anyway (documentation), the value is written explicitly for consistency with the core. The timeout value is not checked by a test (disclosed by CODER and in the ticket's `Inputs`).

7. Argument parsing and launch.
   - Ticket number: exactly `T` and four ASCII digits (`ModelArguments.cs:24`); `T0000` parses and gives `NOT_FOUND`, `t0049`, `49`, `T49` — `INVALID_ARGUMENT` (`TrackingToolsTests.cs:75, 129`). Roles and states: exact case match, the list of allowed values in the refusal (`:86, 88`). Ticket path: the core checks the prefix, a slug without separators and spaces, the existence of the file (`TicketFileName.cs:28-38`, `CommitTicket.cs:45-61`), there is no escaping the root.
   - Null strings in arguments: see question 4 and recommendation 1.
   - Numeric arguments: zero and negative numbers give `NOT_FOUND`, an outdated version — `VERSION_CONFLICT`; values outside `int` are cut off by the SDK (UNCHECKED).
   - Launch: `ServerArguments.cs:23-52` — `--runtime-root` is required and must be a folder; an error gives a message and code 2 (`Program.cs:6-10`). Several occurrences of an option: the last one wins, silently. Fix 1 — `--db` empty, without a value, `--db=`, unknown options.
   - Database newer than the server: code 2 with a message (`Program.cs:17-21`, test `ServerStartupTests.cs:52-63`).
   - A crash at launch outside the list: `--db` pointing to a folder, a file that is not an SQLite database or a folder without write permission give a `SqliteException` from `SqliteTrackingStore.Open` or `LeadBindingStore.Open` (`Program.cs:15, 23`), an unhandled failure with a trace and a process code not equal to 2. The task statement does not require this; see recommendation 2.
   - stdout is not polluted: `Program.cs` writes only to `Console.Error`, DbUp works with `LogToNowhere` (`SqliteTrackingStore.cs:159`).

8. Tests.
   - The `Acceptance` conditions are proven: catalog (`ToolCatalogTests.cs:18-37`), launch and codes (`ServerStartupTests.cs:14-63`), scenario (`TrackingToolsTests.cs:22-67`), without a binding (`:144-169`), refusals (`:93-142`), hash (`:37, 66`), `probe` and `bind_lead` (`ProbeToolTests.cs`, `BindLeadToolTests.cs` without changes to expectations). A search for `Task.Delay`, `Thread.Sleep`, `DateTime.Now`, `UtcNow`, suppressions in `src/GrayFactory.Mcp.Server` and the server tests found nothing (a `grep` search, repeated by me).
   - Could pass falsely: the two-server test (fix 3). The "nothing was saved" check in `:166-167` looks only at the list of tasks in state `NEW` and a search by the title `Ticket`; for `claim_task` and `commit_ticket` in an empty database there is nothing to write anyway, so the check is weak but gives no false conclusions. The raw identifier check looks only for the full value.
   - Tests with a real process (`ServerStartupTests.cs:65-86`): `WaitForExitAsync()` without a timeout and cancellation, `Process` is released via `using` but not terminated. If the server stops closing on a closed stdin, the run will hang and the process will remain. `dotnet` must be in `PATH` (disclosed by CODER); on a run from an IDE without `PATH` the test will fail, not pass falsely. The process inherits the environment, `CLAUDE_CODE_SESSION_ID` does not affect what is checked. A fix is not required: recommendation 3.
   - The composition of `Program.cs` is not checked by the process tests: they close stdin right away and do not start the protocol. `ServerHarness.cs:40-43` repeats the composition as a copy, and a divergence from `Program.cs:15-26` (for example, the order or `runtimeRoot`) is not caught by the tests; LEAD cross-checked `Program.cs` by hand.
   - The eight-thread test (`SharedDatabaseTests.cs:28-44`) provides simultaneity via a `Barrier`, but does not prove that the lock was really contended.

9. Descriptions and README.
   - The descriptions are accurate per the code: "For leads only.", the codes `EXTERNAL_ID_MISMATCH` and `VERSION_CONFLICT`, `commit_ticket` (the file must exist), `get_or_create_ticket` (`fileNamePrefix`, then `commit_ticket`), states in parameter descriptions (`ServerOptions.cs:35-102`, `TrackingLeadTools.cs:29, 75`). README is cross-checked with the code: response shape, six reading and six mutating, launch and code 2, the 30-second timeout. The README line about the "lead or assignee" check honestly says it does not exist yet.
   - Sufficiency: to call a tool correctly the first time, what is missing: a list of refusal codes (`NOT_FOUND`, `ROLE_MISMATCH`, `NOT_CLAIMABLE`, `CLAIM_REQUIRED`, `INVALID_TRANSITION`, `TICKET_NUMBERS_EXHAUSTED` are named nowhere), slug rules (no spaces and separators, `ticketPath` in `TrackingLeadTools.cs:59`), allowed state transitions, an explanation that in list tools empty `items` together with `rejectionCode` is a refusal, not "nothing found" (`ListResponse.cs:3`, README paragraph "The list tools answer"). Recommendation 4.

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| Exactly 14 names, the six reading ones and `probe` are read-only | `ServerOptions.cs:15-102`, `ToolCatalogTests.cs:18-37` | The name list and `ReadOnlyHint` are cross-checked by a test; `OpenWorldHint` is false for all | met |
| Launch without `--db`, database in `<runtime-root>/state.db` | `ServerArguments.cs:40-42`, `ServerStartupTests.cs:14-21` | The process creates the file, code 0, stderr empty | met |
| No `--runtime-root` or no such folder — stderr and code 2 | `ServerArguments.cs:27-38`, `ServerStartupTests.cs:35-50` | Three cases: no argument, empty value, nonexistent folder | met |
| Database newer than the server — stderr and code 2 | `Program.cs:17-21`, `ServerStartupTests.cs:52-63` | Code 2 and the text `newer schema` | met |
| Argument error "as now" (empty `--db`) | `ServerArguments.cs:40-42, 55-66` | An empty or unpaired `--db` is silently replaced with the default value | not met (fix 1) |
| The scenario through the tools passes in full | `TrackingToolsTests.cs:22-67` | Binding, task, claim, ticket, file, publication, `DONE` with an outcome, task `DONE`, all reads cross-checked | met |
| Without a binding — a call error with `bind_lead`, the database is empty | `TrackingLeadTools.cs:98-109`, `TrackingToolsTests.cs:144-169` | Six tools, two cases (no hash, no record), no tasks or tickets appeared | met |
| A core refusal arrives with a code, explanation and record | `ToolResponse.cs:18-20`, `TrackingToolsTests.cs:93-142` | `VERSION_CONFLICT`, `ROLE_MISMATCH`, publication without a file, `EXTERNAL_ID_MISMATCH` with the current record | met |
| Two servers claim one task at the same time | `SharedDatabaseTests.cs:47-70` | The result (one success, one `VERSION_CONFLICT`, the winner's lead) is checked; simultaneity is not provided | not met (fix 3) |
| The ticket stores the hash; the raw identifier is not in responses | `TrackingLeadTools.cs:51`, `TrackingToolsTests.cs:37, 66, 168` | SHA-256 hash in `createdInSessionId`; the full raw value does not occur | met |
| Reading tools depend on an interface without `Write`; `ITrackingStore` only in `CommandRunner` | `ITrackingReader.cs`, `ITrackingStore.cs:7-15`, `TrackingReadTools.cs:8`, `Program.cs:24-26` | Types cross-checked by the code | met |
| Every database access — a call error (decision 32) | `DatabaseCalls.cs`, `BindLeadTool.cs:27`, `ProbeTool.cs:15` | The reading and mutating ones are wrapped, `bind_lead` and `probe` are not | not met (fix 2) |
| `probe` and `bind_lead` as before | `ProbeToolTests.cs`, `BindLeadToolTests.cs`, diff | Expectations are the same, except for renamed types and the catalog list | met |
| README: launch and all fourteen tools | `README.md` (paragraphs "Tracking tools", "Storage", "Run") | Conforms to the code | met |
| Build without warnings, tests green, 115, last log entry | `RUNLOGS/T0050_..._log.txt:11-13, 31-34` | 0 warnings, core 115, server 40, `exit=0`. The run itself was not repeated | met per the log |
| No suppressions and new packages | a `grep` search over the product and tests; `GrayFactory.Mcp.Server.csproj` diff | No `#pragma`, `NoWarn`, `SuppressMessage`; only two `ProjectReference` added | met |
| No extra functionality, files outside `Scope` not changed, index empty | `git status --short -uall`, `git diff --cached --name-only` | Only `WriteAllowlist` paths are changed; `Tracking.Sqlite` and the core tests are untouched; the index is empty | met |
| The `review-csharp.md` rules (one type per file, namespaces, `Program.cs`, asynchrony, empty `catch`) | new files | No violations found; `Program.cs` is composition and launch | met |

### Recommendations

1. `src/GrayFactory.Mcp.Server/ModelArguments.cs:36-56` and `TrackingReadTools.cs:10-19`: cut off `null` in `TryParse`/`TryTicketNumber` (for example, `text is null` gives an `INVALID_ARGUMENT` refusal with the list of values). Benefit: the agent gets a clear refusal instead of the generic SDK text (HYPOTHESIS: the path was not checked by a run). Add a `null` case to `TrackingToolsTests`.
2. `Program.cs:12-23`: catch `SqliteException` and `InvalidOperationException` when opening the storages, print a message to stderr and exit with code 2. Benefit: the client sees a clear reason when `--db` points to a folder, a file that is not an SQLite database or an inaccessible place, instead of a trace.
3. `tests/GrayFactory.Mcp.Server.Tests/ServerStartupTests.cs:65-86`: add a `CancellationTokenSource` with a timeout and `process.Kill(entireProcessTree: true)` in `finally`. Benefit: the run does not hang and leaves no processes if the server stops closing on a closed stdin. Besides, add one process test with a real `StdioClientTransport`: `initialize`, `tools/list` and one `show_task`. Benefit: checks the composition of `Program.cs`, which `ServerHarness.cs:40-43` only copies.
4. `README.md` (the paragraph about response shapes) and the tool descriptions in `ServerOptions.cs`: list the refusal codes and explain that in list tools a non-empty `rejectionCode` means a refusal with empty `items`; add the slug rule to the `ticketPath` description. Benefit: the agent calls the tool correctly on the first attempt. The same kind of response will be needed for `NOT_FOUND` in `list_task_tickets` (decision 49).
5. `tests/GrayFactory.Mcp.Server.Tests/TrackingToolsTests.cs`: add a test "a call without a binding, then `bind_lead`, the same call succeeds", as well as a database failure for a reading tool and for `RequireLead`. Benefit: fixes the condition "read on every call" and decision 32 for all paths.
6. `tests/GrayFactory.Mcp.Server.Tests/TrackingToolsTests.cs:66, 168`: check not only the full value of the identifier but also a fragment of it of sufficient length. Benefit: catches a leak of part of the value (question 3).

### FollowUp

- One `CODER` ticket for the three required fixes together with `NOT_FOUND` for `list_task_tickets` (decision 49); recommendations 1, 2, 4 can be taken into the same ticket. After the fixes, a check by `LEAD` against the log and by search is enough; a repeated review is needed if fix 3 goes through a storage decorator.
- The owner's decision: whether the decision 32 wrapper is needed in `bind_lead` and `probe` despite the formula "without a change in behavior" (fix 2); the answer affects the interpretation of "behavior" for step 3.
- A separate ticket for the core edits from `OUT_OF_SCOPE` (`TryParse*`, parsing the ticket number next to `FormatTicketId`, allowed transitions in `INVALID_TRANSITION`).
