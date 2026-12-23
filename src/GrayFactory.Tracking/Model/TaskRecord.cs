namespace GrayFactory.Tracking;

/// <summary>A task tracked by the owner, as stored.</summary>
/// <param name="Id">Number issued by the store; never changes and is never reused.</param>
/// <param name="ExternalId">Number of the task in an external tracker such as Jira, if any. Set when the task is created; not unique.</param>
/// <param name="Title">Name of the task.</param>
/// <param name="ClaimedInSessionId">
/// SHA-256 hash of the session that took the task into work (moved it from <see cref="TaskState.New"/> to
/// <see cref="TaskState.InProgress"/>), as lowercase hexadecimal; <c>null</c> until then and for a session that is
/// unknown. No later move changes it.
/// </param>
/// <param name="State">Current state.</param>
/// <param name="CreatedAt">Creation time, UTC.</param>
/// <param name="UpdatedAt">Time of the last change, UTC.</param>
/// <param name="CreatedByClient">Client slug of the session that created the task; <c>null</c> if unknown or imported.</param>
/// <param name="CreatedInSessionId">SHA-256 hash of the session that created the task; <c>null</c> if unknown or imported.</param>
/// <param name="ClaimedByClient">
/// Client slug of the session that took the task into work (moved it from <see cref="TaskState.New"/> to
/// <see cref="TaskState.InProgress"/>); <c>null</c> until then and for a client that is unknown. No later move changes it.
/// </param>
/// <param name="Description">What the task is for and when it is done, in a few lines; <c>null</c> if nobody has written it.</param>
public sealed record TaskRecord(
    int Id,
    string? ExternalId,
    string Title,
    string? ClaimedInSessionId,
    TaskState State,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByClient = null,
    string? CreatedInSessionId = null,
    string? ClaimedByClient = null,
    string? Description = null);
