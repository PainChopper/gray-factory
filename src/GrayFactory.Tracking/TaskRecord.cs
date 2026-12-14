namespace GrayFactory.Tracking;

/// <summary>A task tracked by the owner, as stored.</summary>
/// <param name="Id">Number issued by the store; never changes and is never reused.</param>
/// <param name="ExternalId">Number of the task in an external tracker such as Jira, if any.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="LeadName">The lead who claimed the task; <c>null</c> until it is claimed.</param>
/// <param name="State">Current state.</param>
/// <param name="Version">Change counter that a changing command must present to prove it saw the latest state.</param>
/// <param name="CreatedAt">Creation time, UTC.</param>
/// <param name="UpdatedAt">Time of the last change, UTC.</param>
public sealed record TaskRecord(
    int Id,
    string? ExternalId,
    string Title,
    string? LeadName,
    TaskState State,
    int Version,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
