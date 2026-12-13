using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Probe;

/// <summary>The read-only <c>probe</c> tool. One instance per process, so the instance ID is stable.</summary>
/// <param name="lab">Lab label given at launch.</param>
/// <param name="claudeCodeSessionId">Status and hash of the startup value of CLAUDE_CODE_SESSION_ID; the raw value is not kept.</param>
/// <param name="store">Storage of lead bindings, read to report the lead bound to this process hash.</param>
public sealed class ProbeTool(string lab, MetaField claudeCodeSessionId, LeadBindingStore store)
{
    private readonly string _instanceId = Guid.NewGuid().ToString("N");

    public ProbeResult Probe(RequestContext<CallToolRequestParams> context)
    {
        // Identity comes only from the _meta of this very call, never from Arguments.
        var meta = context.Params?.Meta;
        string[] metaKeys = meta is null ? [] : [.. meta.Select(property => property.Key).Order(StringComparer.Ordinal)];

        return new ProbeResult(
            MetaFieldReader.Read(meta, "threadId"),
            MetaFieldReader.Read(meta, "sessionId"),
            claudeCodeSessionId,
            MetaFieldReader.Read(meta, "claudecode/toolUseId"),
            metaKeys,
            context.Server.ClientInfo?.Name,
            context.Server.ClientInfo?.Version,
            lab,
            Environment.ProcessId,
            _instanceId,
            Guid.NewGuid().ToString("N"),
            context.Server.NegotiatedProtocolVersion,
            claudeCodeSessionId.Status == MetaFieldStatus.Present ? store.FindLeadName(claudeCodeSessionId.Sha256!) : null);
    }
}
