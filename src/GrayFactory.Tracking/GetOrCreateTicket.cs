namespace GrayFactory.Tracking;

/// <summary>
/// Returns the ticket with the given task and title, creating it if there is none: a new ticket gets the next free
/// number and starts in <see cref="TicketState.New"/> without a path, until <see cref="CommitTicket"/> publishes its
/// statement. The task and the title are the key of a ticket for its whole life, tickets without a task included:
/// the title is trimmed and then compared exactly, case included. An existing ticket is returned as it is, in any
/// state; it must be addressed to the same role.
/// </summary>
/// <param name="Caller">Who sends the command.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Title">Short goal of the ticket.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
/// <param name="CreatedInSessionId">
/// SHA-256 hash of the session the command comes from, as 64 lowercase hexadecimal characters; <c>null</c> if the
/// session is unknown. Stored only when the ticket is created.
/// </param>
public sealed record GetOrCreateTicket(
    string Caller,
    TicketRole Role,
    string Title,
    int? TaskId = null,
    string? CreatedInSessionId = null) : TrackingCommand<IssuedTicket>(Caller)
{
    private const int SessionIdLength = 64;

    internal override CommandResult<IssuedTicket> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<IssuedTicket>.Rejected(RejectionCodes.InvalidArgument, "The ticket title is required.");
        }

        if (CreatedInSessionId is not null
            && (CreatedInSessionId.Length != SessionIdLength || !CreatedInSessionId.All(char.IsAsciiHexDigitLower)))
        {
            return CommandResult<IssuedTicket>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The session ID '{CreatedInSessionId}' is not a SHA-256 hash: it must be {SessionIdLength} lowercase hexadecimal characters.");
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

        int number = transaction.ReadLastTicketNumber() + 1;
        if (number > TicketRecord.MaxNumber)
        {
            return CommandResult<IssuedTicket>.Rejected(
                RejectionCodes.TicketNumbersExhausted,
                $"Ticket numbers are exhausted: {TicketRecord.FormatTicketId(TicketRecord.MaxNumber)} is the last one.");
        }

        DateTimeOffset now = context.TimeProvider.GetUtcNow();
        TicketRecord ticket = new(number, TaskId, Role, title, TicketState.New, null, null, CreatedInSessionId, 1, now, now);
        transaction.InsertTicket(ticket);
        transaction.AppendJournalLine(Caller, JournalEvent.Created, null, ticket);
        return CommandResult<IssuedTicket>.Executed(Issue(ticket, context));
    }

    private static IssuedTicket Issue(TicketRecord ticket, CommandContext context) =>
        new(ticket, ticket.TicketPath is null ? TicketFileName.Prefix(ticket, context.TimeProvider.LocalTimeZone) : null);
}
