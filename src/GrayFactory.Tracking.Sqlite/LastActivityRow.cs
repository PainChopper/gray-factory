namespace GrayFactory.Tracking.Sqlite;

/// <summary>A summary row of the latest move per entity in <c>Journal</c>, as Dapper reads it.</summary>
internal sealed record LastActivityRow(
    string Entity,
    long EntityKey,
    string? Client,
    string? SessionId);
