namespace GrayFactory.Tracking;

/// <summary>
/// Replaces the whole description of a task that is not closed; a closed task keeps the one it was closed with. The
/// text is trimmed. As in <see cref="RenameTask"/>, <see cref="TaskRecord.UpdatedAt"/> stays, the journal line keeps the
/// previous text, and the same text again writes nothing. The returns of the task are not part of the description.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to describe.</param>
/// <param name="Description">The new text.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record SetTaskDescription(string? SessionId, int TaskId, string Description, string? Client = null)
    : TrackingCommand<TaskRecord>(SessionId, Client)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        string description = Description?.Trim() ?? string.Empty;
        if (TaskDescription.Validate(description) is string problem)
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, problem);
        }

        TaskRecord? task = transaction.FindTask(TaskId);
        if (task is null)
        {
            return TaskChange.Missing(TaskId);
        }

        if (task.State.IsClosed())
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"Task {TaskId} is {ModelNames.ToText(task.State)}: the description of a closed task does not change.",
                task);
        }

        if (string.Equals(task.Description, description, StringComparison.Ordinal))
        {
            return CommandResult<TaskRecord>.Executed(task);
        }

        TaskRecord described = task with { Description = description };
        transaction.UpdateTaskDescription(TaskId, description);
        transaction.AppendJournalLine(
            SessionId, Client, JournalEvent.Described, task, described, context.TimeProvider.GetUtcNow(), task.Description);
        return CommandResult<TaskRecord>.Executed(described);
    }
}
