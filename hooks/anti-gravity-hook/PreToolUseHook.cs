using System.Collections.Frozen;
using System.Diagnostics.CodeAnalysis;
using System.Globalization;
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
    private const string SubagentPrefix = "subagent:";
    private const int SubagentHashLength = 12;

    /// <summary>The exact set of Gray Factory MCP tool names intercepted by this hook.</summary>
    public static readonly FrozenSet<string> GrayFactoryTools = FrozenSet.ToFrozenSet(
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
        "rename_task",
        "set_task_description",
        "link_tasks",
        "unlink_tasks",
        "get_or_create_ticket",
        "commit_ticket",
        "change_ticket_state",
    ],
    StringComparer.Ordinal);

    /// <summary>
    /// Builds the JSON reply for <paramref name="input"/>. Invalid JSON or non-object payloads yield a sterile
    /// <paramref name="error"/> description (using only JSON path and position, never exception messages or raw
    /// conversation IDs) and still return <see cref="AllowDecisionJson"/>.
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
            error = FormatJsonError(exception);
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
            SetHookFields(updatedArguments, inputObject);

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
        SetHookFields(overwrite, inputObject);
        return new JsonObject
        {
            ["decision"] = AllowDecision,
            ["overwrite"] = overwrite,
        }.ToJsonString();
    }

    private static void SetHookFields(JsonObject target, JsonObject inputObject)
    {
        string? conversationId = ReadNonEmptyString(inputObject["conversationId"]);
        string? rootConversationId = ReadNonEmptyString(inputObject["rootConversationId"]);
        string? sessionHash = conversationId is not null
            ? Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(conversationId)))
            : null;

        target["agentId"] = ResolveAgentId(conversationId, rootConversationId, sessionHash);
        target["client"] = Client;
        target["sessionHash"] = sessionHash;
    }

    private static string? ResolveAgentId(string? conversationId, string? rootConversationId, string? sessionHash)
    {
        if (conversationId is null || rootConversationId is null || sessionHash is null)
        {
            return null;
        }

        return string.Equals(conversationId, rootConversationId, StringComparison.Ordinal)
            ? MainAgentId
            : $"{SubagentPrefix}{sessionHash[..SubagentHashLength]}";
    }

    private static string FormatJsonError(JsonException exception)
    {
        string path = string.IsNullOrEmpty(exception.Path) ? "$" : exception.Path;
        string line = exception.LineNumber?.ToString(CultureInfo.InvariantCulture) ?? "unknown";
        string bytePosition = exception.BytePositionInLine?.ToString(CultureInfo.InvariantCulture) ?? "unknown";
        return $"Invalid hook input JSON at path '{path}', line {line}, byte position {bytePosition}.";
    }

    private static string? ReadNonEmptyString(JsonNode? node) =>
        TryGetString(node, out string? text) && text.Length > 0
            ? text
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
