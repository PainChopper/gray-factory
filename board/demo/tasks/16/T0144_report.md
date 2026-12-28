# `T0144` — Installing the server with the hint about open tasks

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0144_20261216-1901_CODER_install-open-tasks-server.md`

## Summary

The assignment is done, all Checks passed. `server-0004/` holds the `e87e107` build, the previous one (`8d008cc`) lies in `ARCHIVE/server-0004-8d008cc/`.

## FAILED

none

## BLOCKED

none (there were no processes from `server-0004/` either before or during the replacement).

## OUT_OF_SCOPE

- Already open lab chats keep `server-0003` processes; they will pick up the new server only after a restart.

## IMPLEMENTED

- `HEAD` = `e87e107`, `git status --short` empty. Publication: Release, `--self-contained false`, `NUGET_PACKAGES=BUILD/nuget`, into `BUILD/T0144/publish/` (code 0).
- Checked that no process is running from `server-0004/`.
- The contents of `server-0004/` were copied into `ARCHIVE/server-0004-8d008cc/`, `diff -r` empty; then `server-0004/` was cleared and filled with the new build.

## FACTS

- Hashes (sha256) of all files in `server-0004/` match `BUILD/T0144/publish/`, `diff -r` empty, no extra files. List: `RUNLOGS/T0144_server-hashes.txt`.
- The server was launched with the command and arguments from `.mcp.json`: `initialize` and `tools/list` answered, 12 tools, `list_tasks` has no `required`, the description of `get_or_create_task` contains `First call list_tasks without arguments`. Exit code 0.
- `list_tasks {}` → 3 tasks, all `IN_PROGRESS`. `list_tasks {state:"DONE"}` → 13 tasks, all `DONE`. Answers: `RUNLOGS/T0144_mcp-check.json` (the file encoding is the local cp1251, not UTF-8). Modifying tools were not called.
- `git -C gray-factory-mcp status --short` → empty. Boards 5180 and 5182 → 200; PIDs the same (43196 and 32160).
- `state.db`, settings, `server-0003`, other processes are not touched. Other logs: `RUNLOGS/T0144_publish.log`; check script: `BUILD/T0144/chk.py`.

## JUDGMENT

### IssuesAndRisks

- Replacing the files in `server-0004/` will affect only new launches. If a lab chat had been opened in the window between the check and the replacement, the process would hold locked files; the replacement went without errors, so there was none.

### FollowUp

- LEAD: restart the lab chats to see the new `list_tasks`.

**Restore procedure.** Close the lab clients, then clear `D:/.DEV/gray-factory-core/server-0004/` and copy into it the contents of `ARCHIVE/server-0004-8d008cc/`. The database does not change (schema `0004` is the same).
