namespace GrayFactory.Tracking;

/// <summary>
/// Moves a task to another state along an allowed transition. The move from <see cref="TaskState.New"/> to
/// <see cref="TaskState.InProgress"/> takes the task into work and stores the session and client of the command in
/// <see cref="TaskRecord.ClaimedInSessionId"/> and <see cref="TaskRecord.ClaimedByClient"/>; every other move leaves
/// those fields as they are. A task that is already in work cannot be taken again, so of two sessions that take the
/// same task, the second one is rejected. A task cannot be taken into work while a task that blocks it is not closed;
/// a task that is already in work is not held by its links.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to change.</param>
/// <param name="TargetState">The state to move the task to.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record ChangeTaskState(string? SessionId, int TaskId, TaskState TargetState, string? Client = null)
    : TrackingCommand<TaskRecord>(SessionId, Client)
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
        if (takenIntoWork)
        {
            TaskRecord[] blockers = [.. OpenBlockersOf(transaction.FindTaskWithLinks(TaskId)!)];
            if (blockers.Length > 0)
            {
                string names = string.Join(", ", blockers.Select(blocker => $"task {blocker.Id} '{blocker.Title}' ({ModelNames.ToText(blocker.State)})"));
                return CommandResult<TaskRecord>.Rejected(
                    RejectionCodes.BlockedByTask,
                    $"Task {TaskId} cannot be started: it is blocked by {names}. It can be started when every blocking task is DONE or CANCELLED.",
                    task);
            }
        }

        TaskRecord changed = task with
        {
            State = TargetState,
            ClaimedInSessionId = takenIntoWork ? SessionId : task.ClaimedInSessionId,
            ClaimedByClient = takenIntoWork ? Client : task.ClaimedByClient,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        return TaskChange.Save(transaction, SessionId, Client, JournalEvent.StateChanged, task, changed);
    }

    private static IEnumerable<TaskRecord> OpenBlockersOf(TaskWithLinks blocked) =>
        blocked.Links
            .Where(linked => linked.Link.Kind == TaskLinkKind.Blocks && linked.Link.ToTaskId == blocked.Task.Id)
            .Select(linked => linked.Task)
            .Where(blocker => blocker.State is not (TaskState.Done or TaskState.Cancelled));

    /// <summary>The states a task can move to from <paramref name="from"/>, taken from the transition rules.</summary>
    private static string AllowedMoves(TaskState from)
    {
        string[] targets = [.. TransitionRules.TargetsFrom(from).Select(ModelNames.ToText)];
        return targets.Length == 0
            ? $"{ModelNames.ToText(from)} is a final state: the task cannot move any further."
            : $"From {ModelNames.ToText(from)} the task can move to {string.Join(", ", targets)}.";
    }
}
