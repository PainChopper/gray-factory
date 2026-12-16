namespace GrayFactory.Tracking;

/// <summary>Latest journal activity per task ID and ticket number, read in one snapshot query.</summary>
/// <param name="Tasks">Latest journal entry per <c>TaskId</c>.</param>
/// <param name="Tickets">Latest journal entry per ticket <c>Number</c>.</param>
public sealed record LastActivities(
    IReadOnlyDictionary<int, EntityLastActivity> Tasks,
    IReadOnlyDictionary<int, EntityLastActivity> Tickets);
