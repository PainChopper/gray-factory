namespace GrayFactory.Tracking;

/// <summary>
/// Returns the task with the given title, creating it in <see cref="TaskState.New"/> if there is none.
/// The title is the key of a task: it is trimmed and then compared exactly, case included. An existing task is
/// returned as it is, in any state.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="ExternalId">
/// Number of the task in an external tracker; <c>null</c>, empty or white space if there is none. A given number is
/// trimmed, stored trimmed and compared exactly. It must be the one of the task with this title and must not belong
/// to a task with another title.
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
        string? externalId = string.IsNullOrWhiteSpace(ExternalId) ? null : ExternalId.Trim();
        TaskRecord? existing = transaction.FindTaskByTitle(title);
        if (existing is not null)
        {
            return externalId is null || string.Equals(externalId, existing.ExternalId, StringComparison.Ordinal)
                ? CommandResult<TaskRecord>.Executed(existing)
                : CommandResult<TaskRecord>.Rejected(
                    RejectionCodes.ExternalIdMismatch,
                    $"Task {existing.Id} with this title has external ID {Quote(existing.ExternalId)}, not {Quote(externalId)}.",
                    existing);
        }

        if (externalId is not null && transaction.FindTaskByExternalId(externalId) is TaskRecord owner)
        {
            return CommandResult<TaskRecord>.Rejected(
                RejectionCodes.ExternalIdMismatch,
                $"External ID {Quote(externalId)} belongs to task {owner.Id}, which has another title.",
                owner);
        }

        DateTimeOffset now = context.TimeProvider.GetUtcNow();
        TaskRecord task = transaction.InsertTask(new TaskRecord(0, externalId, title, null, TaskState.New, 1, now, now));
        transaction.AppendJournalLine(SessionId, JournalEvent.Created, null, task);
        return CommandResult<TaskRecord>.Executed(task);
    }

    private static string Quote(string? externalId) => externalId is null ? "none" : $"'{externalId}'";
}
