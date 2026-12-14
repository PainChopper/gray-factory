namespace GrayFactory.Tracking;

/// <summary>A task tracked by the owner, as stored.</summary>
/// <param name="Id">Number issued by the store; never changes and is never reused.</param>
/// <param name="ExternalId">Number of the task in an external tracker such as Jira, if any.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="ClaimedInSessionId">
/// SHA-256 hash of the session that claimed the task, as lowercase hexadecimal; <c>null</c> until the task is claimed
/// and for a claim from an unknown session. Never changes once the task is claimed.
/// </param>
/// <param name="State">Current state.</param>
/// <param name="Version">Change counter that a changing command must present to prove it saw the latest state.</param>
/// <param name="CreatedAt">Creation time, UTC.</param>
/// <param name="UpdatedAt">Time of the last change, UTC.</param>
public sealed record TaskRecord(
    int Id,
    string? ExternalId,
    string Title,
    string? ClaimedInSessionId,
    TaskState State,
    int Version,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
