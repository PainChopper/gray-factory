namespace GrayFactory.Tracking;

/// <summary>
/// Moves a ticket to another state along an allowed transition, optionally recording its outcome.
/// The ticket is addressed by number and role together: an unknown number or a different role is an error.
/// A new ticket is taken into work only by <see cref="CommitTicket"/>, which also records its path.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Number">The ticket number.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="ExpectedVersion">The version of the ticket the command's sender saw.</param>
/// <param name="TargetState">The state to move the ticket to.</param>
/// <param name="Outcome">Short outcome to record; <c>null</c> keeps the current one.</param>
public sealed record ChangeTicketState(
    string? SessionId,
    int Number,
    TicketRole Role,
    int ExpectedVersion,
    TicketState TargetState,
    string? Outcome = null) : TrackingCommand<TicketRecord>(SessionId)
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

        if (ticket.State == TicketState.New && TargetState == TicketState.InProgress)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} is new: it is taken into work by publishing its statement.", ticket);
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
            Version = ticket.Version + 1,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TicketChange.Save(transaction, SessionId, JournalEvent.StateChanged, ticket, changed);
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
