using System.ComponentModel;
using GrayFactory.Tracking;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The tools that change tasks and tickets, for leads. Each command carries the effective client slug and session hash
/// resolved from the hook arguments (or the startup <c>CLAUDE_CODE_SESSION_ID</c> when the hook provided no client);
/// the tools work with or without a client or session hash.
/// </summary>
/// <param name="startupSessionHash">SHA-256 of the startup value of CLAUDE_CODE_SESSION_ID, or <c>null</c> if there is none; the raw value is not kept.</param>
/// <param name="runner">Executes the commands of the tracking core.</param>
public sealed class TrackingLeadTools(string? startupSessionHash, CommandRunner runner)
{
    public TaskCreationResponse GetOrCreateTask(
        RequestContext<CallToolRequestParams> context,
        [Description("Title of the task; it identifies the task until the task is closed.")] string title,
        [Description("Number of the task in an external tracker, if there is one. Stored only when the task is created.")] string? externalId = null,
        [Description("What the task is for, when it counts as done and what must not be touched, in a few lines, at most 2000 characters. Stored only when the task is created.")] string? description = null)
    {
        HookCallIdentity identity = IdentityOf(context);
        GetOrCreateTask command = new(identity.SessionHash, title, externalId, identity.Client, description);
        return TaskCreationResponse.From(DatabaseCalls.Run(() => runner.Execute(command)), description);
    }

    public ToolResponse<TaskView> ChangeTaskState(
        RequestContext<CallToolRequestParams> context,
        [Description("Task number.")] int taskId,
        [Description("The state to move to: NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE or CANCELLED.")] string newState)
    {
        if (!ModelArguments.TryTaskState(newState, out TaskState state, out string? rejection))
        {
            return ToolResponse<TaskView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        HookCallIdentity identity = IdentityOf(context);
        return Run(new ChangeTaskState(identity.SessionHash, taskId, state, identity.Client), TaskView.From);
    }

    public ToolResponse<TaskView> RenameTask(
        RequestContext<CallToolRequestParams> context,
        [Description("Task number.")] int taskId,
        [Description("The new title of the task; it must not be the title of another task that is not closed.")] string title)
    {
        HookCallIdentity identity = IdentityOf(context);
        return Run(new RenameTask(identity.SessionHash, taskId, title, identity.Client), TaskView.From);
    }

    public ToolResponse<TaskDetailView> SetTaskDescription(
        RequestContext<CallToolRequestParams> context,
        [Description("Task number.")] int taskId,
        [Description("The whole new text of the description, at most 2000 characters.")] string description)
    {
        HookCallIdentity identity = IdentityOf(context);
        return Run(new SetTaskDescription(identity.SessionHash, taskId, description, identity.Client), TaskDetailView.From);
    }

    public TaskWithLinksResponse LinkTasks(
        RequestContext<CallToolRequestParams> context,
        [Description("Number of the first task; for BLOCKS, the task that must be closed first.")] int taskId,
        [Description("Kind of the link: BLOCKS or RELATED.")] string kind,
        [Description("Number of the second task; for BLOCKS, the task that has to wait.")] int otherTaskId)
    {
        if (!ModelArguments.TryTaskLinkKind(kind, out TaskLinkKind parsedKind, out string? rejection))
        {
            return TaskWithLinksResponse.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        HookCallIdentity identity = IdentityOf(context);
        LinkTasks command = new(identity.SessionHash, taskId, parsedKind, otherTaskId, identity.Client);
        return TaskWithLinksResponse.From(DatabaseCalls.Run(() => runner.Execute(command)));
    }

    public TaskWithLinksResponse UnlinkTasks(
        RequestContext<CallToolRequestParams> context,
        [Description("Number of one task of the pair; the answer shows this task.")] int taskId,
        [Description("Number of the other task of the pair.")] int otherTaskId)
    {
        HookCallIdentity identity = IdentityOf(context);
        UnlinkTasks command = new(identity.SessionHash, taskId, otherTaskId, identity.Client);
        return TaskWithLinksResponse.From(DatabaseCalls.Run(() => runner.Execute(command)));
    }

    public IssuedTicketResponse GetOrCreateTicket(
        RequestContext<CallToolRequestParams> context,
        [Description("Role the ticket is addressed to: ANALYST, CODER, TESTER or REVIEWER.")] string role,
        [Description("Short name of the ticket, the last part of its file name, for example server-rename. It has no spaces, path separators or characters that are not allowed in a file name. "
            + "Together with the task it identifies the ticket until the ticket is closed.")] string name,
        [Description("Number of the task the ticket belongs to. Get the task first with get_or_create_task.")] int taskId)
    {
        if (!ModelArguments.TryRole(role, out TicketRole parsedRole, out string? rejection))
        {
            return new IssuedTicketResponse(null, null, RejectionCodes.InvalidArgument, rejection);
        }

        HookCallIdentity identity = IdentityOf(context);
        GetOrCreateTicket command = new(identity.SessionHash, parsedRole, name, taskId, identity.Client);
        return IssuedTicketResponse.From(DatabaseCalls.Run(() => runner.Execute(command)));
    }

    public ToolResponse<TicketView> CommitTicket(
        RequestContext<CallToolRequestParams> context,
        [Description("Ticket number in the form T0049.")] string ticket)
    {
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        HookCallIdentity identity = IdentityOf(context);
        return Run(new CommitTicket(identity.SessionHash, number, identity.Client), TicketView.From);
    }

    public ToolResponse<TicketView> ChangeTicketState(
        RequestContext<CallToolRequestParams> context,
        [Description("Ticket number in the form T0049.")] string ticket,
        [Description("The state to move to: NEW, IN_PROGRESS, DONE, REJECTED or CANCELLED.")] string newState,
        [Description("Short outcome to record; leave it out to keep the current one.")] string? outcome = null)
    {
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection)
            || !ModelArguments.TryTicketState(newState, out TicketState state, out rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        HookCallIdentity identity = IdentityOf(context);
        return Run(new ChangeTicketState(identity.SessionHash, number, state, outcome, identity.Client), TicketView.From);
    }

    private HookCallIdentity IdentityOf(RequestContext<CallToolRequestParams> context) =>
        HookArguments.Read(context.Params?.Arguments, startupSessionHash);

    private ToolResponse<TView> Run<TRecord, TView>(TrackingCommand<TRecord> command, Func<TRecord, TView> toView)
        where TRecord : class
        where TView : class =>
        ToolResponse<TView>.From(DatabaseCalls.Run(() => runner.Execute(command)), toView);
}
