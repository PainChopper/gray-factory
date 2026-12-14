namespace GrayFactory.Tracking;

/// <summary>The outcomes shared by the commands that change an existing task.</summary>
internal static class TaskChange
{
    public static CommandResult<TaskRecord> Missing(int taskId) =>
        CommandResult<TaskRecord>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");

    public static CommandResult<TaskRecord> Stale(TaskRecord current, int expectedVersion) =>
        CommandResult<TaskRecord>.Rejected(
            RejectionCodes.VersionConflict,
            $"Task {current.Id} has changed: expected version {expectedVersion}, current version {current.Version}.", current);

    /// <summary>
    /// Writes the changed task and its journal line. The version was checked in this same write transaction, so the
    /// conditional update cannot miss; if it does, the store broke its contract and the command fails.
    /// </summary>
    public static CommandResult<TaskRecord> Save(
        ITrackingTransaction transaction, string? sessionId, JournalEvent journalEvent, TaskRecord current, TaskRecord changed)
    {
        if (!transaction.UpdateTask(changed, current.Version))
        {
            throw new InvalidOperationException(
                $"Task {current.Id} changed between the version check and the update inside one write transaction: the tracking store broke its contract.");
        }

        transaction.AppendJournalLine(sessionId, journalEvent, current, changed);
        return CommandResult<TaskRecord>.Executed(changed);
    }
}
