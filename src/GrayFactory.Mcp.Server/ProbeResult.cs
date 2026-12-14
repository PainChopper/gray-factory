namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
/// <param name="ProcessId">The process ID of the server.</param>
/// <param name="ClaudeCodeSessionId">SHA-256 of the startup value of CLAUDE_CODE_SESSION_ID as lowercase hexadecimal; <c>null</c> if there is none.</param>
/// <param name="AgentId">The agent ID of this call as the hook set it: <c>main</c> for the main chat, another string for a subagent; <c>null</c> if the hook did not run.</param>
public sealed record ProbeResult(int ProcessId, string? ClaudeCodeSessionId, string? AgentId);
