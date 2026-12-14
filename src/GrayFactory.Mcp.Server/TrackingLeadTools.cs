using System.ComponentModel;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The tools that change tasks and tickets, for leads. Each command carries the session hash of this process, or
/// nothing if the process has none; the tools work in both cases.
/// </summary>
/// <param name="sessionHash">Status and hash of the startup value of CLAUDE_CODE_SESSION_ID; the raw value is not kept.</param>
/// <param name="runner">Executes the commands of the tracking core.</param>
public sealed class TrackingLeadTools(SessionHash sessionHash, CommandRunner runner)
{
    public ToolResponse<TaskView> GetOrCreateTask(
        [Description("Title of the task; it identifies the task.")] string title,
        [Description("Number of the task in an external tracker, if there is one.")] string? externalId = null) =>
        Run(new GetOrCreateTask(sessionHash.Sha256, title, externalId), TaskView.From);

    public ToolResponse<TaskView> ClaimTask(
        [Description("Task number.")] int taskId,
        [Description("The version of the task you saw.")] int expectedVersion) =>
        Run(new ClaimTask(sessionHash.Sha256, taskId, expectedVersion), TaskView.From);

    public ToolResponse<TaskView> ChangeTaskState(
        [Description("Task number.")] int taskId,
        [Description("The version of the task you saw.")] int expectedVersion,
        [Description("The state to move to: NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE or CANCELLED.")] string newState)
    {
        if (!ModelArguments.TryTaskState(newState, out TaskState state, out string? rejection))
        {
            return ToolResponse<TaskView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new ChangeTaskState(sessionHash.Sha256, taskId, expectedVersion, state), TaskView.From);
    }

    public IssuedTicketResponse GetOrCreateTicket(
        [Description("Role the ticket is addressed to: ANALYST, CODER, TESTER or REVIEWER.")] string role,
        [Description("Short goal of the ticket; together with the task it identifies the ticket.")] string title,
        [Description("Number of the task the ticket belongs to, if any.")] int? taskId = null)
    {
        if (!ModelArguments.TryRole(role, out TicketRole parsedRole, out string? rejection))
        {
            return new IssuedTicketResponse(null, null, RejectionCodes.InvalidArgument, rejection);
        }

        GetOrCreateTicket command = new(sessionHash.Sha256, parsedRole, title, taskId);
        return IssuedTicketResponse.From(DatabaseCalls.Run(() => runner.Execute(command)));
    }

    public ToolResponse<TicketView> CommitTicket(
        [Description("Ticket number in the form T0049.")] string ticket,
        [Description("Role the ticket is addressed to.")] string role,
        [Description("The version of the ticket you saw.")] int expectedVersion,
        [Description("Path of the written statement file relative to the runtime root: the file name prefix from get_or_create_ticket, a slug and .md. "
            + "The slug is not empty and has no spaces, path separators or characters that are not allowed in a file name.")] string ticketPath)
    {
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection)
            || !ModelArguments.TryRole(role, out TicketRole parsedRole, out rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new CommitTicket(sessionHash.Sha256, number, parsedRole, expectedVersion, ticketPath), TicketView.From);
    }

    public ToolResponse<TicketView> ChangeTicketState(
        [Description("Ticket number in the form T0049.")] string ticket,
        [Description("Role the ticket is addressed to.")] string role,
        [Description("The version of the ticket you saw.")] int expectedVersion,
        [Description("The state to move to: NEW, IN_PROGRESS, DONE, REJECTED or CANCELLED.")] string newState,
        [Description("Short outcome to record; leave it out to keep the current one.")] string? outcome = null)
    {
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection)
            || !ModelArguments.TryRole(role, out TicketRole parsedRole, out rejection)
            || !ModelArguments.TryTicketState(newState, out TicketState state, out rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return Run(new ChangeTicketState(sessionHash.Sha256, number, parsedRole, expectedVersion, state, outcome), TicketView.From);
    }

    private ToolResponse<TView> Run<TRecord, TView>(TrackingCommand<TRecord> command, Func<TRecord, TView> toView)
        where TRecord : class
        where TView : class =>
        ToolResponse<TView>.From(DatabaseCalls.Run(() => runner.Execute(command)), toView);
}
