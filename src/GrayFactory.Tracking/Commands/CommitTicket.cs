namespace GrayFactory.Tracking;

/// <summary>
/// Publishes the statement of a new ticket in one step: the ticket gets the path of its file, which never changes
/// afterwards, and moves from <see cref="TicketState.New"/> to <see cref="TicketState.InProgress"/>. The ticket is
/// addressed by its number alone, like in <see cref="ChangeTicketState"/>. The path is the one
/// <see cref="GetOrCreateTicket"/> returned; the file must exist under the runtime root.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Number">The ticket number.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record CommitTicket(string? SessionId, int Number, string? Client = null)
    : TrackingCommand<TicketRecord>(SessionId, Client)
{
    internal override CommandResult<TicketRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TicketRecord? ticket = transaction.FindTicket(Number);
        if (ticket is null)
        {
            return TicketChange.Missing(Number);
        }

        if (ticket.State != TicketState.New)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} is {ModelNames.ToText(ticket.State)}: only a {ModelNames.ToText(TicketState.New)} ticket is published. {ChangeTicketState.AllowedMoves(ticket.State)}",
                ticket);
        }

        string ticketPath = TicketFileName.PathOf(ticket, context.TimeProvider.LocalTimeZone);
        if (!File.Exists(Path.Combine(context.RuntimeRoot, ticketPath)))
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The file '{ticketPath}' does not exist in the runtime root: write the statement of ticket {ticket.TicketId} there before publishing it.",
                ticket);
        }

        TicketRecord published = ticket with
        {
            State = TicketState.InProgress,
            TicketPath = ticketPath,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TicketChange.Save(transaction, SessionId, Client, JournalEvent.Published, ticket, published);
    }
}
