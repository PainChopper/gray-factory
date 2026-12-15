using System.Collections.Frozen;
using System.Diagnostics.CodeAnalysis;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace GrayFactory.AntiGravityHook;

/// <summary>
/// Pure logic of the Antigravity <c>PreToolUse</c> hook: injects <c>agentId</c>, <c>client</c> and
/// <c>sessionHash</c> exclusively for Gray Factory MCP tool calls while letting all other tools pass untouched.
/// </summary>
public static partial class PreToolUseHook
{
    /// <summary>The JSON reply returned when a call is allowed without modifying its arguments.</summary>
    public const string AllowDecisionJson = """{"decision":"allow"}""";

    public const string MainAgentId = "main";
    public const string Client = "antigravity";

    private const string EventName = "PreToolUse";
    private const string CallMcpToolName = "call_mcp_tool";
    private const string AllowDecision = "allow";

    private static readonly FrozenSet<string> GrayFactoryTools = FrozenSet.ToFrozenSet(
    [
        "probe",
        "show_ticket",
        "list_tickets",
        "search_tickets",
        "list_task_tickets",
        "show_task",
        "list_tasks",
        "get_or_create_task",
        "change_task_state",
        "get_or_create_ticket",
        "commit_ticket",
        "change_ticket_state",
    ],
    StringComparer.Ordinal);

    /// <summary>
    /// Builds the JSON reply for <paramref name="input"/>. Invalid JSON or non-object payloads yield an
    /// <paramref name="error"/> description (without echoing raw input or <c>conversationId</c>) and still return
    /// <see cref="AllowDecisionJson"/>.
    /// </summary>
    public static string BuildReply(string input, out string? error)
    {
        error = null;
        JsonNode? root;
        try
        {
            root = JsonNode.Parse(input);
        }
        catch (JsonException exception)
        {
            error = $"Invalid hook input JSON: {exception.Message}";
            return AllowDecisionJson;
        }

        if (root is not JsonObject inputObject)
        {
            error = "Invalid hook input: expected a JSON object.";
            return AllowDecisionJson;
        }

        if (!TryGetString(inputObject["hookEventName"], out string? hookEventName)
            || hookEventName != EventName
            || inputObject["toolCall"] is not JsonObject toolCall
            || !TryGetString(toolCall["name"], out string? toolName)
            || toolName.Length == 0)
        {
            return AllowDecisionJson;
        }

        string? sessionHash = HashSession(inputObject["conversationId"]);
        if (toolName == CallMcpToolName)
        {
            if (toolCall["args"] is not JsonObject args
                || !TryGetString(args["ServerName"], out string? serverName)
                || !ServerNameRegex().IsMatch(serverName)
                || !TryGetString(args["ToolName"], out string? mcpToolName)
                || !GrayFactoryTools.Contains(mcpToolName))
            {
                return AllowDecisionJson;
            }

            JsonObject updatedArguments = args["Arguments"] is JsonObject existingArguments
                ? (JsonObject)existingArguments.DeepClone()
                : [];
            SetHookFields(updatedArguments, sessionHash);

            return new JsonObject
            {
                ["decision"] = AllowDecision,
                ["overwrite"] = new JsonObject
                {
                    ["Arguments"] = updatedArguments,
                },
            }.ToJsonString();
        }

        Match directMatch = DirectToolNameRegex().Match(toolName);
        if (!directMatch.Success || !GrayFactoryTools.Contains(directMatch.Groups[1].Value))
        {
            return AllowDecisionJson;
        }

        JsonObject overwrite = [];
        SetHookFields(overwrite, sessionHash);
        return new JsonObject
        {
            ["decision"] = AllowDecision,
            ["overwrite"] = overwrite,
        }.ToJsonString();
    }

    private static void SetHookFields(JsonObject target, string? sessionHash)
    {
        target["agentId"] = MainAgentId;
        target["client"] = Client;
        target["sessionHash"] = sessionHash;
    }

    private static string? HashSession(JsonNode? node) =>
        TryGetString(node, out string? conversationId) && conversationId.Length > 0
            ? Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(conversationId)))
            : null;

    private static bool TryGetString(JsonNode? node, [NotNullWhen(true)] out string? text)
    {
        if (node is JsonValue value && value.TryGetValue(out string? extracted))
        {
            text = extracted;
            return true;
        }

        text = null;
        return false;
    }

    [GeneratedRegex("(?:^|[_-])gray-factory$", RegexOptions.CultureInvariant)]
    private static partial Regex ServerNameRegex();

    [GeneratedRegex("(?:^|[_-])gray-factory[_-]+([a-z_]+)$", RegexOptions.CultureInvariant)]
    private static partial Regex DirectToolNameRegex();
}
