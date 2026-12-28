# `T0021` — Can a Claude Code hook insert a "lead or subagent" marker into a tool call

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0021_20261213-2022_ANALYST_hook.md`

## Summary

The Claude Code documentation confirms the mechanism but does not close the question entirely.

1. A `PreToolUse` hook can rewrite the call arguments via `hookSpecificOutput.updatedInput`. The field replaces the whole input object, so the hook response must return the unchanged fields too. The hook also fires on MCP tools (`mcp__<server>__<tool>`). YES, per the documentation.
2. The hook receives `agent_id` and `agent_type` when it fires inside a subagent. The `agent_type` value for a general-type subagent is not given explicitly in the documentation. The "main session" marker (absence of these fields) is not confirmed by the documentation. UNCHECKED.
3. Hooks from `settings.json` (user, project) fire inside subagents. YES, per the documentation. The behavior in `claude -p` is not described by the documentation. UNCHECKED. An interactive session holds back hooks from settings files until the folder trust dialog is accepted; `-p` does not substitute trust for subagents with hooks in frontmatter.
4. Whether the model sees the changed arguments, the documentation does not say. Whether the model itself can pass the same argument if it is declared in the schema is not said either. UNCHECKED.

Conclusion: a reliable "lead or subagent" signal can be built on a `PreToolUse` hook with `updatedInput`, if the hook itself sees `agent_id` / `agent_type` and if the server accepts a field declared in the tool schema. The "main session" marker needs a separate test. Everything else in items 2–4 is checked only by a trial (see the scenarios in `JUDGMENT / FollowUp`).

## FAILED

- The first attempt to read the ticket at the path `runtime\...` outside `RUNTIME_ROOT` did not work: the ticket lies in `RUNTIME_ROOT\MAIL\ANALYST\IN\`. The path was found by search, it does not affect the result.
- `WebFetch` of the page `https://code.claude.com/docs/en/hooks` (305 045 characters) was read in five requests with different `offset`. The "Match MCP tools" section was taken from the answer to the first request; the "Hook locations" section and the full text of "Workspace trust" were not obtained. Fragments with these texts are marked as not found in the output, not as absent from the page.
- The `sub-agents` page was read in one request; for `general-purpose`, the `agent_type` value was not found in the text.
- The documentation version was not checked against CLI 2.1.346. The documentation was read in its current revision.

## BLOCKED

none

## OUT_OF_SCOPE

- The hooks documentation contains a `PreToolUse` block with `permissionDecision: "deny"`, `"ask"`, `"defer"`. The `defer` field in `-p` mode works only with the flag `--output-format stream-json --verbose`. This may be needed by the tester when checking `PreToolUse` in `-p` scenarios, but has no direct relation to the ticket's question.
- In the documentation's MCP terminology, plugin servers have a name of the form `mcp__plugin_<plugin>_<server>__<tool>`. For the `gray-factory-mcp` project the server is connected not as a plugin, so this does not affect the matcher.

## CONCLUSIVE

- Q1 (changing arguments). YES. The event `PreToolUse`. Hook response format: `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow", "updatedInput": {...}}}`. The `updatedInput` field replaces the whole input object. Source: `https://code.claude.com/docs/en/hooks`, section "PreToolUse decision control", the table of fields and the JSON example. Selecting MCP tools: a matcher by tool name `mcp__<server>__<tool>`, example `mcp__.*__write.*`. Source: section "Match MCP tools" on the same page. The exact matcher name for `mcp__probe__probe` is expected to be the same, but is not checked (UNCHECKED).
- Q2 (input fields distinguishing a subagent). YES, for part of the fields. The hook input data has a table "agent fields": `agent_id` ("Unique identifier for the subagent or in-process teammate the hook fires in") and `agent_type` ("Agent name (for example, "Explore" or "security-reviewer"). Present when the session uses --agent or the hook fires inside a subagent"). Source: the same page, section "Common input fields", second table. The exact `agent_type` value for a general-type subagent (`general-purpose`) the documentation does not name. UNCHECKED. The statement "there is no `agent_id` field in the main session" does not follow from the text, so the "lead" marker via absence of the field is HYPOTHESIS.
- Q3 (hooks firing on subagents and in `-p`). Subagents: YES. Source: `https://code.claude.com/docs/en/sub-agents`, section "Hooks in subagents": "Hooks on tool events from settings files, managed policy settings, and plugins all apply inside subagents". The `claude -p` mode: UNCHECKED. The documentation speaks only of folder trust (interactively, hooks from settings files are held back until the trust dialog is accepted) and that `-p` does not count as accepting trust for subagent hooks in frontmatter. For hooks from `settings.json` in `-p` there is no answer.
- Q4 (visibility to the model, passing the argument on its own). NOT ESTABLISHED. The documentation says that `updatedInput` "replaces a tool's arguments before it runs", and in auto mode the server checks the input data that Claude wrote, not what the hook returned. There is no text in the checked sections on whether the model sees the changed call in the response or in the context. The section "updatedToolOutput only changes what Claude sees" refers to `PostToolUse` and does not carry over to `PreToolUse`. UNCHECKED.

Conclusion on the ticket's question. The server can be told "lead or subagent" through a hook: a `PreToolUse` hook with a matcher on `mcp__<server>__<tool>` appends a field in `updatedInput`, and takes the subagent marker from `agent_id` / `agent_type`. For reliability it is necessary that:

- an additional field (for example, `caller`) is declared in the tool schema, otherwise the server may reject the call or drop the field. The documentation does not describe this (UNCHECKED);
- the "main session" marker is established separately (absence of `agent_id` or an explicit value), since `agent_type` for the lead is not confirmed;
- the hook fires in `-p` and in interactive mode, with folder trust taken into account (UNCHECKED);
- the model cannot forge the field: if the field is declared in the schema, the model can pass it itself. The documentation does not resolve this question, so it remains an open risk (UNCHECKED).

## INCONCLUSIVE

- Visibility of the inserted field to the model (Q4): not determined from the documentation. Condition for an answer: a trial, see the scenarios below.
- The `agent_type` value for the `general-purpose` subagent: not determined from the documentation.
- Settings firing in `-p` (Q3, second part): not determined from the documentation.
- Server behavior with a field that is not in the schema: not determined from the client documentation (depends on the server).

## FACTS

### Delivered

Answers to the four questions of the ticket, with sources, marked as established or `UNCHECKED`. The wording of field and event names is given verbatim from the documentation.

Names, verbatim from the documentation:

- event: `PreToolUse`;
- response field: `hookSpecificOutput`, inside it `hookEventName`, `permissionDecision`, `permissionDecisionReason`, `updatedInput`, `additionalContext`;
- input fields: `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`, `tool_name`, `tool_input`, `tool_use_id`;
- agent fields: `agent_id`, `agent_type`;
- MCP matcher: `mcp__<server>__<tool>`.

### ChecksRun

- Read `https://code.claude.com/docs/en/hooks` in five parts via `WebFetch` (offset 0, 40000, 100000, 140000, 200000). Found: `PreToolUse decision control`, `PreToolUse input`, `Common input fields` (the table of base fields and the table `agent_id` / `agent_type`), `Match MCP tools` (from the answer to the first request), text about trust and `-p` for subagent hooks in frontmatter.
- Read `https://code.claude.com/docs/en/sub-agents`, sections "Hooks in subagents", "General-purpose", "Sharing MCP servers with the parent session".
- Read the materials from `RequiredReads`: `PLANS/P2.md` (step 1 and step 2 about binding, section "Step 4" about the two tool sets) and `MAIL/TESTER/OUT/T0015_20261212-1915_TESTER_cli_report.md` (`_meta` contains only `claudecode/toolUseId`, `progressToken` and three `io.modelcontextprotocol/*` keys; a subagent shares the connection with the parent, the server does not tell them apart).
- Not a single trial was run. The files of the `gray-factory-mcp` project and `runtime` were not changed.

### EvidenceAndArtifacts

- `https://code.claude.com/docs/en/hooks`, sections "PreToolUse decision control", "PreToolUse input", "Common input fields", "Match MCP tools", "Workspace trust" (partially).
- `https://code.claude.com/docs/en/sub-agents`, sections "Hooks in subagents", "Hook input: agent_type and agent_id", "The general-purpose subagent type", "Sharing MCP servers with the parent session".
- `RUNTIME_ROOT\PLANS\P2.md`, `RUNTIME_ROOT\MAIL\TESTER\OUT\T0015_20261212-1915_TESTER_cli_report.md`.

## JUDGMENT

### LimitsOfAnalysis

- The conclusion relies on documentation, not on the behavior of client 2.1.346. The documentation version was not checked against the CLI.
- The section "Hook locations" (which settings file and in what order) and the full text of "Workspace trust" were not obtained because of page truncation.
- The section "Match MCP tools" was taken from the output where it was given in full once; not checked again.
- Item Q4 (visibility and forgeability of the field) is not resolved without a trial.

### IssuesAndRisks

- If the field is declared in the tool schema, the model can pass the same argument itself. Then the "lead or subagent" marker is forgeable, and the server cannot trust it without an additional mechanism. Condition: the documentation does not forbid the model to pass declared fields. Consequence: subagents may be given the lead's rights to create tickets and change states.
- If the field is not declared in the schema, the server may reject the call or drop the field. Condition: depends on the server implementation. Consequence: the subagent's call fails without a clear reason.
- The "main session" marker by `agent_id` / `agent_type` is not established. If `agent_type` exists in the main session too, the difference must be sought in another field. Consequence: lead and subagent look the same.
- A hook from settings in `-p` may not fire if the project is not trusted. Condition: `-p` without folder trust. Consequence: the marker is not set, the server sees the call without a marker.

### FollowUp

Decision of the owner and LEAD: accept the mechanism as possible, but only after a TESTER trial. Below are scenarios for TESTER. All of them are UNCHECKED per the documentation.

- S1. A project `.claude/settings.json` with a `PreToolUse` hook, matcher `mcp__probe__probe`, the command returns `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{...}}}` with an additional field (for example, `caller`). In `claude -p`, call `probe` from the main session and from a subagent. Check whether the field reaches the server (in the `probe` response or in the server journal).
- S2. The same hook and the `probe` tool schema: the field declared and not declared. Check whether the server accepts the call in both cases and what happens to a field that is not in the schema.
- S3. The hook writes `agent_id`, `agent_type` to a file. Call from the main session and from a general-type subagent. Record the exact `agent_type` value for `general-purpose` and the presence of `agent_id` in the main session.
- S4. Visibility to the model. Ask the model after the call to name the arguments it passed, and compare with what the server received. Check whether the model sees the inserted field in its context (by the `stream-json` transcript).
- S5. A user `~/.claude/settings.json` with the same hook: whether it fires in `claude -p` in a project without folder trust and in a project with trust. Whether it fires inside a subagent.
- S6. The model tries to pass the same field itself (declared in the schema). Check whether the model can forge the marker and what the hook does in this case.

### Conclusion for LEAD

The `PreToolUse` hook mechanism with `updatedInput` exists per the documentation and fires on MCP tools. The subagent marker is available via `agent_id` / `agent_type`. The rest (visibility to the model, forgeability, behavior in `-p`, the `agent_type` value for a general-type subagent) is not established, so a reliable marker cannot yet be built on this basis. For the server, a field that the hook fills must be declared in the tool schema, and the marker itself needs to be checked with scenarios S1–S6.
