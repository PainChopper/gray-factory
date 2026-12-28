# `T0119` — Assembly of gray-factory-core and a clone of the rules in the lab

Role: `CODER`
Task: `10`
SourceTicket: `MAIL/CODER/IN/T0119_20261216-1618_CODER_assemble-core.md`

## Summary

Created: `D:/.DEV/gray-factory-core/` (clones of `gray-factory` and `gray-factory-mcp`, copies of `server-0003`, `board`, `hook`, `anti-gravity-hook`) and `gray-factory/` (clone of the rules). All clones are on `main`, clean, level with `origin/main`: rules at `ff7be4a`, program at `bf9e682`. The file copies match `gray-factory-2` by file list and SHA-256 (50, 57, 5, 5 files). The hook answers correctly: `claude-code` without the argument and `codex` with `--client codex`. `gray-factory-2`, processes, settings and hooks were not changed.

Discrepancy with the ticket: the ticket states that there are no paths to `gray-factory-2` inside the copied builds. In fact 15 files (`*.dll`, `*.pdb` in `server-0003`, `board`, `hook`, `anti-gravity-hook`) have strings `D:\.DEV\gray-factory-2\gray-factory-mcp\...`. These are source paths from debug symbols (PDB, `obj\Release`), not configuration. The configuration files (`*.json`, `web.config`, `runtimeconfig.json`) do not contain these strings. The work is not broken by this, but on a later move (for example, when `gray-factory-2` is deleted) these paths will remain in the debug symbols.

## FAILED

- No. All steps were done on the first try. The clones from GitHub went through without errors.

## BLOCKED

- No.

## OUT_OF_SCOPE

- The ticket (Inputs) states that the builds have no paths to `gray-factory-2`. In fact the strings are in the PDB and in 8 `.dll` files as build paths. Proposal: the owner or `LEAD` decides whether the program needs to be rebuilt from `gray-factory-core/gray-factory-mcp` (then the paths will disappear) or whether to accept this as tolerable. The rebuild is not part of the ticket and was not performed.

## IMPLEMENTED

- Created the folders `D:/.DEV/gray-factory-core/` and `gray-factory/` (neither folder existed before the start).
- `D:/.DEV/gray-factory-core/gray-factory` — `git clone --branch main` from `https://github.com/PainChopper/gray-factory.git`.
- `D:/.DEV/gray-factory-core/gray-factory-mcp` — `git clone --branch main` from `https://github.com/PainChopper/gray-factory-mcp.git`.
- `gray-factory` — `git clone --branch main` from `https://github.com/PainChopper/gray-factory.git`.
- `server-0003`, `board`, `hook`, `anti-gravity-hook` copied whole from `D:/.DEV/gray-factory-2/` into `D:/.DEV/gray-factory-core/`.
- Reading `gray-factory-2`: only for copying and checking, no writes.

## FACTS

### Delivered

- `D:/.DEV/gray-factory-core/` — the finished assembly: `gray-factory` (rules, `ff7be4a`), `gray-factory-mcp` (program, `bf9e682`), `server-0003` (50 files), `board` (57), `hook` (5), `anti-gravity-hook` (5).
- `gray-factory/` — clone of the rules at `ff7be4a`.

### Files

- Created: `D:/.DEV/gray-factory-core/gray-factory/`, `D:/.DEV/gray-factory-core/gray-factory-mcp/`, `D:/.DEV/gray-factory-core/server-0003/`, `D:/.DEV/gray-factory-core/board/`, `D:/.DEV/gray-factory-core/hook/`, `D:/.DEV/gray-factory-core/anti-gravity-hook/`, `gray-factory/`.
- Changed: nothing. The files of `gray-factory-2`, hooks, `settings.json`, `hooks.json`, `config.toml`, `AGENTS.md`, boards and servers were not changed.
- This report is the only file written to the `WriteAllowlist` (`MAIL/CODER/OUT/`).

### ChecksRun

- `git -C <each clone> status -sb` → `## main...origin/main` for all three, the working copy is clean.
- `git -C <each clone> log -1 --oneline` → `gray-factory-core/gray-factory`: `ff7be4a docs: tell the lead to stop and not open the database when the server tools are missing`; `gray-factory-core/gray-factory-mcp`: `bf9e682 feat: let the Claude Code hook set another client name for Codex`; `gray-factory-lab/gray-factory`: `ff7be4a`. Matches the expected. `origin/main` points to the same commits.
- File list: `diff` of the path lists of `gray-factory-2` and the copies → 0 differences for `server-0003` (50), `board` (57), `hook` (5), `anti-gravity-hook` (5).
- SHA-256 (`sha256sum` of every file, sorted by path) → 0 differing lines for all four folders. The intermediate lists are kept in the session's temporary directory, not in `RUNTIME_ROOT`, since the `WriteAllowlist` does not allow writing there.
- Hook without the argument: `echo '{"session_id":"s","hook_event_name":"PreToolUse","tool_input":{}}' | D:/.DEV/gray-factory-core/hook/GrayFactory.Mcp.Hook.exe` → exit 0, the answer has `"client":"claude-code"`, `permissionDecision: allow`.
- Hook with `--client codex` on the same input → exit 0, the answer has `"client":"codex"`.
- Path check: `grep -a 'gray-factory-2'` over the copies → 15 files (see the discrepancy above), no matches in `*.json`/`web.config`.
- The hook does not access the DB (`Program.cs`: only stdin and stdout), so the test did not change state.

## JUDGMENT

### IssuesAndRisks

- `gray-factory-2` paths in PDB and `.dll`: they do not affect work, but if `gray-factory-2` is archived or deleted, the debug symbols will point to nonexistent paths. The program's operation is not affected.
- Only the current copy was checked. The program in `gray-factory-core` is assembled from `gray-factory-2` (the same build), not rebuilt from the clone. The `bf9e682` match confirms the sources, but not that the binaries were built from exactly this commit. This corresponds to the ticket ("we copy the finished builds, we do not build anew").
- The clones were made from GitHub at the current `origin/main`. If there are new commits on GitHub, the clones stay at `ff7be4a` and `bf9e682` until `git pull`. For the ticket this is correct.
- Not checked: running servers and boards from `gray-factory-core` (the ticket does not require it; switching is T0120+).

### FollowUp

- `LEAD`: decide whether to accept the `gray-factory-2` paths in the debug symbols or rebuild the program from `gray-factory-core` (see OUT_OF_SCOPE). The next step of assembly and switching is separate tickets.
- Before archiving `gray-factory-2` (at the owner's request), repeat the SHA-256 comparison so that `gray-factory-core` stays complete.
