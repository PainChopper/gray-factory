# `T0058` — A hook appends an agent marker to an MCP tool call

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0058_20261214-0744_TESTER_hook-agent-id.md`
TestedVersion: `Claude Code CLI 2.1.346 (C:/Users/<user>/.local/bin/claude.exe), session model haiku (claude-haiku-5-5), --effort medium. The auxiliary programs were built in this ticket: BUILD/tester/T0058/server (Echo58, ModelContextProtocol.Core 2.4.1) and BUILD/tester/T0058/hook (Hook58), .NET SDK 10.0.405. There is no Git for them; the sources are in BUILD/tester/T0058/.`

## Summary

6 CLI sessions out of the 12 allowed were performed, one per scenario, all with exit code 0. There were no repeats. The `PreToolUse` hook from `sandbox/I/.claude/settings.json` appended `agentId` to MCP tool calls, and the server received this field.

- Scenarios 1, 2, 3, 4, 6: PASS, the behavior matched the expected. There are no discrepancies with the expected.
- Scenario 5 (no grade): a call to a tool without the `agentId` parameter in the schema went through without an error in the main chat and in a subagent, the `agentId` field reached the server (`main` and the subagent's `agent_id` value). The result in the model's response is without an error.
- Hook input fields. In the main chat: `session_id, transcript_path, cwd, prompt_id, permission_mode, effort, model, context_window, hook_event_name, tool_name, tool_input, tool_use_id, mcp_server`. There are no `agent_id` and `agent_type` keys. In a subagent the same fields plus `agent_id` (a non-empty string, for example `a5efec01921e00626`) and `agent_type` = `general-purpose`.
- Is `agent_id` the same in all calls of one subagent: YES (scenario 3, three calls, one value, on the server side too). Two subagents of one session got different values (scenario 4).
- The hook overwrites a value the model passed itself (scenario 2: the model sent `model-claims-this`, the server received `main`). This closes the "forgery through the model" question from T0023 for an MCP tool with a declared parameter.
- Limits: one run per scenario, one subagent type (`general-purpose`), model `haiku`, `-p` mode. Interactive mode, nested and resumed subagents were not checked (outside `Scope`).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- All subagents in these runs started in the background (the result of the `Agent` call: `Async agent launched successfully`), the main session waited for their notification and finished. This does not affect the observations of the hook and the server; for the server it only matters that `agent_id` is present in the hook input for background subagents too. Nested subagents were not checked.
- The CLI itself changes its own service files in the user profile on each launch. This is a side effect of any CLI session, as in earlier trials; I did not change the settings files (see ScopeCompliance).

## PASS

Common conditions: `cwd` = `sandbox/I`, `claude -p --output-format stream-json --verbose --model haiku --effort medium --allowedTools mcp__echo58__echo_with_id mcp__echo58__echo_plain Agent`, prompt through stdin, environment without `CLAUDE*` and `ANTHROPIC*`. The hook returns `permissionDecision: "allow"` and `updatedInput` = the original `tool_input` + `agentId` (the `agent_id` value from the input or `main`). Journals: `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_s<N>_{stream.txt,server_journal.jsonl,hook_journal.jsonl}`; summary: `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_log.txt`.

- Scenario 1, main chat, the `agentId` parameter declared. Expected: the server received `main`.
  - The model sent: `{"text":"s1"}` (the stream and `tool_input` in the hook journal).
  - The hook returned: `{"text":"s1","agentId":"main"}`; there is no `agent_id` in the input.
  - The server received (raw arguments): `{"text":"s1","agentId":"main"}`; tool response `agentId=main`.
- Scenario 2, the model passes its own value. Expected: the server received `main`, not the model's value.
  - The model sent: `{"text":"s2","agentId":"model-claims-this"}`.
  - The hook returned: `{"text":"s2","agentId":"main"}`.
  - The server received: `{"text":"s2","agentId":"main"}`. The model's value is not on the server.
- Scenario 3, one subagent, three calls. Expected: three times one non-empty value, equal to the `agent_id` of the hook input.
  - The model (subagent) sent: `{"text":"s3-1"}`, `{"text":"s3-2"}`, `{"text":"s3-3"}`.
  - The hook returned `agentId` = `a5efec01921e00626` in every call; `agent_id` in the hook input is the same in each of the three calls, `agent_type` = `general-purpose`.
  - The server received three lines with `agentId` = `a5efec01921e00626`.
- Scenario 4, two subagents of one session. Expected: the values differ.
  - The model sent: `{"text":"s4-a"}` and `{"text":"s4-b"}` (one call in each subagent, both subagents launched by one message).
  - The hook returned `agentId` = `a3085935fe9d68f69` (s4-a) and `a11c1793b41afd7a5` (s4-b); they equal the `agent_id` of the hook inputs.
  - The server received the same two different values.
- Scenario 6, control without the hook (`.claude/settings.json` = `{}`, the rest as in scenario 1). Expected: the `agentId` field did not reach the server.
  - The model sent: `{"text":"s1"}`.
  - Hook: did not run, the hook journal was not created (confirms that there was no hook).
  - The server received: `{"text":"s1"}`, tool response `agentId=<null>`.

Established fact for scenario 5 (without a PASS or FAIL grade, as in the ticket): the tool `echo_plain` is declared without the parameter `agentId`.
- Main chat: the model sent `{"text":"s5-main"}`; the hook returned `{"text":"s5-main","agentId":"main"}`; the server received `{"text":"s5-main","agentId":"main"}`; `is_error=false`, response `echo_plain text=s5-main`.
- Subagent: the model sent `{"text":"s5-sub"}`; the hook returned `agentId` = `a51eac531fdb16c75`; the server received `{"text":"s5-sub","agentId":"a51eac531fdb16c75"}`; response `echo_plain text=s5-sub`.
- Outcome: the call was rejected neither by the client nor by the server, the field was not dropped by the client and reached the server in raw form. The tool itself (parameter `text`) worked normally; it does not use the extra field. Which part of the chain let the field through (the client without schema validation or the server SDK without a ban on extra properties) was not separated (`HYPOTHESIS`).

## FAIL

none

## FACTS

### Delivered

- `BUILD/tester/T0058/server/` (`Echo58.csproj`, `Program.cs`) and the build `BUILD/tester/T0058/out/server/Echo58.exe`: an MCP server in C#, `ModelContextProtocol.Core` 2.4.1. Tools: `echo_with_id(text, agentId?)` and `echo_plain(text)`. Each call writes a line to the journal: the tool name and the raw arguments of the `tools/call` request.
- `BUILD/tester/T0058/hook/` and the build `BUILD/tester/T0058/out/hook/Hook58.exe`: the hook, writes input and response to a journal, always adds `agentId`.
- `BUILD/tester/T0058/run.py`: runs scenario `s1..s6` (substitutes settings with or without the hook, cleans journals, launches the CLI, copies journals to `RUNLOGS/`). `BUILD/tester/T0058/settings_hook.json`, `settings_nohook.json`: two versions of the settings.
- `sandbox/I/`: test project (`.mcp.json`, `.claude/settings.json`).

Text of `sandbox/I/.mcp.json`:

```json
{
  "mcpServers": {
    "echo58": {
      "command": "runtime/BUILD/tester/T0058/out/server/Echo58.exe",
      "args": ["--journal", "runtime/BUILD/tester/T0058/logs/server_journal.jsonl"]
    }
  }
}
```

Text of the hook settings (`settings_hook.json`, used in scenarios 1–5):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__echo58__.*",
        "hooks": [
          {
            "type": "command",
            "command": "runtime/BUILD/tester/T0058/out/hook/Hook58.exe --journal runtime/BUILD/tester/T0058/logs/hook_journal.jsonl"
          }
        ]
      }
    ]
  }
}
```

Settings of scenario 6: `{}`.

What remained on disk after the trial:

- `sandbox/I/.mcp.json`, `sandbox/I/.claude/settings.json` (now `{}`, as after scenario 6; to repeat with the hook copy `BUILD/tester/T0058/settings_hook.json`).
- `BUILD/tester/T0058/` as a whole: sources, `bin`/`obj`, `out/`, `run.py`, `settings_*.json`, `logs/` (`server_journal.jsonl`, `hook_journal.jsonl` of the last run, `claude_dir_before.txt`).
- `BUILD/nuget/modelcontextprotocol.core` was already there; no new packages were needed for the hook.
- `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_*` (three files per scenario and a common `_log.txt`).
- Transcripts and service files of the CLI itself under `~/.claude/projects/D---DEV-gray-factory-lab-sandbox-I/` and the like; I did not clean them (`UNCHECKED`: a full list of changes in `~/.claude/` was not taken, only the hash of `settings.json` and `CLAUDE.md` was taken).

### ChecksRun

- Build: `dotnet publish -c Release -o ../out/server` and `-o ../out/hook` with `NUGET_PACKAGES=runtime/BUILD/nuget`, successful.
- Version check: `claude.exe --version` → `2.1.346 (Claude Code)`.
- Scenarios 1–6: `C:/Python314/python.exe -I BUILD/tester/T0058/run.py s<N>`, once each, in a row; time 3,9–11,1 s; exit code 0 for all. 6 CLI sessions in total. Prompts are in the `_stream.txt` headers.
- No port is needed (stdio).
- After the runs: `tasklist` — no `Echo58`, `Hook58` processes; `git -C gray-factory-mcp status --short` — empty; `sha256` of the files `~/.claude/settings.json` and `~/.claude/CLAUDE.md` before and after match (`BUILD/tester/T0058/logs/claude_dir_before.txt`, `RUNLOGS/..._log.txt`). The server and the hook left no processes (the server is started and stopped by the CLI itself).

### EvidenceAndArtifacts

- `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_log.txt` — commands, and for each scenario: the model's input, the hook's response, the hook's input fields, server journal lines, results of the checks after the runs.
- `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_s1..s6_stream.txt` — CLI streams (what the model sent, what the tool returned).
- `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_s1..s6_hook_journal.jsonl` — the hook's input and response in full (in s6 there is no file, a note is written).
- `RUNLOGS/T0058_20261214-0744_TESTER_hook-agent-id_s1..s6_server_journal.jsonl` — arguments as they arrived at the server.
- The check "there is a call line in the server journal, and the input of that call in the hook journal": scenarios 1 (1+1), 2 (1+1), 3 (3+3), 4 (2+2), 5 (2+2) fully; scenario 6: the server line is there, there is no hook journal by design (the hook is disabled).

## JUDGMENT

### ResultBasis

- Appending the field: in all scenarios with the hook the value in the server journal equals the `agentId` value from `updatedInput` that the hook returned, not the value in the model's `tool_input` (especially scenario 2: the model sent `model-claims-this`, the server received `main`). Scenario 6 shows that without the hook the field does not appear, so it comes precisely from the hook.
- Telling the main chat from a subagent: the main chat has no `agent_id` and `agent_type` in the hook input (scenarios 1, 2, 5), a subagent has both (3, 4, 5). Basis: hook journals.
- Stability within a subagent: three calls in scenario 3 gave one value. Difference between subagents: two values in scenario 4.
- Conditions of applicability: verified on `-p`, `haiku`, a `general-purpose` subagent, one server process per session (the PID is the same within a scenario, in the server journal).

### ScopeCompliance

- Writes only in `BUILD/tester/T0058/`, `../sandbox/I/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`. The `BUILD/nuget/` directory was used as a cache, no new packages were added.
- The product `gray-factory-mcp` was not changed or run; `git status --short` is empty.
- `~/.claude/settings.json` and `CLAUDE.md` were not changed (hashes before and after are equal); `claude mcp add` was not used, the server is connected only by files of `sandbox/I`. For the CLI's own entries in `~/.claude/` (transcripts, sessions) see OUT_OF_SCOPE.
- 6 CLI sessions out of 12; all only on `haiku`.
- `D:\.DEV\gray-factory` was not read or changed.

### IssuesAndRisks

- Small sample: one run per scenario, subagent only `general-purpose`. Other subagent types (`Explore`, custom ones) were not checked; the `agent_id` value for them is `UNCHECKED`.
- A field that is not in the schema (scenario 5) reached the server. So the server cannot rely on the client dropping extras; but this too depends on the CLI version and the server SDK (`HYPOTHESIS`: the behavior may change if the schema is tightened with `additionalProperties: false`; such a schema was not checked).
- If the hook does not fire (not loaded, the trust dialog not accepted in interactive mode, an error in the hook), the server will get a call without `agentId` or with an `agentId` from the model (if the parameter is declared). Scenario 6 shows the first case; the second (no hook, the model passed a value) was not checked separately (`UNCHECKED`).
- Interactive mode and the folder trust dialog were not checked (outside `Scope`).
- `agent_id` in these runs looks like `a` + 16 hexadecimal characters. The format is not guaranteed anywhere by the documentation; the server should not rely on it (`HYPOTHESIS`).

### FollowUp

- LEAD: decide whether a separate ticket is needed for the scenario "no hook, the model passes `agentId` itself", and for a schema with `additionalProperties: false` for a tool without `agentId`.
- LEAD: decide whether a repeat on a subagent of another type and in interactive mode (folder trust) is needed before adopting decision 53.
