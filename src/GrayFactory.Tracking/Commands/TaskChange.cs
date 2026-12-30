namespace GrayFactory.Tracking;

/// <summary>The outcomes shared by the commands that change an existing task.</summary>
internal static class TaskChange
{
    public static CommandResult<TaskRecord> Missing(int taskId) =>
        CommandResult<TaskRecord>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");

    /// <summary>Writes the state and claim of the changed task and its journal line.</summary>
    public static CommandResult<TaskRecord> Save(
        ITrackingTransaction transaction,
        string? sessionId,
        string? client,
        JournalEvent journalEvent,
        TaskRecord current,
        TaskRecord changed,
        string? detail = null)
    {
        transaction.UpdateTaskState(
            changed.Id, changed.State, claimedInSessionId: changed.ClaimedInSessionId, claimedByClient: changed.ClaimedByClient, changed.UpdatedAt);
        transaction.AppendJournalLine(sessionId, client, journalEvent, current, changed, changed.UpdatedAt, detail);
        return CommandResult<TaskRecord>.Executed(changed);
    }
}
