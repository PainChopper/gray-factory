using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>The read-only <c>probe</c> tool.</summary>
/// <param name="claudeCodeSessionId">SHA-256 of the startup value of CLAUDE_CODE_SESSION_ID, or <c>null</c> if there is none; the raw value is not kept.</param>
public sealed class ProbeTool(string? claudeCodeSessionId)
{
    public ProbeResult Probe(RequestContext<CallToolRequestParams> context) =>
        new(Environment.ProcessId, claudeCodeSessionId, AgentIdArgument.Read(context.Params?.Arguments));
}
