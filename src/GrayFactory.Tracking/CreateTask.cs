namespace GrayFactory.Tracking;

/// <summary>Creates a task in <see cref="TaskState.New"/> with no lead.</summary>
/// <param name="Caller">Who sends the command.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="ExternalId">Number of the task in an external tracker, if any.</param>
public sealed record CreateTask(string Caller, string Title, string? ExternalId = null) : TrackingCommand<TaskRecord>(Caller)
{
    private protected override CommandResult<TaskRecord> ExecuteCore(ITrackingStore store, TimeProvider timeProvider)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<TaskRecord>.Rejected(RejectionCodes.InvalidArgument, "The task title is required.");
        }

        DateTimeOffset now = timeProvider.GetUtcNow();
        TaskRecord task = new(0, ExternalId, Title, null, TaskState.New, 1, now, now);
        return CommandResult<TaskRecord>.Executed(store.InsertTask(task));
    }
}
