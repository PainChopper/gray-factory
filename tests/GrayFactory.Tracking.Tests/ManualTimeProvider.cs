namespace GrayFactory.Tracking.Tests;

/// <summary>A clock in a fixed local time zone that stands still until the test advances it.</summary>
public sealed class ManualTimeProvider(DateTimeOffset start, TimeZoneInfo localTimeZone) : TimeProvider
{
    private DateTimeOffset _utcNow = start;

    public override TimeZoneInfo LocalTimeZone => localTimeZone;

    public override DateTimeOffset GetUtcNow() => _utcNow;

    public void Advance(TimeSpan delta) => _utcNow += delta;
}
