namespace GrayFactory.Mcp.Probe;

/// <summary>Typed result of the <c>probe</c> tool. Contains no raw identifier values.</summary>
public sealed record ProbeResult(
    MetaField ThreadId,
    MetaField SessionId,
    MetaField ClaudeCodeSessionId,
    MetaField ToolUseId,
    IReadOnlyList<string> MetaKeys,
    string? ClientName,
    string? ClientVersion,
    string Lab,
    int ProcessId,
    string InstanceId,
    string CallId,
    string? ProtocolVersion,
    string? BoundLead);
