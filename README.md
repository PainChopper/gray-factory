# Gray Factory MCP

A minimal MCP server (stdio) built on `ModelContextProtocol.Core` 2.4.1 and `Microsoft.Data.Sqlite` for .NET 10, with
two closed-world tools: the read-only `probe` and `bind_lead`. The target client is Claude Code CLI.

All hashes are SHA-256 (lowercase hex) of the UTF-8 bytes of the value and are returned only when the status is
`present`. Statuses: `missing` (not set or key absent), `invalid` (empty string, or for `_meta` also `null` or a
non-string), `present` (non-empty string). Raw identifier values are never returned, logged or kept.

The server reads exactly one environment variable, `CLAUDE_CODE_SESSION_ID`, once at startup, in `Program.cs`. Its
hash identifies the chat (the session hash of the process).

## `probe`

Takes no model arguments. Returned fields:

- `threadId`, `sessionId` - read from the `_meta` of the current call.
- `toolUseId` - the `claudecode/toolUseId` entry of the `_meta` of the current call.
- `claudeCodeSessionId` - the `CLAUDE_CODE_SESSION_ID` environment variable, read once at process start.
- Each of these four fields is an object `{ "status": "missing" | "invalid" | "present", "sha256": "<hex>" | null }`.
- `metaKeys` - top-level key names of the `_meta` of the current call, sorted ordinally, without values.
- `clientName`, `clientVersion` - as reported by the MCP SDK for the current connection, or `null`.
- `lab`, `processId`, `instanceId` (one per process), `callId` (new per call), `protocolVersion`.
- `boundLead` - the lead bound to the session hash of this process, or `null` (also `null` when the hash is not
  `present`).

## `bind_lead`

Takes one model argument, `name`: the lead name, 1 to 64 characters after trimming whitespace; the trimmed value is
stored. Binds the session hash of this process to that lead in one `BEGIN IMMEDIATE` transaction and never overwrites
an existing binding. Returns `{ "status", "leadName", "boundAt" }`, where `leadName` and `boundAt` (UTC, ISO 8601)
describe the binding stored for this hash after the call:

- `bound` - the hash was not bound; it is now bound to `name`.
- `unchanged` - the hash was already bound to the same name (compared ordinally); the record is left as is.
- `conflict` - the hash is bound to another lead; nothing is overwritten and `leadName` is the existing lead.

It fails with a tool error, storing nothing, when the session hash is not `present` or the name is empty, blank or
longer than 64 characters. Error messages contain no identifiers or hashes.

## Storage

One SQLite file given by `--db`, shared by all server processes of a project. On startup the server creates the file
if it is absent (never its directory), switches it to WAL and creates the table if it does not exist:

```
LeadBindings(SessionHash TEXT NOT NULL PRIMARY KEY, LeadName TEXT NOT NULL, BoundAt TEXT NOT NULL)
```

Every tool call opens its own connection (pooling off) with `busy_timeout` 5000 ms. The server writes no files other
than the database and its `-wal` and `-shm` companions.

## Build and test

```
dotnet build GrayFactory.Mcp.slnx -c Release
dotnet test GrayFactory.Mcp.slnx -c Release --no-build
```

## Publish (framework-dependent)

```
dotnet publish src/GrayFactory.Mcp.Probe -c Release --self-contained false -o <output-dir>
```

## Run

stdout is reserved for the protocol. The `--lab` and `--db` arguments are required. If either is missing or empty, or
the directory of the `--db` file does not exist, the process prints an error to stderr and exits with a non-zero code
before the protocol starts.

```
GrayFactory.Mcp.Probe.exe --lab lab-a --db D:/path/to/state/A.db
```
