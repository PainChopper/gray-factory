namespace GrayFactory.Tracking;

/// <summary>
/// Client and session of the latest move of a task or ticket: the journal entry that created it or changed its state.
/// </summary>
/// <param name="Client">Client slug of that entry; <c>null</c> if unknown.</param>
/// <param name="SessionId">SHA-256 session hash of that entry; <c>null</c> if unknown.</param>
public sealed record EntityLastActivity(string? Client, string? SessionId);
