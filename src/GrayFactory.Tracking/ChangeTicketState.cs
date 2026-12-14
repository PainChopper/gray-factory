namespace GrayFactory.Tracking;

/// <summary>
/// Moves a ticket to another state along an allowed transition, optionally recording its outcome.
/// The ticket is addressed by number and role together: an unknown number or a different role is an error.
/// </summary>
/// <param name="Caller">Who sends the command.</param>
/// <param name="Number">The ticket number.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="ExpectedVersion">The version of the ticket the caller saw.</param>
/// <param name="TargetState">The state to move the ticket to.</param>
/// <param name="Outcome">Short outcome to record; <c>null</c> keeps the current one.</param>
public sealed record ChangeTicketState(
    string Caller,
    int Number,
    TicketRole Role,
    int ExpectedVersion,
    TicketState TargetState,
    string? Outcome = null) : TrackingCommand<TicketRecord>(Caller)
{
    private protected override CommandResult<TicketRecord> ExecuteCore(ITrackingStore store, TimeProvider timeProvider)
    {
        TicketRecord? ticket = store.FindTicket(Number);
        if (ticket is null)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.NotFound, $"Ticket {TicketRecord.FormatTicketId(Number)} does not exist.");
        }

        if (ticket.Role != Role)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.RoleMismatch,
                $"Ticket {ticket.TicketId} is addressed to {ModelNames.ToText(ticket.Role)}, not {ModelNames.ToText(Role)}.");
        }

        if (ticket.Version != ExpectedVersion)
        {
            return TicketChange.Stale(ticket, ExpectedVersion);
        }

        if (!TransitionRules.IsAllowed(ticket.State, TargetState))
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Ticket {ticket.TicketId} cannot move from {ModelNames.ToText(ticket.State)} to {ModelNames.ToText(TargetState)}.", ticket);
        }

        TicketRecord changed = ticket with
        {
            State = TargetState,
            Outcome = Outcome ?? ticket.Outcome,
            Version = ticket.Version + 1,
            UpdatedAt = timeProvider.GetUtcNow(),
        };
        return TicketChange.Save(store, ticket, changed);
    }
}
