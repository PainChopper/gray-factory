namespace GrayFactory.Tracking;

/// <summary>
/// The allowed state transitions of tasks and tickets. The schema of the store repeats them in triggers,
/// so a change here needs the same change there.
/// </summary>
internal static class TransitionRules
{
    public static bool IsAllowed(TaskState from, TaskState to) => (from, to) switch
    {
        (TaskState.New, TaskState.InProgress or TaskState.Cancelled) => true,
        (TaskState.InProgress, TaskState.Paused or TaskState.Blocked or TaskState.InReview or TaskState.Cancelled) => true,
        (TaskState.Paused or TaskState.Blocked, TaskState.InProgress or TaskState.Cancelled) => true,
        (TaskState.InReview, TaskState.InProgress or TaskState.Done or TaskState.Cancelled) => true,
        _ => false,
    };

    public static bool IsAllowed(TicketState from, TicketState to) => (from, to) switch
    {
        (TicketState.New, TicketState.InProgress or TicketState.Cancelled) => true,
        (TicketState.InProgress, TicketState.Done or TicketState.Rejected or TicketState.Cancelled) => true,
        _ => false,
    };
}
