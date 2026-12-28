# `T0014` — Preparing projects A and B for the trial in Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0014_20261212-1843_TESTER_sandbox.md`
TestedVersion: `No Git. The published BUILD/probe/GrayFactory.Mcp.Probe.exe per T0012 (files from 2026-12-12 18:38)`

## Summary

- Created `sandbox/A/.mcp.json` (the only file in A) and `sandbox/B/README.md` (the only file in B). There are no `.claude` directories, there is no `B/.mcp.json`.
- The `.mcp.json` format was cross-checked with the Claude Code documentation (https://code.claude.com/docs/en/mcp): the top key is `mcpServers`; for a local stdio server the documentation omits the `type` field (an entry without `type` is read as stdio), the fields are `command` (mandatory), `args`, `env` (optional). So `type` is not given in the file: stdio comes by default. An explicit `"type": "stdio"` was not found in the part of the page I read, so I did not use it.
- The command and arguments were taken from `.mcp.json` programmatically and started as a child process with working directory `sandbox/A`: `initialize` (2025-11-25) answered, `tools/list` returned one tool `probe`, `tools/call` returned `lab = "A"`, the text block equals `structuredContent`, after closing stdin code 0, stderr empty, stdout only JSON. All 8 checks PASS, there is no FAIL.
- Claude Code was not launched, the profile and nothing outside `WriteAllowlist` changed. The parent's real session ID was not passed; a synthetic `CLAUDE_CODE_SESSION_ID` was set at launch. No processes remained.
- Limitations: the documentation page is very long, the first 100000 of 190392 characters were read (the `.mcp.json` format is in the part read). Not checked on Claude Code itself, including accepting a path with forward slashes and the approval dialog (a separate ticket).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- The ticket (Inputs) names the server type `stdio`, while the documentation omits `type` for local servers. The difference is deliberate and described above; if the owner wants an explicit `"type": "stdio"`, it is a one-line edit, but I did not confirm from the documentation that the value is allowed.
- According to the Claude Code documentation, on Windows it closes the server's stdin and after about 300 ms terminates the process tree if it has not exited (before version 2.1.296 — immediately). Our EXE ends by itself on stdin closing (code 0), so this should not get in the way.
- Documentation: Claude Code sets `CLAUDE_PROJECT_DIR` in the server environment. Our probe does not read it (per T0010), the environment test under the client is not affected.

## PASS

Log: `RUNLOGS/T0014_20261212-1844_TESTER_sandbox_log.txt` (below "log").

- S1 `.mcp.json`: valid JSON, UTF-8 without BOM (the client checks the absence of `EF BB BF`; in the log the field `bom=` in the actual line is printed inaccurately, the criterion itself was computed correctly on the real bytes). PASS.
- S2 Content: the only top key `mcpServers`, the only server `probe`, `command` is an absolute path to an existing EXE, `args = ["--lab","A"]`, no `env`. PASS.
- S3 Directory contents: A = `[.mcp.json]`, B = `[README.md]`, `.claude` neither in A nor in B, no `B/.mcp.json`. PASS (also `ls -la` after the run).
- L1 `initialize`: answer received, `protocolVersion = 2025-11-25`. PASS.
- L2 `tools/list`: one tool `probe`. PASS.
- L3 `tools/call probe`: `lab = "A"`, text equals structure. PASS.
- L4 Termination: after closing stdin code 0, stderr empty, stdout only JSON lines. PASS.
- L5 The process ended, `tasklist` does not show `GrayFactory.Mcp.Probe`. PASS.

## FAIL

none

## FACTS

### Delivered

- `sandbox/A/.mcp.json`, 167 bytes, full content:

```json
{
  "mcpServers": {
    "probe": {
      "command": "runtime/BUILD/probe/GrayFactory.Mcp.Probe.exe",
      "args": ["--lab", "A"]
    }
  }
}
```

- `sandbox/B/README.md`, 37 bytes, full content:

```text
Control project without MCP servers.
```

- `BUILD/tester/t0014_client.py` — the check client (reads `.mcp.json`, starts the given command).

### ChecksRun

- `C:\Python314\python.exe -I runtime/BUILD/tester/t0014_client.py`, code 0, 8 checks PASS. Child process environment: a copy of the environment without the real `CLAUDE_CODE_SESSION_ID`, with a synthetic value; working directory `sandbox/A`; timeouts 20 s for an answer and 10 s for termination.
- `ls -la` of the directories `A` and `B`, `tasklist | grep -i GrayFactory` after the run: A and B contain only the listed files, there are no processes.
- Documentation: WebFetch of the page https://code.claude.com/docs/en/mcp (the first 100000 characters).

### EvidenceAndArtifacts

- `RUNLOGS/T0014_20261212-1844_TESTER_sandbox_log.txt` — requests, answers, exit code, check results.

## JUDGMENT

### ResultBasis

- Launch by `.mcp.json` is confirmed by the fact that the client does not know the path and arguments itself but takes them from the file (`cmd = [command] + args`), and the server answered `lab = "A"`.
- The format corresponds to the documented example (`mcpServers` → name → `command`/`args`).

### ScopeCompliance

- Written only into `sandbox/A/.mcp.json`, `sandbox/B/README.md` (and the directories themselves), `BUILD/tester/`, `RUNLOGS/T0014_*`, the report file. `git init`, `.claude`, the user profile, global configs, `claude mcp add` were not used. Claude Code was not launched.
- No other files were created in `sandbox/`; checked by the directory listing.

### IssuesAndRisks

- Claude Code accepting a path with forward slashes and the approval dialog of a project server are not checked (the client itself is needed). If the client rejects the path, replace it with `D:\\...` with escaping.
- The documentation was read partially (see Summary).

### FollowUp

- The next ticket is a trial in Claude Code CLI in `sandbox/A` (server approval, calls, `--resume`, `--fork-session`) and a control launch in `sandbox/B`.
