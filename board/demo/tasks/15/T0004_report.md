# T0004 — MCP responsibility boundaries by SOLID

Role: `ANALYST`  
Task:  
SourceTicket: `MAIL/ANALYST/IN/T0004_20261212-1551_ANALYST_solid.md`

## Summary

- For P0 the SDK, an entry point and one diagnostic handler are enough.
- For P1 I propose separating the task-taking rules and one atomic SQLite operation.
- Source selection errors were fixed. Checked against documentation, without running anything.

## FAILED

- A file filter with a range returned an empty list. I selected through Where-Object and read all three reports.
- The web answer turned out to be a string. I read the saved text and followed the SDK redirects.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- P0 fits into one application project. The SDK already binds parameters and returns the tool result. For one registration there is no need to introduce your own dispatcher or container.
- In P1 the write boundary is defined by the invariant. LEAD assignment, state change, version and history must be saved together. Independent save methods per table would let the transaction be split by accident.

## INCONCLUSIVE

- `UNCHECKED` — the metadata set of the installed client, the availability of fields in the chosen SDK build and behaviour under contention on Windows.

## FACTS

### Delivered

- SDK v1 allows creating a server without a service provider and registering a tool from a delegate.
- With the standard ABORT on a uniqueness violation SQLite cancels the current statement. Previous changes inside the transaction stay in it.

### ChecksRun

- Compared the [stack](T0001_20261212-1540_ANALYST_stack_report.md), [binding](T0002_20261212-1540_ANALYST_codex_report.md) and [storage](T0003_20261212-1540_ANALYST_storage_report.md). The discrepancy about the creator is resolved by the [ticket](../IN/T0004_20261212-1551_ANALYST_solid.md). NEW has no responsible.
- Checked through Context7 the registration in `/modelcontextprotocol/csharp-sdk` and the rollback in `/websites/sqlite_docs`. Cross-checked with primary sources.

### EvidenceAndArtifacts

- SDK v1 — [server creation](https://csharp.sdk.modelcontextprotocol.io/v1/api/ModelContextProtocol.Server.McpServer.html), [stdio](https://csharp.sdk.modelcontextprotocol.io/v1/api/ModelContextProtocol.Server.StdioServerTransport.html), [binding of parameters and result](https://csharp.sdk.modelcontextprotocol.io/v1/api/ModelContextProtocol.Server.McpServerTool.html).
- SQLite — [ABORT](https://www.sqlite.org/lang_conflict.html), [transaction errors](https://www.sqlite.org/lang_transaction.html).

## JUDGMENT

### LimitsOfAnalysis

- Recommendations for a local C# .NET 10 lab. Experiments excluded.

### IssuesAndRisks

- A shared "current LEAD" in the process would mix parallel calls. Pass the context explicitly for every request.
- Signs of an extra layer at review: a class only forwards a call, an interface copies the whole implementation, adding a tool requires editing a common base class.

### FollowUp

1. **P0, CODER.** In Program assemble dependencies by hand, connect stdio and explicitly register one tool through Core. Leave the protocol, schema, serialization and cancellation to the SDK. The handler reads only the allowed fields of the call. A pure function gets values and returns diagnostic hashes or a sign of absence. Exclude full metadata from the answer and logs. No database and no rights assignment.
2. **P1, CODER.** Pass the project and chat identifier from the adapter. Check transition rules without SDK types and SQL. Inside one SQLite operation check the binding, repeats and version. Conditionally assign a free NEW, move it to IN_PROGRESS, increase the version and write history with the repeat result. On a history error roll back the whole operation.
3. **Extracting components.** For now a concrete write class is enough. When independent logic needs to simulate a conflict, extract a narrow task-taking interface. A substitute must keep the semantics of conflict and repeat. When files appear, move Markdown publishing out with a separate cross-check.
4. **Acceptance.** Without MCP check missing and invalid fields. Through stdio check one tool without model parameters. On a temporary file SQLite check two contenders, one success, one conflict and one event. A repeat does not add an event. A history insert failure leaves NEW without a LEAD with the original version.
