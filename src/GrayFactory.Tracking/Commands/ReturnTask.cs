namespace GrayFactory.Tracking;

/// <summary>
/// Returns a task that is in <see cref="TaskState.InReview"/> to <see cref="TaskState.InProgress"/> with a note. The
/// journal line of the return keeps the note and below it the paths of the attachments; <see cref="TaskWithLinks.Returns"/>
/// reads them back. The description does not change, and no command changes the note afterwards.
/// A task in any other state is refused: unlike <see cref="ChangeTaskState"/>, the command does not resume a paused or
/// blocked task.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The task to return.</param>
/// <param name="Note">What has to be done; trimmed, not blank, at most 2000 characters without the paths.</param>
/// <param name="AttachmentPaths">Paths of the attached files, relative to the runtime root.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record ReturnTask(
    string? SessionId, int TaskId, string Note, IReadOnlyList<string>? AttachmentPaths = null, string? Client = null)
    : TrackingCommand<TaskRecord>(SessionId, Client)
{
    private const int MaxNoteLength = 2000;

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

        if (note.Length > MaxNoteLength)
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The note has {note.Length} characters; at most {MaxNoteLength} are allowed.",
                task);
        }

        TaskRecord changed = task with
        {
            State = TaskState.InProgress,
            UpdatedAt = context.TimeProvider.GetUtcNow(),
        };
        string noteWithPaths = string.Join('\n', [note, .. AttachmentPaths ?? []]);
        return TaskChange.Save(transaction, SessionId, Client, JournalEvent.Returned, task, changed, noteWithPaths);
    }
}
