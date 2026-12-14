namespace GrayFactory.Tracking;

/// <summary>
/// Returns the ticket with the given task and title, creating it if there is none: a new ticket gets the next number
/// from the database and starts in <see cref="TicketState.New"/> without a path, until <see cref="CommitTicket"/>
/// publishes its statement. The task and the title are the key of a ticket for its whole life, tickets without a task
/// included: the title is trimmed and then compared exactly, case included. An existing ticket is returned as it is,
/// in any state; it must be addressed to the same role.
/// </summary>
/// <param name="SessionId">The session the command comes from; the journal line of a created ticket records it.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Title">Short goal of the ticket.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
public sealed record GetOrCreateTicket(
    string? SessionId,
    TicketRole Role,
    string Title,
    int? TaskId = null) : TrackingCommand<IssuedTicket>(SessionId)
{
    internal override CommandResult<IssuedTicket> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<IssuedTicket>.Rejected(RejectionCodes.InvalidArgument, "The ticket title is required.");
        }

        string title = Title.Trim();
        TicketRecord? existing = transaction.FindTicketByTitle(TaskId, title);
        if (existing is not null)
        {
            IssuedTicket current = Issue(existing, context);
            return existing.Role == Role
                ? CommandResult<IssuedTicket>.Executed(current)
                : CommandResult<IssuedTicket>.Rejected(
                    RejectionCodes.RoleMismatch,
                    $"Ticket {existing.TicketId} with this task and title is addressed to {ModelNames.ToText(existing.Role)}, not {ModelNames.ToText(Role)}.",
                    current);
        }

        if (TaskId is int taskId && transaction.FindTask(taskId) is null)
        {
            return CommandResult<IssuedTicket>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");
        }

        DateTimeOffset now = context.TimeProvider.GetUtcNow();
        TicketRecord ticket = transaction.InsertTicket(new TicketRecord(0, TaskId, Role, title, TicketState.New, null, null, now, now));
        transaction.AppendJournalLine(SessionId, JournalEvent.Created, null, ticket);
        return CommandResult<IssuedTicket>.Executed(Issue(ticket, context));
    }

    private static IssuedTicket Issue(TicketRecord ticket, CommandContext context) =>
        new(ticket, ticket.TicketPath is null ? TicketFileName.Prefix(ticket, context.TimeProvider.LocalTimeZone) : null);
}
