namespace GrayFactory.Tracking;

/// <summary>The outcomes shared by the commands that change an existing ticket.</summary>
internal static class TicketChange
{
    public static CommandResult<TicketRecord> Missing(int number) =>
        CommandResult<TicketRecord>.Rejected(RejectionCodes.NotFound, $"Ticket {TicketRecord.FormatTicketId(number)} does not exist.");

    public static CommandResult<TicketRecord> OtherRole(TicketRecord ticket, TicketRole role) =>
        CommandResult<TicketRecord>.Rejected(
            RejectionCodes.RoleMismatch,
            $"Ticket {ticket.TicketId} is addressed to {ModelNames.ToText(ticket.Role)}, not {ModelNames.ToText(role)}.");

    public static CommandResult<TicketRecord> Stale(TicketRecord current, int expectedVersion) =>
        CommandResult<TicketRecord>.Rejected(
            RejectionCodes.VersionConflict,
            $"Ticket {current.TicketId} has changed: expected version {expectedVersion}, current version {current.Version}.", current);

    /// <summary>
    /// Writes the changed ticket and its journal line. The version was checked in this same write transaction, so the
    /// conditional update cannot miss; if it does, the store broke its contract and the command fails.
    /// </summary>
    public static CommandResult<TicketRecord> Save(
        ITrackingTransaction transaction, string? sessionId, JournalEvent journalEvent, TicketRecord current, TicketRecord changed)
    {
        if (!transaction.UpdateTicket(changed, current.Version))
        {
            throw new InvalidOperationException(
                $"Ticket {current.TicketId} changed between the version check and the update inside one write transaction: the tracking store broke its contract.");
        }

        transaction.AppendJournalLine(sessionId, journalEvent, current, changed);
        return CommandResult<TicketRecord>.Executed(changed);
    }
}
