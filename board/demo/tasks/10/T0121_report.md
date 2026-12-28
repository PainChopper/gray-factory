# `T0121` — Common hooks and lab connections

Role: `CODER`
Task: `10`
SourceTicket: `MAIL/CODER/IN/T0121_20261216-1620_CODER_shared-hooks-lab.md`

## Summary

All seven steps are done, all `Checks` passed. Each client's hook now stands in exactly one place and leads to `gray-factory-core`; the lab server is connected through `.mcp.json` (Claude Code), `.codex/config.toml` (Codex) and the plugin `.agents/plugins/gray-factory-lab` (Antigravity). A copy of Claude Code memory is made, the SHA-256 of all 18 files matched. Not checked: the hooks working in live clients (the clients were not launched; the owner will confirm Codex through `/hooks`; the path `.gemini/config/hooks.json` as Antigravity's common location per the spec is not checked live).

## FAILED

- The first edit of `C:/Users/<user>/.claude/settings.json` through `sed -i` changed CRLF line endings to LF (Git Bash `sed` strips `\r`). I noticed it at once by `diff`, rewrote the file byte for byte from the backup with one path replaced (Python, `rb`/`wb` mode). Result: CRLF is preserved, only the path differs. The client did not reread the file between the edits.

## BLOCKED

- No.

## OUT_OF_SCOPE

- `C:/Users/<user>/.gemini/config/config.json` has a mention of `gray-factory` (found by search; I did not edit or go through the file). If there is an old path or connection there, that is a separate decision for `LEAD`.
- The folder `D:/.DEV/gf-work/.agents/plugins/` is empty after the move (it remained empty, I did not delete it).
- `gray-factory-lab` is not a Git repository, `git status` is unavailable there; I compared against the backups.

## IMPLEMENTED

- Step 1: backups and SHA-256 in `ARCHIVE/settings-20261216/` (list in `SHA256-T0121.txt`).
- Step 2: Claude Code `settings.json` — only the hook path replaced with `D:/.DEV/gray-factory-core/hook/GrayFactory.Mcp.Hook.exe`.
- Step 3: `PreToolUse` added to `.codex/hooks.json` (matcher `^mcp__gray[-_]factory__`, `--client codex`); `description` and `SessionStart` untouched. The hook and the comment about it are removed from the lab's `.codex/config.toml`, the server path is moved to `server-0003` in core.
- Step 4: created `C:/Users/<user>/.gemini/config/hooks.json` (the file did not exist before), contents — the plugin's `hooks.json` with the path to core.
- Step 5: the plugin is moved to `.agents/plugins/gray-factory-lab/` (`plugin.json`, `mcp_config.json`). Before deleting `gf-work/.agents/plugins/gray-factory-lab/` I checked byte for byte (`cmp`) that the copy in the backup folder equals the source. In `plugin.json` the mention of the hook is removed from the description, in `mcp_config.json` the path is to core.
- Step 6: created `.mcp.json`; in `gray-factory-mcp/.mcp.json` the path is fixed to `D:/.DEV/gray-factory-core/server-0003/GrayFactory.Mcp.Server.exe` (both files are identical by SHA-256).
- Step 7: memory copied into `C:/Users/<user>/.claude/projects/D---DEV-gray-factory-lab/memory/` (the target folder did not exist).

## FACTS

### Delivered

- Backups: `ARCHIVE/settings-20261216/` — `claude-user__settings.json`, `codex-user__hooks.json`, `lab__codex__config.toml`, `lab__gray-factory-mcp__.mcp.json`, `gf-work-plugin-gray-factory-lab/` (4 files, including `hooks.json` and `agent-id-hook.mjs`), `SHA256-T0121.txt`. The `T0122_*.bak` files in the same folder belong to another assignee, I did not touch them.
- How to return everything: copy `claude-user__settings.json` to `C:/Users/<user>/.claude/settings.json`; `codex-user__hooks.json` to `C:/Users/<user>/.codex/hooks.json`; `lab__codex__config.toml` to `.codex/config.toml`; `lab__gray-factory-mcp__.mcp.json` to `gray-factory-mcp/.mcp.json`; the folder `gf-work-plugin-gray-factory-lab/` to `D:/.DEV/gf-work/.agents/plugins/gray-factory-lab/`; delete the new `C:/Users/<user>/.gemini/config/hooks.json`, `.mcp.json`, `.agents/`, `C:/Users/<user>/.claude/projects/D---DEV-gray-factory-lab/memory/`. Cross-check against `SHA256-T0121.txt`.

SHA-256 before the edit (from `SHA256-T0121.txt`): settings.json `e6844053…1df9`, codex hooks.json `1e184fe5…4077`, lab config.toml `ad4acfec…a500`, gray-factory-mcp .mcp.json `c69752be…f1f9`.
SHA-256 after: settings.json `a4caaff3…ae21`, codex hooks.json `95213a40…3959`, gemini hooks.json `90b5c91b…5308`, config.toml `166f4500…c6a`, both `.mcp.json` `15231c9d…227b`, mcp_config.json `8f6fcfab…5b5f`, plugin.json `5e368d36…4a44`.

### Files

Changed: `C:/Users/<user>/.claude/settings.json`, `C:/Users/<user>/.codex/hooks.json`, `.codex/config.toml`, `gray-factory-mcp/.mcp.json`.
Created: `C:/Users/<user>/.gemini/config/hooks.json`, `.mcp.json`, `.agents/plugins/gray-factory-lab/{plugin.json,mcp_config.json}`, memory `D---DEV-gray-factory-lab/memory/` (18 files), backups.
Deleted: `D:/.DEV/gf-work/.agents/plugins/gray-factory-lab/` (after checking the copy).

Diff `C:/Users/<user>/.claude/settings.json` (comparison ignoring CR; CRLF preserved):
```
48c48
<             "command": "D:/.DEV/gray-factory-2/hook/GrayFactory.Mcp.Hook.exe"
---
>             "command": "D:/.DEV/gray-factory-core/hook/GrayFactory.Mcp.Hook.exe"
```

Diff `C:/Users/<user>/.codex/hooks.json`:
```
3a4,14
>     "PreToolUse": [
>       {
>         "matcher": "^mcp__gray[-_]factory__",
>         "hooks": [
>           {
>             "type": "command",
>             "command": "D:\\.DEV\\gray-factory-core\\hook\\GrayFactory.Mcp.Hook.exe --client codex"
>           }
>         ]
>       }
>     ],
```

Diff `.codex/config.toml` (result — the whole file):
```
[mcp_servers.gray-factory]
command = 'D:\.DEV\gray-factory-core\server-0003\GrayFactory.Mcp.Server.exe'
args = ["--runtime-root", "runtime"]
```
Removed: two comment lines about the hook and the blocks `[[hooks.PreToolUse]]` and `[[hooks.PreToolUse.hooks]]` (matcher, type, command). Server path: `gray-factory-2\server-0003` replaced with `gray-factory-core\server-0003`.

Diff `gray-factory-mcp/.mcp.json`:
```
<       "command": "D:/.DEV/gray-factory-2/server/GrayFactory.Mcp.Server.exe",
>       "command": "D:/.DEV/gray-factory-core/server-0003/GrayFactory.Mcp.Server.exe",
```

New `C:/Users/<user>/.gemini/config/hooks.json`: the contents of the plugin's `hooks.json` (`gray-factory-agent-id`, matcher `^call_mcp_tool$|gray-factory`, timeout 10), command `D:/.DEV/gray-factory-core/anti-gravity-hook/GrayFactory.AntiGravityHook.exe`.

`plugin.json`: `description` is now `Local Gray Factory ticket server for gray-factory-lab.` (was: `…server and PreToolUse agentId hook for gray-factory-lab.`).

### ChecksRun

- JSON and TOML: all changed and new files parse (`json.loads`, `tomllib`), no BOM, UTF-8. The Russian text in the Codex `hooks.json` is preserved (`description`, `statusMessage`).
- Comparison with the copy: `settings.json` — one line; Codex `hooks.json` — only the insertion of `PreToolUse`.
- Program paths: `hook/GrayFactory.Mcp.Hook.exe`, `server-0003/GrayFactory.Mcp.Server.exe`, `anti-gravity-hook/GrayFactory.AntiGravityHook.exe` exist in core.
- Search for `gray-factory-2` in `settings.json`, Codex `hooks.json`, `.gemini/config/hooks.json`, `.codex/`, `.mcp.json`, `.agents/`, `gray-factory-mcp/.mcp.json`: empty.
- Test calls through `cmd //c`:
  - Claude Code (`mcp__gray-factory__probe`, without arguments): `"client":"claude-code","agentId":"main"`.
  - Codex (`mcp__gray_factory__probe`, `--client codex`): `"client":"codex"`.
  - Antigravity (`call_mcp_tool` for `gray-factory`): `"client":"antigravity"`, with `sessionHash`.
- Each client's hook is found in exactly one place: Claude Code — only `settings.json`; Codex — only `~/.codex/hooks.json` (not in the lab's `.codex/config.toml`); Antigravity — only `~/.gemini/config/hooks.json` (there is no hook in the lab's `.agents/`, in the gf-work plugin it is deleted).
- Memory: 18 files in the source and in the copy, `sha256sum` matched for all; the source folder did not change.
- Did not open `C:/Users/<user>/.codex/config.toml` or `auth.json`, did not stop processes, did not launch clients.

## JUDGMENT

### IssuesAndRisks

- Hooks in live clients are not checked: only the command's work with a test input is confirmed. Codex requires trust through `/hooks`; Antigravity will read the common `~/.gemini/config/hooks.json` only if the path is correct (according to the documentation, not checked live).
- The Antigravity plugin is removed from `gf-work`; if Antigravity is open on `gf-work`, it will no longer see the server from there.
- Running Claude Code sessions will apply the new hook path after a restart or a settings reload.

### FollowUp

- `LEAD`: check Codex through `/hooks`; after restarting Antigravity make sure the hook fires; settle the question of Antigravity's `config.json` (OUT_OF_SCOPE).
