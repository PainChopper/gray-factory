using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// Returns a task that is in <see cref="TaskState.InReview"/> to <see cref="TaskState.InProgress"/> with a note. The
/// note goes to the top of the description, above what was there, under a line with the local time and the number of
/// attachments, and is followed by their paths. The state, the description and the journal line are written together.
/// A task in any other state is refused: unlike <see cref="ChangeTaskState"/>, the command does not resume a paused or
/// blocked task. If the new description exceeds the limit of a description, nothing changes.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to return.</param>
/// <param name="Note">What has to be done; trimmed, not blank.</param>
/// <param name="AttachmentPaths">Paths of the attached files, relative to the runtime root.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record ReturnTask(
    string? SessionId, int TaskId, string Note, IReadOnlyList<string>? AttachmentPaths = null, string? Client = null)
    : TrackingCommand<TaskRecord>(SessionId, Client)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        string note = Note?.Trim() ?? string.Empty;
        if (note.Length == 0)
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, "The note is required.");
        }

        TaskRecord? task = transaction.FindTask(TaskId);
        if (task is null)
        {
            return TaskChange.Missing(TaskId);
        }

        if (task.State != TaskState.InReview)
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.InvalidTransition,
                $"Task {TaskId} is {ModelNames.ToText(task.State)}: only a task in {ModelNames.ToText(TaskState.InReview)} can be returned.",
                task);
        }

        string description = Describe(note, task.Description, context.TimeProvider.GetLocalNow());
        if (TaskDescription.Validate(description) is string problem)
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, problem, task);
        }

        TaskRecord changed = task with
        {
            State = TaskState.InProgress,
            Description = description,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        transaction.UpdateTaskDescription(TaskId, description);
        return TaskChange.Save(transaction, SessionId, Client, JournalEvent.StateChanged, task, changed);
    }

    private string Describe(string note, string? previous, DateTimeOffset now)
    {
        IReadOnlyList<string> paths = AttachmentPaths ?? [];
        string header = $"Returned by the owner {now.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)}";
        if (paths.Count > 0)
        {
            header += string.Create(CultureInfo.InvariantCulture, $" · {paths.Count} {(paths.Count == 1 ? "file" : "files")}");
        }

        string entry = string.Join('\n', [header, note, .. paths]);
        return string.IsNullOrEmpty(previous) ? entry : $"{entry}\n\n{previous}";
    }
}
