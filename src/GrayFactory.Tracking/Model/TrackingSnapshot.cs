namespace GrayFactory.Tracking;

/// <summary>Everything the board shows, read from the storage in one consistent view.</summary>
/// <param name="Tasks">All tasks in every state, ordered by <c>Id</c>.</param>
/// <param name="Tickets">All tickets in every state, ordered by <c>Number</c>.</param>
/// <param name="Activities">Latest journal activity per task and ticket.</param>
public sealed record TrackingSnapshot(
    IReadOnlyList<TaskRecord> Tasks,
    IReadOnlyList<TicketRecord> Tickets,
    LastActivities Activities);
