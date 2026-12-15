using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.Tracking;
using ModelContextProtocol;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The one place at the entrance of every tool call: reads the hidden hook fields from the raw arguments, refuses the
/// changing tools to everyone but the main chat, and writes the call journal line after the call.
/// </summary>
/// <param name="startupSessionHash">SHA-256 of the startup session ID, or <c>null</c> if there is none.</param>
/// <param name="journal">The call journal of this process.</param>
internal sealed class ToolCallFilter(string? startupSessionHash, CallJournal journal)
{
    public McpRequestHandler<CallToolRequestParams, CallToolResult> Wrap(McpRequestHandler<CallToolRequestParams, CallToolResult> next) =>
        async (context, cancellationToken) =>
        {
            if (context.MatchedPrimitive is not McpServerTool tool)
            {
                return await next(context, cancellationToken);
            }

            IDictionary<string, JsonElement>? arguments = context.Params?.Arguments;
            HookCallIdentity identity = HookArguments.Read(arguments, startupSessionHash);
            Dictionary<string, JsonElement>? loggedArguments = arguments is null ? null : new(arguments);
            HookArguments.StripFrom(loggedArguments);
            string toolName = tool.ProtocolTool.Name;

            if (tool.ProtocolTool.Annotations?.ReadOnlyHint != true && identity.AgentId != HookArguments.MainAgentId)
            {
                journal.Append(
                    identity.Client,
                    identity.SessionHash,
                    identity.AgentId,
                    toolName,
                    loggedArguments,
                    CallOutcome.Rejected(ServerRejectionCodes.LeadRequired));
                return Refusal(tool, identity.AgentId);
            }

            CallToolResult result;
            try
            {
                result = await next(context, cancellationToken);
            }
            catch (Exception exception)
            {
                journal.Append(
                    identity.Client,
                    identity.SessionHash,
                    identity.AgentId,
                    toolName,
                    loggedArguments,
                    CallOutcome.Failed(exception.Message));
                throw;
            }

            journal.Append(identity.Client, identity.SessionHash, identity.AgentId, toolName, loggedArguments, OutcomeOf(result));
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
