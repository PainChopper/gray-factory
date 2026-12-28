using System.Diagnostics.CodeAnalysis;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace GrayFactory.ClaudeCodexHook;

/// <summary>
/// The pure part of the <c>PreToolUse</c> hook of Claude Code and Codex: turns the hook input into the reply that
/// sets the <c>agentId</c>, <c>client</c> and <c>sessionHash</c> arguments of the tool call.
/// </summary>
public static class AgentIdHook
{
    /// <summary>The value of <c>agentId</c> for the main chat, which has no <c>agent_id</c> in the hook input.</summary>
    public const string MainAgentId = "main";

    /// <summary>
    /// The default value of <c>client</c>, used when the hook runs without <c>--client</c> (Claude Code).
    /// </summary>
    public const string Client = "claude-code";

    private const string EventName = "PreToolUse";
    private const string AgentIdArgumentName = "agentId";
    private const string ClientArgumentName = "client";
    private const string SessionHashArgumentName = "sessionHash";

    /// <summary>
    /// Reads the hook input and builds the reply: the tool arguments as the model sent them, with <c>agentId</c> set to
    /// the <c>agent_id</c> of the input or to <see cref="MainAgentId"/>, <c>client</c> set to <paramref name="client"/>,
    /// and <c>sessionHash</c> set to the lowercase hex SHA-256 of <c>session_id</c> (or <c>null</c> if absent/empty).
    /// All three fields are overwritten whatever the model sent.
    /// </summary>
    /// <param name="input">The JSON the client writes to the hook.</param>
    /// <param name="client">The value of the <c>client</c> argument; the server validates it.</param>
    /// <param name="reply">The JSON the hook writes back; <c>null</c> if the input is not usable.</param>
    /// <param name="error">Why the input is not usable; <c>null</c> on success.</param>
    public static bool TryBuildReply(
        string input,
        string client,
        [NotNullWhen(true)] out string? reply,
        [NotNullWhen(false)] out string? error)
    {
        reply = null;
        JsonNode? root;
        try
        {
            root = JsonNode.Parse(input);
        }
        catch (JsonException exception)
        {
            error = $"The hook input is not valid JSON: {exception.Message}";
            return false;
        }

        if (root is not JsonObject inputObject
            || inputObject["hook_event_name"] is not JsonValue eventName
            || !eventName.TryGetValue(out string? eventText)
            || eventText != EventName)
        {
            error = $"The hook input is not a {EventName} event.";
            return false;
        }

        if (inputObject["tool_input"] is not JsonObject toolInput)
        {
            error = "The hook input has no tool_input object.";
            return false;
        }

        if (!TryReadAgentId(inputObject["agent_id"], out string? agentId))
        {
            error = "The agent_id of the hook input is not a string.";
            return false;
        }

        if (!TryReadSessionHash(inputObject["session_id"], out string? sessionHash))
        {
            error = "The session_id of the hook input is not a string.";
            return false;
        }

        JsonObject updatedInput = (JsonObject)toolInput.DeepClone();
        updatedInput[AgentIdArgumentName] = agentId;
        updatedInput[ClientArgumentName] = client;
        updatedInput[SessionHashArgumentName] = sessionHash;
        JsonObject output = new()
        {
            ["hookSpecificOutput"] = new JsonObject
            {
                ["hookEventName"] = EventName,
                ["permissionDecision"] = "allow",
                ["updatedInput"] = updatedInput,
            },
        };
        reply = output.ToJsonString();
        error = null;
        return true;
    }

    /// <summary>No <c>agent_id</c>, a null or an empty one means the main chat; anything but a string is refused.</summary>
    private static bool TryReadAgentId(JsonNode? node, [NotNullWhen(true)] out string? agentId)
    {
        agentId = MainAgentId;
        if (node is null)
        {
            return true;
        }

        if (node is not JsonValue value || !value.TryGetValue(out string? text))
        {
            agentId = null;
            return false;
        }

        agentId = string.IsNullOrEmpty(text) ? MainAgentId : text;
        return true;
    }

    /// <summary>No <c>session_id</c>, a null or an empty one yields <c>null</c>; anything but a string is refused.</summary>
    private static bool TryReadSessionHash(JsonNode? node, out string? sessionHash)
    {
        sessionHash = null;
        if (node is null)
        {
            return true;
        }

        if (node is not JsonValue value || !value.TryGetValue(out string? text))
        {
            return false;
        }

        sessionHash = string.IsNullOrEmpty(text)
            ? null
            : Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
        return true;
    }
}
