namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
/// <param name="ProcessId">The process ID of the server.</param>
/// <param name="Client">Effective client slug of this call; <c>null</c> if unknown.</param>
/// <param name="SessionHash">Effective SHA-256 session hash of this call as lowercase hexadecimal; <c>null</c> if unknown.</param>
/// <param name="AgentId">The agent ID of this call as the hook set it: <c>main</c> for the main chat, another string for a subagent; <c>null</c> if the hook did not run.</param>
public sealed record ProbeResult(int ProcessId, string? Client, string? SessionHash, string? AgentId);
