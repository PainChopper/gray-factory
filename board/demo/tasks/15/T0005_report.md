# `T0005` — Call metadata in the C# MCP SDK

Role: `ANALYST`  
Task:  
SourceTicket: `MAIL/ANALYST/IN/T0005_20261212-1551_ANALYST_sdk.md`

## Summary

- According to the v2.4.1 sources, ModelContextProtocol.Core is enough for P0.
- The SDK passes the metadata of every call separately from the model arguments.
- Before binding LEAD, check the delivery and stability of threadId in Desktop.

## FAILED

- The common output of the required materials was truncated. I reread the missing parts separately.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **CODER, P0.** For net10.0 pin one direct dependency `ModelContextProtocol.Core` 2.4.1. Set `McpServerOptions.ServerInfo` with a name and version. Add to `ToolCollection` one `McpServerTool.Create` from a delegate. In `McpServerToolCreateOptions` set the name `context_get`, a description, `ReadOnly=true`, `UseStructuredContent=true`. Create `StdioServerTransport` with the same server options, pass the transport and options to `McpServer.Create`, await `RunAsync`, dispose the server. Your own JSON-RPC, dispatcher, schema generator and DI container are not needed.
- The only delegate parameter is `RequestContext<CallToolRequestParams>`. On every call read `context.Params.Meta` as `JsonObject?`. For `threadId` and `sessionId` distinguish absence, a wrong type or empty string, and a correct non-empty string. Do not substitute values from `Arguments`, the PID or a previous call.
- Return a typed object with the state of each field, SHA-256 of the UTF-8 of correct values, the PID and `context.Server.NegotiatedProtocolVersion`. The SDK will form the schema, `structuredContent` and JSON in a text block. A ready `CallToolResult` bypasses automatic conversion.
- Leave `loggerFactory` empty. If needed, write anonymized diagnostics to stderr. stdout belongs entirely to the transport. Exclude the original identifiers and the full `_meta` from the answer and logs.

## INCONCLUSIVE

- `UNCHECKED` The behaviour of the installed Desktop with parallel calls, resume and fork.

## FACTS

### Delivered

- The SDK excludes the context from the input schema and gets it through the provider of the specific request. The `Meta` property is inherited from `RequestParams`.

### ChecksRun

- In Context7 checked parameter binding in `/modelcontextprotocol/csharp-sdk` and field names in `/openai/codex`. Cross-checked with sources and NuGet.

### EvidenceAndArtifacts

- [NuGet](https://www.nuget.org/packages/ModelContextProtocol.Core/2.4.1), [release](https://github.com/modelcontextprotocol/csharp-sdk/releases/tag/v2.4.1), [stdio](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/StdioServerTransport.cs#L17-L32), [startup and logging](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/McpServer.Methods.cs#L50-L69), [registration](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/McpServerOptions.cs#L149-L156).
- [Parameters](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Protocol/CallToolRequestParams.cs#L14-L29), [metadata](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Protocol/RequestParams.cs#L19-L27), [context](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/RequestServiceProvider.cs#L16-L28), [exclusion from the schema](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/AIFunctionMcpServerTool.cs#L96-L108), [response](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/AIFunctionMcpServerTool.cs#L298-L363), [schema](https://github.com/modelcontextprotocol/csharp-sdk/blob/v2.4.1/src/ModelContextProtocol.Core/Server/AIFunctionMcpServerTool.cs#L532-L553).
- The [Codex guide](https://developers.openai.com/codex/mcp/) describes stdio. The [field names](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/core/src/mcp_tool_call.rs#L1524-L1526) and [ID passing](https://github.com/openai/codex/blob/48056df0e4609ead93c7224c0a0d15f8aa107ecb/codex-rs/core/src/mcp_tool_call.rs#L705-L710) are confirmed for revision 48056df.

## JUDGMENT

### LimitsOfAnalysis

- Reading only. I did not build or experiment.

### IssuesAndRisks

- The client sets the metadata. A hash allows comparing values and does not confirm authority.

### FollowUp

- TESTER checks one tool without user parameters, the match of data in the two representations of the answer, different threadId hashes of two chats and repeatability after resume. When the ID is absent after a successful call, the previous hash is not returned.
- Defer LEAD binding and SQLite to P1. If threadId is unstable, exclude automatic binding.
