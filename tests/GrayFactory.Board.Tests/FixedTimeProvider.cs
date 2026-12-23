namespace GrayFactory.Board.Tests;

/// <summary>A clock that stands still at 10:52 UTC on 23 December 2026 and whose local time zone is UTC.</summary>
public sealed class FixedTimeProvider : TimeProvider
{
    public override TimeZoneInfo LocalTimeZone => TimeZoneInfo.Utc;

    public override DateTimeOffset GetUtcNow() => new(2026, 12, 23, 10, 52, 0, TimeSpan.Zero);
}
