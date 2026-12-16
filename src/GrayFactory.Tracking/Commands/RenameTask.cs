namespace GrayFactory.Tracking;

/// <summary>
/// Gives an existing task a new title, in any state. The title is trimmed and then compared exactly, case included,
/// as in <see cref="GetOrCreateTask"/>. Only the title changes: the number, the state, the tickets and
/// <see cref="TaskRecord.UpdatedAt"/> stay as they are, because the board counts how long a task has been in its
/// state from <see cref="TaskRecord.UpdatedAt"/>. No journal line is written: the events of the journal are limited by
/// the schema to a creation, a change of state and a publication, so who renamed the task and when stays only in the
/// call journal of the server. The same title again is not an error and writes nothing.
/// A task that is not closed cannot take a title that another task that is not closed already has
/// (unique index <c>Tasks_OpenTitle</c>); a closed task has no such limit.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to rename.</param>
/// <param name="Title">The new title of the task.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record RenameTask(string? SessionId, int TaskId, string Title, string? Client = null)
    : TrackingCommand<TaskRecord>(SessionId, Client)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, "The task title is required.");
        }

        TaskRecord? task = transaction.FindTask(TaskId);
        if (task is null)
        {
            return TaskChange.Missing(TaskId);
        }

        string title = Title.Trim();
        if (string.Equals(task.Title, title, StringComparison.Ordinal))
        {
            return CommandResult<TaskRecord>.Executed(task);
        }

        if (task.State is not (TaskState.Done or TaskState.Cancelled))
        {
            TaskRecord? holder = transaction.FindOpenTaskByTitle(title);
            if (holder is not null)
            {
                return CommandResult<TaskRecord>.Rejected(
                    RejectionCodes.InvalidArgument,
                    $"The title is already taken by task {holder.Id}, which is not closed. Use another title, or work in that task.",
                    task);
            }
        }

        TaskRecord renamed = task with { Title = title };
        transaction.UpdateTaskTitle(task.Id, title);
        return CommandResult<TaskRecord>.Executed(renamed);
    }
}
