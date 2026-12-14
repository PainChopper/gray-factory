namespace GrayFactory.Tracking;

/// <summary>
/// Returns the task with the given title, creating it in <see cref="TaskState.New"/> if there is none.
/// The title is the key of a task: it is trimmed and then compared exactly, case included. An existing task is
/// returned as it is, in any state, whatever external number the command carries.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="ExternalId">
/// Number of the task in an external tracker; <c>null</c>, empty or white space if there is none. A given number is
/// trimmed and stored trimmed when the task is created. It is not unique and not checked against an existing task.
/// </param>
public sealed record GetOrCreateTask(string? SessionId, string Title, string? ExternalId = null) : TrackingCommand<TaskRecord>(SessionId)
{
    internal override CommandResult<TaskRecord> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, "The task title is required.");
        }

        string title = Title.Trim();
        TaskRecord? existing = transaction.FindTaskByTitle(title);
        if (existing is not null)
        {
            return CommandResult<TaskRecord>.Executed(existing);
        }

        string? externalId = string.IsNullOrWhiteSpace(ExternalId) ? null : ExternalId.Trim();
        DateTimeOffset now = context.TimeProvider.GetUtcNow();
        TaskRecord task = transaction.InsertTask(new TaskRecord(0, externalId, title, null, TaskState.New, now, now));
        transaction.AppendJournalLine(SessionId, JournalEvent.Created, null, task);
        return CommandResult<TaskRecord>.Executed(task);
    }
}
