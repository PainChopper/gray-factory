using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>The read-only <c>probe</c> tool.</summary>
/// <param name="sessionHash">SHA-256 of the startup value of CLAUDE_CODE_SESSION_ID, or <c>null</c> if there is none; the raw value is not kept.</param>
public sealed class ProbeTool(string? sessionHash)
{
    public ProbeResult Probe(RequestContext<CallToolRequestParams> context) =>
        new(Environment.ProcessId, sessionHash, AgentIdArgument.Read(context.Params?.Arguments));
}
