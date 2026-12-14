namespace GrayFactory.Mcp.Server;

/// <summary>The read-only <c>probe</c> tool. One instance per process, so the instance ID is stable.</summary>
/// <param name="claudeCodeSessionId">Status and hash of the startup value of CLAUDE_CODE_SESSION_ID; the raw value is not kept.</param>
/// <param name="store">Storage of lead bindings, read to report the lead bound to this process hash.</param>
public sealed class ProbeTool(SessionHash claudeCodeSessionId, LeadBindingStore store)
{
    private readonly string _instanceId = Guid.NewGuid().ToString("N");

    public ProbeResult Probe() =>
        new(
            Environment.ProcessId,
            _instanceId,
            claudeCodeSessionId,
            claudeCodeSessionId.Status == SessionHashStatus.Present
                ? DatabaseCalls.Run(() => store.FindLeadName(claudeCodeSessionId.Sha256!))
                : null);
}
