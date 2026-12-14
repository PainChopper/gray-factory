namespace GrayFactory.Tracking;

/// <summary>
/// Takes a free task into work in one step: a task in <see cref="TaskState.New"/> gets the hash of the claiming
/// session and moves to <see cref="TaskState.InProgress"/>.
/// </summary>
/// <param name="SessionId">The session that claims the task; the task stores it.</param>
/// <param name="TaskId">The task to claim.</param>
/// <param name="ExpectedVersion">The version of the task the command's sender saw.</param>
public sealed record ClaimTask(string? SessionId, int TaskId, int ExpectedVersion) : TrackingCommand<TaskRecord>(SessionId)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TaskRecord? task = transaction.FindTask(TaskId);
        if (task is null)
        {
            return TaskChange.Missing(TaskId);
        }

        if (task.Version != ExpectedVersion)
        {
            return TaskChange.Stale(task, ExpectedVersion);
        }

        if (task.State != TaskState.New)
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.NotClaimable,
                $"Task {TaskId} cannot be claimed: it is {ModelNames.ToText(task.State)}, not {ModelNames.ToText(TaskState.New)}.", task);
        }

        TaskRecord claimed = task with
        {
            ClaimedInSessionId = SessionId,
            State = TaskState.InProgress,
            Version = task.Version + 1,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TaskChange.Save(transaction, SessionId, JournalEvent.Claimed, task, claimed);
    }
}
