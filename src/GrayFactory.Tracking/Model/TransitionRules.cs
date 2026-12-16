namespace GrayFactory.Tracking;

/// <summary>
/// The allowed state transitions of tasks and tickets. Only the core holds them: the schema of the store checks the
/// values of states, not the transitions.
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

    /// <summary>The states a task can move to from <paramref name="from"/>, in the order of the enumeration.</summary>
    public static IReadOnlyList<TaskState> TargetsFrom(TaskState from) =>
        [.. Enum.GetValues<TaskState>().Where(to => IsAllowed(from, to))];

    /// <summary>The states a ticket can move to from <paramref name="from"/>, in the order of the enumeration.</summary>
    public static IReadOnlyList<TicketState> TargetsFrom(TicketState from) =>
        [.. Enum.GetValues<TicketState>().Where(to => IsAllowed(from, to))];
}
