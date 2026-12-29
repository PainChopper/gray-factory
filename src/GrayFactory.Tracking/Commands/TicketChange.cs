namespace GrayFactory.Tracking;

/// <summary>The outcomes shared by the commands that change an existing ticket.</summary>
internal static class TicketChange
{
    public static CommandResult<TicketRecord> Missing(int number) =>
        CommandResult<TicketRecord>.Rejected(RejectionCodes.NotFound, $"Ticket {TicketRecord.FormatTicketId(number)} does not exist.");

    /// <summary>Writes the state, outcome and path of the changed ticket and its journal line.</summary>
    public static CommandResult<TicketRecord> Save(
        ITrackingTransaction transaction, string? sessionId, string? client, JournalEvent journalEvent, TicketRecord current, TicketRecord changed)
    {
        transaction.UpdateTicketState(
            changed.Number, changed.State, outcome: changed.Outcome, ticketPath: changed.TicketPath, changed.UpdatedAt);
        transaction.AppendJournalLine(sessionId, client, journalEvent, current, changed);
        return CommandResult<TicketRecord>.Executed(changed);
    }
}
