namespace GrayFactory.Tracking.Tests;

/// <summary>A line of the <c>Journal</c> table exactly as stored.</summary>
public sealed record JournalRow(
    long Id,
    string At,
    string? SessionId,
    string? Client,
    string Event,
    string Entity,
    long EntityKey,
    string? StateBefore,
    string StateAfter,
    string? Outcome,
    string? TicketPath);
