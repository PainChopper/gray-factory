namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
/// <param name="ProcessId">The process ID of the server.</param>
/// <param name="ClaudeCodeSessionId">SHA-256 of the startup value of CLAUDE_CODE_SESSION_ID as lowercase hexadecimal; <c>null</c> if there is none.</param>
public sealed record ProbeResult(int ProcessId, string? ClaudeCodeSessionId);
