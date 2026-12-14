namespace GrayFactory.Tracking.Tests;

/// <summary>A line of the <c>Journal</c> table exactly as stored.</summary>
public sealed record JournalRow(
    long Id,
    string At,
    string? SessionId,
    string Event,
    string Entity,
    long EntityKey,
    string? StateBefore,
    string StateAfter,
    long? VersionBefore,
    long VersionAfter,
    string? Outcome,
    string? TicketPath);
