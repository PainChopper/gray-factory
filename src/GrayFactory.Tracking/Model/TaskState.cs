namespace GrayFactory.Tracking;

/// <summary>Lifecycle state of a task. <see cref="Done"/> and <see cref="Cancelled"/> are final.</summary>
public enum TaskState
{
    New,
    InProgress,
    Paused,
    Blocked,
    InReview,
    Done,
    Cancelled,
}
