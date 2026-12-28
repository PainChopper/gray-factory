# T0001 — Choosing the stack for a local Gray Factory MCP

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0001_20261212-1540_ANALYST_stack.md`

## Summary

- I recommend C# on .NET 10, stdio and SQLite. All three SDKs are at Tier 1 level.
- For Windows with .NET 10, ship the publish folder and start the ready EXE from Codex.
- The documentation research was completed after repeating the web check. There were no builds or measurements.
- Before adoption, check the SQLite version and the race of two processes for one task.

## FAILED

- The handler of the first web fetch expected a structured answer and got text. I repeated the requests with text parsing and checked the sources.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- C# matches the owner's preference. With an equal SDK support level and .NET installed, there is no identified reason to change the language for the sake of MCP. For a console server with explicit tool registration I propose two direct application dependencies, `ModelContextProtocol.Core` and `Microsoft.Data.Sqlite`. Transitive packages and the native SQLite library will remain. If automatic tool registration and lifecycle management are needed, consider `ModelContextProtocol` with `Microsoft.Extensions.Hosting`.
- Publish Release for the architecture of the target Windows into a separate folder outside the worktree. For the current machine choose framework-dependent after checking the runtime. On a machine without .NET use self-contained. Give Codex the absolute path to the EXE and explicitly pass the project root with its runtime. Direct diagnostics to stderr.
- Return to Go if it becomes necessary to distribute strictly one standalone EXE and the check of C# delivery shows problems with native libraries. Python makes sense with a ready managed Python environment and substantial reuse of existing modules. If write contention becomes the bottleneck, revisit the way access to SQLite is coordinated.

## INCONCLUSIVE

- `UNCHECKED` — cold start, memory per process, delivery size, compatibility of specific builds with the installed Codex.

## FACTS

### Delivered

| Stack | Official MCP SDK and SQLite | Build, delivery and tests |
|---|---|---|
| C# | [Core](https://csharp.sdk.modelcontextprotocol.io/concepts/getting-started.html) includes [stdio](https://github.com/modelcontextprotocol/csharp-sdk/blob/main/src/ModelContextProtocol.Core/Server/StdioServerTransport.cs). The [provider](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/custom-versions) connects bundle_e_sqlite3 by default. | [dotnet publish](https://learn.microsoft.com/en-us/dotnet/core/deploying/) produces a folder with or without the runtime. [dotnet test](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-test) runs the tests of a separate project. |
| Go | [StdioTransport](https://github.com/modelcontextprotocol/go-sdk). The third-party driver [modernc.org/sqlite](https://pkg.go.dev/modernc.org/sqlite) supports Windows amd64 and arm64 without cgo. | [go build and go test](https://pkg.go.dev/cmd/go). Convenient for building an EXE. The chosen driver has to be maintained. |
| Python | [stdio](https://py.sdk.modelcontextprotocol.io/run/) by default. [sqlite3](https://docs.python.org/3.14/library/sqlite3.html) is part of the standard library, availability depends on the build. | Sources can be run through the interpreter with pinned dependencies. A [venv](https://docs.python.org/3/library/venv.html) is usually recreated on the target machine. Tests through [unittest](https://docs.python.org/3.14/library/unittest.html). |

### ChecksRun

- Cross-checked Gray Factory's `principles.md` and `roadmap.md` with the [ticket](../IN/T0001_20261212-1540_ANALYST_stack.md). A move from the index to SQLite is planned, Markdown is kept.
- Through Context7 checked a minimal stdio server in `/modelcontextprotocol/csharp-sdk`, `/modelcontextprotocol/go-sdk`, `/modelcontextprotocol/python-sdk`. Compared with the documentation and sources at the links in the table.

### EvidenceAndArtifacts

- [MCP](https://modelcontextprotocol.io/docs/sdk) places all three SDKs in Tier 1 by completeness, protocol support and maintenance commitments. [Codex](https://developers.openai.com/codex/mcp/) supports starting a local command over stdio.
- [SQLite WAL](https://www.sqlite.org/wal.html) allows only one writer at a time. Section 11 describes the risk of database corruption under concurrent work and the fix in 3.51.3+, 3.50.7 and 3.44.6.

## JUDGMENT

### LimitsOfAnalysis

- The environment versions are taken from the ticket. I did not check the local configuration, project code or data.

### IssuesAndRisks

- Two processes may read the same state and both decide on a transition. The check of the task version, the state change and the TaskHistory record should be combined into a transaction. A failure writing Markdown will require a separate cross-check.
- Before enabling WAL, check the version of the actually loaded engine and the presence of the WAL-reset fix.

### FollowUp

- After the stack is agreed, CODER and TESTER can start two instances of the published server with a shared temporary database over stdio. Simultaneously assign one free task to two LEADs. Check one success, one explicit conflict, one responsible and one record about the assignment in TaskHistory after a restart.
