# `T0084` — Ticket link index `TicketLinkIndex` and the `links` field in `GET /api/board`

Role: `CODER`
Task: `4`
SourceTicket: `MAIL/CODER/IN/T0084_20261215-0117_CODER_board-link-index.md`

## Summary

- A cached singleton service `TicketLinkIndex` was implemented in `src/GrayFactory.Board/` without adding NuGet packages and without changes to the `state.db` schema.
- All 6 rules of extraction and filtering of `Txxxx` links from the task statements `TicketRecord.TicketPath` inside `<runtimeRoot>/MAIL/` are fulfilled, with caching of raw mentions by `(FullPath, LastWriteTimeUtc, Length)`.
- `BoardSnapshot` (`IReadOnlyList<TicketLink> Links`), `BoardSnapshotReader` and `BoardHost.Build` were extended to return the `links` array in camelCase JSON of the `GET /api/board` response.
- A common check of paths inside `MAIL/` was extracted into `MailPathResolver` and reused in `TicketDocumentReader` and `TicketLinkIndex`.
- Unit tests `TicketLinkIndexTests` and an integration HTTP test in `BoardSnapshotTests` were written; the final build of `GrayFactory.Mcp.slnx` in `Release` passed with `0` errors and `0` warnings, all `319` tests of the solution (`60` in `GrayFactory.Board.Tests`) passed.
- During the work there were two fixed failures on the first build (`CS0121` in a test) and the first test run (comparison of `IReadOnlyList<string>` in `record TicketLink` by reference in `Assert.Equal`); after the fixes both runs are green.

## FAILED

- On the first `Release` build after the edits of `BoardSnapshotTests.cs` a `CS0121` compile error appeared on the line with `Assert.Equal(expectedSections, [.. ...])` because of ambiguity between the overloads `Xunit.Assert.Equal<T>(T, T)` and `Xunit.Assert.Equal<T>(ReadOnlySpan<T>, ReadOnlySpan<T>)`. Fixed by materializing the expected slice into `string[] actualSections`; the repeated build finished with `0` errors and `0` warnings.
- On the first `dotnet test` run 7 tests in `TicketLinkIndexTests` failed in `Assert.Equal` on lists of `TicketLink`, because the synthesized `Equals` of `record TicketLink(..., IReadOnlyList<string> Sections)` compares the `Sections` field by reference (`<>z__ReadOnlySingleElementList` against `List<string>`). Fixed by adding an element-by-element check `AssertLinksEqual` in `TicketLinkIndexTests` (and by returning a copy of the array `[.. _sections]` from `MentionAccumulator.Sections`); after a rebuild all `319` tests passed.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **The link model and index (`TicketLink`, `TicketLinkIndex`, `MailPathResolver`):**
  - In `src/GrayFactory.Board/TicketLink.cs` added `public sealed record TicketLink(string From, string To, string Strength, string Direction, IReadOnlyList<string> Sections)`, serialized by ASP.NET Core into camelCase (`from`, `to`, `strength`, `direction`, `sections`).
  - In `src/GrayFactory.Board/MailPathResolver.cs` the common check that a path is strictly inside `<runtimeRoot>/MAIL/` and the conversion of a path to relative form were extracted; `TicketDocumentReader` was switched to use `MailPathResolver` without changing external behavior.
  - In `src/GrayFactory.Board/TicketLinkIndex.cs` a singleton service with the method `BuildLinks(IReadOnlyList<TicketRecord> tickets)` was implemented:
    - reads only the files `TicketRecord.TicketPath` that passed the `MailPathResolver.TryResolvePath` check and exist on disk (`FileInfo.Exists`), without touching `OUT/` reports;
    - uses the source-generated `[GeneratedRegex("(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])")]` to capture `Txxxx` in text, inline code and paths with `_` without false positives on adjacent letters/digits;
    - skips lines inside fenced code blocks (`` ``` `` and `~~~`, including fences of arbitrary length `>= 3` and without mixing a single-line inline `` ```Txxxx``` `` with opening a code block);
    - relates the text before the first `## ` (including the `# ...` heading) to the `_TITLE_` section, switches the section by `## <Name>` (trim), fully skips `WriteAllowlist` and `Outputs`, and inside `Scope` skips lines (and more deeply indented items under them) with the markers `Not in`, `Outside scope`, `Out of scope`, `Excluded` case-insensitively;
    - caches raw mentions `RawMention(TargetTicketId, Section)` in `ConcurrentDictionary<string, CachedMentions>` by the key `TicketId` with a check of `(FullPath, LastWriteTimeUtc, Length)`, removes entries of vanished tickets and removed files and filters self-references/nonexistent `TicketId` at the response assembly stage against the current set of tickets of the snapshot;
    - merges repeated `(From, To)` pairs into one record (sections without duplicates in order of first appearance, `Strength = "strong"` when there is at least one strong section of `_TITLE_`, `RequiredReads`, `Inputs`, `Summary`, `Digest`, otherwise `"weak"`; `Direction = "back"` when `From < To`, otherwise `"forward"`), sorting the result by `(To.Number, From.Number)`.
- **Integration into the host (`BoardSnapshot`, `BoardSnapshotReader`, `BoardHost`):**
  - In `src/GrayFactory.Board/BoardSnapshot.cs` the field `IReadOnlyList<TicketLink> Links` was added.
  - In `src/GrayFactory.Board/BoardSnapshotReader.cs` `TicketLinkIndex` was connected, called from `Read()` over the already read `TicketRecord`.
  - In `src/GrayFactory.Board/BoardHost.cs` `TicketLinkIndex` was registered as a singleton and passed to `BoardSnapshotReader`.
- **Tests (`TicketLinkIndexTests`, `BoardSnapshotTests`):**
  - In `tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs` all 6 extraction/filtering rules, fenced code blocks, sections and `Scope` markers, all strong and weak sections (`[Theory]`), merging and sorting, `Direction`, paths outside `MAIL/` (`[Theory]`), cache reuse with unchanged metadata (including locking the file with `FileShare.None` and the appearance of a new ticket in the snapshot without rereading the old file), cache update on length/time change and clearing on file or ticket removal are covered.
  - In `tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs` the empty snapshot check was extended (`links` is empty) and an integration HTTP test of `GET /api/board` was added with a check of the camelCase JSON fields `from`, `to`, `strength`, `direction`, `sections` and of ignoring files in `OUT/`.

## FACTS

### Delivered

- `TicketLinkIndex` and the `TicketLink` model were implemented in `src/GrayFactory.Board/`.
- The `links` field was integrated into the `GET /api/board` snapshot (`BoardSnapshot`, `BoardSnapshotReader`, `BoardHost`).
- Unit and HTTP tests were written in `tests/GrayFactory.Board.Tests/`.

### Files

- `../gray-factory-mcp/src/GrayFactory.Board/TicketLink.cs` — created (the new record `TicketLink`).
- `../gray-factory-mcp/src/GrayFactory.Board/TicketLinkIndex.cs` — created (the cached parser and builder of links `TicketLinkIndex`).
- `../gray-factory-mcp/src/GrayFactory.Board/MailPathResolver.cs` — created (a common helper for checking paths inside `MAIL/`).
- `../gray-factory-mcp/src/GrayFactory.Board/TicketDocumentReader.cs` — changed (switched to `MailPathResolver` instead of local duplicating methods).
- `../gray-factory-mcp/src/GrayFactory.Board/BoardSnapshot.cs` — changed (the `Links` property added).
- `../gray-factory-mcp/src/GrayFactory.Board/BoardSnapshotReader.cs` — changed (injection of `TicketLinkIndex` and filling of `Links`).
- `../gray-factory-mcp/src/GrayFactory.Board/BoardHost.cs` — changed (registration of the singleton `TicketLinkIndex` and passing it to `BoardSnapshotReader`).
- `../gray-factory-mcp/tests/GrayFactory.Board.Tests/TicketLinkIndexTests.cs` — created (unit tests of `TicketLinkIndex`).
- `../gray-factory-mcp/tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs` — changed (a check of empty `links` and an integration HTTP test of `GET /api/board`).

### ChecksRun

- `$env:NUGET_PACKAGES = 'runtime/BUILD/nuget/'; dotnet build gray-factory-mcp\GrayFactory.Mcp.slnx -c Release` (the final run after the last edits) → `exit=0`, `Build succeeded. 0 Warning(s), 0 Error(s)`.
- `$env:NUGET_PACKAGES = 'runtime/BUILD/nuget/'; dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release --no-build` (the final run after the last edits) → `exit=0`, all tests passed:
  - `GrayFactory.Mcp.Hook.Tests`: Passed 21, Failed 0, Skipped 0 (Total 21).
  - `GrayFactory.Tracking.Tests`: Passed 158, Failed 0, Skipped 0 (Total 158).
  - `GrayFactory.Board.Tests`: Passed 60, Failed 0, Skipped 0 (Total 60; was 34, 26 cases added counting `[Theory]`).
  - `GrayFactory.Mcp.Server.Tests`: Passed 80, Failed 0, Skipped 0 (Total 80).
- `git -C gray-factory-mcp status --short` → `exit=0`, only 5 files changed and 4 files added strictly inside `src/GrayFactory.Board/` and `tests/GrayFactory.Board.Tests/`.
- `git -C gray-factory-mcp diff --stat` → `exit=0`, edits only in `src/GrayFactory.Board/{BoardHost,BoardSnapshot,BoardSnapshotReader,TicketDocumentReader}.cs` and `tests/GrayFactory.Board.Tests/BoardSnapshotTests.cs`.

## JUDGMENT

### IssuesAndRisks

- `TicketLink` is a positional `record` with the property `IReadOnlyList<string> Sections`, so when comparing `TicketLink` instances in C# through `Equals`, reference equality is used by default for the `Sections` collection (this does not affect JSON serialization in `GET /api/board`).
- If on the file system a task statement file is changed within the same millisecond without a change in byte length and without a change in `LastWriteTimeUtc`, the cache will keep the old parse until `Length` or `LastWriteTimeUtc` changes (a direct consequence of the specified key `(FullPath, LastWriteTimeUtc, Length)`).

### FollowUp

- `REVIEWER` / `TESTER`: check the implementation of `TicketLinkIndex` and the `links` field in `GET /api/board` for ticket `T0084` and acceptance of the changes in `GrayFactory.Board`.
- `CODER` (next ticket `T0085`): connect the `links` field in the TypeScript model and the board interface `board/` (outside the scope of `T0084`).
