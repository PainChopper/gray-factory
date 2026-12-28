# `T0127` — what else on the computer refers to the old folders

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0127_20261216-1700_ANALYST_old-folders-references.md`

## Summary

The old folders: `D:/.DEV/gray-factory` (A), `D:/.DEV/gray-factory-2` (B), `D:/.DEV/Gray Factory` (C). Nothing was changed or stopped.

- The active project files (`AGENTS.md`, `.mcp.json`, `.codex/`, `.agents/`, `*.ps1`, `.sln*`, `.csproj`, `.props`, `.code-workspace`, `.git` metadata) in cryptan-one, LoadGen, `intermobility-*`, the lab and `gray-factory-core` do not refer to A, B or C. The hooks and settings `~/.claude/settings.json`, `~/.codex/hooks.json`, `~/.gemini/config/hooks.json` are clean.
- Will break on a move: 2 groups.
  - The icon of the shortcut `Desktop/Gray Factory Board.lnk` is taken from B. The shortcut runs through the lab's `open-board.ps1`, it works. Only the icon will disappear.
  - The Claude app stores 61 Claude Code sessions with working folder A (23 not archived, 38 archived) and a list of A's worktrees (`git-worktrees.json`, 23 lines). Resuming these sessions after A is moved will not work (`HYPOTHESIS`: the app's behavior with a missing folder was not checked).
- Holding the folders: 4 `claude.exe` processes (PID 30400, 35948, 15544, 13880) with working folder A and 4 `GrayFactory.Mcp.Server.exe` processes (PID 32104, 51620, 22840, 11812) launched from `gray-factory-2/server-0003`. Confirms what was known from the ticket. The owner must close the chats.
- Harmless history: client settings, chat history, logs, build paths inside `gray-factory-core/*.dll|pdb`, old tickets and reports (204 files in 4 top-level folders of `D:/.DEV`).
- Autostart, scheduler, services, `Run`, environment variables, PowerShell profile, `~/.gitconfig`: no references to A, B, C.
- `UNCHECKED`: the working folder of processes where it is not visible in the command line, and the clients' databases (see `LimitsOfAnalysis`).

## FAILED

- The first launch of the search from Git Bash: MSYS rewrote the paths in the `-g '!/gray-factory/'` arguments to `C:/Program Files/Git/gray-factory/`. The exclusions did not work, the search went through the old folders too and did not fit within 120 s. I stopped only my own processes (`rg`, `bash`; PIDs 11224, 30772, 10488, 6260, 51676) and repeated the search from PowerShell. The results of the first launch were not used. Other processes were not affected.

## BLOCKED

none

## OUT_OF_SCOPE

- `D:/.DEV/gray-factory/.mcp.json` (inside A, `T0126`'s area) almost certainly launches the server from `gray-factory-2/server-0003`: processes 32104, 51620, 22840, 11812 were spawned by chats with working folder A. I did not open the file, this is a `HYPOTHESIS`. Check in `T0126`.
- Extra sessions: the Claude app has 23 non-archived sessions with working folder A, of which only 4 are live processes. Archiving them is up to the owner.

## CONCLUSIVE

- The question "what on this computer refers to A, B, C from outside them". Answer: the list below in `Delivered`. Basis: search (`rg -P`, case-insensitive) for all three paths in the variants `/`, `\`, `\\`, `D---DEV-…`, `%3A`, `..\…`, plus inspection of shortcuts, processes, registry, scheduler, services, profiles. Full output in the log.
- Active projects do not depend on A, B, C: a search over `D:/.DEV` outside A, B, C gave 204 files with matches in only 4 top-level folders (`cryptan-one-runtime` 57, `gray-factory-lab` 120, `gf-work` 14, `ingestion-lab` 13; see `Delivered`). Everywhere these are descriptions, old tickets, reports, logs and one-off scripts. The files of cryptan-one, LoadGen, `intermobility-*`, `gray-factory-core` gave no matches (except the `runtime` of the listed projects).
- Matches with `gray-factory-core/gray-factory`, `gray-factory-lab/gray-factory` and the MCP server name are filtered out by a regular expression and did not get into the "what to fix" list. Example: cryptan-one's and LoadGen's `AGENTS.md` refer to `D:/.DEV/gray-factory-core/gray-factory/router.md` — correct.
- What was known from the ticket is confirmed: the shortcut icon is taken from `gray-factory-2/board/GrayFactory.Board.exe`; the servers from B are held by Claude Code chats with working folder A.

## INCONCLUSIVE

- The working folder of processes not in the "holding" list (46 `dotnet|node|python|pwsh|cmd|bash|git` processes): it cannot be determined without `handle.exe`/`Process Explorer`. `UNCHECKED`. There are no matches in the command lines and executable paths of these processes.
- The contents of the Codex and Antigravity databases: not opened per the ticket's terms. They may hold old paths (`HYPOTHESIS`), the verdict for them is "harmless history".
- Why exactly the B server is running in chats of A (see `OUT_OF_SCOPE`): the source is a file inside A, it was not read.

## FACTS

### Delivered

Notation: A = `D:/.DEV/gray-factory`, B = `D:/.DEV/gray-factory-2`, C = `D:/.DEV/Gray Factory`. Verdicts: **WILL BREAK**, **HOLDS**, **HISTORY**.

#### 1. Will break on a move

| Where | What refers | Verdict | What to fix |
|---|---|---|---|
| Shortcut `C:/Users/<user>/Desktop/Gray Factory Board.lnk` | Icon `D:\.DEV\gray-factory-2\board\GrayFactory.Board.exe,0`. Target — `powershell.exe -File open-board.ps1`, working folder `gray-factory-lab` (both correct). `open-board.ps1:1` takes `D:\.DEV\gray-factory-core\board\GrayFactory.Board.exe` | WILL BREAK (only the icon) | Icon to `D:\.DEV\gray-factory-core\board\GrayFactory.Board.exe,0` (the file exists) |
| The Claude app's session files | 61 session files: `cwd` = A (57), `A/.claude/worktrees/agitated-greider-c953a2` (2), `A/.claude/worktrees/english-rules-710648` (2). 23 not archived, 38 archived. Among the non-archived 4 are live (see item 2) | WILL BREAK (resume, `HYPOTHESIS`) | Close the chats and, by the owner's decision, archive the non-archived sessions; do new work from `gray-factory-lab` |
| The Claude app's worktree list, `git-worktrees.json` | 23 occurrences of A, including `A/.claude/worktrees/{lead-claude-models,english-rules-710648,agitated-greider-c953a2}` and `A/.git` | WILL BREAK (the app's worktree list; `HYPOTHESIS`) | Do not edit; the entries will go with the worktrees by the owner's decision. This is part of moving A |
| The Claude app's service copy of git | Four occurrences of A | WILL BREAK (`HYPOTHESIS`) | The same: do not edit by hand |

#### 2. Holds the folders open

| PID | Started | Parent | What | Which folder it holds |
|---|---|---|---|---|
| 30400 | 2026-12-15 23:30:09 | 38672 `claude.exe` | `claude.exe`, `~/.claude/sessions/30400.json`: `cwd` = A, `entrypoint` `claude-desktop` | A (working folder) |
| 35948 | 2026-12-15 23:30:13 | 36620 `claude.exe` | same, `cwd` = A | A |
| 15544 | 2026-12-16 03:43:59 | 38672 `claude.exe` | same, `cwd` = A | A |
| 13880 | 2026-12-16 15:37:40 | 36620 `claude.exe` | same, `cwd` = A | A |
| 32104 | 2026-12-15 23:30:11 | 30400 | `GrayFactory.Mcp.Server.exe --runtime-root runtime`, exe in `D:\.DEV\gray-factory-2\server-0003\` | B (exe and 16 loaded modules from B) |
| 51620 | 2026-12-15 23:30:15 | 35948 | same | B |
| 22840 | 2026-12-16 03:44:00 | 15544 | same | B |
| 11812 | 2026-12-16 15:37:51 | 13880 | same | B |

- For PIDs 30400, 35948, 15544, 13880 folder A is visible in the command line (`workingDirectoriesAsGiven`) and in `~/.claude/sessions/<PID>.json` (`cwd`). I did not check an actual lock by handle (`UNCHECKED`).
- Servers 22840 and 11812 write call journals into `runtime/calls/` (`20261216T064400Z_22840.jsonl`, `20261216T183752Z_11812.jsonl`). Close them before moving B, otherwise the exe in B is busy.
- What to close: Claude Code chats with working folder A (4 live processes). The owner closes them. After closing, servers 32104, 51620, 22840, 11812 should end together with their parents (`HYPOTHESIS`).
- There are no other processes with path A, B or C in the executable or command line. The Claude Desktop app (parents 38672 and 36620) does not contain A, B, C in its command line.

#### 3. Harmless history

| Where | What | Verdict |
|---|---|---|
| Settings of Claude Code, Codex and Antigravity | Project entries and permissions for the old folders | HISTORY: after the move — just entries without a folder |
| Chat history, file versions and logs of the clients | Paths of A, B and C in old texts | HISTORY (I did not read the chats) |
| Memory of the clients | Outdated rules paths | HISTORY. Caveat: if Codex picks up the memory, it will look for the rules in A; the new rules are in `gray-factory-core/gray-factory` (`HYPOTHESIS`) |
| `D:/.DEV/gray-factory-core/{server-0003,board,anti-gravity-hook}/*.dll, *.pdb`, `hook/GrayFactory.Mcp.Hook.pdb` | Build path `D:\.DEV\gray-factory-2\gray-factory-mcp\src\...\obj\Release` (15 files; ASCII, no UTF-16) | HISTORY: the source path at build time, does not affect launching |
| `HANDOFF.md:60,82,89,93,104-110`, `HANDOFF-archive-*.md` (3 files) | Description of the old folders | HISTORY |
| `runtime/DOCS/connections.md:12`, `DOCS/board/requirements.md:65`, `DOCS/board/task-view/variant-{1,2,3}-*.html` (lines 273, 280, 290) | Text and mockups, line 12 of `connections.md` itself calls A, B, C outdated | HISTORY |
| `runtime/calls/20261216T183752Z_11812.jsonl:32` | The path of server B's exe in the journal | HISTORY |
| Old tickets, reports, logs, plans, archives of the lab | `runtime/MAIL` 86 files (including `T0126`, `T0127` themselves), `RUNLOGS` 6, `ARCHIVE` 8, `BUILD` 9 (`npm-cache/_logs`), `PLANS` 1 | HISTORY |
| `D:/.DEV/cryptan-one-runtime` | `MAIL` 56 files (ANALYST 7, CODER 29, REVIEWER 11, TESTER 9), `PLANS` 1; relative links to the old rules in several documents (links in the text will not open, they do not affect the project's work) | HISTORY |
| `D:/.DEV/gf-work` (14 files, 48 occurrences) | Documents and one-off scripts | HISTORY: on a repeat run the scripts will not find `rules/reviewer.md` in A (`HYPOTHESIS`), they are not part of the work |
| `D:/.DEV/ingestion-lab/ingestion-lab-agents-runtime/AUDIT/*` (12 files from 2026-11-25..26) and `temp/gray-factory-review-2026-11-28/manifest.md:3` | Old audits of LoadGen (13 files) | HISTORY |

#### 4. Checked and clean places (no references to A, B, C)

- Hooks of the three clients, `~/.claude/settings.json`, `~/.gitconfig`, the PowerShell profile.
- `.mcp.json`, `.codex/config.toml`, `open-board.ps1`, `.agents/plugins/gray-factory-lab/`; `cryptan-one/.mcp.json`, `cryptan-one/AGENTS.md`; `ingestion-lab/ingestion-lab/.mcp.json`, `AGENTS.md`; `gray-factory-lab/gray-factory-mcp/.mcp.json`, `AGENTS.md`; `gray-factory-core/gray-factory-mcp/AGENTS.md`. All `command` lead to `gray-factory-core/server-0003`.
- `intermobility-*` and the other folders of `D:/.DEV` (except the 4 in item 3): 0 occurrences.
- Autostart, taskbar, Start menu, task scheduler, services, environment variables (`Path` contains only the new paths `gray-factory-lab/runtime/BUILD/...`), shell profiles.
- The other desktop shortcuts do not refer to A, B, C.
- Git metadata (`.git/config`, `worktrees`, `modules`) in the repositories outside A, B, C: 0 occurrences. `.git` pointers to worktrees inside A exist only inside A itself.
- Settings of the other apps: 0 occurrences. The exception is the Claude app (item 1).

### ChecksRun

- Shortcuts: `WScript.Shell.CreateShortcut` over all `*.lnk` of the desktop, Start menu and startup folder. Found 1 shortcut referring to B (icon).
- Search: `rg -P -uu -n -o` over every top-level folder of `D:/.DEV` except A, B, C with a regular expression (see the log), excluding `state.db*`, `auth.json`, `node_modules`, `.git`, `bin`, `obj`, `*.exe|dll|pdb`, files over 5 MB. Result: 810 occurrences in 204 files. Separately: `.git` metadata of the repositories; `gray-factory-core` binaries (`rg -a`, ASCII and UTF-16LE); relative links `../gray-factory` (all of the first 20 found relate to documents); config files with `gray-factory/` without `core` (all links correct).
- Client folders: `rg -c` over the settings of Claude Code, Codex and Antigravity (files with keys, databases and chats excluded); for the chat history — only the number of files. For settings files the line and found path are printed.
- App settings: `rg -c`; for the Claude app's session files parsed the JSON (`cwd`, `isArchived`) without reading the chat.
- Processes: `Get-CimInstance Win32_Process` (PID, start time, parent, path, command line; only fragments with a path were taken into the report, the other arguments with `--allowedTools`/`--resume` were not copied), `Get-Process -Module` for 4 servers (16 modules from B each), `~/.claude/sessions/<PID>.json` (`cwd`, `startedAt`).
- Autostart: `Get-ScheduledTask`, `Win32_Service`, `HKCU/HKLM Run`, `WOW6432Node Run`, `RunOnce`, `[Environment]::GetEnvironmentVariables` (User, Machine), profiles and `~/.gitconfig`.
- Repeated search for all three paths in all spellings: performed with separate queries in `D:/.DEV`, the client folders and the app settings; all findings are assigned to items 1-3 above or explained as correct (`gray-factory-core`, `gray-factory-lab`, server name).

### EvidenceAndArtifacts

- `RUNLOGS/T0127_20261216-1700_ANALYST_old-folders-references_log.txt` — search pattern, list of places, output on processes and shortcuts, settings lines, all 810 occurrences in `D:/.DEV` as `file:line:found path`.
- `MAIL/ANALYST/IN/T0127_20261216-1700_ANALYST_old-folders-references.md` — the assignment.
- `DOCS/connections.md:12` — the owner's decision: A, B, C are outdated and await archiving.

## JUDGMENT

### LimitsOfAnalysis

- Strings were checked, not meaning: an occurrence in `HANDOFF.md` or a document counts as history if it is text and not a launch path. Launch paths (`command`, icon, `cwd`) were checked separately and are listed in items 1-2.
- Not opened: files with keys, `state.db*`, the clients' databases, chat bodies. Files over 5 MB in `D:/.DEV` are skipped. Caches, logs and `*.js` of the apps are skipped.
- The contents of A, B, C were not checked (`T0126`'s area), including `.mcp.json` inside A.
- The working folder of processes was determined from the command line and Claude session files, not from handles; for the other processes `UNCHECKED`.
- The registry was checked only in `Run`/`RunOnce` and environment variables; recent file lists (`MRU`, `JumpLists`) were not examined.
- Conclusions about app behavior with a missing folder are `HYPOTHESIS`, not checked by moving.
- State as of 2026-12-16 17:00-17:30; live processes may change.

### IssuesAndRisks

- While 4 chats with working folder A are open, A and `gray-factory-2/server-0003` cannot be moved (processes hold the directories; `HYPOTHESIS`: Windows will refuse the rename).
- If B is moved before the chats are closed, servers 32104, 51620, 22840, 11812 will keep working on loaded modules, but after a restart will not start from B: the server must be taken from `gray-factory-core/server-0003`. In the lab's `.mcp.json` and `.codex/config.toml` the path is already correct.
- The Claude app stores 23 non-archived sessions with working folder A. When resumed after the move they will open without a folder (`HYPOTHESIS`).
- Codex memory contains rules paths in A. If Codex is used for Gray Factory, it may look for the rules there (`HYPOTHESIS`).

### FollowUp

- Owner: close the Claude Code chats with working folder A (PIDs 30400, 35948, 15544, 13880), then make sure the servers from B (PIDs 32104, 51620, 22840, 11812) have ended; then decide on the 23 non-archived sessions in the Claude app.
- `LEAD`: assign the fix of the `Gray Factory Board.lnk` shortcut icon to `gray-factory-core/board/GrayFactory.Board.exe,0` as a separate ticket (I did not change it in this ticket).
- `LEAD`: cross-reference the contents of `D:/.DEV/gray-factory/.mcp.json` with the `T0126` report (the source of the B server in A's chats, `HYPOTHESIS`).
- `LEAD`: by the owner's decision, as a separate ticket — cleanup of client entries after archiving; for now they are harmless.
- `TESTER` (on `LEAD`'s condition): check the move of A and B on a copy after the chats are closed (Claude session resume behavior, launching the board by the shortcut).
