using System.Text.Json;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The <c>agentId</c> field that the hook of Claude Code adds to the raw arguments of a tool call. No tool declares it,
/// so the model does not see it; the server reads it here and nowhere else.
/// </summary>
internal static class AgentIdArgument
{
    /// <summary>The name of the field in the raw arguments.</summary>
    public const string Name = "agentId";

    /// <summary>The value for the main chat, which is the lead. Any other non-empty string is a subagent.</summary>
    public const string Main = "main";

    /// <summary>The agent ID of the call; <c>null</c> if the field is absent, not a string or empty: the hook did not run.</summary>
    public static string? Read(IDictionary<string, JsonElement>? arguments) =>
        arguments is not null
        && arguments.TryGetValue(Name, out JsonElement value)
        && value.ValueKind == JsonValueKind.String
        && value.GetString() is { Length: > 0 } text
            ? text
            : null;
}
