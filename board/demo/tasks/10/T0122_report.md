# Report T0122 — cryptan-one, LoadGen and the boards moved to gray-factory-core

Role: CODER. Task: 10. Status: done, all Checks passed.

## What was done

1. There are no `GrayFactory.Mcp.Server.exe` processes with the runtime of cryptan-one and LoadGen (all running servers look at the lab's runtime), so both projects are switched.
2. Backups in `runtime/ARCHIVE/settings-20261216/`:
   - `T0122_cryptan-one_mcp.json.bak` and `T0122_cryptan-one_AGENTS.md.bak`
   - `T0122_LoadGen_mcp.json.bak` and `T0122_LoadGen_AGENTS.md.bak`
   - `T0122_lab_open-board.ps1.bak`
3. Path edits (encoding and line endings preserved, only the path substring changed):

```diff
# D:/.DEV/cryptan-one/.mcp.json
-      "command": "D:/.DEV/gray-factory-2/server-0003/GrayFactory.Mcp.Server.exe",
+      "command": "D:/.DEV/gray-factory-core/server-0003/GrayFactory.Mcp.Server.exe",
# D:/.DEV/ingestion-lab/ingestion-lab/.mcp.json  (the same)
-      "command": "D:/.DEV/gray-factory-2/server-0003/GrayFactory.Mcp.Server.exe",
+      "command": "D:/.DEV/gray-factory-core/server-0003/GrayFactory.Mcp.Server.exe",
# D:/.DEV/cryptan-one/AGENTS.md
-...read the file `../gray-factory/router.md` ...
+...read the file `D:/.DEV/gray-factory-core/gray-factory/router.md` ...
-...reads `../gray-factory/rules/csharp-coding.md`.
+...reads `D:/.DEV/gray-factory-core/gray-factory/rules/csharp-coding.md`.
-...read `../gray-factory/rules/review-csharp.md`.
+...read `D:/.DEV/gray-factory-core/gray-factory/rules/review-csharp.md`.
# D:/.DEV/ingestion-lab/ingestion-lab/AGENTS.md
-Read the [shared router](../../gray-factory/router.md) before starting work.
+Read the [shared router](D:/.DEV/gray-factory-core/gray-factory/router.md) before starting work.
# open-board.ps1
-$exe = 'D:\.DEV\gray-factory-2\board\GrayFactory.Board.exe'
+$exe = 'D:\.DEV\gray-factory-core\board\GrayFactory.Board.exe'
```

   `--runtime-root` in both `.mcp.json` is as before.
4. Boards one by one: the old process was checked by its command line (gray-factory-2\board) and stopped, the new one was launched through `Win32_Process.Create` (ShowWindow=0, working folder `gray-factory-core\board`) with the previous parameters.
   - 5180: PID 24832, `--runtime-root runtime`
   - 5182: PID 32160, `--runtime-root D:\.DEV\ingestion-lab\ingestion-lab-agents-runtime --port 5182`

## Checks

- Both `.mcp.json` parse as JSON, the server exe exists in core: yes.
- Links to the rules: `router.md`, `rules/csharp-coding.md`, `rules/review-csharp.md` exist in `gray-factory-core/gray-factory`: yes.
- Comparison with the copies (git diff --no-index): only the listed path lines changed.
- `/` and `/api/board` on 5180 and 5182 -> 200. The first request of `/api/board` on 5182 ran into a 5 s timeout (cold start), retry: 200 in 0.27 s.
- There are no board processes from gray-factory-2; both are launched from `gray-factory-core\board`.

## Notes

- I did not check or change the shortcut `Gray Factory Board.lnk`: it is outside the WriteAllowlist for edits, and `open-board.ps1` already points to core. If the shortcut launches the exe directly from gray-factory-2, it needs to be fixed separately.
- I did not touch the lab servers (`GrayFactory.Mcp.Server.exe` from gray-factory-2, 5 processes): outside Scope.
- I did not open or copy `state.db`. No commits. Already open cryptan-one and LoadGen chats will pick up the new path only after a restart.

## How to return

Copy the `.bak` files from `runtime/ARCHIVE/settings-20261216/` back to their places (the name makes clear where from): `.mcp.json` and `AGENTS.md` of both projects and `open-board.ps1`. Boards: stop the processes from gray-factory-core and launch `D:\.DEV\gray-factory-2\board\GrayFactory.Board.exe` with the same arguments.
