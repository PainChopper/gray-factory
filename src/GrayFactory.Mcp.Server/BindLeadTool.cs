using System.ComponentModel;
using ModelContextProtocol;

namespace GrayFactory.Mcp.Server;

/// <summary>The <c>bind_lead</c> tool: binds the session hash of this process to a lead name, never overwriting another lead.</summary>
/// <param name="claudeCodeSessionId">Status and hash of the startup value of CLAUDE_CODE_SESSION_ID; the raw value is not kept.</param>
/// <param name="store">Storage of the bindings.</param>
public sealed class BindLeadTool(SessionHash claudeCodeSessionId, LeadBindingStore store)
{
    public const int MaxLeadNameLength = 64;

    public BindLeadResult BindLead(
        [Description("Lead name, 1 to 64 characters after trimming whitespace.")] string name)
    {
        if (claudeCodeSessionId.Status != SessionHashStatus.Present)
        {
            throw new McpException("CLAUDE_CODE_SESSION_ID is not set or is empty in the server environment, so this chat cannot be bound to a lead.");
        }

        string leadName = name.Trim();
        if (leadName.Length is 0 or > MaxLeadNameLength)
        {
            throw new McpException($"The lead name must be 1 to {MaxLeadNameLength} characters long after trimming whitespace.");
        }

        return DatabaseCalls.Run(() => store.Bind(claudeCodeSessionId.Sha256!, leadName));
    }
}
