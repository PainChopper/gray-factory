# `T0027` — EF Core instead of Microsoft.Data.Sqlite and DbUp in the core storage

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0027_20261213-2205_ANALYST_efcore.md`

## Summary

Recommendation: **do not switch now**. Technically the storage can be built on EF Core and keeps the T0024 requirements, but the gain is small, while the new risks and dependencies are real.

- EF Core 11.0.1 is built only for `net11.0` (NU1202 on `net10.0`). For `net10.0` `Microsoft.EntityFrameworkCore.Sqlite` 10.0.16 fits. It pulls in `Microsoft.Data.Sqlite.Core` 10.0.16 and SQLitePCLRaw 2.1.14. The approved `Microsoft.Data.Sqlite` 11.0.1 and `dbup-sqlite` 6.0.4 go away on switching.
- Our `BEFORE UPDATE` triggers with `RAISE(ABORT)` work with EF on SQLite (`INSERT ... RETURNING`, `UPDATE ... RETURNING 1`, `ExecuteUpdate`). Registering triggers in the model is not needed.
- The version check works out of the box through `IsConcurrencyToken`, the fresh state is obtained through `GetDatabaseValues()`. Incrementing `Version` stays in our code. Without a token a stale write goes through silently.
- Our own code is still required by: triggers (only raw SQL in a migration), Cyrillic search (our own function or `Regex`), version increment, a preliminary directory check (EF gives an obscure `SQLite Error 14`), moving an already deployed DbUp database to EF history.
- Finding: the combination EF 10.0.16 + explicit `Microsoft.Data.Sqlite` 11.0.1 with the `DELETE` journal and a busy database silently loses records (`SaveChanges` succeeds, there are no rows). In WAL there are no losses (400 of 400). With EF 10 + `Microsoft.Data.Sqlite` 10.0.16 such writes fail with `database is locked`, that is, honestly. The cause of the mechanism is not established.
- EF migrations on SQLite rebuild tables, and triggers are not part of the model. That a rebuild loses them is not checked (`HYPOTHESIS`).
- `ITrackingStore` does not change.

The owner makes the decision on switching.

## FAILED

- The first prototype run was invalid: EF caches the model by context type, and my flags (`iso`, `trigger`, `token`) were not applied, all variants ran on one model. `IModelCacheKeyFactory` was plugged in, the run was repeated, the results below are taken from the repeated one.
- An attempt at `dotnet restore` for EF Core Sqlite 11.0.1 on `net10.0` failed (NU1202). Switched to 10.0.16.
- The analyzers of `D:/.DEV/.editorconfig` did not let the prototype build pass (IDE0130, CA2000, CA2100). `RunAnalyzers` and `EnforceCodeStyleInBuild` are disabled in the prototype; this does not concern the product.
- An auxiliary `python` call in bash hung (the Windows Store stub, as already happened in T0024). Only my process was stopped (PID 13540), other `python` processes were not touched.
- Not done: a check of a migration with a table rebuild on a real model snapshot (`dotnet ef`/Design and a snapshot are needed). The conclusion on triggers during a rebuild is given from the documentation, `HYPOTHESIS`.

## BLOCKED

none

## OUT_OF_SCOPE

- Plain `Microsoft.Data.Sqlite` creates a new file in `delete` mode; the current storage switches WAL explicitly. This is normal, but the `wal` check is worth keeping in the T0024 tests.
- `D:/.DEV/.editorconfig` and `D:/.DEV/Directory.Build.props` act on the build outside the product repository (already noted in T0024); I ran into this in the prototype too.

## CONCLUSIVE

- **Package and version.** `Microsoft.EntityFrameworkCore.Sqlite` 11.0.1 supports only `net11.0` (error NU1202 on restore). For `net10.0` 10.0.16 is taken. Transitively (log of `dotnet list package --include-transitive`): `Microsoft.EntityFrameworkCore`, `.Abstractions`, `.Analyzers`, `.Relational`, `.Sqlite.Core`, `Microsoft.Data.Sqlite.Core` 10.0.16, `Microsoft.Extensions.Caching.Abstractions`, `.Caching.Memory`, `.Configuration.Abstractions`, `.DependencyInjection`, `.DependencyInjection.Abstractions`, `.DependencyModel`, `.Logging`, `.Logging.Abstractions`, `.Options`, `.Primitives` (all 10.0.16), `SQLitePCLRaw.bundle_e_sqlite3`, `.core`, `.lib.e_sqlite3`, `.provider.e_sqlite3` 2.1.14. Configuration A: native SQLite 3.54.0. Compatibility with `Microsoft.Data.Sqlite` 11.0.1: an explicit reference next to EF 10.0.16 builds and passes all checks (configuration B, SQLitePCLRaw 3.0.5, SQLite 3.53.4), but this is outside the supported EF 10 matrix and record loss was found in it (see IssuesAndRisks).
- **Version check.** `IsConcurrencyToken()` on `Version` adds `AND "Version" = @p4` to `WHERE ... RETURNING 1`; with 0 rows `SaveChanges` throws `DbUpdateConcurrencyException`, `GetDatabaseValues().ToObject()` returns a fresh record (`State=Paused, Version=2`). The version is not auto-generated on SQLite ([documentation](https://learn.microsoft.com/en-us/ef/core/saving/concurrency#application-managed-concurrency-tokens), [provider limitations](https://learn.microsoft.com/en-us/ef/core/providers/sqlite/limitations)), our code increments it, as now. Without a token `WHERE` contains no `Version`, a stale write goes through (in the prototype only a trigger stopped it). An alternative equal to the current `UpdateTask`: `ExecuteUpdate` with `Where(Id && Version == expected)` returns 1 or 0 rows. Log: section C4 in both logs.
- **Migrations without `dotnet ef`.** `Database.Migrate()` creates the file and rolls out a hand-written migration (a class with `[DbContext]`/`[Migration]`, `migrationBuilder.Sql(...)` with the script of triggers and `CHECK`) without the Design/Tools packages and without a model snapshot (C2). The tool is needed only for generating migrations on the developer's side. `CHECK` constraints are described in the model through `HasCheckConstraint` (they get into the DDL, C6), triggers only as raw SQL. A repeated `Migrate()` changes nothing. Service tables `__EFMigrationsHistory` and `__EFMigrationsLock` appear; according to the documentation an interrupted process can leave a lock row, and the next migrations will wait forever.
- **An already deployed DbUp database.** `Migrate()` fails: `SQLite Error 1: 'table Tasks already exists'` (C3). A baseline row `20261213000001_Initial` is needed in `__EFMigrationsHistory`; after it `Migrate()` passes as an empty operation, the data is preserved (2 tasks and 3 tickets read through EF). The `SchemaVersions` table remains. The values of the current storage are readable too (states `IN_PROGRESS` and the like through converters, dates `...Z`).
- **Triggers.** Compatible. Inserting a task with `RETURNING "Id"`, an update with `RETURNING 1`, `ExecuteUpdate`, a full `Update()` of a row: allowed changes go through, forbidden ones give `DbUpdateException`/`SqliteException` code 19 with the trigger text (C5). Declaring `HasTrigger` on SQLite changes nothing in the SQL (the same command text with the flag and without). The `Tickets_FixedFields` trigger catches both a full overwrite of `Title` and `ExecuteUpdate` on `Title`.
- **Numbering.** `AUTOINCREMENT` and `sqlite_sequence` work with EF: an explicit `Number` is inserted, after deleting #3 `seq` stays 3, the next one issued is 4; 9999 goes through, 10000 is rejected with `CHECK constraint failed: Number BETWEEN 1 AND 9999` (C6). `GenerateCreateScript()` gives `PRIMARY KEY AUTOINCREMENT` and `CHECK` from the model. The last number is read with `Database.SqlQueryRaw<long>("SELECT seq AS Value FROM sqlite_sequence WHERE name = 'Tickets'")`.
- **Case-insensitive search for Cyrillic (C7).** `EF.Functions.Like` and `ToLower().Contains` do not find Cyrillic (`lower()` of an uppercase Cyrillic word in SQLite does not change it); EF does not translate `Contains(..., OrdinalIgnoreCase)`. Three variants work: `Regex.IsMatch(Title, "(?i)" + Regex.Escape(fragment))` (EF's built-in `REGEXP` function, nothing to register), our own function `contains_ignore_case` through `HasDbFunction` and a `DbConnectionInterceptor` interceptor that registers it on every opened connection (the same semantics as now), and client-side filtering (reads all rows). `Regex` is the simplest, our own function is closer to the current behaviour.
- **Lifecycle.** `DbContext` is not thread-safe: one context per call (that is what the prototype does, 4 readers + a writer, 400 records, no errors, in WAL). EF itself moves a new database to `wal` on `Migrate()` and `EnsureCreated()`, plain `Microsoft.Data.Sqlite` leaves `delete` (C9). `Pooling=false` is needed so that the file is released right after a call: with the default pool, after all contexts are closed the directory is not deleted (`IOException`), only `SqliteConnection.ClearAllPools()` helps (C8a/C8b). This is the same for the current and the new variant; it has little effect on speed (400 records: 5.3–6.0 s without the pool, 0.7–0.8 s with the pool), functionally it is needed only where the file has to be deleted or replaced.
- **Size of the switch.** `SqliteTrackingStore.cs` (296 lines) is rewritten: manual reading and parameters are replaced with a `DbContext`, model configuration (state converters through `ModelNames`, `HasCheckConstraint`, foreign key, version token), a migration class and a search interceptor/function. `Scripts/0001_...sql` stays as the body of the migration. The preliminary directory check is kept (EF gives `SqliteException: unable to open database file`, not `DirectoryNotFoundException`, C2b). `ITrackingStore` does not change: the methods are synchronous, `InsertTask` returns the record with the issued `Id` (EF fills it in through `RETURNING`). In the tests (1207 lines in the test project) `SchemaDeploymentTests` (the cross-check of `SchemaVersions` rows is replaced with EF history) and `TemporaryDatabase`/`DatabaseConstraintTests`, which work directly through `Microsoft.Data.Sqlite`, are rewritten; the other tests go through the core and do not change.
- **What is standard and what is our own code.** Standard: creation and rollout on opening, record mapping, `CHECK` and foreign keys in the model, `AUTOINCREMENT`, WAL on creation, `RETURNING`, version check (with a token), UTC time (with a default UTC value EF writes `...Z`, but see below). Our own code: triggers, Cyrillic search, version increment, directory check, a baseline row for old databases, reading `sqlite_sequence`, a date converter if needed.
- **Dates.** By default EF writes a UTC `DateTimeOffset` as `2026-12-13 20:00:00+00:00` (configuration B), while our storage writes `2026-12-13T20:00:00.0000000Z`; reading works in both formats, sorting by `DateTimeOffset` is not translated on SQLite (`NotSupportedException`, [documentation](https://learn.microsoft.com/en-us/ef/core/providers/sqlite/limitations#query-limitations)). If a uniform record is needed, a converter to the `O` format is needed.

## INCONCLUSIVE

- Record loss with EF 10 + `Microsoft.Data.Sqlite` 11.0.1 in `DELETE` mode: it is established that `SaveChanges` returns 1, `RETURNING` gives an `Id`, but the row is not saved, there is no error (C8c/C8d in log B: 15 writes give 0–12 rows, 6 writes give 1–3 rows). Raw `Microsoft.Data.Sqlite` 11.0.1 on the same queries throws `database is locked`, EF 10 + `Microsoft.Data.Sqlite` 10.0.16 also throws. The mechanism (probably, the error of completing a statement with `RETURNING` in a single `SaveChanges` without a transaction is swallowed on this combination of versions) is not established, `HYPOTHESIS`. In WAL no losses were found (400 of 400, both configurations), with an explicit EF transaction there are no losses (C8i).
- What happens to triggers during an EF table rebuild: the documentation says that a rebuild is possible only for objects from the model ([limitations](https://learn.microsoft.com/en-us/ef/core/providers/sqlite/limitations#migrations-limitations)), and `DROP TABLE` in SQLite deletes the table's triggers. Not checked on a real migration, `UNCHECKED`.
- Long-term compatibility of EF 10.0.x with `Microsoft.Data.Sqlite` 11.x and behaviour on moving to `net11.0`: `UNCHECKED`.
- Trigger registration through `HasTrigger` is described for SQL Server; for SQLite it is not needed, checked only by the SQL in the prototype, the documentation was not requested, `UNCHECKED`.
- Applicability of the conclusions to the flow "daemon, queue, single writer, several reader processes" was checked only in one process, `UNCHECKED` for several processes.

## FACTS

### Delivered

Answers to the `Steps` items are given in `CONCLUSIVE`. Prototype: `BUILD/analyst/T0027/Proto/` (throwaway, product code not touched). Run configurations: A = EF Core Sqlite 10.0.16 without an explicit `Microsoft.Data.Sqlite`; B = the same plus `Microsoft.Data.Sqlite` 11.0.1.

New dependencies for approval (on switching): `Microsoft.EntityFrameworkCore.Sqlite` 10.0.16 (and 17 transitive packages from the list above). Going away: `dbup-sqlite` 6.0.4 (and `dbup-core`), `Microsoft.Data.Sqlite` 11.0.1 as a direct dependency of the storage.

Conditions under which switching is worth revisiting: the solution moving to `net11.0` (then EF Core 11.x and `Microsoft.Data.Sqlite` 11.x are aligned); growth of the model (new entities, complex queries) where LINQ pays off; a repeated check of record loss on an aligned combination and of table rebuilds with triggers.

### ChecksRun

- Package determination: `dotnet restore` with 11.0.1 → NU1202 (net11.0 only); with 10.0.16 → success; `dotnet list package --include-transitive` → the list above.
- Prototype build: `dotnet build -c Debug` of both configurations → 0 errors.
- Full prototype run: `dotnet bin/A/Proto.dll`, `dotnet bin/B/Proto.dll` → exit 0, checks C1–C9 (see logs).
- Record loss diagnostics: C8d with a command log (`INSERT ... RETURNING` without a transaction), C8e–C8i raw `Microsoft.Data.Sqlite` and EF with an explicit transaction; C8c repeated three times (B: 12, 8, 1 rows out of 15; A: 13, 8, 10 rows with 2, 7, 5 errors).
- Documentation: the pages on concurrency tokens and on limitations of the EF Core SQLite provider (links above), read in full.

### EvidenceAndArtifacts

- Configuration A log: [RUNLOGS/T0027_20261213-2205_ANALYST_efcoreA_log.txt](../../../RUNLOGS/T0027_20261213-2205_ANALYST_efcoreA_log.txt): C1 versions, C2 migration, C3 DbUp database, C4 version check, C5 triggers, C6 numbering, C7 search, C8 lifecycle, C9 WAL.
- Configuration B log: [RUNLOGS/T0027_20261213-2205_ANALYST_efcoreB_log.txt](../../../RUNLOGS/T0027_20261213-2205_ANALYST_efcoreB_log.txt): the same checks; here the record loss reproduces in C8c/C8d.
- Prototype: `BUILD/analyst/T0027/Proto/Program.cs`, `Model.cs`, `Scripts/0001_CreateTasksAndTickets.sql` (a copy of the storage script).

## JUDGMENT

### LimitsOfAnalysis

- Everything was checked in one process on Windows 11, .NET SDK 10.0.405, with a context per call, without a real daemon and the core queue.
- The prototype maps the core records directly; the real configuration (converters and `ModelNames`) repeats them in a simplified way.
- Migrations were checked with a hand-written class without a model snapshot; generated migrations and table rebuilds were not checked.
- Record loss was reproduced only in `DELETE` mode, which is not used in the product (WAL).

### IssuesAndRisks

- Version split: EF Core 11.0.1 is unavailable for `net10.0`, and the approved `Microsoft.Data.Sqlite` 11.0.1 is outside the supported EF 10 matrix. If 11.0.1 is kept next to EF 10, record loss on a busy database is possible; not reproduced in WAL, but the cause is not established.
- A new chain of ~18 packages instead of the two approved ones.
- Migrations: triggers are not part of the model, table rebuilds on SQLite may delete them (`HYPOTHESIS`); an interrupted migration leaves the `__EFMigrationsLock` lock, and the next daemon starts will hang until manual cleanup.
- Deployed DbUp databases require a baseline row in EF history (otherwise `table Tasks already exists`).
- Duplication of rules (`CHECK`, transitions) in the model and in SQL: part is described in the model, triggers separately.

### FollowUp

- Owner: decide "switch / do not switch". My recommendation: do not switch now, return to the question on moving to `net11.0` or on model growth.
- If the owner decides to switch: `LEAD` gives `ANALYST`/`TESTER` a task to check table rebuilds with triggers on a real generated migration and to repeat the record loss check on an aligned combination of versions, then `CODER` implements.
- If we leave it as is: nothing needs to change, `ITrackingStore` and the T0024 storage are not affected.
