using System.ComponentModel;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The tools that read tasks and tickets, for every role. They see only the read side of the storage.</summary>
/// <param name="reader">The tracking storage, read only.</param>
public sealed class TrackingReadTools(ITrackingReader reader)
{
    public ToolResponse<TicketView> ShowTicket(
        [Description("Ticket number in the form T0049.")] string ticket)
    {
        if (!ModelArguments.TryTicketNumber(ticket, out int number, out string? rejection))
        {
            return ToolResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        TicketRecord? found = DatabaseCalls.Run(() => reader.FindTicket(number));
        return found is null
            ? ToolResponse<TicketView>.Rejected(RejectionCodes.NotFound, $"Ticket {ticket} does not exist.")
            : new ToolResponse<TicketView>(TicketView.From(found), null, null);
    }

    public ListResponse<TicketView> ListTickets(
        [Description("Role the tickets are addressed to: ANALYST, CODER, TESTER or REVIEWER. Leave it out for all roles.")] string? role = null,
        [Description("Ticket state: NEW, IN_PROGRESS, DONE, REJECTED or CANCELLED. Leave it out for the tickets in NEW and IN_PROGRESS.")] string? state = null)
    {
        TicketRole? parsedRole = null;
        if (role is not null)
        {
            if (!ModelArguments.TryRole(role, out TicketRole knownRole, out string? roleRejection))
            {
                return ListResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, roleRejection);
            }

            parsedRole = knownRole;
        }

        TicketState? parsedState = null;
        if (state is not null)
        {
            if (!ModelArguments.TryTicketState(state, out TicketState knownState, out string? stateRejection))
            {
                return ListResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, stateRejection);
            }

            parsedState = knownState;
        }

        return Listed(DatabaseCalls.Run(() => reader.ListTickets(parsedRole, parsedState)));
    }

    public ListResponse<TicketView> SearchTickets(
        [Description("Part of the ticket name; case is ignored.")] string fragment)
    {
        if (string.IsNullOrWhiteSpace(fragment))
        {
            return ListResponse<TicketView>.Rejected(RejectionCodes.InvalidArgument, "The name fragment is required.");
        }

        return Listed(DatabaseCalls.Run(() => reader.SearchTickets(fragment)));
    }

    public ListResponse<TicketView> ListTaskTickets(
        [Description("Task number.")] int taskId)
    {
        if (DatabaseCalls.Run(() => reader.FindTask(taskId)) is null)
        {
            return ListResponse<TicketView>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");
        }

        return Listed(DatabaseCalls.Run(() => reader.ListTicketsByTask(taskId)));
    }

    public ToolResponse<TaskView> ShowTask(
        [Description("Task number.")] int taskId)
    {
        TaskRecord? found = DatabaseCalls.Run(() => reader.FindTask(taskId));
        return found is null
            ? ToolResponse<TaskView>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.")
            : new ToolResponse<TaskView>(TaskView.From(found), null, null);
    }

    public ListResponse<TaskView> ListTasks(
        [Description("Task state: NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE or CANCELLED. Leave it out for all tasks that are not closed.")] string? state = null)
    {
        if (state is null)
        {
            return new ListResponse<TaskView>([.. DatabaseCalls.Run(reader.ListOpenTasks).Select(TaskView.From)], null, null);
        }

        if (!ModelArguments.TryTaskState(state, out TaskState parsedState, out string? rejection))
        {
            return ListResponse<TaskView>.Rejected(RejectionCodes.InvalidArgument, rejection);
        }

        return new ListResponse<TaskView>([.. DatabaseCalls.Run(() => reader.ListTasks(parsedState)).Select(TaskView.From)], null, null);
    }

    private static ListResponse<TicketView> Listed(IReadOnlyList<TicketRecord> tickets) =>
        new([.. tickets.Select(TicketView.From)], null, null);
}
