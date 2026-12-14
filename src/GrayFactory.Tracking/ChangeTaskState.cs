namespace GrayFactory.Tracking;

/// <summary>
/// Moves a task to another state along an allowed transition. The move from <see cref="TaskState.New"/> to
/// <see cref="TaskState.InProgress"/> takes the task into work and stores the session of the command in
/// <see cref="TaskRecord.ClaimedInSessionId"/>; every other move leaves that field as it is. A task that is already in
/// work cannot be taken again, so of two sessions that take the same task, the second one is rejected.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to change.</param>
/// <param name="TargetState">The state to move the task to.</param>
public sealed record ChangeTaskState(string? SessionId, int TaskId, TaskState TargetState) : TrackingCommand<TaskRecord>(SessionId)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TaskRecord? task = transaction.FindTask(TaskId);
        if (task is null)
        {
            return TaskChange.Missing(TaskId);
        }

        if (!TransitionRules.IsAllowed(task.State, TargetState))
        {
            string reason = task.State == TargetState
                ? $"Task {TaskId} is already {ModelNames.ToText(task.State)}."
                : $"Task {TaskId} cannot move from {ModelNames.ToText(task.State)} to {ModelNames.ToText(TargetState)}.";
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.InvalidTransition, $"{reason} {AllowedMoves(task.State)}", task);
        }

        bool takenIntoWork = task.State == TaskState.New && TargetState == TaskState.InProgress;
        TaskRecord changed = task with
        {
            State = TargetState,
            ClaimedInSessionId = takenIntoWork ? SessionId : task.ClaimedInSessionId,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TaskChange.Save(transaction, SessionId, JournalEvent.StateChanged, task, changed);
    }

    /// <summary>The states a task can move to from <paramref name="from"/>, taken from the transition rules.</summary>
    private static string AllowedMoves(TaskState from)
    {
        string[] targets = [.. TransitionRules.TargetsFrom(from).Select(ModelNames.ToText)];
        return targets.Length == 0
            ? $"{ModelNames.ToText(from)} is a final state: the task cannot move any further."
            : $"From {ModelNames.ToText(from)} the task can move to {string.Join(", ", targets)}.";
    }
}
