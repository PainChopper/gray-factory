# `T0126` — what will be lost or broken inside the old folders on a move

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0126_20261216-1700_ANALYST_old-folders-contents.md`

## Summary

- Covered 6 repositories and worktrees: `gray-factory` (main and 3 worktrees in `.claude/worktrees/`), `gray-factory-2/gray-factory`, `gray-factory-2/gray-factory-mcp`. `D:/.DEV/Gray Factory` is not a repository.
- There are no unpushed commits in any of the six: `git log --branches HEAD --not --remotes` is empty everywhere. Stash is empty everywhere. There are no unfinished operations (merge, rebase). There are no worktrees on a detached `HEAD`, all three are on branches.
- `git status` of all six after the work matches the state before it.
- Existing only in the old folders: `gray-factory/Article/` (15 files, 4,4 MiB, not in Git, no copies by hash in `gray-factory-core` and `gray-factory-lab`) and the local branch `claude/agitated-greider-c953a2` (only as a name: its commit is in `origin/main`). `.mcp.json` in `gray-factory` is also only there, but it is itself tied to the old path.
- All the contents of `gray-factory-2` outside Git (the directories `board`, `hook`, `anti-gravity-hook`, `server-0003` and the ignored build directories in `gray-factory-mcp`) are reproducible. Four build directories match byte for byte the ones of the same name in `gray-factory-core`.
- The main breakage from a move: `gray-factory/.mcp.json` points to `D:/.DEV/gray-factory-2/server-0003/GrayFactory.Mcp.Server.exe`. After `gray-factory-2` is moved or deleted, the server in chats opened in `D:/.DEV/gray-factory` will stop starting. The rest of the absolute paths: the gitdir of three worktrees and a relative link in `AGENTS.md`.
- There are discrepancies with `Inputs` (see `CONCLUSIVE`, the item about discrepancies).

## FAILED

- The first batch call with `git fsck --lost-found --no-reflogs` was blocked by the auto mode classifier. `--lost-found` writes into `.git`, that is, changes the repository. The call was not executed, I struck out `fsck`. Together with it the other commands of that batch did not execute either, I reran them without `fsck`. There are no side changes, `git status` before and after matches.
- The check for "dangling commits" (objects without references) was not performed: it needs `fsck`. See `UNCHECKED` below.

## BLOCKED

none

## OUT_OF_SCOPE

- `D:/.DEV/gray-factory-core/gray-factory` does not contain the objects `bf9e682`, `2799752`, `4eadef3` (it is the rules repository, the objects belong to `gray-factory-mcp`). Nothing requires action. Mentioned only for clarity of the check.
- In `gray-factory-2/gray-factory-mcp/src/GrayFactory.Mcp.Hook/` lies only an ignored build leftover (27 files, 425 KiB). The project is renamed, in Git it is now `hooks/anthropic-hook/`. The same leftover is also in the clone `gray-factory-lab/gray-factory-mcp`. Proposal: at the next cleanup delete the leftovers under a separate ticket.
- In `gray-factory/.git/info/exclude` there is a line `/PROJECT.ingestion-lab.md`, there is no file in the folder. It leaves no traces.

## CONCLUSIVE

- The question "are there unpushed commits". Answer: no. Evidence for each repository:

  | Repository | Local `HEAD` | `git log --branches HEAD --not --remotes` | Cross-check with `git ls-remote` |
  |---|---|---|---|
  | `gray-factory` (main) | `main` `ff7be4a` | empty | `refs/heads/main` = `ff7be4a`, matches |
  | worktree `english-rules-710648` | `df9017b` | empty | `refs/heads/claude/english-rules-710648` = `df9017b` |
  | worktree `lead-claude-models` | `1cab8e7` | empty | `refs/heads/claude/lead-claude-models` = `1cab8e7` |
  | worktree `agitated-greider-c953a2` | `54362a9` | empty | the branch is not on the server, but the commit is in `origin/main` (`git branch -r --contains 54362a9` gives `origin/main`) |
  | `gray-factory-2/gray-factory` | `main` `ff7be4a` | empty | `main` = `ff7be4a`, matches |
  | `gray-factory-2/gray-factory-mcp` | `main` `bf9e682` | empty | `main` on the server is `2799752`, local `bf9e682` is its ancestor (checked with `merge-base --is-ancestor` in `gray-factory-lab/gray-factory-mcp` and `gray-factory-core/gray-factory-mcp`, both have both commits). The repository is 2 commits behind the server: `8f1c24f`, `2799752` |

  The branch `wip/transport` (`4eadef3`) is both on the server and in `refs/remotes`, there is no local branch.
- The question "stash". Answer: empty in all six, `git stash list` without output. The worktrees share one stash (common `.git`).
- The question "uncommitted edits". Answer: none. `git status` is clean in all six; the only `!!` entries are ignored paths, listed below.
- The question "worktrees on a detached `HEAD`". Answer: there are none. `git worktree list`: the main one on `main`, the others on `claude/…` branches. There are no branches reachable only from worktrees, except the local label `claude/agitated-greider-c953a2` (the commit is already in `origin/main`; only the branch name will be lost).
- The question "what exists only in the old folders". The answer is in `Delivered`, section "Only in the old folders". The match was checked by SHA-256 over all files of `gray-factory-core` and `gray-factory-lab` (8 628 files, without `.git`, `node_modules`, files over 20 MB, databases and secrets).
- The question "what will break from a move because of absolute paths". The answer is in `Delivered`, section "Will break from a move".
- Discrepancies with `Inputs`:
  1. `gray-factory-2` outside Git is not "only build results": besides the ignored build directories in `gray-factory-mcp` (≈233 MB) there are four whole directories outside the repositories there: `board` (55,4 MB), `server-0003` (56,8 MB), `hook` (0,19 MB), `anti-gravity-hook` (0,20 MB). These are publication results, and they match `gray-factory-core` byte for byte (the hash sum of all files matched for each directory, `diff` is empty). So in essence they are "build results", but not inside repositories.
  2. `D:/.DEV/Gray Factory`: "two empty folders" is right, but one of them is not simply empty: it is a chain of nested empty directories (no files, no links or junctions); the second is empty. The size of `intermobility-rules` in nominal bytes is 215 709 (≈211 KiB), not 266 KB; the figure from `Inputs` is most likely the size on disk (clusters). The file count is 23 against 23 found.
  3. That the three worktrees are "clean" is confirmed, but each has its own branch status: two track their remote branches, `agitated-greider-c953a2` has no upstream and is not on the server (the commit is in `origin/main`).
  4. `.mcp.json` in `gray-factory` does not just "lie outside Git": it points to `gray-factory-2` (see section "Will break").
  5. "No unpushed commits and no stash" is confirmed.
  6. `Article/` in `Inputs` as "the owner's articles": confirmed, 15 files.
- Folder sizes (bytes, `du -sb`, apparent): `gray-factory` 6 129 021 (≈5,8 MiB, 908 files); `gray-factory-2` 346 377 030 (≈330 MiB, 3 359 files); `D:/.DEV/Gray Factory` 215 709 (≈211 KiB, 23 files). There are no symbolic links or junctions in the three folders (`find -type l` is empty, `LinkType` is empty for the contents of `Gray Factory`).

## INCONCLUSIVE

- Dangling commits and objects without references (for example, lost after `reset`) were not checked: `git fsck` writes into `.git` with `--lost-found`, and the no-write variant was not run. Possible losses of this kind (`UNCHECKED`) are not visible through `git log --branches`.
- The reflog records (`.git/logs`) were not examined: the `english-rules` and `lead-claude-models` worktrees have `logs/`, they are not needed for the move.

## FACTS

### Delivered

#### Repositories

| Path | Remote | Branches (local) | Stash | Unpushed commits | `git status` |
|---|---|---|---|---|---|
| `D:/.DEV/gray-factory` | `PainChopper/gray-factory` | `main`, `claude/english-rules-710648`, `claude/lead-claude-models`, `claude/agitated-greider-c953a2` | 0 | 0 | clean, `!!` only `.claude/`, `.mcp.json`, `Article/` |
| `…/.claude/worktrees/agitated-greider-c953a2` | same | on `claude/agitated-greider-c953a2` (`54362a9`) | shared, 0 | 0 | clean, no `!!` |
| `…/.claude/worktrees/english-rules-710648` | same | on `claude/english-rules-710648` (`df9017b`) | shared, 0 | 0 | clean |
| `…/.claude/worktrees/lead-claude-models` | same | on `claude/lead-claude-models` (`1cab8e7`) | shared, 0 | 0 | clean |
| `D:/.DEV/gray-factory-2/gray-factory` | same | `main` (`ff7be4a`) | 0 | 0 | clean, no `!!` |
| `D:/.DEV/gray-factory-2/gray-factory-mcp` | `PainChopper/gray-factory-mcp` | `main` (`bf9e682`), 2 commits behind the server | 0 | 0 | clean, `!!` only build |

There are no nested repositories besides those listed (`find -name .git` found 4 in `gray-factory`, including the main one, and 2 in `gray-factory-2`; none in `Gray Factory`). There are no operations in progress (merge, rebase, cherry-pick).

#### Only in the old folders

| What | Path | Size | Date | Outside Git | Copy in `core`/`lab` by hash | Comment |
|---|---|---|---|---|---|---|
| The owner's articles | `gray-factory/Article/` | 4 577 559 B (15 files) | 29.11.2026 – 12.12.2026 | yes, in `.git/info/exclude` (`/Article/`), `git ls-files Article` = 0 | none | drafts and cover images |
| Local branch label | `gray-factory/.git`, `claude/agitated-greider-c953a2` | 41 bytes ref | 13.12.2026 | not a file | the commit is in `origin/main` | only the branch name is lost |
| `.mcp.json` | `gray-factory/.mcp.json` | 205 B | 15.12.2026 22:34 | yes, in `.git/info/exclude` | not checked (the server is needed) | see "Will break"; identical contents in `lab` were not searched for (`UNCHECKED`) |
| Empty directories | two folders in `Gray Factory/` | 0 | 19.09.2026 | not a repository | not applicable | no files |

Links: there are no links from the repository to `Article` (`grep` over files outside `.git`, `Article`, `.claude` is empty). There are no links from `Article` to repository files. Inside `Article` there is one relative link between two files in the same folder, it keeps working when the folder is moved whole; the external links are to GitHub and Wikipedia. The contents of the articles were not retold.

#### Ignored and untracked files

`gray-factory` (all paths under `.git/info/exclude`): `Article/` (above), `.mcp.json` (above), `.claude/` (267 772 B, only `worktrees/` with three worktrees; their files are identical to the ones tracked in Git, since the status is clean; date 12.12–13.12.2026).

`gray-factory-2/gray-factory`: no ignored or untracked ones.

`gray-factory-2/gray-factory-mcp` (all reproducible by building from sources, `UNCHECKED` as an actual rebuild; not unique, the same classes of directories are in `lab/gray-factory-mcp`):

| Path | Size B | Files | Date |
|---|---|---|---|
| `board/node_modules` | 114 879 225 | 2 400 | 14.12.2026 23:37 |
| `src/GrayFactory.Board/bin` | 55 319 136 | 54 | 14.12.2026 22:37 |
| `src/GrayFactory.Mcp.Server/bin` | 56 803 139 | 50 | 14.12.2026 16:11 |
| `src/GrayFactory.Board/obj` | 1 464 377 | 63 | 14.12.2026 22:37 |
| `src/GrayFactory.Mcp.Server/obj` | 484 216 | 26 | 14.12.2026 16:11 |
| `src/GrayFactory.Board/wwwroot` | 475 452 | 3 | 15.12.2026 18:53 |
| `src/GrayFactory.Mcp.Hook` (leftover of a renamed project) | 435 252 | 27 | 15.12.2026 18:06 |
| `hooks/anti-gravity-hook/obj` | 277 614 | 21 | 15.12.2026 18:06 |
| `hooks/anthropic-hook/obj` | 250 961 | 21 | 15.12.2026 18:06 |
| `src/GrayFactory.Tracking.Sqlite/obj` | 229 171 | 20 | 14.12.2026 16:11 |
| `hooks/anti-gravity-hook/bin` | 204 221 | 5 | 15.12.2026 18:06 |
| `src/GrayFactory.Tracking/obj` | 192 269 | 18 | 14.12.2026 16:11 |
| `hooks/anthropic-hook/bin` | 187 144 | 5 | 15.12.2026 18:06 |
| `src/GrayFactory.Tracking.Sqlite/bin` | 183 561 | 5 | 14.12.2026 16:11 |
| `src/GrayFactory.Tracking/bin` | 88 794 | 3 | 14.12.2026 16:11 |

Directories outside repositories in `gray-factory-2`: `board` 55 449 715 B (57 files, 15.12.2026 23:37), `server-0003` 56 803 139 B (50 files, 15.12.2026 18:54), `hook` 187 832 B (5 files, 15.12.2026 18:06), `anti-gravity-hook` 204 221 B (5 files, 15.12.2026 23:45). They match byte for byte the ones of the same name in `gray-factory-core` (same number of files, `sha256sum` of each, `diff` is empty). Consequently, they are not unique. There are no `state.db*`, `auth.json`, `.env*` databases, keys or certificates in the three folders (the search by names returned nothing), the contents of secrets and databases were not read.

#### Will break from a move

| What | Where | What is inside | What will break |
|---|---|---|---|
| The main thing. The server `command` in `.mcp.json` | `gray-factory/.mcp.json` (205 B) | `D:/.DEV/gray-factory-2/server-0003/GrayFactory.Mcp.Server.exe`, `--runtime-root runtime` | After `gray-factory-2` is moved or deleted, the `gray-factory` server will not start in chats opened in `D:/.DEV/gray-factory` (the owner's open chats work in this folder). Fix: path `D:/.DEV/gray-factory-core/server-0003/…` (the directory is identical by hash). The file is not in Git, deleting the folder will lose it |
| `.git` of the worktrees | `gray-factory/.claude/worktrees/{agitated-greider-c953a2,english-rules-710648,lead-claude-models}/.git` | `gitdir: D:/.DEV/gray-factory/.git/worktrees/<name>` | When `gray-factory` is moved, the worktrees will stop finding the repository. Fixed by `git worktree repair` (`UNCHECKED` in practice) |
| `gitdir` in the main repository | `gray-factory/.git/worktrees/<name>/gitdir` (3 files) | `D:/.DEV/gray-factory/.claude/worktrees/<name>/.git` | The same in the reverse direction: Git considers the worktrees "missing" (`prunable`), and `git worktree prune` or `gc` will forget them. Fixed by `git worktree repair` |
| Relative link by folder name | `gray-factory-2/gray-factory-mcp/AGENTS.md`, line 7 (file in Git) | `../../gray-factory-2/gray-factory/router.md` | The link is relative but contains the name `gray-factory-2`, and after a rename or move it will stop finding `router.md`. The file already points to the old folder anyway, not to `gray-factory-core` |
| Build service files | `gray-factory-2/gray-factory-mcp/**/obj` (`project.assets.json`, `*.nuget.*`, `FileListAbsolute.txt`, `staticwebassets.*.json`, `PublishOutputs.*.txt`, `sourcelink.json`) and `src/GrayFactory.Board/bin/…/staticwebassets.runtime.json` | absolute paths `D:/.DEV/gray-factory-2/…` | Not tracked by Git, recreated on rebuild. They break nothing for running copies; a build from the moved folder will take caches with wrong paths until `dotnet restore` (`UNCHECKED`) |
| Paths embedded in binaries | `gray-factory-2/{server-0003,hook,anti-gravity-hook,board}/*.dll, *.pdb` | the string `gray-factory-2` (source paths in debug data) | Does not get in the way of work, only debug paths. All these directories match `core` |
| Text mentions (not working paths) | two plans in `Gray Factory/intermobility-rules/plans/` | descriptions and examples | Launch nothing |

Not affected: `.git/config` of all repositories (only GitHub URLs and relative branch names, no absolute paths), the worktrees' `config.worktree` has only `core.longpaths`. There are no symlinks or junctions.

### ChecksRun

- `git --no-optional-locks -C <path> status -sb --porcelain=v1 --ignored`, `remote -v`, `branch -avv`, `stash list`, `worktree list`, `log --branches HEAD --not --remotes --oneline`, `rev-parse --git-dir --git-common-dir HEAD` for six repositories. Result: no unpushed commits, stash empty.
- `git ls-remote origin` for three unique remote repositories. Result: `gray-factory` `main` = `ff7be4a`, `claude/english-rules-710648` = `df9017b`, `claude/lead-claude-models` = `1cab8e7` (match the local ones); `gray-factory-mcp` `main` = `2799752`, `wip/transport` = `4eadef3`.
- `git branch -r --contains 54362a9` (in `gray-factory`) → `origin/main`; `git branch -r --contains bf9e682` (in `gray-factory-2/gray-factory-mcp`) → `origin/main`; `git merge-base --is-ancestor bf9e682 2799752` in the `lab` and `core` clones → code 0.
- Comparison of the directories `board`, `hook`, `anti-gravity-hook`, `server-0003` from `gray-factory-2` with `gray-factory-core` by SHA-256 of all files → match, `diff` is empty.
- Comparison of `Article/` (15 files) with a SHA-256 index of 8 628 files of `gray-factory-core` and `gray-factory-lab` → not a single match found. Control: the hash of `GrayFactory.Mcp.Server.exe` from `gray-factory-2` was found in the index (1 match), so the method works.
- `grep` over the text files of the three folders for `D:/.DEV`, `gray-factory-2`, `C:\Users` (without `node_modules`, `Article`) → the list of files above; `grep -a` over binaries for `gray-factory-2`.
- `find -name .git`, `find -type l`, `Get-ChildItem -Force` over `Gray Factory` (attributes, `LinkType`) → no links, no nested repositories.
- Search by names `state.db*`, `auth.json`, `.env*`, `*.pem`, `*.key`, `*secret*`, `*.pfx` → empty.
- `du -sb` over every folder and subfolder; `find -printf` for size and date.
- `git status` after the work: matches the `status` before it for all six.

### EvidenceAndArtifacts

- Command output: `RUNLOGS/T0126_20261216-1700_ANALYST_old-folders-contents_log.txt` (git output, `ls-remote`, statuses before and after, sizes). The outputs of background calls (the `du` list, the hash comparison of `Article`) did not get into the log, they are reproducible with the commands from the `ChecksRun` section; their results are given in this report.
- Confirmations in the folders themselves: `D:/.DEV/gray-factory/.mcp.json`, `D:/.DEV/gray-factory/.git/info/exclude` (lines `/Article/`, `.claude/worktrees/`, `.mcp.json`), `D:/.DEV/gray-factory/.claude/worktrees/*/.git`, `D:/.DEV/gray-factory/.git/worktrees/*/gitdir`, `D:/.DEV/gray-factory-2/gray-factory-mcp/AGENTS.md` (line 7).

## JUDGMENT

### LimitsOfAnalysis

- The cross-check of remote repositories was done only through `ls-remote`, `fetch` was not performed. So for `gray-factory-mcp` the local `refs/remotes/origin/main` is stale by 2 commits, and "nothing unpushed" was established by comparison with the current branches on the server through the `lab` and `core` clones, which have the needed objects.
- The match by hash was searched only in `gray-factory-core` and `gray-factory-lab` (as permitted), without `.git`, `node_modules`, files larger than 20 MB, databases and secrets. Copies of `Article` elsewhere on the disk (for example, in Obsidian, in the cloud) were not checked; in this check "no copy" means "not in `core` and `lab`".
- The contents of `.mcp.json` were read in full (205 B, no secrets, no tokens). Databases and secrets were not opened.
- Dangling objects and reflog were not checked (see `INCONCLUSIVE`).
- A rebuild from `gray-factory-2/gray-factory-mcp` was not run, the claim of build reproducibility rests on the presence of the sources in Git and the match of the publication results with `core`.

### IssuesAndRisks

- The main risk: `gray-factory/.mcp.json` refers to `gray-factory-2/server-0003`. If `gray-factory-2` is deleted or renamed before the fix, the server will not come up in the owner's chats in `D:/.DEV/gray-factory`. The file is untracked, it cannot be restored from Git.
- If `gray-factory` is moved whole, the three worktrees will need `git worktree repair`. If the folder is deleted rather than moved, these worktrees and the local branch `claude/agitated-greider-c953a2` are lost, but everything is already on the server.
- `Article/` (4,4 MiB) is protected by neither Git nor copies; when the old folders are deleted it will disappear irretrievably.
- `gray-factory-mcp` in `gray-factory-2` is 2 commits behind the server. If anyone still works in this folder, he works on stale sources (`HYPOTHESIS`: nobody works in `gray-factory-2` now).

### FollowUp

- `LEAD` and the owner: decide where to keep `Article/` before archiving or deleting (an archive in `ARCHIVE/`, another directory, a separate private repository). Otherwise it will be lost irretrievably.
- `LEAD`: before `gray-factory-2` is moved or deleted, change the path in `D:/.DEV/gray-factory/.mcp.json` to `D:/.DEV/gray-factory-core/server-0003/GrayFactory.Mcp.Server.exe`, when this server is not in use in the owner's chats (a separate ticket; the file was not changed in this ticket).
- `LEAD`: decide whether to keep the worktrees and the label `claude/agitated-greider-c953a2`; before moving `gray-factory` provide for `git worktree repair`.
- `ANALYST` under a separate ticket: check for the absence of dangling commits in `gray-factory` and `gray-factory-mcp` in a safe way, if the owner decides it is needed.
