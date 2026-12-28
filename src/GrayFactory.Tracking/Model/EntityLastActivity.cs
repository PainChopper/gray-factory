namespace GrayFactory.Tracking;

/// <summary>Client and session of the latest journal entry for a task or ticket.</summary>
/// <param name="Client">Client slug of the latest journal entry; <c>null</c> if unknown.</param>
/// <param name="SessionId">SHA-256 session hash of the latest journal entry; <c>null</c> if unknown.</param>
public sealed record EntityLastActivity(string? Client, string? SessionId);
