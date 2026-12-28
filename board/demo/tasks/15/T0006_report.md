# T0006 — Checking P0 in Codex Desktop

Role: `ANALYST`  
Task:  
SourceTicket: `MAIL/ANALYST/IN/T0006_20261212-1551_ANALYST_probe.md`

## Summary

- A P0 plan was prepared from the Codex documentation and code, a T0002 link was clarified.
- A project setting does not guarantee isolation of the MCP process.
- Before P1, the owner is to check the code and the results of the Desktop tests. There are no runs yet.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- Codex loads project settings only after the project is trusted. From the root to the working directory the nearest value of a key wins. User and system settings remain. The command `codex mcp add` registers a server globally, so exclude it for P0.
- Successful discovery of the tool is not enough. Codex allows caching of the catalog. A fresh server answer is needed on every call.

## INCONCLUSIVE

- `UNCHECKED` — passing and stability of identifiers in the installed Desktop, behaviour of fork, restart and subagents.

## FACTS

### Delivered

A proposed scenario for Windows, C# and .NET 10.

1. CODER prepares a single `probe()` without arguments, database, network or file writing. Take only `threadId` and `sessionId` from `params._meta` of every call. Return for each the SHA-256 of the exact UTF-8 string or a status of absence/type error. Consider an empty ID an error. Add the lab key, PID, a random process ID at startup and a new call ID. Only the protocol in stdout. Exclude the original IDs, the environment and the full request even from stderr.
2. After the owner's review, prepare under `gray-factory-lab` two neighbouring independent Git roots A and B. Only A gets `.codex/config.toml` with `[mcp_servers.gf_lab_probe]`, an absolute `command` to the checked EXE and the lab `cwd`, a fixed key A through `args`. Open each root separately. Before trusting, check both roots. Record the versions of Windows, Desktop, SDK and build.
3. TESTER confirms the absence of the tool in B before and after the trial. In two new chats A1 and A2 make three calls each, then one each at the same time. Keep a table "step, chat, UTC time, answer, error". Check key A and uniqueness of call IDs.
4. Create a fork F from A1. Call the tool in F and A1. Restart Desktop completely, resume all three chats and repeat. Record the process change. If the process survived, repeat after a separate restart of the lab server.
5. Through a test stdio client check a missing, empty, numeric `threadId` and substitution through arguments. Require an identification refusal. Point to a missing EXE in A, open a new chat after a Desktop restart, confirm a connection error and the absence of a successful answer. Restore the path, repeat the launch and call successfully.

### ChecksRun

- Cross-checked T0001–T0003, Context7 `/openai/codex` (trust, registration), `/modelcontextprotocol/csharp-sdk` (stdio, diagnostics) and primary sources.

### EvidenceAndArtifacts

- [Layers](https://developers.openai.com/codex/config-advanced/), [MCP parameters](https://developers.openai.com/codex/config-reference/), [stderr](https://github.com/modelcontextprotocol/csharp-sdk/blob/main/docs/concepts/getting-started.md).
- Codex 48056df — [global registration](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/cli/src/mcp_cmd.rs#L431), [sandbox boundary](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/exec/src/cli.rs#L59), [with_mcp_tool_call_ids_meta](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/core/src/mcp_tool_call.rs#L1632-L1650). In the fetched text, lines 705–710 from T0002 belong to the extension handler.

## JUDGMENT

### LimitsOfAnalysis

- Public sources were checked. I did not touch the environment or personal settings.

### IssuesAndRisks

- MCP may run outside the sandbox. Strict isolation needs a separate Windows user without access to working data. A client can fake metadata. Rights have to be confirmed separately from chat identification.

### FollowUp

- Admission to P1 after the owner's review and passing all scenarios. The `threadId` hash is stable inside a chat, different for A1, A2 and F. PID and `sessionId` are diagnostic. On a failure forbid automatic binding and writing; with unstable IDs check separate launches with independent credentials and repeat P0. Defer SQLite and LEAD assignment to P1. NEW stays without a LEAD.
