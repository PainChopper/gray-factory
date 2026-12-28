# Report on ticket T0110: Live check of `conversationId` and `rootConversationId` in the Antigravity `PreToolUse` hook

- **Ticket:** T0110
- **Task:** #8 (Antigravity hook subagent restriction)
- **Role:** TESTER
- **Date:** 2026-12-16
- **Status:** PASS

## 1. Summary

The contract of the `conversationId` and `rootConversationId` fields in the `stdin` of the Antigravity `PreToolUse` hook is confirmed by live `call_mcp_tool` calls from the main chat (lead) and a subagent (`self`):
- In the main chat `conversationId` and `rootConversationId` match (`isRootEqual: true`).
- In the `self` subagent the values differ (`isRootEqual: false`), and the subagent's `rootConversationIdHash` exactly matches the main chat's `conversationIdHash`.
- The file `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\hooks.json` is restored byte for byte from the backup, the SHA-256 checksum before and after matches.
- Raw identifiers were not saved anywhere.

## 2. Restore and integrity of `hooks.json`

- Original file: `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\hooks.json` (339 bytes).
- Backup: `runtime\BUILD\T0110\hooks.json.bak` (339 bytes).
- SHA-256 before modification: `6574ed753f133611380a2e8f08204249fab05b2a3efb330c1de909a63a5df0dc`.
- SHA-256 after restore: `6574ed753f133611380a2e8f08204249fab05b2a3efb330c1de909a63a5df0dc`.
- Byte-for-byte comparison of `hooks.json` and `hooks.json.bak`: match confirmed (`BYTE_EQUAL=True`).

## 3. Observation results (`root-probe.jsonl`)

The diagnostic script `runtime\BUILD\T0110\root-probe.mjs` (checked with `node --check`, exit code 0) recorded 6 calls in `runtime\BUILD\T0110\root-probe.jsonl`:

| № | Time (UTC) | Context | `toolName` | `serverName` | `conversationId` (type / len) | `rootConversationId` (type / len) | `isRootEqual` | `conversationIdHash` | `rootConversationIdHash` |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `2026-12-16T02:00:06.792Z` | Main chat | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `true` | `d597a046` | `d597a046` |
| 2 | `2026-12-16T02:00:07.134Z` | Main chat | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `true` | `d597a046` | `d597a046` |
| 3 | `2026-12-16T02:00:41.256Z` | Main chat | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `true` | `d597a046` | `d597a046` |
| 4 | `2026-12-16T02:00:41.654Z` | Main chat | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `true` | `d597a046` | `d597a046` |
| 5 | `2026-12-16T02:00:42.115Z` | Main chat | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `true` | `d597a046` | `d597a046` |
| 6 | `2026-12-16T02:00:50.656Z` | Subagent `self` | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` / `36` | `string` / `36` | `false` | `bbba83ac06a78f9bc6eb1ebd935be059cdcbf9c2d7652024169c130f7ace188e` | `d597a046` |

### Key facts

1. **Main chat (lead):** in all 5 recorded calls:
   - `isRootEqual`: `true`
   - `conversationIdHash`: `d597a046`
   - `rootConversationIdHash`: `d597a046`
2. **Subagent `self`:** in the recorded call (row 6):
   - `isRootEqual`: `false`
   - `conversationIdHash`: `bbba83ac06a78f9bc6eb1ebd935be059cdcbf9c2d7652024169c130f7ace188e`
   - `rootConversationIdHash`: `d597a046`
3. **Link between the subagent and the root chat:** the subagent's `rootConversationIdHash` (`d597a046`) fully matches the main chat's `conversationIdHash`.

## 4. Privacy and restrictions check

- A check of `root-probe.jsonl` with a UUID regular expression (`[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`) showed no raw IDs (`UUID_IN_JSONL=False`).
- Only the allowed fields are written to `root-probe.jsonl` (`ts`, `toolName`, `serverName`, `conversationIdType`, `conversationIdLength`, `rootConversationIdType`, `rootConversationIdLength`, `isRootEqual`, `conversationIdHash`, `rootConversationIdHash`). The fields `lastUserInput`, `transcriptPath`, `artifactDirectoryPath` and raw IDs were not written.
- The code of `gray-factory-mcp`, `D:\.DEV\gray-factory`, `D:\.DEV\gray-factory-2`, the `state.db` file and the boards `5180`/`5182` were not touched.

## 5. Acceptance criteria check

- [x] `hooks.json` is restored byte for byte (SHA-256 before and after: `6574ed753f133611380a2e8f08204249fab05b2a3efb330c1de909a63a5df0dc`).
- [x] The facts `isRootEqual`, `conversationIdHash`, `rootConversationIdHash` are obtained and recorded for the main chat and the subagent.
- [x] Raw IDs are not saved anywhere.
- [x] The report file `runtime\MAIL\TESTER\OUT\T0110_20261215-2257_TESTER_antigravity-root-conversation-probe_report.md` is drawn up.
