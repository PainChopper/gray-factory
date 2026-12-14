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

    /// <summary>Writes the changed task unless the stored one changed since <paramref name="current"/> was read.</summary>
    public static CommandResult<TaskRecord> Save(ITrackingStore store, TaskRecord current, TaskRecord changed) =>
        store.UpdateTask(changed, current.Version)
            ? CommandResult<TaskRecord>.Executed(changed)
            : CommandResult<TaskRecord>.Rejected(
                RejectionCodes.VersionConflict,
                $"Task {current.Id} was changed outside the command queue.", store.FindTask(current.Id));
}
