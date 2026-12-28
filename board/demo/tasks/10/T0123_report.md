# `T0123` — Confirmation of the Gray Factory hook in Codex

Role: `CODER`
Task: `10`
SourceTicket: `MAIL/CODER/IN/T0123_20261216-1637_CODER_codex-hook-trust.md`

## Summary

The Gray Factory `PreToolUse` hook (`^mcp__gray[-_]factory__`, `GrayFactory.Mcp.Hook.exe --client codex`) in Codex is moved from `untrusted` to `trusted`. The confirmation was done through `config/batchWrite` of the service `codex app-server`, not manually through `/hooks`. A check from a new `app-server` process showed `trusted` with the same `currentHash`. The owner's `SessionStart` hook stayed `trusted` with the same key and hash. The `hooks.json` file did not change (SHA-256 as before). One `hooks.state` entry for our hook is added to `config.toml`; no other changes to `hooks.state` were found. All checks from the ticket passed. Residual risk: the comparison of `config.toml` is limited to the `hooks.state` section (the full file diff was not compared, see IssuesAndRisks).

## FAILED

- There were no failures requiring a workaround. The only write to `config.toml` was done by the app's standard method, answer `status: ok`.

## BLOCKED

- Not blocked. Confirmation with `/hooks` in the Codex interface was not needed, as the ticket assumed.

## OUT_OF_SCOPE

- Nothing found.

## IMPLEMENTED

- Step 1: in `C:/Users/<user>/.codex/hooks.json` `PreToolUse` has exactly one entry: `matcher` `^mcp__gray[-_]factory__`, command `D:\.DEV\gray-factory-core\hook\GrayFactory.Mcp.Hook.exe --client codex`. Matches the ticket.
- Step 2: `hooks/list` with `cwds: ["gray-factory-lab"]` returned exactly one suitable hook: `eventName` = `preToolUse`, `source` = `user`, `sourcePath` = this `hooks.json`, `matcher` matches. Key: `C:\Users\<user>\.codex\hooks.json:pre_tool_use:0:0`.
- Step 3: the hook was `untrusted`. Performed `config/batchWrite` with `keyPath` `hooks.state`, `mergeStrategy` `upsert`, `value` `{<key>: {trusted_hash: <currentHash>}}`, `reloadUserConfig` `true`, `filePath` `null`, `expectedVersion` `null`. Answer: `status: ok`, file `C:\Users\<user>\.codex\config.toml`.
- Step 4: a new `app-server` process returned for our hook `trustStatus` = `trusted`, `currentHash` = `sha256:18d6bf1d7ece0f40b501de983ab37a133ab88f8b395b6347b2eaa0d8928f1ad5` (the same before and after).
- Step 5: the `app-server` process launched by the script is ended (stdin closed, `wait`, `kill` if needed). The `BUILD/T0123/` folder with the script is deleted. The Codex app processes were not touched, `auth.json` was not read.

## FACTS

### Delivered

- The Gray Factory `PreToolUse` hook is confirmed in Codex. The state is confirmed by the `hooks/list` answer from a new `app-server` process.

### Files

- `C:/Users/<user>/.codex/config.toml` — changed through Codex's `config/batchWrite`: a `hooks.state` entry is added for the key `C:\Users\<user>\.codex\hooks.json:pre_tool_use:0:0`. The file hash before and after differs (before the write `config.toml` had already been changed at 16:37, before my launch).
- `C:/Users/<user>/.codex/hooks.json` — not changed. SHA-256 before and after: `95213a403b133434bc119771e4c0d350a9cedd85e7016bbeead0364e44593959`.
- `runtime/BUILD/T0123/` — the check script was created and deleted after work.

### ChecksRun

- Check of `hooks.json`: one entry in `PreToolUse`, matcher and command match the ticket. Result as expected.
- `hooks/list` before the write (new `app-server` process, `initialize` with `clientInfo`, then `initialized`): our hook `untrusted`, the owner's `SessionStart` `trusted`. As expected.
- `config/batchWrite` for `hooks.state` of our hook's key only: `status: ok`.
- `hooks/list` after the write (new `app-server` process): our hook `trusted`, key and `currentHash` as before. The owner's `SessionStart` `trusted`, key and `currentHash` as before (`sha256:b86b31d7c714bb99a62556aa0b1e302648ad17f5925338462287a3c2242d29f9`). Matches the expected.
- Comparison of `hooks.state` in `config.toml` before and after (TOML parsed in memory): only our hook's key changed (added). No other keys changed. Secret values were not printed.
- SHA-256 of `hooks.json`: before and after match.

## JUDGMENT

### IssuesAndRisks

- The full diff of `config.toml` was not compared: the file hash changed, but only `hooks.state` was cross-checked (before the write I had no copy of the contents outside the script's memory). If the Codex app changed another section of `config.toml` in parallel, the report does not show it. This is a residual risk, not a found problem.
- Trust is granted by `currentHash` = `sha256:18d6bf1d…8f1ad5`. If `hooks.json` or the hook executable changes, the hash will change and trust will have to be granted again.
- The ticket marks the write path to `hooks.state` as `UNCHECKED` from the Codex sources. The actual call went through and is confirmed by rereading, so there are no notes on the schema.

### FollowUp

- How to revoke trust: delete the `hooks.state` entry for the key `C:\Users\<user>\.codex\hooks.json:pre_tool_use:0:0` in `C:/Users/<user>/.codex/config.toml` (or write through `config/batchWrite` with `value: null` and `mergeStrategy: replace`), or change `hooks.json` / the hook command, which resets trust by hash. Before granting it again it is recommended to cross-check `currentHash` through `hooks/list`.
- The owner can cross-check the state through `/hooks` in Codex (`trusted` is expected for `PreToolUse` and `SessionStart`). LEAD or the owner decides whether a full diff check of `config.toml` is needed.
