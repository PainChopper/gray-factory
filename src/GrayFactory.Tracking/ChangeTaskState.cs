namespace GrayFactory.Tracking;

/// <summary>
/// Moves a task to another state along an allowed transition. A new task is taken into work only by
/// <see cref="ClaimTask"/>, which also records the claiming session.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to change.</param>
/// <param name="ExpectedVersion">The version of the task the command's sender saw.</param>
/// <param name="TargetState">The state to move the task to.</param>
public sealed record ChangeTaskState(string? SessionId, int TaskId, int ExpectedVersion, TaskState TargetState)
    : TrackingCommand<TaskRecord>(SessionId)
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

        if (task.State == TaskState.New && TargetState == TaskState.InProgress)
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.ClaimRequired, $"Task {TaskId} is new: it is taken into work by claiming it.", task);
        }

        if (!TransitionRules.IsAllowed(task.State, TargetState))
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Task {TaskId} cannot move from {ModelNames.ToText(task.State)} to {ModelNames.ToText(TargetState)}. {AllowedMoves(task.State)}", task);
        }

        TaskRecord changed = task with
        {
            State = TargetState,
            Version = task.Version + 1,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TaskChange.Save(transaction, SessionId, JournalEvent.StateChanged, task, changed);
    }

    /// <summary>The states this command can move a task to from <paramref name="from"/>, taken from the transition rules.</summary>
    private static string AllowedMoves(TaskState from)
    {
        string[] targets =
        [
            .. TransitionRules.TargetsFrom(from)
                .Where(target => !(from == TaskState.New && target == TaskState.InProgress))
                .Select(ModelNames.ToText),
        ];
        string moves = targets.Length == 0
            ? $"{ModelNames.ToText(from)} is a final state: the task cannot move any further."
            : $"From {ModelNames.ToText(from)} the task can move to {string.Join(", ", targets)}.";
        return from == TaskState.New ? $"{moves} It is taken into work by claiming it." : moves;
    }
}
