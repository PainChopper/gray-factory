namespace GrayFactory.Mcp.Server;

/// <summary>Rejection codes of the server; the core does not know them.</summary>
public static class ServerRejectionCodes
{
    /// <summary>A changing tool was called by a subagent or by a call the hook did not mark.</summary>
    public const string LeadRequired = "LEAD_REQUIRED";
}
