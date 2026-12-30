namespace GrayFactory.Tracking;

/// <summary>Latest move per task ID and ticket number, read in one snapshot query.</summary>
/// <param name="Tasks">Latest move per <c>TaskId</c>.</param>
/// <param name="Tickets">Latest move per ticket <c>Number</c>.</param>
public sealed record LastActivities(
    IReadOnlyDictionary<int, EntityLastActivity> Tasks,
    IReadOnlyDictionary<int, EntityLastActivity> Tickets);
