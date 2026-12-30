# Setup

How to connect the agents to the server, and how to build, publish and run the parts. The server is connected in every
project, because each project has its own database. A hook is connected once per computer. Without the hook the server
rejects every change. Run the build, test and publish commands of this page from the root of the Gray Factory clone.

## Connect Claude Code

Create the [runtime directory of the project](connect.md#connect-a-project): it holds the database, the tickets and the
reports. Add this `.mcp.json` to the project, then connect the hook as described in [Agent hooks](#agent-hooks). The
path below is the one of a plain Release build; a [published](#publish-framework-dependent) server works the same way.

```json
{ "mcpServers": { "gray-factory": { "command": "dotnet", "args": [
  "D:/path/to/gray-factory/src/GrayFactory.Mcp.Server/bin/Release/net10.0/GrayFactory.Mcp.Server.dll",
  "--runtime-root", "D:/path/to/runtime" ] } } }
```

The file holds paths of this machine. To keep your settings local, add `/.mcp.json` to your repository’s
`.git/info/exclude` and do not commit the file.

## Agent hooks

A hook is connected once per computer, in the user-level settings of each client. The server is connected separately
in every project, because each project has its own database. One hook must not stand in two places at once.

A subagent works in the process of the main chat and has its hash of the session, so the hash cannot tell them apart.
And in Antigravity, one long-lived MCP server process may serve multiple chats, so per-call `(client, sessionHash)`
must come from the `PreToolUse` hook.

No tool declares `agentId`, `client`, or `sessionHash` in its `inputSchema`, so the model does not see them; the server
reads them from the raw arguments of the call in one shared place (`HookArguments`). `main` is the main chat, the lead.
Any other non-empty string is a subagent. No `agentId`, an empty one, or a non-string means the hook did not run. The
nine changing tools run only for the main chat; a subagent and a call without `agentId=main` get `LEAD_REQUIRED` in the
ordinary answer of the tool, the core is not called and nothing is written. `LEAD_REQUIRED` is a code of the server,
not of the core. The reading tools and `probe` work for everyone. The server does not check which agent holds which
task or ticket.

### Claude Code and Codex (`hooks/claude-codex-hook`)

`GrayFactory.ClaudeCodexHook` (`hooks/claude-codex-hook/`) is a `PreToolUse` command hook of Claude Code; the same file also
works in Codex. It answers only for the tools of Gray Factory, those whose `tool_name` starts with `mcp__gray-factory__`
or `mcp__gray_factory__`; for any other tool, or without a `tool_name`, it exits with code 0 and writes nothing, so it
neither allows, denies nor changes that call. Keep the server name `gray-factory`: under another name the hook says
nothing and every changing call gets `LEAD_REQUIRED`.

The hook reads its input from standard input. For a Gray Factory call the reply on standard output has
`permissionDecision` `allow` and `updatedInput`, the arguments of the call as the model sent them plus three fields
(forcefully overwritten whatever the model sent):

- `agentId` — the `agent_id` of the input, or `main` if absent or empty.
- `client` — `"claude-code"` by default, or the name given by the launch parameter `--client <name>`.
- `sessionHash` — lowercase hex SHA-256 of UTF-8 `session_id`, or `null` if `session_id` is absent or empty.

In Claude Code `allow` means that you are not asked about these calls. Your `deny` and `ask` rules still apply, and in
plan mode Claude Code asks about the changing tools as it would without the hook. Codex decides on its own, see
[Codex](#codex).

An input that is not a `PreToolUse` event, or a Gray Factory call without `tool_input` or with a non-string `agent_id`
or `session_id`, writes an error to standard error, exits with code 1 and writes nothing to standard output. The hook writes no files, reads no
environment and has no NuGet dependencies.

Launch parameters: none (client `claude-code`) or exactly `--client <non-empty name>`. Any other arguments write a usage
message to standard error, exit with code 1 and write nothing to standard output. The hook does not check the name; the
server validates it (`1..64` characters from `[a-z0-9-]`).

Publish the hook with `dotnet publish hooks/claude-codex-hook -c Release --self-contained false -o <output-dir>` and
connect it in `~/.claude/settings.json` (on Windows `%USERPROFILE%\.claude\settings.json`). If the file already exists,
add the `hooks` entry to its content instead of replacing the file; if it already has `hooks`, add to them.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__gray-factory__.*",
        "hooks": [
          { "type": "command", "command": "dotnet D:/path/to/hook/GrayFactory.ClaudeCodexHook.dll" }
        ]
      }
    ]
  }
}
```

#### Codex

Codex sends the same input (`session_id`, `tool_input` and, for subagents, `agent_id`) and accepts the same reply, so
the same published hook runs with `--client codex`. Connect it once per computer in `~/.codex/hooks.json`, which has
the same format as the Claude Code settings above:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "^mcp__gray[-_]factory__",
        "hooks": [
          { "type": "command", "command": "dotnet D:/path/to/hook/GrayFactory.ClaudeCodexHook.dll --client codex" }
        ]
      }
    ]
  }
}
```

Connect the server in `.codex/config.toml` of each project; Codex reads this file only if the folder is trusted:

```toml
[mcp_servers.gray-factory]
command = "D:/path/to/server/GrayFactory.Mcp.Server.exe"
args = ["--runtime-root", "D:/path/to/runtime"]
```

Codex 0.178.0-alpha.5 names the tools `mcp__gray_factory__<tool>`, with an underscore, although the server is named
`gray-factory` in the settings. The pattern `[-_]` accepts both spellings; a pattern with only a hyphen does not match.

The `allow` of the hook does not answer the approval question of Codex. In its default approval mode `auto`, Codex asks
before `rename_task`, `set_task_description` and `unlink_tasks`, which are
[marked destructive](mcp-server.md#tracking-tools), and refuses them when `approval_policy` is `never` without full
write access to the disk. To let them through, add to `.codex/config.toml`:

```toml
[mcp_servers.gray-factory.tools.rename_task]
approval_mode = "approve"

[mcp_servers.gray-factory.tools.set_task_description]
approval_mode = "approve"

[mcp_servers.gray-factory.tools.unlink_tasks]
approval_mode = "approve"
```

This follows the source code and the [configuration reference](https://developers.openai.com/codex/config-reference) of
Codex; it has not been verified with a live call.

Codex runs a new or changed hook only after you review and trust it: confirm it with the `/hooks` command. Verified
live with `codex exec` in that version: the main chat gets `agentId` `main`, a subagent gets the id of its thread and
`LEAD_REQUIRED` on changing calls, and the same holds after the session is resumed. While the hook is not trusted,
Codex skips it without a warning: `probe` shows `agentId` `null` and every changing call gets `LEAD_REQUIRED`.

### Antigravity (`hooks/anti-gravity-hook` and `plugins/antigravity`)

The shared place for the hook is `~/.gemini/config/hooks.json`, according to the documentation; this has not been
verified live yet.

`GrayFactory.AntiGravityHook` (`hooks/anti-gravity-hook/`) is a `PreToolUse` command hook for Antigravity, built solely
on .NET BCL (`System.Text.Json`, `System.Security.Cryptography.SHA256`). It holds the list of 16 server tools in one
place (`PreToolUseHook.cs`) and injects `agentId`, `client: "antigravity"`, and `sessionHash` (lowercase hex SHA-256 of
UTF-8 `conversationId`, or `null` if `conversationId` is absent, empty, or non-string) **only** for Gray Factory MCP
calls, always overwriting any model-supplied hidden fields:

- `agentId` is resolved fail-closed from `conversationId` and `rootConversationId`:
  - `"main"` when both `conversationId` and `rootConversationId` are non-empty strings and equal (`Ordinal`);
  - `"subagent:" + sessionHash[..12]` when both are non-empty strings and differ (subagent; raw UUID is never used);
  - `null` in all other cases (either field is absent, `null`, empty, or not a string — never falls back to `"main"`).
- `call_mcp_tool` when `ServerName` matches `/(?:^|[_-])gray-factory$/` and `ToolName` is one of the 16 server tools
  (injected into `overwrite.Arguments`, preserving other arguments and overwriting any spoofed hidden fields).
- Direct eager calls when `toolCall.name` contains a `gray-factory` server segment before one of the 16 server tool
  names (`/(?:^|[_-])gray-factory[_-]+([a-z_]+)$/`). Bare names like `probe` or foreign servers are never modified.

Foreign tools return `{"decision":"allow"}` without `overwrite`. Invalid JSON on standard input writes a sterile
diagnostic with JSON path, line number, and byte position (never echoing `JsonException.Message` or raw input values)
to standard error while still returning `{"decision":"allow"}` with exit code 0.

`plugins/antigravity/` provides template plugin files (`plugin.json`, `hooks.example.json` using matcher
`"^call_mcp_tool$|gray-factory"` without duplicating tool names, and `mcp_config.example.json`). Publish the hook with
`dotnet publish hooks/anti-gravity-hook -c Release --self-contained false -o <output-dir>`.

Without a connected hook, every changing call is refused with `LEAD_REQUIRED` and the explanation to check that the
hook is connected.

## Check the connection

Restart the client in the project folder and allow the `gray-factory` server if the client asks. Then ask the agent to
call [`probe`](mcp-server.md#probe). `agentId` must be `main`. `null` means the hook is not connected. If there is no
`probe` tool, the server is not connected.

## Build and test

```
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet test GrayFactory.Mcp.slnx -c Release --no-build
```

The page of the board has its own build and tests, with Node.js 24. Build the page before the .NET solution, so that
the board host gets it:

```
npm --prefix board ci
npm --prefix board run build
npm --prefix board test
```

## Publish (framework-dependent)

```
dotnet publish src/GrayFactory.Mcp.Server -c Release --self-contained false -o <output-dir>
dotnet publish hooks/claude-codex-hook -c Release --self-contained false -o <hook-output-dir>
dotnet publish hooks/anti-gravity-hook -c Release --self-contained false -o <antigravity-hook-output-dir>
dotnet publish src/GrayFactory.Board -c Release --self-contained false -o <board-output-dir>
```

## Run

stdout is reserved for the protocol. `--runtime-root` is required and must be an existing directory: the core checks the
paths of published tickets against it. `--db` is optional and defaults to `<runtime-root>/state.db`; the server creates
the file but never its directory. A missing or empty `--runtime-root`, a directory that does not exist, a database
with a newer schema than the server, and a database file that cannot be opened (for example a file that is not a SQLite
database), each print a message to stderr and exit with code 2 before the protocol starts. So does an unknown argument
or a name without a value; the board treats its arguments, `--runtime-root` and `--port`, the same way. The board has no
`--db`: it reads `<runtime-root>/state.db` and does not see a database that `--db` puts elsewhere.

```
GrayFactory.Mcp.Server.exe --runtime-root D:/path/to/runtime [--db D:/path/to/state/A.db]
```
