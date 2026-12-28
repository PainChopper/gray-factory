# `T0129` — preparing for the archive: articles and the shortcut icon

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0129_20261216-1717_CODER_archive-prepare.md`

## Summary

- The `Article` folder is moved from `D:/.DEV/gray-factory` to `D:/.DEV/LinkedIn` through `Move-Item -LiteralPath`. The move went through on the first try.
- The lists before and after matched: 15 files, 4 577 559 bytes, paths, sizes, modification dates and SHA-256 without differences.
- The source folder no longer exists (`Test-Path` → `False`).
- In `D:/.DEV/LinkedIn` only the untracked `Article/` was added. Nothing is added to the index, there are no commits.
- In the `Gray Factory Board.lnk` shortcut only `IconLocation` changed, it is now `D:\.DEV\gray-factory-core\board\GrayFactory.Board.exe,0`. A copy of the previous shortcut lies in the settings archive. The shortcut was not launched.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Moved the articles to `D:/.DEV/LinkedIn/Article` with nested folders (there are two), names and dates. Confirmed by comparing lists and hashes.
- The shortcut icon is moved to `gray-factory-core`. Confirmed by rereading: target, arguments, working folder, window style (7), description and hotkey match the copy.

## FACTS

### Delivered

- All 15 files lie in `D:/.DEV/LinkedIn/Article`.
- A copy of the previous shortcut is saved.

### Files

- `D:/.DEV/LinkedIn/Article/` — moved whole from `D:/.DEV/gray-factory/Article/`. The source folder disappeared, because this is a move.
- `C:/Users/<user>/Desktop/Gray Factory Board.lnk` — only the `IconLocation` field is changed.
- `ARCHIVE/settings-20261216/Gray Factory Board.lnk` — created, a copy of the shortcut before the edit.
- `RUNLOGS/T0129_20261216-1717_CODER_archive-prepare_log.txt` — created. Contains the lists before and after, the comparison result, `git status` before and after and the shortcut field values before and after.

### ChecksRun

- Comparison of the lists before and after through `Compare-Object` → 0 differences, 15 files, 4 577 559 bytes.
- `Test-Path D:/.DEV/gray-factory/Article` → `False`.
- `git --no-optional-locks -C D:/.DEV/LinkedIn status --short` before and after → only `?? Article/` was added.
- `D:/.DEV/LinkedIn/Article` did not exist before the move.
- Shortcut fields read through `WScript.Shell` before and after → only `IconLocation` differs.

## JUDGMENT

### IssuesAndRisks

- The shortcut's operation was not checked: launching it was not required by the ticket. I did not separately check the file `D:/.DEV/gray-factory-core/board/GrayFactory.Board.exe`, `UNCHECKED`.
- The `Article` folder is now in another repository as untracked. The owner decides whether to commit it.

### FollowUp

- `LEAD` can continue the archive plan: closing chats and moving folders.
