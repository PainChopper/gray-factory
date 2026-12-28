namespace GrayFactory.Tracking.Sqlite;

/// <summary>A summary row of the latest <c>Journal</c> entry per entity, as Dapper reads it.</summary>
internal sealed record LastActivityRow(
    string Entity,
    long EntityKey,
    string? Client,
    string? SessionId);
