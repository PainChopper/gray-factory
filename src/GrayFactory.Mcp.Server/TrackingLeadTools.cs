using System.ComponentModel;
using GrayFactory.Tracking;
using ModelContextProtocol;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The tools that change tasks and tickets, for leads. The caller is the lead bound to the session hash of this
/// process by <c>bind_lead</c>, looked up at every call.
/// </summary>
/// <param name="sessionHash">Status and hash of the startup value of CLAUDE_CODE_SESSION_ID; the raw value is not kept.</param>
/// <param name="bindings">Storage of the bindings of session hashes to leads.</param>
/// <param name="runner">Executes the commands of the tracking core.</param>
public sealed class TrackingLeadTools(SessionHash sessionHash, LeadBindingStore bindings, CommandRunner runner)
{
    public ToolResponse<TaskView> GetOrCreateTask(
        [Description("Title of the task; it identifies the task.")] string title,
        [Description("Number of the task in an external tracker, if there is one.")] string? externalId = null) =>
        RunTask(caller => new GetOrCreateTask(caller, title, externalId));

    public ToolResponse<TaskView> ClaimTask(
        [Description("Task number.")] int taskId,
        [Description("The version of the task you saw.")] int expectedVersion) =>
        RunTask(caller => new ClaimTask(caller, taskId, expectedVersion));

    public ToolResponse<TaskView> ChangeTaskState(
        [Description("Task number.")] int taskId,
        [Description("The version of the task you saw.")] int expectedVersion,
        [Description("The state to move to: NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE or CANCELLED.")] string newState)
    {
        string caller = RequireLead();
        if (!ModelArguments.TryTaskState(newState, out TaskState state, out string? rejection))
        {
            return ToolResponse<TaskView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new ChangeTaskState(caller, taskId, expectedVersion, state), TaskView.From);
    }

    public IssuedTicketResponse GetOrCreateTicket(
        [Description("Role the ticket is addressed to: ANALYST, CODER, TESTER or REVIEWER.")] string role,
        [Description("Short goal of the ticket; together with the task it identifies the ticket.")] string title,
        [Description("Number of the task the ticket belongs to, if any.")] int? taskId = null)
    {
        string caller = RequireLead();
        if (!ModelArguments.TryRole(role, out TicketRole parsedRole, out string? rejection))
        {
            return new IssuedTicketResponse(null, null, RejectionCodes.InvalidArgument, rejection);
        }

        GetOrCreateTicket command = new(caller, parsedRole, title, taskId, sessionHash.Sha256);
        return IssuedTicketResponse.From(DatabaseCalls.Run(() => runner.Execute(command)));
    }

    public ToolResponse<TicketView> CommitTicket(
        [Description("Ticket number in the form T0049.")] string ticket,
        [Description("Role the ticket is addressed to.")] string role,
        [Description("The version of the ticket you saw.")] int expectedVersion,
        [Description("Path of the written statement file relative to the runtime root: the file name prefix from get_or_create_ticket, a slug and .md. "
            + "The slug is not empty and has no spaces, path separators or characters that are not allowed in a file name.")] string ticketPath)
    {
        string caller = RequireLead();
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection)
            || !ModelArguments.TryRole(role, out TicketRole parsedRole, out rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new CommitTicket(caller, number, parsedRole, expectedVersion, ticketPath), TicketView.From);
    }

    public ToolResponse<TicketView> ChangeTicketState(
        [Description("Ticket number in the form T0049.")] string ticket,
        [Description("Role the ticket is addressed to.")] string role,
        [Description("The version of the ticket you saw.")] int expectedVersion,
        [Description("The state to move to: NEW, IN_PROGRESS, DONE, REJECTED or CANCELLED.")] string newState,
        [Description("Short outcome to record; leave it out to keep the current one.")] string? outcome = null)
    {
        string caller = RequireLead();
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection)
            || !ModelArguments.TryRole(role, out TicketRole parsedRole, out rejection)
            || !ModelArguments.TryTicketState(newState, out TicketState state, out rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new ChangeTicketState(caller, number, parsedRole, expectedVersion, state, outcome), TicketView.From);
    }

    private ToolResponse<TaskView> RunTask(Func<string, TrackingCommand<TaskRecord>> command) =>
        Run(command(RequireLead()), TaskView.From);

    private ToolResponse<TView> Run<TRecord, TView>(TrackingCommand<TRecord> command, Func<TRecord, TView> toView)
        where TRecord : class
        where TView : class =>
        ToolResponse<TView>.From(DatabaseCalls.Run(() => runner.Execute(command)), toView);

    /// <summary>The lead bound to this process; the call fails, with nothing stored, if there is none.</summary>
    private string RequireLead()
    {
        if (sessionHash.Status != SessionHashStatus.Present)
        {
            throw new McpException(
                "This chat is not bound to a lead: call bind_lead first. "
                + "bind_lead needs CLAUDE_CODE_SESSION_ID in the server environment; it is not set or is empty here.");
        }

        return DatabaseCalls.Run(() => bindings.FindLeadName(sessionHash.Sha256!))
            ?? throw new McpException("This chat is not bound to a lead: call bind_lead first.");
    }
}
