using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Probe;

/// <summary>Builds the server options with the <c>probe</c> and <c>bind_lead</c> tools registered.</summary>
public static class ProbeServerOptions
{
    public static McpServerOptions Create(string lab, MetaField claudeCodeSessionId, LeadBindingStore store)
    {
        McpServerTool probe = McpServerTool.Create(
            new ProbeTool(lab, claudeCodeSessionId, store).Probe,
            new McpServerToolCreateOptions
            {
                Name = "probe",
                Description = "Reports the status and SHA-256 of the threadId, sessionId and claudecode/toolUseId metadata of this call "
                    + "and of the startup CLAUDE_CODE_SESSION_ID, the sorted _meta key names, the client name and version, "
                    + "the lead bound to this process session hash, plus process diagnostics. Takes no arguments and changes nothing.",
                ReadOnly = true,
                OpenWorld = false,
                UseStructuredContent = true,
            });

        McpServerTool bindLead = McpServerTool.Create(
            new BindLeadTool(claudeCodeSessionId, store).BindLead,
            new McpServerToolCreateOptions
            {
                Name = "bind_lead",
                Description = "Binds this chat (the SHA-256 of the startup CLAUDE_CODE_SESSION_ID) to the named lead. "
                    + "Returns status bound, unchanged (already bound to this lead) or conflict (bound to another lead, not overwritten), "
                    + "with the lead name and binding time stored for this chat.",
                ReadOnly = false,
                Destructive = false,
                Idempotent = true,
                OpenWorld = false,
                UseStructuredContent = true,
            });

        return new McpServerOptions
        {
            ServerInfo = new() { Name = "gray-factory-probe", Version = "0.1.0" },
            ToolCollection = [probe, bindLead],
        };
    }
}
