# `T0002` — MCP launch and LEAD binding in Codex

Role: `ANALYST`  
Task:  
SourceTicket: `MAIL/ANALYST/IN/T0002_20261212-1540_ANALYST_codex.md`

## Summary

- For Windows I propose C# and stdio with a shared project storage.
- The Codex code adds chat and session identifiers, the connection can be shared.
- LEAD rights must be assigned by the owner. Identifiers alone are not enough.
- First check two chats and a restart in the installed Desktop.

## FAILED

- There is no local AGENTS.md in the Gray Factory directory. I used the chat instructions, the router and the ticket.
- The first parsing of the web answer expected an object. I repeated the request and read the text.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Choice of transport.** In a trusted project, set in `.codex/config.toml` the section `[mcp_servers.gray_factory]`, an absolute `command` for the published exe and `args` with the project key. Check the connection through `/mcp`. Codex starts the process, no port or separate service is needed. Do not fix the number of processes.
- **Alternative.** For a single service with separate OS rights, use Streamable HTTP through `url`. It will require starting and recovering the service, loopback, Origin checking and authentication of every request. A shared OAuth account or one bearer for two chats by itself does not tell leads apart.
- **Trust boundary.** In a trusted local environment, host metadata lets chats be told apart. The client can imitate these fields. Strict separation needs independent credentials unavailable to another process, and a ban on direct writing to the database.

## INCONCLUSIVE

- `UNCHECKED` Delivery of both fields in a specific Desktop build, their behaviour after resume, fork and when called from a subagent. The public source does not guarantee the behaviour of the installed client.

## FACTS

### Delivered

- Codex forms `params._meta.threadId` and `sessionId` on the tool call path. The pool allows MCP 2026-07-28 connections to be shared by several chats. This protocol revision removed `Mcp-Session-Id` and mandatory initialization. The Codex `sessionId` field has a separate origin.
- According to the C# SDK documentation, stdio has no built-in authentication. For HTTP the user can be obtained from ASP.NET Core.

### ChecksRun

- In Context7 checked the metadata through `/openai/codex` and identification through `/modelcontextprotocol/csharp-sdk`. Cross-checked the guides with web sources, code and the test text. Limited the description of old protocol sessions in the SDK to the corresponding version.

### EvidenceAndArtifacts

- [OpenAI](https://developers.openai.com/codex/mcp) — setting up Desktop and transport.
- Codex, revision `48056df` — [passing the ID](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/core/src/mcp_tool_call.rs#L705-L710), [ID replacement test](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/core/src/mcp_tool_call_tests.rs#L2204-L2241), [pool](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/codex-mcp/src/connection_pool.rs#L1-L5).
- [MCP changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog), [HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [C# SDK identification](https://github.com/modelcontextprotocol/csharp-sdk/blob/main/docs/concepts/identity/identity.md) — protocol and trust boundaries.

## JUDGMENT

### LimitsOfAnalysis

- Research only. I did not read local settings or secrets, did not start the server.

### IssuesAndRisks

- **Proposed binding.** An external registry of the owner maps the launch key to the canonical runtime and `projectId`. Check that it matches the database ID. Paths, cwd, PID and model arguments give no rights. The owner separately confirms the permanent link `(projectId, threadId) → leadId`. After a restart, restore the link from storage by the same key. When the chat is replaced, revoke the old link. Check it on every write. Keep `sessionId` for diagnostics. Without a confirmed link allow only a query of your own context.
- **Minimal contract.** `context_get()`, `task_list()`, `task_create(title)`, `task_transition(id,state)`, `task_transfer(id,targetLeadId)`, `ticket_create(taskId,role,slug)`, `ticket_transition(id,state)`. The server derives the author from the binding, checks that the task and ticket belong to the project and the current LEAD, issues numbers and relative Markdown paths, keeps the existing ticket transitions. The creator is responsible for the task. Acceptance `IN_REVIEW → DONE` is available to the owner through a separate channel.
- **Races.** For changes require `requestId`, for existing records also `expectedVersion`. A hand-over by the current responsible or the owner checks the project and the recipient, atomically changes the responsible, raises the version and adds TaskHistory. Rights to tickets follow the task. A repeat of an identical request returns the result, a repeat with different content and a stale write are rejected.

### FollowUp

- TESTER in a separate experiment runs a diagnostic tool without writes in two chats of project A and one of project B. Compares the hashes of the two fields, the protocol version and PID on repeat, parallel call, resume after restart and fork. Do not save the full `_meta`. If the chat IDs match or are absent, turn off automatic binding and check separate launches with different credentials.
- Then on test data check refusal for another project, an unknown chat and the previous responsible after a hand-over. On a repeated hand-over one history record must remain.
