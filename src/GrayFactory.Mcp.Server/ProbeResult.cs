namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
public sealed record ProbeResult(
    int ProcessId,
    string InstanceId,
    MetaField ClaudeCodeSessionId,
    string? BoundLead);
