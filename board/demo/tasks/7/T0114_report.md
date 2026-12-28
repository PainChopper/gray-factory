# `T0114` — GrayFactory.Tracking folder layout: the build fails on IDE0130

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0114_20261216-0352_CODER_tracking-folders.md`

## Summary

Rework following the owner's decision (2026-12-16): the folders stay, the `GrayFactory.Tracking` namespace does not change, IDE0130 is turned off for this project only.
Outcome: 34 renames with 100% similarity plus one new file `src/GrayFactory.Tracking/.editorconfig`, all in the index, no commit. Build `-c Release`: 0 warnings, 0 errors. Tests on fresh binaries: 522 passed out of 522 in five assemblies.
The first build without the exemption failed (see `FAILED`).

## FAILED

- The build `dotnet build GrayFactory.Mcp.slnx -c Release` with `NUGET_PACKAGES=runtime/BUILD/nuget/` ended with 34 `IDE0130` errors in the `GrayFactory.Tracking` project. The reason according to the error text: the `GrayFactory.Tracking` namespace does not match the folder structure (`GrayFactory.Tracking.Model` and so on is expected). The rule is enabled as a build error; no mention of `IDE0130` was found in the repository's `.editorconfig`, `.props`, `.csproj` or `.globalconfig`, so where exactly the severity is set was not established (`UNCHECKED`). Why the build passed on the trial copy was not found out (`HYPOTHESIS`: style checking during the build was not enabled there, or there was a different `.editorconfig`).
- Fixed during rework: an IDE0130 exemption for the project (see `IMPLEMENTED`). The cause was found by LEAD: `D:/.DEV/.editorconfig` (lines 5 and 7) and `D:/.DEV/Directory.Build.props` above the repository make IDE0130 a build error.

## BLOCKED

none (lifted by the owner's decision). It was: the build can only be fixed outside Scope: either by changing namespaces in 34 files and `using` in dependent projects (contradicts the owner's option B), or by lowering/disabling `IDE0130` in the analyzer settings. The first and the second are forbidden by the ticket, and `csharp-coding.md` forbids suppressing diagnostics without the ticket's explicit permission. To continue, the owner's decision is needed: which of the options to choose, or to roll back the move.

## OUT_OF_SCOPE

- `T0113` and the trial copy: it is worth checking how the trial copy's configuration differed from the working one, since the build passed there.

## IMPLEMENTED

- Created `src/GrayFactory.Tracking/.editorconfig` (without `root = true`, UTF-8 without BOM): section `[*.cs]`, a comment and `dotnet_style_namespace_match_folder = false`. The line `dotnet_diagnostic.IDE0130.severity = none` was NOT needed: this one setting was enough. No other rules were disabled.
- Moved 34 files according to the ticket's layout (`Model` 12, `Storage` 3, `Commands` 13, `Import` 6) with `git mv`; `GrayFactory.Tracking.csproj` stayed in the project root. The file contents did not change.

## FACTS

### Delivered

- The move is in the Git index, without a commit.

### Files

- `gray-factory-mcp/src/GrayFactory.Tracking/{Model,Storage,Commands,Import}/*.cs` — 34 renames with 100% similarity.
- No other files were changed.

### ChecksRun

- Rework: `git status --short` before the edit: exactly 34 `R `, nothing extra.
- Rework: `dotnet build GrayFactory.Mcp.slnx -c Release`: 0 Warning(s), 0 Error(s), no IDE0130. Matched.
- Rework: `dotnet test ... --no-build` on fresh binaries: Hook.Tests 29, AntiGravityHook.Tests 60, Board.Tests 106, Server.Tests 91, Tracking.Tests 236; 522 in total, 0 failures. Matched.
- Rework: `git diff --cached -M --stat`: 35 files changed, 3 insertions; `git status --short` apart from `R ` shows only `A  src/GrayFactory.Tracking/.editorconfig`. Matched. Git warned that LF will be replaced with CRLF on a future touch (autocrlf), the contents did not change.
- Earlier checks before the rework: the build with 34 IDE0130 errors; the tests then ran on old binaries and are invalid.
- Before work, `git status --short` in `gray-factory-mcp` was empty, `main` at `2e23bf3`. Matched.
- `git diff --cached -M --stat`: 34 files changed, 0 insertions, 0 deletions. `git status --short` had no lines other than `R `. Matched.
- `dotnet build GrayFactory.Mcp.slnx -c Release`: 0 Warning(s), 34 Error(s), IDE0130. Did not match.
- `dotnet test GrayFactory.Mcp.slnx -c Release --no-build`: passed Hook.Tests 29, Board.Tests 106, Server.Tests 91, Tracking.Tests 236 (462 in total), but on binaries from before the move, so it is invalid as a check of the move.

## JUDGMENT

### IssuesAndRisks

none

### FollowUp

- LEAD: check the index and commit on the owner's command.
