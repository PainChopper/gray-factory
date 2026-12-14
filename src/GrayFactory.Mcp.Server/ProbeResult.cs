namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
public sealed record ProbeResult(
    int ProcessId,
    string InstanceId,
    SessionHash ClaudeCodeSessionId,
    string? BoundLead);
