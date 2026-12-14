namespace GrayFactory.Tracking;

/// <summary>
/// Publishes the statement of a new ticket in one step: the ticket gets the path of its file, which never changes
/// afterwards, and moves from <see cref="TicketState.New"/> to <see cref="TicketState.InProgress"/>. The ticket is
/// addressed by number and role together, like in <see cref="ChangeTicketState"/>.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Number">The ticket number.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="ExpectedVersion">The version of the ticket the command's sender saw.</param>
/// <param name="TicketPath">
/// Path of the written statement relative to the runtime root: the file name prefix that
/// <see cref="GetOrCreateTicket"/> returned, a slug and <c>.md</c>. The file must exist.
/// </param>
public sealed record CommitTicket(string? SessionId, int Number, TicketRole Role, int ExpectedVersion, string TicketPath)
    : TrackingCommand<TicketRecord>(SessionId)
{
    internal override CommandResult<TicketRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TicketRecord? ticket = transaction.FindTicket(Number);
        if (ticket is null)
        {
            return TicketChange.Missing(Number);
        }

        if (ticket.Role != Role)
        {
            return TicketChange.OtherRole(ticket, Role);
        }

        if (ticket.Version != ExpectedVersion)
        {
            return TicketChange.Stale(ticket, ExpectedVersion);
        }

        if (ticket.State != TicketState.New)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} is {ModelNames.ToText(ticket.State)}: only a {ModelNames.ToText(TicketState.New)} ticket is published. {ChangeTicketState.AllowedMoves(ticket.State)}",
                ticket);
        }

        string prefix = TicketFileName.Prefix(ticket, context.TimeProvider.LocalTimeZone);
        if (TicketPath is null || !TicketFileName.Matches(TicketPath, prefix))
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The path '{TicketPath}' is not a file of ticket {ticket.TicketId}: expected '{prefix}<slug>{TicketFileName.Extension}' "
                + "relative to the runtime root, with a slug that is not empty and has no spaces, path separators or characters invalid in file names.",
                ticket);
        }

        if (!File.Exists(Path.Combine(context.RuntimeRoot, TicketPath)))
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The file '{TicketPath}' does not exist in the runtime root: write the statement of ticket {ticket.TicketId} before publishing it.",
                ticket);
        }

        TicketRecord published = ticket with
        {
            State = TicketState.InProgress,
            TicketPath = TicketPath,
            Version = ticket.Version + 1,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TicketChange.Save(transaction, SessionId, JournalEvent.Published, ticket, published);
    }
}
