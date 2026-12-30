namespace GrayFactory.Tracking;

/// <summary>A task with all its links and returns, read in one consistent view.</summary>
/// <param name="Task">The task.</param>
/// <param name="Links">Its links in both directions, ordered by the number of the other task.</param>
/// <param name="Returns">Its returns by the owner, the newest first.</param>
public sealed record TaskWithLinks(TaskRecord Task, IReadOnlyList<LinkedTask> Links, IReadOnlyList<TaskReturn> Returns);
