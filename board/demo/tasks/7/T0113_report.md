# `T0113` — Options for laying out the files of the GrayFactory.Tracking project in folders

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0113_20261216-0344_ANALYST_tracking-project-layout.md`

## Summary

I recommend option B: lay out the 34 files into four folders (`Model/`, `Commands/`, `Storage/`, `Import/`) without changing the `GrayFactory.Tracking` namespace. It requires no edits in any file outside the project, keeps the file history in Git (all 34 renames are recognized with 100% similarity) and resolves the owner's complaint. Namespaces that follow the folders (option C) would require edits in 42 files outside the project and would give consumers nothing: they take types from almost all folders at once. The import of the old index (6 files, 375 of 1275 lines) is used only by the server's `--import-index` mode. The core does not depend on it, so moving it out is possible and builds (option D), but it does not solve the layout task, and I recommend leaving the import in the `Import/` folder of the core. The conclusions are based on reading all files of the project, on a graph of references between types computed from the code, and on trial copies of the project in scratchpad, which I built with `dotnet build`.

## FAILED

- The first version of the trial-edit script for option C skipped 4 files of `GrayFactory.Tracking.Sqlite`: the path check cut them off by the common prefix `src/GrayFactory.Tracking`. I fixed the check and recounted: 42 files instead of 38. The report has only the corrected number. Part of the assignment remained unfinished not because of this.

## BLOCKED

- No.

## OUT_OF_SCOPE

- `ITrackingTransaction.IsEmpty` and `InsertNumberedTicket` (`src/GrayFactory.Tracking/ITrackingTransaction.cs:28`, `:34`; implementations `src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs:43`, `:47`) are needed only by the importer (`TicketIndexImporter.cs:80`, `:94`) and the tests. These are methods of the common storage contract that are needed by one one-off mode. If the import is ever removed, they need to be removed together with it.
- A rule for CODER that the namespace in `GrayFactory.Tracking` does not follow the folders (see `FollowUp`). This is an edit to rules, not to code.

## CONCLUSIVE

- The files divide into five groups, and the references between the groups form an acyclic graph. The conclusion rests on a script that, for each type, searches for the names of the other 33 types in the code without `//` comments and in the comments separately. The graph is this: `Model <- Storage`, `Model <- Commands`, `Storage <- Commands`, `Model <- Import`, `Storage <- Import`. There are no references from `Model` and `Storage` into `Commands` and `Import`, so there are no cycles. Examples of references: `TrackingCommand.cs:24` refers to `ITrackingTransaction`; `CommandRunner.cs:11` and `:58` to `ITrackingStore`; `ITrackingReader.cs:9-28` and `ITrackingTransaction.cs:10-68` to `TaskRecord`, `TicketRecord`, `JournalEvent`; `TicketIndexImporter.cs:27` to `ITrackingStore`.
- Namespaces that follow the folders (C) build without cycles between namespaces. I checked this with a build: `dotnet build GrayFactory.Mcp.slnx` gave 0 warnings and 0 errors. The price of C was edits to 42 files outside the project (details in `Delivered`).
- Import of the old index. It is used only by `src/GrayFactory.Mcp.Server/IndexImportRun.cs:27` (creates `TicketIndexImporter`, reads `IndexImportResult` and `IndexProblem`) and the tests. `IndexImportRun` is called from `Program.cs:29-31` if `--import-index` is given. The argument is declared in `ServerArguments.cs:14,17,22`. Board, Sqlite and the hooks do not refer to the import types: the script found them only in 2 files outside the project (`IndexImportRun.cs` and `TicketIndexImporterTests.cs`). Not a single core type (`Model`, `Storage`, `Commands`) refers to the import. The only thing that ties the importer to the core technically is the internal class `TicketFileName`: the importer calls `TicketFileName.TryRead` (`TicketIndexImporter.cs:153`). The project contains no `InternalsVisibleTo`.
- As for the other projects: in `Sqlite` (8 `.cs` files), `Board` (17) and in the tests (`Tracking.Tests` 14, `Server.Tests` 11, `Board.Tests` 6) a folder layout is not needed now. These projects are substantially smaller than 34, and none of them has subfolders with code. `Mcp.Server`, with 23 flat files, is closest to the line, but I did not check whether its files divide into groups by references. See `INCONCLUSIVE`.

## INCONCLUSIVE

- How long the import will be needed. `setup/migration.md` in the `gray-factory` repository (lines 34 and 45) tells every project that moves from `00_STATE.md` to the server to run `--import-index`. How many projects have not moved yet I do not know (`UNCHECKED`). Whether moving the import into a separate project (option D) pays off depends on this: it pays off if the import is removed soon.
- How IDEs (Visual Studio, Rider) behave when folder and namespace do not match in option B. I did not run an IDE, so the claims about IDEs below are marked `UNCHECKED`. The `IDE0130` analyzer was checked with a build.
- Whether folders are needed in `Mcp.Server` (23 files). I have no data on its groups by references (`UNCHECKED`).

## FACTS

### Delivered

#### File groups

The project has 34 `.cs` files (1275 lines) and `GrayFactory.Tracking.csproj`. The `.csproj` file stays in the project root in all options. Below, "project files" means the 34 `.cs` files.

| Group | Files | What is inside | Depends on |
|---|---|---|---|
| `Model` | 12 | state records and enumerations, model rules (names, transitions, ticket file name, identifier checks) | nothing |
| `Storage` | 3 | storage contracts | `Model` |
| `Commands` | 13 | commands, their execution and result, refusal codes | `Model`, `Storage` |
| `Import` | 6 | import of the old index | `Model`, `Storage` |

The rules (`ModelNames`, `TransitionRules`, `TicketFileName`, `TrackingIdentifiers`) went into `Model`: they refer only to the model, and the commands and the importer take 4 types from them. I did not single out a separate `Rules/` folder, so as not to multiply folders for 4 files.

#### Tree common to options B, C and D (core)

```
src/GrayFactory.Tracking/
  GrayFactory.Tracking.csproj
  Model/       (12)  EntityLastActivity.cs, JournalEvent.cs, LastActivities.cs, ModelNames.cs,
                     TaskRecord.cs, TaskState.cs, TicketFileName.cs, TicketRecord.cs,
                     TicketRole.cs, TicketState.cs, TrackingIdentifiers.cs, TransitionRules.cs
  Storage/     (3)   ITrackingReader.cs, ITrackingStore.cs, ITrackingTransaction.cs
  Commands/    (13)  ChangeTaskState.cs, ChangeTicketState.cs, CommandContext.cs, CommandResult.cs,
                     CommandRunner.cs, CommitTicket.cs, GetOrCreateTask.cs, GetOrCreateTicket.cs,
                     IssuedTicket.cs, RejectionCodes.cs, TaskChange.cs, TicketChange.cs,
                     TrackingCommand.cs
  Import/      (6)   IndexEntry.cs, IndexImportResult.cs, IndexProblem.cs, IndexSection.cs,
                     TicketIndexImporter.cs, TicketIndexParser.cs
```

12 + 3 + 13 + 6 = 34. In option D the `Import/` folder moves into a separate project (see below), and 28 files remain in the core.

#### Option A. Leave as is

All 34 files in the project root, namespace `GrayFactory.Tracking`.

- Files outside the project: 0 edits. Git history does not change. Analyzers and IDE report no mismatch.
- Price: the owner's complaint remains. 34 files lie in one folder, 6 of them belong to the import and 3 belong to the storage contract, and this is visible only from the names.
- For comparison: there are no other projects with that many files in the root in the repository (`Board` 17, `Mcp.Server` 23).

#### Option B. Folders without changing the namespace

The tree as in the common section above, all 34 files keep `namespace GrayFactory.Tracking;`.

- Files outside the project: 0 edits (checked: the trial copy builds without edits outside the project, `dotnet build GrayFactory.Mcp.slnx` gave `Build succeeded`).
- Cyclic references between namespaces: none arise, there is one namespace.
- Git history: `git diff -M` recognizes all 34 files as renames with 100% similarity. `git log --follow` and `git blame` follow the file; plain `git log <path>` without `--follow` breaks off at the move.
- Analyzers. The repository has no `.editorconfig` or `Directory.Build.props`, so by default the build does not report the mismatch. If `IDE0130` is turned on as a warning (`dotnet_diagnostic.IDE0130.severity = warning` and `EnforceCodeStyleInBuild`), the trial copy produces 34 warnings `Namespace "GrayFactory.Tracking" does not match folder structure`: one for each moved file.
- IDE (`UNCHECKED`): Visual Studio and Rider suggest the namespace `GrayFactory.Tracking.Model` for a new file in `Model/`, Rider underlines the mismatch. This will affect CODER if it creates files following the IDE's suggestion.
- Price: the namespace stops reflecting the folders. The other projects of the repository have no folders with code, so there is no precedent for such a convention either.

#### Option C. Folders and namespaces that follow the folders

The same tree; namespaces: `GrayFactory.Tracking.Model`, `.Storage`, `.Commands`, `.Import`.

- Files outside the project (trial copy with automatic `using` edits, builds: 0 errors, 0 warnings): edits in 42 files, +69 and −27 lines. In 27 files the line `using GrayFactory.Tracking;` had to be replaced with 1–3 new `using`; in 15 files (4 in `Sqlite` and 11 in `Tracking.Tests`) they had to be added, because the namespaces `GrayFactory.Tracking.Sqlite` and `GrayFactory.Tracking.Tests` see types of the parent namespace without `using`, but not types of child namespaces. In 2 more files an unused old `using GrayFactory.Tracking;` remained (29 files outside the project had it, 27 were replaced); they are worth cleaning too.
- Breakdown by project: `Board` 6 files, `Mcp.Server` 11, `Tracking.Sqlite` 4, `Board.Tests` 4, `Mcp.Server.Tests` 6, `Tracking.Tests` 11.
- Which namespaces consumers take (by type names): `Model` in 33 files of 42, `Commands` in 22, `Storage` in 12, `Import` in 2. From the trial-copy edits: 22 files got one `using`, 13 files two, 7 files three, that is, 20 of 42 take more than one namespace. Consumers do not need the split: almost every one uses the model plus something else.
- Inside the core: 28 files got from 1 to 3 new `using` (+69 −34 lines in the project).
- Cyclic references between namespaces: none (graph above).
- Git history: all 34 files are recognized as renames; the lowest similarity is 76% (`IndexSection.cs`, 8 lines), then 79% (`TicketRole.cs`), 85% (`TaskState.cs`, `TicketState.cs`). Git's default threshold is 50%, so `--follow` works. For small files the similarity margin is small.
- Analyzers and IDE: the namespace matches the folder, `IDE0130` is silent.
- Price: the biggest edit of those considered, spread across 6 projects, while consumers get nothing of substance from it.

#### Option D. Moving the import into a separate project (on top of B)

Core: `Model/` (12), `Storage/` (3), `Commands/` (13) = 28 files, namespace `GrayFactory.Tracking`. New project `src/GrayFactory.Tracking.Import/` with namespace `GrayFactory.Tracking.Import`:

```
src/GrayFactory.Tracking.Import/
  GrayFactory.Tracking.Import.csproj
  IndexEntry.cs, IndexImportResult.cs, IndexProblem.cs, IndexSection.cs,
  TicketIndexImporter.cs, TicketIndexParser.cs        (6)
```

- What had to be changed (checked on the trial copy, `dotnet build GrayFactory.Mcp.slnx`: `Build succeeded`, 0 warnings): the class `TicketFileName` became `public` (the methods `PathOf`, `TryRead`, `Validate` are already public, but the class was `internal`: `TicketFileName.cs:9`); a new `.csproj`; a line in `GrayFactory.Mcp.slnx`; a `ProjectReference` in `GrayFactory.Mcp.Server.csproj` and in `GrayFactory.Tracking.Tests.csproj`; one `using GrayFactory.Tracking.Import;` in `IndexImportRun.cs` and one in `TicketIndexImporterTests.cs`. In total 7 changed existing files and 1 new project.
- The importer tests stay in `Tracking.Tests`: `TicketIndexImporterTests` (540 lines) uses `TrackingHarness` and `TemporaryDatabase` from there (`TicketIndexImporterTests.cs:15`, `:518`). Moving them to `Mcp.Server.Tests` would require copying these helpers, so I do not propose it.
- Git history: the 6 import files move as renames; the trial copy confirmed this.
- No cycles: the new project refers only to the core.
- Price: a new project for code that one caller needs; `TicketFileName` becomes part of the core's public API; `IsEmpty` and `InsertNumberedTicket` stay in the core's public contract without callers in the core. Gain: the core is 6 files and 375 lines smaller (29% of 1275), and when the import has served its time, it is deleted together with the project, in one commit.

#### Summary of options

| | A | B | C | D |
|---|---|---|---|---|
| Core files in one folder (maximum) | 34 | 13 | 13 | 13 |
| Files outside the project with edits | 0 | 0 | 42 | 2 `.cs` and 3 `.csproj`/`.slnx` |
| Cycles between namespaces | none | none | none | none |
| Git history (`--follow`) | intact | intact (100%) | intact (≥76%) | intact |
| New project | no | no | no | yes |
| `IDE0130` / IDE | silent | warnings if enabled; IDE `UNCHECKED` | silent | as B for the core |

In column D: `.cs` are `IndexImportRun.cs` and `TicketIndexImporterTests.cs`; `.csproj`/`.slnx` are `GrayFactory.Mcp.slnx`, `GrayFactory.Mcp.Server.csproj`, `GrayFactory.Tracking.Tests.csproj`; in addition, `TicketFileName.cs` in the core is edited and a new `.csproj` is added (7 changed existing files in total, as in the description of the option).

#### Answer to the question about the import

The import is used only by `Mcp.Server` (the `--import-index` mode). The core does not depend on it. Keeping it inside the core is not technically necessary, but it is not harmful either: the price is that 6 of the 34 files (29% of lines) of the core are needed by one one-off command. Moving it out is clean (see option D) and costs one new project plus a public `TicketFileName`. It makes sense only if the import is removed soon; that I do not know. So: leave it in `Import/` of the core for now, and leave moving it out until it is known how many projects are still migrating.

### ChecksRun

- Read all 34 `.cs` files and the `.csproj` in `src/GrayFactory.Tracking/` in full; read `rules/analyst.md`, `rules/csharp-coding.md`, `templates/analyst-report.md` and the lab's `AGENTS.md`. I did not open `router.md`, `principles.md` or `rules/common.md` (`UNCHECKED` for the report's conformance to their rules: I checked only against `rules/analyst.md` and the template).
- Script `dep.py` (scratchpad): for each of the 34 types it searches for the names of the other 33 types in the code (without lines starting with `//`) and separately in comments, and groups by folder. Result: edges only `Commands->{Model,Rules,Storage}`, `Import->{Model,Rules,Storage}`, `Storage->Model`, `Rules->Model` (in the final layout `Rules` went into `Model`); no reverse ones. Searching by names gives possible false positives, but they can only add cycles, not hide them; the build does not check for a cycle either (it checks types, not namespaces).
- Script `use.py`: for all `.cs` in `src/` and `tests/` outside the core it searches for the core's public types by name. 42 files use core types: `Board` 6, `Mcp.Server` 11, `Sqlite` 4, `Board.Tests` 4, `Server.Tests` 6, `Tracking.Tests` 11. The hook projects (`hooks/`, `src/GrayFactory.Mcp.Hook`) do not refer to `GrayFactory.Tracking` (`grep`).
- `grep` for `InternalsVisibleTo` in `.cs`, `.csproj`, `.props`: nothing found.
- `grep` for `TicketIndexImporter`, `TicketIndexParser`, `IndexImportResult`, `IndexProblem`, `IndexEntry`, `IndexSection`, `InsertNumberedTicket`, `IsEmpty()`, `import-index`, `00_STATE` across the whole lab repository: the users are listed in `CONCLUSIVE`.
- Trial copies: `git clone` of the working copy (`2e23bf3`) into `scratchpad/simB` and `scratchpad/simC`, `git mv` + namespace and `using` edits by the script `sim.py`, then `dotnet build GrayFactory.Mcp.slnx` (dotnet 10.0.405). B: build successful, 34 renames at 100%. C: 0 errors and 0 warnings, 76 changed files (34 renames + 42 outside the project), +138/−61 lines in total. D (on copy B): build successful, 13 changed paths in `git diff --cached -M --stat`.
- `IDE0130`: in copy B added an `.editorconfig` with `dotnet_diagnostic.IDE0130.severity = warning`, built `GrayFactory.Tracking.csproj` with `EnforceCodeStyleInBuild=true` without incremental build: 34 warnings. Without the `.editorconfig` the build is silent about the mismatch.
- I did not run tests in the trial copies: only the build was checked (including the test projects). That the tests pass after the move is not checked (`UNCHECKED`). With the namespace change, C was edited automatically, and the script does not guarantee that behavior stayed the same (in practice the change concerns only `using`).
- Product working copy: `git status --short` in `gray-factory-mcp` gives 0 lines after all checks.

### EvidenceAndArtifacts

- `gray-factory-mcp/src/GrayFactory.Tracking/`: 34 `.cs` files. Important places: `TicketIndexImporter.cs:27,80,94,136,142,153,165` (the importer's dependencies), `TicketFileName.cs:9,16,30,79` (the internal class and its methods), `CommitTicket.cs:31` and `GetOrCreateTicket.cs:26,56` (the commands use `TicketFileName`), `TrackingCommand.cs:24`, `CommandRunner.cs:11,58`, `ITrackingReader.cs:9-28`, `ITrackingTransaction.cs:28,34`.
- `gray-factory-mcp/src/GrayFactory.Mcp.Server/IndexImportRun.cs:27`, `Program.cs:29-31`, `ServerArguments.cs:14,17,22`: the only consumer of the import.
- `gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/SqliteTrackingTransaction.cs:43,47`: implementations of `IsEmpty` and `InsertNumberedTicket`; `SqliteTrackingStore.cs:7`: namespace `GrayFactory.Tracking.Sqlite` (sees the parent namespace without `using`).
- `gray-factory-mcp/tests/GrayFactory.Tracking.Tests/TicketIndexImporterTests.cs:10,15,491,507,518`: import tests, depend on `TrackingHarness`.
- `D:/.DEV/gray-factory-2/gray-factory/setup/migration.md:34,45`: instruction to run `--import-index` when a project moves over.
- Trial copies and scripts: `simB`, `simC`, `dep.py`, `use.py`, `sim.py` in the session scratchpad (deleting is not required).

## JUDGMENT

### LimitsOfAnalysis

- The dependencies between types were found by searching names, not through compiler analysis. For cycles this is acceptable (see `ChecksRun`). The numbers of edits outside the project are confirmed by building the trial copy, but the `using` count was done by a script, not a person: the "minimally necessary" sets of `using` may be 1–2 lines smaller.
- The conclusion about the IDE (`UNCHECKED`) was made without running Visual Studio and Rider.
- The choice of grouping (4 folders, rules inside `Model`) is my decision; the groups by references are unambiguous, while the borders between them (for example, `RejectionCodes` in `Commands`, `TicketFileName` in `Model`) can be moved without consequences for references. Checked against the core graph: `TicketFileName` is used by `CommitTicket`, `GetOrCreateTicket` and the importer; `RejectionCodes` is used by commands (I did not check use from `Mcp.Server`).
- The recommendation rests on the owner's preference: the simplest option, where an extra layer is justified by a concrete benefit.

### IssuesAndRisks

- In option B the namespace does not match the folder. If someone turns on `IDE0130` or adds an `.editorconfig` with this rule, the build will produce 34 warnings, and the `csharp-coding.md` rule forbids suppressing diagnostics; then a move to C will be needed. The B -> C move is safe: repeat the trial edit (42 files outside the project, 28 inside the core) and build.
- CODER or the IDE, when creating a new file in `Model/`, may put the namespace `GrayFactory.Tracking.Model` instead of `GrayFactory.Tracking`; in option B such a file will build, but the types become unavailable to consumers without a new `using`. This triggers if the convention is not written down anywhere.
- The `Commands/` folder contains 13 files; if the project grows, further splitting will be needed (for example, task commands and ticket commands).

### FollowUp

- To the owner: approve option B (or C/D). After approval LEAD can give CODER a ticket for the move: 34 `git mv`, without editing contents. Check after the move: `dotnet build GrayFactory.Mcp.slnx` and `dotnet test` (I did not run tests on the trial copies).
- LEAD: if option B is accepted, add one sentence to the lab's `AGENTS.md` or `rules/csharp-coding.md`: "in `GrayFactory.Tracking` folders do not change the namespace". Then CODER will not start fixing it on the IDE's suggestion.
- To the owner: say how many more projects will be moving off `00_STATE.md`. If few, moving the import out (option D) is worth doing right after the layout; if many, it is not needed.
- LEAD (optional): decide the fate of `IsEmpty` and `InsertNumberedTicket` together with the fate of the import in a separate ticket (see `OUT_OF_SCOPE`).
- Other projects: do nothing now; revisit `Mcp.Server` if it grows past 30 files.
