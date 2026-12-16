namespace GrayFactory.Tracking;

/// <summary>
/// Moves a ticket to another state along an allowed transition, optionally recording its outcome.
/// The ticket is addressed by its number alone: an unknown number is an error. A new ticket is taken into work only
/// by <see cref="CommitTicket"/>, which also records its path.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Number">The ticket number.</param>
/// <param name="TargetState">The state to move the ticket to.</param>
/// <param name="Outcome">Short outcome to record; <c>null</c> keeps the current one.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record ChangeTicketState(
    string? SessionId,
    int Number,
    TicketState TargetState,
    string? Outcome = null,
    string? Client = null) : TrackingCommand<TicketRecord>(SessionId, Client)
{
    internal override CommandResult<TicketRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TicketRecord? ticket = transaction.FindTicket(Number);
        if (ticket is null)
        {
            return TicketChange.Missing(Number);
        }

        if (ticket.State == TicketState.New && TargetState == TicketState.InProgress)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} is new and cannot move to IN_PROGRESS. {AllowedMoves(ticket.State)}", ticket);
        }

        if (!TransitionRules.IsAllowed(ticket.State, TargetState))
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} cannot move from {ModelNames.ToText(ticket.State)} to {ModelNames.ToText(TargetState)}. {AllowedMoves(ticket.State)}",
                ticket);
        }

        TicketRecord changed = ticket with
        {
            State = TargetState,
            Outcome = Outcome ?? ticket.Outcome,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TicketChange.Save(transaction, SessionId, Client, JournalEvent.StateChanged, ticket, changed);
    }

    /// <summary>The states this command can move a ticket to from <paramref name="from"/>, taken from the transition rules.</summary>
    internal static string AllowedMoves(TicketState from)
    {
        string[] targets =
        [
            .. TransitionRules.TargetsFrom(from)
                .Where(target => !(from == TicketState.New && target == TicketState.InProgress))
                .Select(ModelNames.ToText),
        ];
        string moves = targets.Length == 0
            ? $"{ModelNames.ToText(from)} is a final state: the ticket cannot move any further."
            : $"From {ModelNames.ToText(from)} the ticket can move to {string.Join(", ", targets)}.";
        return from == TicketState.New ? $"{moves} It is taken into work by publishing its statement." : moves;
    }
}
