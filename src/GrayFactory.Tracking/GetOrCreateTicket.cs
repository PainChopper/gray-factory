namespace GrayFactory.Tracking;

/// <summary>
/// Returns the ticket with the given task and name, creating it if there is none: a new ticket gets the next number
/// from the database and starts in <see cref="TicketState.New"/> without a path, until <see cref="CommitTicket"/>
/// publishes its statement. Only the tickets that are not closed are looked at: the task and the name are the key of
/// a ticket until it is closed, tickets without a task included. The name is trimmed and then compared exactly, case
/// included. An existing ticket is returned as it is; it must be addressed to the same role. A closed ticket with the
/// same name does not count: a new ticket is created beside it.
/// </summary>
/// <param name="SessionId">The session the command comes from; recorded in the journal and on a newly created ticket.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Name">Short name of the ticket, the last part of its file name.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
/// <param name="CreatedByClient">Client slug of the session creating the ticket; stored only when a new ticket is created.</param>
public sealed record GetOrCreateTicket(
    string? SessionId,
    TicketRole Role,
    string Name,
    int? TaskId = null,
    string? CreatedByClient = null) : TrackingCommand<IssuedTicket>(SessionId)
{
    internal override CommandResult<IssuedTicket> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (CreatedByClient is not null && !TrackingIdentifiers.IsValidClient(CreatedByClient))
        {
            return CommandResult<IssuedTicket>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The client '{CreatedByClient}' is not valid: it must be 1 to {TrackingIdentifiers.MaxClientLength} lowercase ASCII letters, digits or hyphens.");
        }

        string name = Name?.Trim() ?? string.Empty;
        if (TicketFileName.Validate(name) is string problem)
        {
            return CommandResult<IssuedTicket>.Rejected(RejectionCodes.InvalidArgument, problem);
        }

        TicketRecord? existing = transaction.FindOpenTicketByName(TaskId, name);
        if (existing is not null)
        {
            IssuedTicket current = Issue(existing, context);
            return existing.Role == Role
                ? CommandResult<IssuedTicket>.Executed(current)
                : CommandResult<IssuedTicket>.Rejected(
                    RejectionCodes.RoleMismatch,
                    $"Ticket {existing.TicketId} with this task and name is addressed to {ModelNames.ToText(existing.Role)}, not {ModelNames.ToText(Role)}.",
                    current);
        }

        if (TaskId is int taskId && transaction.FindTask(taskId) is null)
        {
            return CommandResult<IssuedTicket>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");
        }

        DateTimeOffset now = context.TimeProvider.GetUtcNow();
        TicketRecord ticket = transaction.InsertTicket(
            new TicketRecord(0, TaskId, Role, name, TicketState.New, null, null, now, now, CreatedByClient, SessionId));
        transaction.AppendJournalLine(SessionId, JournalEvent.Created, null, ticket);
        return CommandResult<IssuedTicket>.Executed(Issue(ticket, context));
    }

    private static IssuedTicket Issue(TicketRecord ticket, CommandContext context) =>
        new(ticket, ticket.TicketPath ?? TicketFileName.PathOf(ticket, context.TimeProvider.LocalTimeZone));
}
