# Report on ticket T0099: Live probe of Antigravity PreToolUse hook (`conversationId`)

- **Ticket:** T0099
- **Task:** #6 ("Ticket creator session tracking")
- **Role:** TESTER
- **Date:** 2026-12-15
- **Status:** PASS

## 1. Goal of the check

Confirm in the live Antigravity environment, with the `PreToolUse` hook running (`D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs`):
1. Whether the `conversationId` field is passed in the hook's `stdin` on a `call_mcp_tool` call for the `gray-factory` server.
2. Whether `SHA-256(conversationId)` is a valid 64-character lowercase hex, stable within one chat (after context compaction) and different between two different chats (the main chat and a subagent).
3. Which top-level `stdin` keys (`topLevelKeys`) are passed in the main chat and in the subagent, and whether there are differences between them.
4. Ensure that there are no raw identifiers in the log or the report, and that the original `agent-id-hook.mjs` is restored byte for byte.

## 2. Integrity control of `agent-id-hook.mjs`

| Stage | File | SHA-256 | Result |
|---|---|---|---|
| Before edits (original) | `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs` | `e71148bdb8fba67820825fe877ae9f09ee49164acb7e948ee14b4e24babead8c` | Recorded |
| Backup copy | `runtime\BUILD\T0099\agent-id-hook.mjs.bak` | `e71148bdb8fba67820825fe877ae9f09ee49164acb7e948ee14b4e24babead8c` | Matches the original |
| After restoring | `D:\.DEV\gf-work\.agents\plugins\gray-factory-lab\agent-id-hook.mjs` | `e71148bdb8fba67820825fe877ae9f09ee49164acb7e948ee14b4e24babead8c` | `MATCH=True`, `node --check` code 0 |

## 3. Results of analyzing `hook-probe.jsonl`

Source: `runtime\BUILD\T0099\hook-probe.jsonl` (3 lines in total).

| # | `ts` | Chat | `hookEventName` | `toolName` | `serverName` | `conversationIdType` | `conversationIdLength` | `conversationIdHash` (SHA-256) |
|---|---|---|---|---|---|---|---|---|
| 1 | `2026-12-15T19:22:30.536Z` | Main chat (after `CONTEXT_SUMMARY`) | `PreToolUse` | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` | `36` | `d597a046` |
| 2 | `2026-12-15T19:22:30.761Z` | Main chat (after `CONTEXT_SUMMARY`) | `PreToolUse` | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` | `36` | `d597a046` |
| 3 | `2026-12-15T19:22:37.059Z` | Subagent (`self`) | `PreToolUse` | `call_mcp_tool` | `gray-factory-lab_gray-factory` | `string` | `36` | `b16c68d028e29e5a6aff29de3e490179df4e61f6c3dcf6ef14e5825967bb2517` |

### Observations on `conversationId`
- All 3 calls went through `PreToolUse` for `call_mcp_tool` with `serverName === "gray-factory-lab_gray-factory"`.
- In all 3 records `conversationIdType === "string"`, `conversationIdLength === 36`, and `conversationIdHash` is a valid 64-character lowercase hex string.
- Records #1 and #2 (consecutive calls from the main chat, which has already survived context compaction) have an **identical** `conversationIdHash`: `d597a046`.
- Record #3 (a call from the separate chat of the `self` subagent) has a **different** `conversationIdHash`: `b16c68d028e29e5a6aff29de3e490179df4e61f6c3dcf6ef14e5825967bb2517`.

### Top-level `stdin` keys (`topLevelKeys`)

In all 3 records (both in the main chat and in the subagent) an **identical** sorted set of 11 top-level keys was recorded:

1. `artifactDirectoryPath`
2. `conversationId`
3. `cwd`
4. `hookEventName`
5. `lastUserInput`
6. `modelName`
7. `rootConversationId`
8. `stepIdx`
9. `toolCall`
10. `transcriptPath`
11. `workspacePaths`

**There are no differences between the main chat and the subagent in the set of `topLevelKeys`.** Worth noting for the future task on Antigravity subagents: the `rootConversationId` field is already present at the top level of the hook's `stdin` for both the main chat and the subagent.

## 4. Privacy and constraints check

- Only the permitted diagnostic fields were written to `runtime\BUILD\T0099\hook-probe.jsonl` (`ts`, `hookEventName`, `toolName`, `serverName`, `topLevelKeys`, `conversationIdType`, `conversationIdLength`, `conversationIdHash`); raw values of `conversationId`, `rootConversationId`, `lastUserInput`, `transcriptPath`, `artifactDirectoryPath` and tool arguments were not saved.
- This report contains no raw session/conversation identifiers (only SHA-256 hashes are used).
- The code in `gray-factory-mcp` and `D:\.DEV\gray-factory` was not changed, `state.db` was not opened, boards `5180` / `5182` were not touched.

## 5. Check of the acceptance criteria (Acceptance Criteria)

1. `agent-id-hook.mjs` is restored byte for byte to its original state (SHA-256 before and after: `e71148bdb8fba67820825fe877ae9f09ee49164acb7e948ee14b4e24babead8c`) — **done**.
2. Confirmed that `conversationId` is present on `call_mcp_tool`, a valid 64-hex SHA-256, the hash matches within the main chat and differs from the second chat — **done**.
3. The list of top-level keys of the hook's `stdin` (`topLevelKeys`) is recorded for the main chat and the subagent — **done**.
4. The raw `conversationId` is not saved anywhere — **done**.
5. A report file is written — **done**.
