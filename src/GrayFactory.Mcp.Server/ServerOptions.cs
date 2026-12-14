using GrayFactory.Tracking;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>Builds the server options with the diagnostic, binding, reading and lead tools registered.</summary>
public static class ServerOptions
{
    private const string LeadOnly = " For leads only.";
    private const string EmptyWithCode = " An empty items with a filled rejectionCode means the call was rejected, not that nothing was found.";

    public static McpServerOptions Create(SessionHash claudeCodeSessionId, LeadBindingStore bindings, ITrackingReader reader, CommandRunner runner)
    {
        ProbeTool probeTool = new(claudeCodeSessionId, bindings);
        BindLeadTool bindLeadTool = new(claudeCodeSessionId, bindings);
        TrackingReadTools read = new(reader);
        TrackingLeadTools lead = new(claudeCodeSessionId, bindings, runner);

        return new McpServerOptions
        {
            ServerInfo = new() { Name = "gray-factory-mcp", Version = "0.1.0" },
            ToolCollection =
            [
                McpServerTool.Create(
                    probeTool.Probe,
                    ReadingTool(
                        "probe",
                        "Reports the process ID, the instance ID, the status and SHA-256 of the startup CLAUDE_CODE_SESSION_ID "
                        + "and the lead bound to this process session hash. Takes no arguments and changes nothing. Has no rejection codes.")),
                McpServerTool.Create(
                    bindLeadTool.BindLead,
                    new McpServerToolCreateOptions
                    {
                        Name = "bind_lead",
                        Description = "Binds this chat (the SHA-256 of the startup CLAUDE_CODE_SESSION_ID) to the named lead. "
                            + "Returns status bound, unchanged (already bound to this lead) or conflict (bound to another lead, not overwritten), "
                            + "with the lead name and binding time stored for this chat. "
                            + "Has no rejection codes: a bad name or a missing session ID is a tool error.",
                        ReadOnly = false,
                        Destructive = false,
                        Idempotent = true,
                        OpenWorld = false,
                        UseStructuredContent = true,
                    }),
                McpServerTool.Create(
                    read.ShowTicket,
                    ReadingTool("show_ticket", "Shows the ticket with the given number, for example T0049: role, title, state, outcome, file path and version. "
                        + "Rejections: INVALID_ARGUMENT (malformed number), NOT_FOUND.")),
                McpServerTool.Create(
                    read.ListTickets,
                    ReadingTool("list_tickets", "Lists the tickets addressed to a role that are in a state, ordered by number. Rejections: INVALID_ARGUMENT (unknown role or state)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    read.SearchTickets,
                    ReadingTool("search_tickets", "Finds the tickets whose title contains a fragment, ignoring case, ordered by number. Rejections: INVALID_ARGUMENT (blank fragment)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    read.ListTaskTickets,
                    ReadingTool("list_task_tickets", "Lists all tickets of one task in any state, ordered by number. Rejections: NOT_FOUND (no such task)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    read.ShowTask,
                    ReadingTool("show_task", "Shows the task with the given number: title, external number, lead, state and version. Rejections: NOT_FOUND.")),
                McpServerTool.Create(
                    read.ListTasks,
                    ReadingTool("list_tasks", "Lists the tasks that are in a state, ordered by number. Rejections: INVALID_ARGUMENT (unknown state)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    lead.GetOrCreateTask,
                    ChangingTool(
                        "get_or_create_task",
                        "Returns the task with the given title, creating it in state NEW without a lead if there is none. "
                        + "Rejections: EXTERNAL_ID_MISMATCH (the external number does not match), INVALID_ARGUMENT (no title)." + LeadOnly,
                        idempotent: true)),
                McpServerTool.Create(
                    lead.ClaimTask,
                    ChangingTool(
                        "claim_task",
                        "Takes a NEW task into work: the bound lead becomes its lead and the state becomes IN_PROGRESS. "
                        + "Rejections: NOT_FOUND, VERSION_CONFLICT (stale version), NOT_CLAIMABLE (the task is not NEW)." + LeadOnly,
                        idempotent: false)),
                McpServerTool.Create(
                    lead.ChangeTaskState,
                    ChangingTool(
                        "change_task_state",
                        "Moves a task to another state along an allowed transition. A NEW task is taken into work by claim_task. "
                        + "Rejections: INVALID_ARGUMENT (unknown state), NOT_FOUND, VERSION_CONFLICT (stale version), "
                        + "CLAIM_REQUIRED (NEW to IN_PROGRESS), INVALID_TRANSITION (the answer lists the allowed states)." + LeadOnly,
                        idempotent: false)),
                McpServerTool.Create(
                    lead.GetOrCreateTicket,
                    ChangingTool(
                        "get_or_create_ticket",
                        "Returns the ticket with the given task and title, creating it in state NEW if there is none. "
                        + "The answer carries fileNamePrefix: write the statement file under that start of the name plus a slug and .md, "
                        + "then publish it with commit_ticket. "
                        + "Rejections: INVALID_ARGUMENT (unknown role or no title), ROLE_MISMATCH (the ticket with this task and title is addressed to another role), "
                        + "NOT_FOUND (no such task), TICKET_NUMBERS_EXHAUSTED." + LeadOnly,
                        idempotent: true)),
                McpServerTool.Create(
                    lead.CommitTicket,
                    ChangingTool(
                        "commit_ticket",
                        "Publishes the written statement of a NEW ticket: the ticket gets the file path and moves to IN_PROGRESS. "
                        + "The file must already exist under the runtime root. "
                        + "Rejections: INVALID_ARGUMENT (malformed number, unknown role, a path that is not the file of this ticket, or a missing file), "
                        + "NOT_FOUND, ROLE_MISMATCH, VERSION_CONFLICT (stale version), INVALID_TRANSITION (the ticket is not NEW)." + LeadOnly,
                        idempotent: false)),
                McpServerTool.Create(
                    lead.ChangeTicketState,
                    ChangingTool(
                        "change_ticket_state",
                        "Moves a ticket to another state along an allowed transition and optionally records its outcome. "
                        + "A NEW ticket is taken into work by commit_ticket. "
                        + "Rejections: INVALID_ARGUMENT (malformed number, unknown role or state), NOT_FOUND, ROLE_MISMATCH, "
                        + "VERSION_CONFLICT (stale version), INVALID_TRANSITION (the answer lists the allowed states)." + LeadOnly,
                        idempotent: false)),
            ],
        };
    }

    private static McpServerToolCreateOptions ReadingTool(string name, string description) =>
        new()
        {
            Name = name,
            Description = description,
            ReadOnly = true,
            OpenWorld = false,
            UseStructuredContent = true,
        };

    private static McpServerToolCreateOptions ChangingTool(string name, string description, bool idempotent) =>
        new()
        {
            Name = name,
            Description = description,
            ReadOnly = false,
            Destructive = false,
            Idempotent = idempotent,
            OpenWorld = false,
            UseStructuredContent = true,
        };
}
