namespace GrayFactory.Tracking;

/// <summary>Rules about a <see cref="TaskState"/>.</summary>
public static class TaskStateExtensions
{
    /// <summary>
    /// Tells whether a task in <paramref name="state"/> is closed. The queries and the unique index of the store list
    /// the same states in their SQL.
    /// </summary>
    public static bool IsClosed(this TaskState state) => state is TaskState.Done or TaskState.Cancelled;
}
