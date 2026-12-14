namespace GrayFactory.Tracking;

/// <summary>The outcomes shared by the commands that change an existing ticket.</summary>
internal static class TicketChange
{
    public static CommandResult<TicketRecord> Stale(TicketRecord current, int expectedVersion) =>
        CommandResult<TicketRecord>.Rejected(
            RejectionCodes.VersionConflict,
            $"Ticket {current.TicketId} has changed: expected version {expectedVersion}, current version {current.Version}.", current);

    /// <summary>Writes the changed ticket unless the stored one changed since <paramref name="current"/> was read.</summary>
    public static CommandResult<TicketRecord> Save(ITrackingStore store, TicketRecord current, TicketRecord changed) =>
        store.UpdateTicket(changed, current.Version)
            ? CommandResult<TicketRecord>.Executed(changed)
            : CommandResult<TicketRecord>.Rejected(
                RejectionCodes.VersionConflict,
                $"Ticket {current.TicketId} was changed outside the command queue.", store.FindTicket(current.Number));
}
