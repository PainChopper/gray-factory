using System.Text.Json;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// Reads and validates the hidden fields (<c>agentId</c>, <c>client</c>, <c>sessionHash</c>) that the PreToolUse hooks
/// add to the raw arguments of a tool call, and strips them before logging. No tool declares them in its input schema.
/// </summary>
internal static class HookArguments
{
    public const string AgentIdName = "agentId";
    public const string ClientName = "client";
    public const string SessionHashName = "sessionHash";

    /// <summary>The value of <c>agentId</c> for the main chat, which is the lead. Any other non-empty string is a subagent.</summary>
    public const string MainAgentId = "main";

    /// <summary>The client slug used for the paired startup <c>CLAUDE_CODE_SESSION_ID</c> fallback.</summary>
    public const string ClaudeCodeClient = "claude-code";

    /// <summary>
    /// Resolves <c>(agentId, client, sessionHash)</c> from the raw <paramref name="arguments"/> and the startup
    /// <paramref name="startupSessionHash"/>. Invalid hook values become <c>null</c>. When a valid <c>client</c> is
    /// provided by the hook, <paramref name="startupSessionHash"/> is never used; otherwise, a valid
    /// <paramref name="startupSessionHash"/> yields <c>("claude-code", startupSessionHash)</c>.
    /// </summary>
    public static HookCallIdentity Read(IDictionary<string, JsonElement>? arguments, string? startupSessionHash)
    {
        string? agentId = ReadNonEmptyString(arguments, AgentIdName);
        string? rawClient = ReadNonEmptyString(arguments, ClientName);
        string? validClient = TrackingIdentifiers.IsValidClient(rawClient) ? rawClient : null;

        if (validClient is not null)
        {
            string? rawSessionHash = ReadNonEmptyString(arguments, SessionHashName);
            string? validSessionHash = TrackingIdentifiers.IsValidSessionHash(rawSessionHash) ? rawSessionHash : null;
            return new(agentId, validClient, validSessionHash);
        }

        return TrackingIdentifiers.IsValidSessionHash(startupSessionHash)
            ? new(agentId, ClaudeCodeClient, startupSessionHash)
            : new(agentId, null, null);
    }

    /// <summary>Removes all hidden hook fields from <paramref name="arguments"/> so they are not written to the call journal.</summary>
    public static void StripFrom(IDictionary<string, JsonElement>? arguments)
    {
        if (arguments is null)
        {
            return;
        }

        arguments.Remove(AgentIdName);
        arguments.Remove(ClientName);
        arguments.Remove(SessionHashName);
    }

    private static string? ReadNonEmptyString(IDictionary<string, JsonElement>? arguments, string name) =>
        arguments is not null
        && arguments.TryGetValue(name, out JsonElement value)
        && value.ValueKind == JsonValueKind.String
        && value.GetString() is { Length: > 0 } text
            ? text
            : null;
}
