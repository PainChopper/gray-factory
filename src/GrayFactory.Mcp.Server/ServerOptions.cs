using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>Builds the server options with the <c>probe</c> and <c>bind_lead</c> tools registered.</summary>
public static class ServerOptions
{
    public static McpServerOptions Create(MetaField claudeCodeSessionId, LeadBindingStore store)
    {
        McpServerTool probe = McpServerTool.Create(
            new ProbeTool(claudeCodeSessionId, store).Probe,
            new McpServerToolCreateOptions
            {
                Name = "probe",
                Description = "Reports the process ID, the instance ID, the status and SHA-256 of the startup CLAUDE_CODE_SESSION_ID "
                    + "and the lead bound to this process session hash. Takes no arguments and changes nothing.",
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
