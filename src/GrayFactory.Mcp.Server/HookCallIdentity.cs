namespace GrayFactory.Mcp.Server;

/// <summary>The effective caller identity of one tool call, resolved from the hook arguments and the startup environment.</summary>
/// <param name="AgentId">The agent ID of the call as set by the hook; <c>null</c> if the hook did not run.</param>
/// <param name="Client">The effective client slug of the call; <c>null</c> if unknown.</param>
/// <param name="SessionHash">The effective SHA-256 session hash of the call; <c>null</c> if unknown.</param>
internal sealed record HookCallIdentity(string? AgentId, string? Client, string? SessionHash);
