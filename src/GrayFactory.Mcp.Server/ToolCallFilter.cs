using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.Tracking;
using ModelContextProtocol;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The one place at the entrance of every tool call: reads the agent ID from the raw arguments, refuses the changing
/// tools to everyone but the main chat, and writes the call journal line after the call.
/// </summary>
/// <param name="sessionHash">SHA-256 of the startup session ID, or <c>null</c> if there is none.</param>
/// <param name="journal">The call journal of this process.</param>
internal sealed class ToolCallFilter(string? sessionHash, CallJournal journal)
{
    public McpRequestHandler<CallToolRequestParams, CallToolResult> Wrap(McpRequestHandler<CallToolRequestParams, CallToolResult> next) =>
        async (context, cancellationToken) =>
        {
            if (context.MatchedPrimitive is not McpServerTool tool)
            {
                return await next(context, cancellationToken);
            }

            IDictionary<string, JsonElement>? arguments = context.Params?.Arguments;
            string? agentId = AgentIdArgument.Read(arguments);
            Dictionary<string, JsonElement>? loggedArguments = arguments is null ? null : new(arguments);
            loggedArguments?.Remove(AgentIdArgument.Name);
            string toolName = tool.ProtocolTool.Name;

            if (tool.ProtocolTool.Annotations?.ReadOnlyHint != true && agentId != AgentIdArgument.Main)
            {
                journal.Append(sessionHash, agentId, toolName, loggedArguments, CallOutcome.Rejected(ServerRejectionCodes.LeadRequired));
                return Refusal(tool, agentId);
            }

            CallToolResult result;
            try
            {
                result = await next(context, cancellationToken);
            }
            catch (Exception exception)
            {
                journal.Append(sessionHash, agentId, toolName, loggedArguments, CallOutcome.Failed(exception.Message));
                throw;
            }

            journal.Append(sessionHash, agentId, toolName, loggedArguments, OutcomeOf(result));
            return result;
        };

    private static CallOutcome OutcomeOf(CallToolResult result)
    {
        if (result.IsError == true)
        {
            return CallOutcome.Failed(result.Content.OfType<TextContentBlock>().FirstOrDefault()?.Text ?? string.Empty);
        }

        return result.StructuredContent is { ValueKind: JsonValueKind.Object } structured
            && structured.TryGetProperty("rejectionCode", out JsonElement code)
            && code.ValueKind == JsonValueKind.String
                ? CallOutcome.Rejected(code.GetString()!)
                : CallOutcome.Success;
    }

    /// <summary>The ordinary answer of the tool with every field empty but the rejection code and its explanation.</summary>
    private static CallToolResult Refusal(McpServerTool tool, string? agentId)
    {
        JsonObject body = [];
        if (tool.ProtocolTool.OutputSchema is { ValueKind: JsonValueKind.Object } schema
            && schema.TryGetProperty("properties", out JsonElement properties))
        {
            foreach (JsonProperty property in properties.EnumerateObject())
            {
                body[property.Name] = null;
            }
        }

        body["rejectionCode"] = ServerRejectionCodes.LeadRequired;
        body["rejection"] = agentId is null
            ? "The call is not marked by the Gray Factory hook, so the caller is not known to be the main chat. Check that the hook is connected in the settings of the project."
            : "Only the main chat of the lead can change tasks and tickets. This attempt is recorded in the call journal. Do not repeat the call.";

        return new CallToolResult
        {
            Content = [new TextContentBlock { Text = body.ToJsonString() }],
            StructuredContent = JsonSerializer.SerializeToElement(body),
        };
    }
}
