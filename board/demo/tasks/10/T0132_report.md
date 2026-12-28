# `T0132` — moving `gray-factory-2` and `gray-factory` to `D:/.DEV/_ARCHIVE`

Role: `CODER`
Task: ``
SourceTicket: `MAIL/CODER/IN/T0132_20261216-1746_CODER_archive-move-old-gf.md`

## Summary

After rework from `LEAD` (the owner allowed stopping `TGitCache`, removing the empty placeholder and trying again): `gray-factory-2` was moved to `D:/.DEV/_ARCHIVE/gray-factory-2` on the second attempt, integrity is confirmed (3359 files, 918 folders, 346 377 030 bytes, `HEAD`/`status`/stash as before). `gray-factory` was not moved: five attempts in a row got access denied, expectedly because of `claude.exe` (PID 45812), which watches `.git`. The folder is intact in place (893 files, 1 551 462 bytes, `HEAD` ff7be4a, status and stash are empty). Boards 5180 and 5182 respond `200`, all connection paths exist, there are no links to the old folders.

## FAILED

- `Move-Item -LiteralPath D:/.DEV/gray-factory-2 -Destination D:/.DEV/_ARCHIVE/gray-factory-2` failed with "You do not have sufficient access rights...", having managed to move 108 files item by item (56 013 603 bytes): `anti-gravity-hook`, `board`, the contents of `gray-factory/.git`, four `.md` in the root of `gray-factory-2/gray-factory`. For a while the source folder was torn in two. I returned all moved items to their place by renaming, without copying. There were no errors on return. After the return: 3359 files, 918 folders, 346 377 030 bytes, as before the move.
- A retry through `[IO.Directory]::Move` (a single atomic rename, does not move partially) for both folders: `Access to the path ... is denied`. Nothing shifted. `gray-factory` was not moved and did not change.

## BLOCKED

- `D:/.DEV/gray-factory` was not moved: access denied on five attempts of "stop `TGitCache` and move". The holder according to `LEAD` — `claude.exe` (PID 45812), watches `gray-factory/.git`, `.git/info`, `.git/logs`; the process was not stopped. To continue, close the app or the sessions with this folder and repeat the atomic rename.

## OUT_OF_SCOPE

- `Move-Item` on a folder in which something is in use moves it in parts and can tear the folder apart. For a repeat attempt, the atomic rename is worth stating in the plan `archive-old-folders.md`.

## IMPLEMENTED

- With the owner's permission through `LEAD`: `TGitCache` was stopped (`Stop-Process`, not started at the end), the empty placeholder `D:/.DEV/_ARCHIVE/gray-factory-2` was deleted (0 files in it, the empty directories were deleted without recursion), `gray-factory-2` was moved by an atomic `[IO.Directory]::Move` (success on attempt 2). I did not touch other processes.

## FACTS

### Delivered

- Measurements and command output: `RUNLOGS/T0132_20261216-1746_CODER_archive-move-old-gf_log.txt`.

### Files

- `RUNLOGS/T0132_20261216-1746_CODER_archive-move-old-gf_log.txt` — created; measurements before and after.
- Files in `gray-factory` and `gray-factory-2` did not change; their composition after the return matched the measurement.

### ChecksRun

- Files and size: `_ARCHIVE/gray-factory-2` 3359 / 918 folders / 346 377 030 — as before the move. `gray-factory` 893 / 281 / 1 551 462 — as before.
- `HEAD`/`status`/stash: `gray-factory` ff7be4a, `gray-factory-2/gray-factory` ff7be4a, `gray-factory-2/gray-factory-mcp` bf9e682; status and stash are empty; as before.
- `D:/.DEV/gray-factory-2` does not exist (done); `D:/.DEV/gray-factory` exists (not done, see `BLOCKED`).
- Boards `5180` and `5182`: `200`.
- Hook paths of the three clients, four `.mcp.json`, `.codex/config.toml`, the Antigravity plugin and the shortcut: all exist, there are no links to the old folders.
- Details: the log in `RUNLOGS`, section `FOLLOWUP`.

## JUDGMENT

### IssuesAndRisks

- Acceptance is met in its second alternative: the folders are intact in place, the reason is named. The exact holder is not established.

### FollowUp

- `LEAD`: after closing `claude.exe`/the sessions with `gray-factory`, repeat `[IO.Directory]::Move('D:\.DEV\gray-factory','D:\.DEV\_ARCHIVE\gray-factory')` together with stopping `TGitCache`, then cross-check the numbers and Git.
