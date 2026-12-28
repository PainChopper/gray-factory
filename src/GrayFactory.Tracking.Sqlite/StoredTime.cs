using System.Globalization;

namespace GrayFactory.Tracking.Sqlite;

/// <summary>Times are stored as UTC text in the round-trip ISO 8601 format, for example <c>2026-12-13T17:52:00.0000000Z</c>.</summary>
internal static class StoredTime
{
    public static string Format(DateTimeOffset value) => value.UtcDateTime.ToString("O", CultureInfo.InvariantCulture);

    public static DateTimeOffset Parse(string text) =>
        DateTimeOffset.Parse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal);
}
